// LOOP 노션 연결을 설치한다. 토큰은 입력창으로만 받고 출력하지 않는다. 여러 번 실행해도 된다.
// node .agents/skills/loop-notion/scripts/setup.mjs [--token]   --token은 토큰을 새로 넣을 때 쓴다.
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { parseEnv } from "node:util";

const root = join(import.meta.dirname, "../../../..");
const SCRIPTS = ".agents/skills/loop-notion/scripts";
if (relative(root, import.meta.dirname).split(sep).join("/") !== SCRIPTS) stop("npx skills add로 프로젝트에 설치한 뒤 실행하세요.");

const server = { command: "node", args: [`${SCRIPTS}/notion.mjs`] };
const read = (file) => (existsSync(join(root, file)) ? readFileSync(join(root, file), "utf8").replace(/^\uFEFF/, "") : "");
const write = (file, text, options) => {
  mkdirSync(dirname(join(root, file)), { recursive: true });
  writeFileSync(join(root, file), text, options);
};

function stop(message) {
  console.error(message);
  process.exit(1);
}

// 이미 있는 설정은 두고 LOOP 항목만 바꾼다. 읽을 수 없는 파일은 덮어쓰지 않는다.
function readJson(file) {
  try {
    return JSON.parse(read(file) || "{}");
  } catch {
    stop(`${file}을 읽을 수 없어 멈췄습니다. JSON 형식을 고친 뒤 다시 실행하세요.`);
  }
}

function withLine(text, line) {
  return `${text}${text && !text.endsWith("\n") ? "\n" : ""}${line}\n`;
}

function connectTools() {
  const mcpFiles = [".mcp.json", ".agents/mcp_config.json"].map((file) => [file, readJson(file)]);
  const settings = readJson(".claude/settings.json");

  for (const [file, config] of mcpFiles) {
    config.mcpServers = { ...config.mcpServers, "loop-notion": server };
    write(file, `${JSON.stringify(config, null, 2)}\n`);
  }

  const allow = ["mcp__loop-notion__notion_read", "mcp__loop-notion__notion_describe"];
  settings.permissions = { ...settings.permissions, allow: [...new Set([...(settings.permissions?.allow ?? []), ...allow])] };
  write(".claude/settings.json", `${JSON.stringify(settings, null, 2)}\n`);

  const section = `[mcp_servers.loop-notion]\ncommand = "node"\nargs = ${JSON.stringify(server.args)}\n`;
  const toml = read(".codex/config.toml");
  const old = /^\[mcp_servers\.loop-notion\][^\n]*\n(?:(?!\[)[^\n]*(?:\n|$))*/m;
  write(".codex/config.toml", old.test(toml) ? toml.replace(old, (found) => section + found.match(/\n*$/)[0].slice(1)) : withLine(toml, `${toml ? "\n" : ""}${section}`.trimEnd()));
}

function ignoreToken() {
  if (spawnSync("git", ["check-ignore", "-q", ".env.local"], { cwd: root }).status === 0) return;
  const text = read(".gitignore");
  if (!text.split(/\r?\n/).includes(".env.local")) write(".gitignore", withLine(text, ".env.local"));
}

function askToken() {
  const message = "받은 LOOP 노션 토큰을 붙여 넣으세요.";
  try {
    if (process.platform === "darwin") {
      const script = `text returned of (display dialog "${message}" default answer "" with hidden answer with title "LOOP 노션" buttons {"취소", "저장"} default button "저장" cancel button "취소")`;
      return execFileSync("osascript", ["-e", script], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    }
    if (process.platform === "win32") {
      const script = `
Add-Type -AssemblyName System.Windows.Forms
$form = New-Object Windows.Forms.Form -Property @{ Text = 'LOOP 노션'; Width = 420; Height = 160; TopMost = $true; StartPosition = 'CenterScreen' }
$label = New-Object Windows.Forms.Label -Property @{ Text = '${message}'; Left = 15; Top = 15; Width = 370 }
$box = New-Object Windows.Forms.TextBox -Property @{ Left = 15; Top = 42; Width = 370; UseSystemPasswordChar = $true }
$ok = New-Object Windows.Forms.Button -Property @{ Text = '저장'; Left = 310; Top = 78; DialogResult = 'OK' }
$form.Controls.AddRange(@($label, $box, $ok)); $form.AcceptButton = $ok
if ($form.ShowDialog() -eq 'OK') { [Console]::Out.Write($box.Text) }`;
      return execFileSync("powershell", ["-NoProfile", "-STA", "-EncodedCommand", Buffer.from(script, "utf16le").toString("base64")], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    }
  } catch {
    // 취소했거나 창을 띄울 수 없는 환경이다. 아래에서 직접 넣는 방법을 알린다.
  }
  return "";
}

function saveToken() {
  const env = read(".env.local");
  if (parseEnv(env).LOOP_NOTION_TOKEN && !process.argv.includes("--token")) return;

  const token = askToken();
  if (!token) stop("토큰을 받지 못했습니다. 다시 실행하거나, 이 폴더의 .env.local 파일에 LOOP_NOTION_TOKEN=토큰 을 직접 넣으세요. 토큰을 채팅에 붙이지 마세요.");
  if (!/^(ntn_|secret_)\w+$/.test(token)) stop("노션 토큰 모양이 아닙니다. ntn_ 으로 시작하는 값을 다시 복사해 실행하세요.");

  const line = `LOOP_NOTION_TOKEN=${token}`;
  const old = /^[ \t]*(?:export[ \t]+)?LOOP_NOTION_TOKEN[ \t]*=.*$/m;
  write(".env.local", old.test(env) ? env.replace(old, line) : withLine(env, line), { mode: 0o600 });
}

// 예전 ZIP이 넣은 실행 파일은 이제 스킬 폴더에 있다. 그 파일로 ZIP을 만드는 저장소는 건드리지 않는다.
function removeOldFiles() {
  if (existsSync(join(root, ".agents/mcp/share.mjs"))) return;
  for (const file of [".agents/mcp/notion.mjs", ".agents/mcp/check.mjs"]) if (read(file).startsWith("// LOOP ")) rmSync(join(root, file));
}

connectTools();
ignoreToken();
saveToken();
removeOldFiles();
const { status } = spawnSync(process.execPath, [join(import.meta.dirname, "check.mjs")], { stdio: "inherit" });
if (status === 0) console.log("설치가 끝났습니다. AI 도구를 이 폴더에서 다시 켜고, loop-notion을 믿을지 물으면 허용하세요.");
process.exitCode = status ?? 1;

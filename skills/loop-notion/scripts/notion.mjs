// LOOP 노션 MCP 서버를 띄운다. Claude, Codex, Antigravity 설정이 모두 이 파일을 실행한다.
import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseEnv } from "node:util";

const VERSION = "3.6.4";
const envFile = join(import.meta.dirname, "../../../../.env.local");
// Windows 편집기가 파일 앞에 붙이는 BOM이 있으면 첫 변수 이름을 읽지 못한다.
const token = existsSync(envFile) && parseEnv(readFileSync(envFile, "utf8").replace(/^\uFEFF/, "")).LOOP_NOTION_TOKEN;

if (!token) {
  console.error("노션 토큰이 없습니다. node .agents/skills/loop-notion/scripts/setup.mjs 를 실행하세요.");
  process.exit(1);
}

// stdout은 MCP 통신에 쓰이므로 이 파일에서는 stderr에만 쓴다.
const server = spawn("npx", ["-y", `notion-mcp-server@${VERSION}`], {
  stdio: "inherit",
  shell: process.platform === "win32",
  env: { ...process.env, NOTION_TOKEN: token, NOTION_BLOCKED_OPERATIONS: "destructive", NOTION_FILE_URLS: "ref" },
});

server.on("error", (error) => {
  console.error(error.message);
  process.exit(1);
});
server.on("exit", (code) => process.exit(code ?? 1));
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => server.kill(signal));

// LOOP 첫 페이지를 읽어 연결을 확인한다. 읽기만 하고 토큰은 출력하지 않는다.
// node .agents/skills/loop-notion/scripts/check.mjs
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";

// 첫 페이지 주소는 스킬에만 적는다.
const skill = readFileSync(join(import.meta.dirname, "../SKILL.md"), "utf8");
const LOOP_PAGE = skill.match(/[0-9a-f]{32}/)[0];
const CAUSES = {
  unauthorized: "토큰이 틀렸거나 만료됐습니다. setup.mjs --token 으로 다시 넣으세요.",
  object_not_found: "이 토큰으로는 LOOP 페이지를 볼 수 없습니다. 받은 토큰이 맞는지 보고, 맞다면 토큰을 준 사람에게 알리세요.",
};
const server = spawn(process.execPath, [join(import.meta.dirname, "notion.mjs")], { stdio: ["pipe", "pipe", "inherit"] });
const send = (message) => server.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", ...message })}\n`);

function finish(ok, message) {
  console.log(ok ? `연결 성공: ${message}` : `연결 실패: ${message}`);
  process.exitCode = ok ? 0 : 1;
  clearTimeout(timer);
  server.removeAllListeners("exit");
  server.kill();
}

// 처음에는 npx가 MCP를 내려받으므로 넉넉히 기다린다.
const timer = setTimeout(() => finish(false, "2분 안에 응답이 없습니다. 인터넷 연결을 확인하세요."), 120_000);
server.on("exit", () => finish(false, "MCP가 켜지지 않았습니다. 위 메시지를 확인하세요."));
server.stdin.on("error", () => {}); // 서버가 먼저 꺼진 경우는 exit에서 알린다.

createInterface({ input: server.stdout }).on("line", (line) => {
  const { id, result, error } = JSON.parse(line);
  if (id === 1 && result) {
    send({ method: "notifications/initialized" });
    send({ id: 2, method: "tools/call", params: { name: "notion_read", arguments: { operation: "get_page", payload: { page_id: LOOP_PAGE } } } });
  } else if (id === 2 && result && !result.isError) {
    finish(true, "LOOP 첫 페이지를 읽었습니다.");
  } else if (id === 1 || id === 2) {
    const reason = error?.message ?? result.content.map((part) => part.text).join("\n");
    finish(false, CAUSES[reason.match(/"code":"(\w+)"/)?.[1]] ?? reason);
  }
});
send({ id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "loop-check", version: "1" } } });

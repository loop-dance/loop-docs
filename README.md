# LOOP 공용 문서

LOOP 모든 파트가 함께 쓰는 스킬과 명세를 둔다. 공개 저장소이므로 토큰, 비밀번호, 개인정보는 올리지 않는다.

- `skills/loop-notion`: AI가 팀 노션을 찾고, 읽고, 고치게 하는 스킬
- [명세 동기화 초안](docs/spec-sync-draft.md): 기획 변경을 스펙과 각 파트에 전하는 방법. 아직 확정하거나 구현하지 않았다.

## 노션 스킬 설치

처음 설치할 때, 업데이트할 때, 예전에 ZIP으로 설치했을 때 모두 방법이 같다. Node.js 22.20 이상과 Git이 필요하다. GitHub 로그인은 필요 없다.

쓸 프로젝트 폴더를 Claude Code, Codex, Antigravity 중 하나로 열고 아래 문장을 붙여 넣는다. ZIP으로 설치했다면 그 폴더를 연다.

```text
이 폴더에 LOOP 노션 스킬을 설치해줘. 아래 두 명령을 순서대로 실행하고, 권한이 막히면 나에게 요청해줘. 토큰은 채팅으로 묻지 말고, 두 번째 명령이 띄우는 입력창에 내가 직접 넣을게.
npx -y skills@latest add 39-play-sopt-loop/loop-docs --skill loop-notion -a claude-code codex antigravity -y
node .agents/skills/loop-notion/scripts/setup.mjs
```

이미 넣은 토큰은 그대로 쓴다. 토큰을 바꿀 때는 두 번째 명령 뒤에 `--token`을 붙인다.

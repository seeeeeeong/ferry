# AGENTS.md

노트북과 휴대폰이 같은 와이파이나 핫스팟에 있을 때 파일과 텍스트를 주고받는 도구다. 노트북에서 `localdrop` 을 켜면 터미널에 QR 이 뜨고, 휴대폰은 앱 설치 없이 그 QR 로 브라우저 페이지를 열어 올리고 받는다. 인터넷은 쓰지 않는다.

## 지도

| 경로                | 책임                                                                                          |
| ------------------- | --------------------------------------------------------------------------------------------- |
| `apps/server`       | Mac 에서 도는 Node CLI 와 HTTP 서버(Fastify). 세션, 공유 주소, 초대 QR, 파일 송수신, 클립보드 |
| `apps/web`          | 휴대폰 브라우저 페이지. Vite 로 빌드한 정적 파일을 서버가 내준다                              |
| `packages/contract` | 서버와 웹이 함께 쓰는 경로, zod 스키마, 타입. 앱을 모른다                                     |

## 서버 구조

`apps/server/src` 의 루트에는 조립 지점 `main.ts` 와 `common/`, `domain/` 만 둔다.

- `common/`: 도메인을 모르는 공용 코드(CLI 인자, 설정, HTTP 서버, 이벤트 스트림).
- `domain/<기능>/`: `model/`(순수 타입과 정책), `port/`(인터페이스), `usecase/`, `adapter/`(Fastify 라우트, 파일, OS, 외부 명령).
- 의존성은 안쪽으로만 향한다. 모델은 같은 기능의 모델만, 포트는 모델만, 유스케이스는 모델과 포트와 다른 기능의 유스케이스만 안다. 어댑터는 다른 기능의 어댑터를 모른다. 구현을 고르는 곳은 `main.ts` 뿐이다.

## 명령

```bash
pnpm install
pnpm verify   # prettier --check, lint, typecheck, test, build
pnpm build && pnpm start -- ~/Movies/a.mov   # 켜고, 넘긴 파일을 휴대폰에 내놓는다
```

## 규칙

- 코드에 주석을 쓰지 않는다. 이름과 구조로 드러낸다. 설명이 필요하면 이 문서나 PR 에 쓴다.
- 경계는 `eslint.config.mjs` 가 검사한다. 위 의존성 방향을 어기면 lint 가 실패한다.
- 파일 이름은 kebab-case, 파일은 500줄을 넘기지 않는다(테스트 제외).
- ESM 이다. 서버와 패키지의 상대 import 는 `.js` 로 끝낸다. 웹은 Vite 가 풀어서 확장자를 쓰지 않는다.
- 테스트는 패키지마다 `test/` 에 두고 소스 경로를 따른다: `apps/server/src/<path>` 는 `apps/server/test/unit/<path>`. 실제 HTTP 로 도는 테스트는 `apps/server/test/e2e/*.e2e-spec.ts`.
- 여러 패키지가 같이 쓰는 의존성 버전은 `pnpm-workspace.yaml` 의 `catalog:` 에 둔다.
- `main` 에 직접 커밋하지 않는다(pre-commit 훅). 브랜치에서 PR 로 올린다. 커밋 메시지는 Conventional Commits(commit-msg 훅).
- 업로드는 메모리에 올리지 않고 디스크로 바로 스트리밍한다. 모든 `/api` 경로는 세션 확인을 거친다. Mac 자신(loopback)은 예외다.

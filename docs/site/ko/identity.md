---
title: "인증, 저장소 동기화 및 MCP 환경 설정"
description: "분리된 환경에서 GitHub 로그인, 비공개 저장소 동기화, MCP 연결을 테스트하고 개발용 설정과 운영 환경 설정을 구별합니다."
---

`https://lingfern.com`에 대한 기존 프로덕션 GitHub 앱 및 워커 바인딩을 재사용합니다. [`wrangler.jsonc`](../../../wrangler.jsonc)은 바인딩 및 공개 앱 식별자를 나열합니다. [릴리스 및 회복](../../../docs/release-runbook.md)은 인증을 정의하며, [실제 제공자 검증](../../../docs/release-runbook.md#acceptance-boundaries)은 이를 설명합니다. 각 배포에 대한 결과를 별도로 기록합니다.

## 로컬 개발 {#local-development}

로컬 학습에는 원격 인증이 필요하지 않습니다.

로컬 식별 상태를 사용하는 미리보기에는 시뮬레이트된 데이터베이스에 현재 마이그레이션을 적용합니다:

```sh
npx wrangler d1 migrations apply lingfern-identity-local --env local --local
```

[로컬 프리뷰 또는 개발 서버](../../../docs/development.md#local-preview)를 시작합니다. API 테스트에는 일시적 브라우저 프로필을 사용하고, 저장된 데이터를 확인할 때는 동일한 프론트엔드 원산지를 유지합니다.

실제 로컬 로그인은 별도로 승인된 개발용 GitHub 앱이 필요합니다. 콜백은 `http://127.0.0.1:8787/api/auth/callback`이며, 설치 후 반환 값은 `/api/auth/setup`입니다. 승인된 실제 제공자 확인을 위해 메타데이터를 읽고, 컨텐츠를 읽고/쓰고, 토큰 만료 기간을 설정한 별도의 비공개 저장소를 선택하세요. 앱에 이메일, 관리, 워크플로우, 저장소 생성 및 삭제 권한을 포함하지 않음.

인증된 개발 변수 값은 무시됨 `.dev.vars.local`. 서버 값은 Git, 채팅, `VITE_*`, 스크린샷 및 백업에 포함되지 않도록 하세요.

| 변수/바인딩 | 목적 |
|---|---|
| `GITHUB_CLIENT_ID` | 공개 앱 클라이언트 식별자 |
| `GITHUB_CLIENT_SECRET` | 서버 측 코드/토큰 작업 |
| `GITHUB_WEBHOOK_SECRET` | 생성된 원본 본문 웹훅 검증 |
| `TOKEN_ENCRYPTION_KEY` | 안정적인 32 랜덤 바이트를 GitHub 토큰용 표준 Base64로 변환 |
| `SHARE_ENCRYPTION_KEY` | 임시 공유, 에이전트 요청 및 응답을 위한 다른 안정적인 32바이트 Base64 키 |
| `GITHUB_APP_SLUG` | 선택적으로 확인된 공개 앱 슬러그를 제공하지 않으면 설치 설정을 사용 |
| `SYNC_ENABLED` | 스YNC 사용 가능하려면 `true`과 필수 식별 바인딩/비밀번호가 함께 필요합니다. |

## 운영 환경 유지 관리 {#production-maintenance}

리소스, 도메인, 자격증, 마이그레이션 관련 변경 사항들은 반드시 구체적인 승인을 받아야 합니다. 영향을 받는 구성 요소들을 확인하고, 실제 사용되는 ID들을 반드시 보관해야 합니다. 비밀 정보는 원격 저장소나 프런트엔드 자산 외부에 저장해야 합니다. 비밀 입력 명령은 워커 버전을 업로드하거나 배포할 수 있으므로 승인된 프로덕션 절차를 따릅니다.

토큰 키와 공유 키는 서로 구분되어야 하며, 안정적으로 유지되어야 합니다. 토큰 키를 잃으면 상위 토큰이 읽을 수 없게 됩니다. 공유 키를 회전하면 기존 스토리지 및 대기 중인 에이전트 메시지가 읽을 수 없게 됩니다. 영향을 받은 권한은 검토된 회전/복구 계획에 따라 취소 또는 만료되어야 합니다. 서버 관리 암호화는 끝까지 암호화(end-to-end encryption)가 아닙니다. 코드 롤백은 키나 D1 데이터를 복원하지 않습니다.

| 엔드포인트 | 목적 |
|---|---|
| `/api/auth/callback` | GitHub 인증 콜백 |
| `/api/auth/setup` | 검증된 계정/설치/리포지토리 설정 |
| `/api/auth/webhook` | GitHub 웹훅 서명 |
| `/mcp` | 공유 스토리지용 HTTP MCP, 촬영 도구 및 에이전트 작업을 위한 버전 |
| `GET /api/ai/agents?discover=1` | 이 브라우저 및 탭에서의 파이핑 가능 여부 및 활성 클라이언트. 로그인 세션은 또한 허용된 OAuth 클라이언트를 발견할 수 있습니다. |
| `POST /api/ai/agents/pair` | 한 번 사용 가능한 티켓을 발급하고, 예정된 클라이언트에서 교환하거나, 연결된 클라이언트와 연결을 끊습니다. |
| `POST /api/ai/agents/pair/{connectionId}` | 브라우저 쿠키와 탭 그룹을 사용하여 일정을 전송, 확인, 인식 또는 취소합니다. |
| `POST /api/ai/agents/{connectionId}` | 웹사이트 세션과 CSRF 토큰을 사용하여 OAuth 클라이언트 작업 관리 |
| `/oauth/authorize`, `/oauth/resume`, `/oauth/token`, `/oauth/register` | 제공자 인증, 복구, 토큰 및 클라이언트 등록 |
| `/.well-known/oauth-authorization-server`, `/.well-known/oauth-protected-resource`, `/.well-known/oauth-protected-resource/mcp` | OAuth 탐색 |

웹훅은 접근 가능한 인증된 HTTPS 및 SSL 검증이 필요합니다. `repository` 이벤트를 선택하시고, GitHub은 `github_app_authorization`, `installation`, `installation_repositories`도 제공합니다. 일반적인 로컬 호스트는 메시지 수신이 불가능하며, 접근 터널을 추가하지 마십시오.

## 글쓰기의 MCP 연결 {#writing-mcp-connections}

같은 연결은 글쓰기, 구조 트리 생성, 동반자 생성 및 읽기/청취 평가에 사용할 수 있습니다. 웹사이트 연계, OAuth를 통한 공유 연습에 대한 접근, 외부 도구에 대한 접근은 별도의 권한을 가지고 있습니다. 상응하는 설정 경로는 [클라이언트 가이드](../../../docs/mcp-clients.md)를 참조하세요.

[외부 에이전트 모델](../../../docs/mcp-clients.md#answer-website-tasks)에 대해 `AUTH_DB`에 [OAuth 에이전트](../../../worker/migrations/0009_mcp_agents.sql) 및 [웹사이트 파이어링](../../../worker/migrations/0010_agent_pairs.sql) 마이그레이션을 적용한 후 사이트를 활성화하십시오. 안정적인 `SHARE_ENCRYPTION_KEY`을 설정하십시오. `/api/*`와 `/mcp`은 Worker를 통하도록 라우팅하고, 동일 출처의 쿠키와 헤더를 유지하며 캐시를 우회하세요. 웹사이트와 에이전트는 배포된 사이트에 연결됩니다. 학습자에게는 로컬 중계기가 필요하지 않습니다. 정적 파일만 제공하는 호스트에서는 이 엔드포인트를 실행할 수 없습니다.

웹사이트는 `/api/ai/agents/pair`을 통해 일회용 초대장을 제공합니다. 하나의 MCP URL이 `/mcp`입니다. 쌍을 구성할 수 있는 토큰은 `agent_next`과 `agent_reply`만 사용할 수 있습니다. Worker는 예약된 프리픽스와 저장된 디지스트 및 레이스를 확인하여 일치를 확인하며, 계정 권한에 대한 복구를 수행하지 않습니다. OAuth 클라이언트는 기존 보호된 자원 및 스코프(예: `mcp:read` 및 `contexts:read`)을 사용합니다. 각 라우트는 외부 허용 목록 항목을 추가할 필요가 없습니다. 로컬 전용 미리보기는 자체적으로 분리된 페어링 테이블과 임시 암호화 키를 생성할 수 있습니다. 그 프리뷰를 다시 시작한 후 세션을 재시작하세요. 공개 배포에서는 `LOCAL_AUTH`을 절대 활성화하지 마세요.

`WRITING_MCP_ENDPOINTS`에 Writing, 구조 트리, 성장 아트워크 및 실습 평가에서 외부 연결을 위한 신뢰할 수 있는 HTTPS 엔드포인트 URL 목록을 쉼표로 구분하여 설정합니다. **MCP 서버 → 외부 도구** 또는 Writing 확장 프로그램에서 입력한 전체 URL(경로 포함)을 정확히 사용하세요. 쿼리 파라미터, 프래그먼트, 인증 정보 및 명시적인 포트를 제외합니다. 공백 allowlist는 외부 어댑터를 비활성화합니다. 사용자는 자체 연결 설정에서 임의의 베어러 토큰을 입력합니다. [최종 사용자 설정](../../../docs/writing.md#imported-extensions)

로컬 테스트용으로 `npm run preview -- --var WRITING_MCP_ENDPOINTS:https://tools.example/mcp`에 신뢰할 수 있는 공개 서비스 URL을 대체합니다. 명령줄에 인증 정보를 넘기지 마십시오. 프록시는 정확한 URL을 확인하고 리디렉션을 거부합니다. 공개용만 허용하는 fetch 라우팅과 동일 출처 CSP를 유지합니다. 학습자 루프백에 도달하거나 로컬 실행 파일을 시작할 수 없습니다. stdio 서비스는 별도로 관리되고 인증된 Streamable HTTP 브리지가 필요합니다. 일반 쉘, 파일 시스템 또는 오픈 포워딩 프록시를 노출하면 절대 금지됩니다.

모델 및 도구 요청은 동일 출처 경로를 사용합니다. 승인된 도구 요청만 자체 서버의 일시적인 베어러 토큰을 수반할 수 있습니다. 워커는 선택한 제공자 키를 확인하여 상위 인증을 구성해야 합니다. 요청 본문과 인증 헤더를 로그, 캐시, 분석 데이터에 포함하지 마세요. 에이전트 경로에는 인증된 웹 세션, CSRF 방지 및 별도의 OAuth 권한이 사용됩니다. 작업 데이터는 취소, 수신 확인 또는 만료 정리 시점까지 암호화하여 저장됩니다. 두 경로는 인증 정보를 교환하지 않습니다.

## 관련 경로 변경 후 검증 {#verification-when-these-paths-change}

`npm run test:sync` 및 `npm run test:mcp`과 함께 고립된 합성 식별정보를 사용합니다. 실제 제공자 증거는 별도로 기록합니다. [수용 경계](../../../docs/release-runbook.md#acceptance-boundaries)

`npm run test:mcp -- --check-share-expiry`과 함께 선택적으로 가속 만료 테스트를 5분 동안 진행합니다. [MCP 및 공유 라이프사이클 검사](../../../tests/mcp-worker.mjs)

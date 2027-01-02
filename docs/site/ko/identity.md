---
title: "인증, 저장소 동기화 및 MCP 환경 설정"
description: "분리된 환경에서 GitHub 로그인, 비공개 저장소 동기화, MCP 연결을 테스트하고 개발용 설정과 운영 환경 설정을 구별합니다."
---

`https://lingfern.com`에는 기존 운영 환경의 GitHub App과 Worker 바인딩을 사용하세요. [`wrangler.jsonc`](../../../wrangler.jsonc)에 바인딩과 앱의 공개 식별자가 나와 있습니다. [배포 및 복구 안내](../../../docs/release-runbook.md)에서 필요한 승인과 [실제 서비스 검증 범위](../../../docs/release-runbook.md#acceptance-boundaries)를 확인하세요. 배포마다 결과를 따로 기록하세요.

## 로컬 개발 {#local-development}

로컬 학습에는 원격 인증이 필요하지 않습니다.

미리보기에서 로컬 인증 데이터를 사용하려면 에뮬레이터의 데이터베이스에 현재 마이그레이션을 적용하세요.

```sh
npx wrangler d1 migrations apply lingfern-identity-local --env local --local
```

[로컬 미리보기나 개발 서버](../../../docs/development.md#local-preview)를 실행하세요. API는 임시 브라우저 프로필로 테스트하세요. 저장 데이터를 확인할 때는 프런트엔드의 프로토콜, 호스트 이름, 포트를 저장할 때와 동일하게 유지하세요.

로컬에서 GitHub로 로그인하려면 별도로 승인받은 개발용 GitHub App이 필요합니다. 콜백 URL은 `http://127.0.0.1:8787/api/auth/callback`, 설치 후 돌아올 경로는 `/api/auth/setup`로 설정하세요. 실제 서비스 검증을 승인받은 경우 전용 비공개 저장소를 사용하세요. Metadata 읽기와 Contents 읽기 및 쓰기만 허용하고 토큰 만료를 활성화하세요. 이메일, 관리, 워크플로, 저장소 생성 및 삭제 권한은 부여하지 마세요.

승인된 개발용 설정은 Git이 무시하는 `.dev.vars.local`에 저장하세요. 서버 인증 정보는 Git, 채팅, `VITE_*` 변수, 스크린샷, 백업에 포함하지 마세요.

| 변수/바인딩 | 목적 |
|---|---|
| `GITHUB_CLIENT_ID` | GitHub App의 공개 클라이언트 ID |
| `GITHUB_CLIENT_SECRET` | 서버에서 인증 코드 교환 및 토큰 관리 |
| `GITHUB_WEBHOOK_SECRET` | 원본 요청 본문을 사용해 웹훅 서명 검증 |
| `TOKEN_ENCRYPTION_KEY` | GitHub 토큰에 사용하는 고정 키. 무작위 32바이트를 표준 Base64로 인코딩 |
| `SHARE_ENCRYPTION_KEY` | 임시 공유와 에이전트 요청 및 응답에 사용하는 별도의 고정 키. 새로 생성한 무작위 32바이트를 표준 Base64로 인코딩 |
| `GITHUB_APP_SLUG` | 검증된 앱의 공개 슬러그. 생략하면 설치 설정 사용 |
| `SYNC_ENABLED` | 동기화에는 `true` 설정과 인증에 필요한 바인딩 및 비밀 값이 모두 필요 |

## 운영 환경 유지 관리 {#production-maintenance}

리소스, 도메인, 인증 정보 또는 데이터베이스 마이그레이션을 변경하려면 구체적인 승인을 먼저 받으세요. 관련 설정을 확인하고 운영 환경의 ID를 유지하세요. 비밀 값은 Worker에 저장하고 소스 내보내기 파일과 프런트엔드 리소스에서 제외하세요. 비밀 값을 설정하는 명령은 Worker를 업로드하거나 배포할 수 있습니다. 승인된 운영 절차를 따르세요.

두 키는 서로 다르게 설정하고 값을 유지하세요. 토큰 키를 잃으면 저장된 GitHub 토큰을 읽을 수 없습니다. 공유 키를 바꾸면 기존 스냅샷과 대기 중인 에이전트 작업 데이터를 읽을 수 없습니다. 검토한 복구 계획에 따라 관련 권한을 취소하거나 만료되도록 두세요. 서버가 암호화를 관리하고 데이터를 복호화할 수 있습니다. 종단 간 암호화는 제공되지 않습니다. 코드를 되돌려도 키나 D1 데이터는 복원되지 않습니다.

| 엔드포인트 | 목적 |
|---|---|
| `/api/auth/callback` | GitHub 인증 콜백 |
| `GET /api/auth/setup` | 계정과 설치된 GitHub App의 권한을 확인한 뒤 설정으로 복귀 |
| `POST /api/sync/inspect` | 선택한 저장소의 접근 권한, 비공개 여부, 내용 및 기존 프로필 표시 확인 |
| `POST /api/sync/bind` | 연결 확정 시 저장소를 다시 검증하고 `profile.json`이 없으면 생성한 뒤 연결 정보 저장 |
| `/api/auth/webhook` | GitHub가 서명한 웹훅 수신 |
| `/mcp` | 공유 스냅샷, 카탈로그 도구, 에이전트 작업을 위한 Streamable HTTP 방식의 MCP 연결 |
| `GET /api/ai/agents?discover=1` | 현재 브라우저와 탭 그룹의 페어링 가능 여부 및 활성 클라이언트 확인. 로그인하면 권한을 부여한 OAuth 클라이언트도 확인 가능 |
| `POST /api/ai/agents/pair` | 일회용 티켓 발급, 지정한 클라이언트에서 티켓 교환 또는 페어링 해제 |
| `POST /api/ai/agents/pair/{connectionId}` | 브라우저 쿠키와 탭 그룹을 이용한 페어링 작업 전송, 상태 조회, 수신 확인 또는 취소 |
| `POST /api/ai/agents/{connectionId}` | 사이트 로그인 세션과 CSRF 토큰을 사용한 OAuth 클라이언트 작업 관리 |
| `/oauth/authorize`, `/oauth/resume`, `/oauth/token`, `/oauth/register` | 권한 부여 시작, 로그인 후 권한 부여 재개, 토큰 발급 및 클라이언트 등록 |
| `/.well-known/oauth-authorization-server`, `/.well-known/oauth-protected-resource`, `/.well-known/oauth-protected-resource/mcp` | OAuth 탐색 |

GitHub에서 접근할 수 있는 승인된 HTTPS 주소를 사용하고 SSL 검증을 켜 두세요. `repository` 이벤트를 선택하세요. GitHub는 `github_app_authorization`, `installation`, `installation_repositories` 이벤트도 보냅니다. GitHub는 localhost로 웹훅을 직접 보낼 수 없습니다. 접속용 터널을 추가하지 마세요.

## 글쓰기의 MCP 연결 {#writing-mcp-connections}

글쓰기, 구조 트리, 오늘의 친구 만들기, 읽기 또는 듣기 연습 채점에 같은 연결을 사용할 수 있습니다. 사이트 페어링, OAuth를 통한 공유 연습 읽기, 외부 도구 호출에는 각각 별도의 권한이 필요합니다. 설정 방법은 [클라이언트 안내서](../../../docs/mcp-clients.md)를 참고하세요.

[외부 에이전트 모델](../../../docs/mcp-clients.md#answer-website-tasks)을 활성화하기 전에 승인을 받아 [OAuth 에이전트](../../../worker/migrations/0009_mcp_agents.sql)와 [사이트 페어링](../../../worker/migrations/0010_agent_pairs.sql) 마이그레이션을 설정된 `AUTH_DB`에 적용하세요. 위에서 설명한 고정 키 `SHARE_ENCRYPTION_KEY`를 설정하세요. `/api/*`와 `/mcp` 요청은 Worker를 거치게 하고 동일 출처의 쿠키와 헤더를 유지하며 캐시를 우회하세요. 사이트와 에이전트는 배포된 동일한 출처에 연결됩니다. 학습자는 로컬 중계 서비스가 필요하지 않습니다. 정적 호스팅만으로는 이 엔드포인트를 실행할 수 없습니다.

사이트는 `/api/ai/agents/pair`에서 일회용 초대를 발급합니다. 클라이언트는 모두 `/mcp`에 연결합니다. 페어링 토큰으로는 `agent_next`와 `agent_reply`만 호출할 수 있습니다. Worker는 전용 접두사, 저장된 해시, 유효 기간을 확인하며 계정 권한으로 대신 처리하지 않습니다. OAuth는 보호된 리소스와 `mcp:read`, `contexts:read` 범위를 사용합니다. 두 방식 모두 외부 도구 허용 목록에 추가할 필요가 없습니다. 로컬 전용 미리보기는 격리된 페어링 테이블과 임시 키를 만들 수 있습니다. 미리보기를 다시 시작한 뒤에는 새 세션을 여세요. 공개 배포에서는 `LOCAL_AUTH`을 절대 활성화하지 마세요.

`WRITING_MCP_ENDPOINTS`에 글쓰기, 구조 트리, 오늘의 친구 작품, 연습 채점에 사용할 신뢰할 수 있는 HTTPS 주소를 쉼표로 구분해 입력하세요. 경로를 포함한 전체 URL은 **MCP 서버 → 외부 도구** 또는 글쓰기 확장 기능에 입력한 주소와 정확히 일치해야 합니다. 쿼리 매개변수, 프래그먼트, 인증 정보, 포트 번호는 넣지 마세요. 목록이 비어 있으면 외부 도구 연결이 비활성화됩니다. 필요한 경우 사용자가 직접 연결 설정에 Bearer 토큰을 입력합니다. [사용자 설정](../../../docs/writing.md#imported-extensions)

로컬 테스트에서는 `npm run preview -- --var WRITING_MCP_ENDPOINTS:https://tools.example/mcp`의 예시 URL을 신뢰할 수 있는 서비스의 공개 URL로 바꾸세요. 명령줄에 인증 정보를 넘기지 마세요. 프록시는 URL이 정확히 일치해야 요청을 허용하며 리디렉션을 거부합니다. 요청 대상은 공개 주소로 제한하고 동일 출처 CSP를 유지하세요. 프록시는 학습자 기기의 루프백 주소에 접근하거나 로컬 프로그램을 실행할 수 없습니다. stdio 서비스에는 별도로 관리하고 인증을 적용한 Streamable HTTP 브리지가 필요합니다. 범용 셸, 파일 시스템 접근 권한, 개방형 프록시를 노출하지 마세요.

모델과 도구 요청은 동일 출처의 서로 다른 경로를 사용합니다. Worker는 선택한 제공업체의 키로 모델 요청을 인증합니다. 도구의 단기 토큰은 해당 도구에 승인된 서버로만 보내세요. 요청 본문과 인증 헤더를 로그, 캐시, 분석 데이터에 남기지 마세요. 페어링된 작업은 브라우저 쿠키와 탭 그룹을 사용합니다. OAuth 작업에는 사이트 로그인 세션, CSRF 보호, 별도의 클라이언트 권한 부여가 필요합니다. 두 경로의 인증 정보는 분리됩니다. 작업 데이터는 취소, 수신 확인 또는 만료 후 정리 시점까지 암호화되어 저장됩니다.

## 관련 경로 변경 후 검증 {#verification-when-these-paths-change}

격리된 가상 계정으로 `npm run test:sync`과 `npm run test:mcp`을 실행하세요. 승인받은 실제 서비스 검증 결과는 따로 기록하세요. [검증 범위](../../../docs/release-runbook.md#acceptance-boundaries)를 참고하세요.

선택 테스트 `npm run test:mcp -- --check-share-expiry`은 합성 데이터로 만든 공유 항목 하나의 유효 기간을 5분으로 단축합니다. 환경 준비와 나머지 [MCP 및 공유 수명 주기 검사](../../../tests/mcp-worker.mjs)에 필요한 시간도 고려하세요.

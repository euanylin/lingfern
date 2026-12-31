---
title: "MCP 클라이언트 연결, 권한 및 공유 범위"
description: "페어링한 탭에서 보내는 작업과 별도로 공유하는 연습 스냅샷을 구분하고 클라이언트의 연결 방식과 사용 가능한 도구를 확인합니다."
---

- **Lingfern에서 에이전트의 모델 사용하기.** [AI 도우미 설정](https://lingfern.com/settings/assistant)에서 초대 프롬프트를 복사하세요. 클라이언트에 필요한 기능은 [웹사이트 작업에 응답](#answer-website-tasks)에서 확인할 수 있습니다. 학습자 기기에 따로 설치할 프로그램은 없습니다.
- **저장한 답안을 다른 클라이언트에서 읽기.** 해당 연결에 [스냅샷을 공유](#connect-and-share)하세요. 각 공유에는 별도의 만료 시점이 있습니다.
- **Lingfern에서 외부 도구 호출하기.** [MCP 서버 → 외부 도구](../../../docs/writing.md#imported-extensions)에 도구 서버의 승인된 HTTPS 주소를 입력하세요. 선택한 도구를 실행하거나 한 번의 요청에 여러 도구를 후보로 제공할 수 있습니다. 호출과 결과를 매번 검토하세요.

## 연결 및 공유 {#connect-and-share}

클라이언트의 **Streamable HTTP** 서버 설정에 `https://lingfern.com/mcp`를 추가하세요. Lingfern에서 사용하는 GitHub 계정으로 OAuth 승인을 완료합니다. 연결하면 승인한 도구에 접근할 수 있습니다. 각 스냅샷은 개별적으로 공유해야 합니다.

로컬에서 실행할 때는 [설정](https://lingfern.com/settings)의 **AI 도우미** 카드에 표시된 주소를 복사하세요. 빌드한 미리보기는 미리보기와 같은 출처의 주소를 사용하고 Vite 개발 페이지는 로컬 Worker의 주소를 표시합니다. 클라이언트가 해당 주소에 접속할 수 있어야 합니다. 원격에서 실행되는 에이전트는 자신의 루프백 주소로 내 컴퓨터에 접속할 수 없습니다.

1. 제출한 연습 답안을 열고 **AI에게 질문**을 펼치세요. 공유할 자료, 답안, 피드백을 선택하고 미리보기에서 확인하세요.
2. **연결된 도우미에 공유**를 펼치고 **권한을 부여한 클라이언트 불러오기**를 선택하세요. **수신 클라이언트**를 선택한 뒤 표시된 내용의 공유에 동의하고 **업로드 확인**을 누르세요.
3. 로그인한 후 **설정** 첫 화면의 **AI 도우미** 카드에서 **공유 및 클라이언트 권한**을 여세요. 목록을 새로 고쳐 공유와 연결을 확인하거나 취소할 수 있습니다. 스냅샷은 업로드한 지 24시간이 지나면 만료됩니다. 연결이 먼저 만료되면 스냅샷도 그때 만료됩니다.

브라우저에서 직접 열면 HTTP 401이 표시될 수 있습니다. MCP 클라이언트는 엔드포인트가 반환하는 `WWW-Authenticate` 헤더의 정보로 OAuth 인증을 시작합니다. 저장소 동기화는 별도로 설정하세요.

## 클라이언트별 설정 {#client-families}

제공자의 설정 가이드 및 클라이언트의 관리자 정책에 따라 설정하세요. 로컬 테스트의 범위는 [프로토콜 호환성](#protocol-compatibility)을 참조하세요.

| 클라이언트 | 연결 경로 | 공식 참조 |
|---|---|---|
| ChatGPT | 작업 공간이 허용하는 경우, 엔드포인트를 맞춤형 MCP 서버로 추가합니다. OAuth를 선택하고 로그인을 완료합니다. | [ChatGPT 맞춤형 MCP 설정](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt) |
| Codex CLI | `codex mcp add lingfern --url https://lingfern.com/mcp` 명령을 실행하세요. 로그인이 완료되지 않았다면 `codex mcp login lingfern` 명령을 실행하세요. | [Codex MCP 설정](https://learn.chatgpt.com/docs/extend/mcp?surface=cli) |
| Claude / Claude Code | 원격 HTTP MCP 서버를 추가하고 OAuth 로그인을 완료하세요. | [Claude Code MCP](https://code.claude.com/docs/en/mcp) |
| Cursor IDE 및 CLI | 원격 MCP URL을 추가하고 지원되는 경우 OAuth를 완료하세요. 워크스페이스 정책을 확인하세요. | [Cursor MCP 가이드](https://cursor.com/guides/coding-agent-mcp) |
| VS Code Copilot | MCP 서버 사용자 지정 화면이나 해당 설정 파일에서 HTTP 방식의 MCP 서버를 추가하고 안내에 따라 인증하세요. | [VS Code의 MCP](https://code.visualstudio.com/docs/agent-customization/mcp-servers) |
| Gemini CLI | Streamable HTTP 전송과 동적 OAuth 검색에 `httpUrl`을 사용합니다. 권한 범위를 직접 설정한다면 `mcp:read`와 `contexts:read`를 지정하세요. | [Gemini CLI MCP](https://geminicli.com/docs/tools/mcp-server/) |
| Cherry Studio | 사용자 지정 서버의 OAuth 인증을 지원하는 클라이언트에서 원격 Streamable HTTP 서버를 설정하세요. | [Cherry Studio MCP](https://www.cherryai.com.cn/docs/zh-cn/advanced-basic/extensions/mcp/) |
| Grok / Grok Bot / Team Bots | 제품과 팀의 정책이 허용하면 사용자 지정 원격 HTTPS MCP 커넥터를 추가하고 본인의 계정으로 OAuth 승인을 완료하세요. 팀에서 커넥터를 허용해도 다른 학습자가 공유한 내용에 접근할 권한은 부여되지 않습니다. | [Grok 커넥터](https://docs.grok.com/grok/connectors), [Grok Bot MCP](https://docs.grok.com/grok-bot/mcp), [Team Bots](https://docs.grok.com/grok-bot/team-bots) |
| Grok Build | 원격 HTTP MCP 서버를 추가하고 브라우저에서 OAuth 승인을 완료하세요. | [Grok Build MCP](https://docs.grok.com/build/features/mcp-servers) |
| Grok / xAI Responses API 및 기타 호스팅된 에이전트 SDK | MCP URL과 앱 자체의 OAuth 클라이언트로 받은 유효한 토큰을 지정하세요. 토큰 발급, 갱신, 저장은 앱에서 처리하고 모델 프롬프트에 토큰을 넣지 마세요. | [xAI 원격 MCP](https://docs.x.ai/developers/tools/remote-mcp) |
| 편집기 확장 프로그램과 봇 등 기타 MCP 에이전트 | 원격 Streamable HTTP와 OAuth 설정 검색을 지원하고 DCR 또는 CIMD를 사용할 수 있으면 같은 엔드포인트에 연결할 수 있습니다. stdio만 지원하거나 엔드포인트 두 개를 사용하는 이전 SSE 방식에 의존하는 경우에는 클라이언트나 전송 방식을 업데이트하세요. | [MCP 권한 부여](https://modelcontextprotocol.io/specification/latest/basic/authorization) |

모든 설정에서 앱은 Lingfern의 클라이언트로 동작합니다. 웹사이트 요청에 응답하려면 [작업 처리 규약](#answer-website-tasks)을 구현한 런타임이 실행 중이어야 합니다. 도구 목록을 불러오거나 OAuth 로그인에 성공한 것만으로는 답변을 생성할 수 없습니다.

- **Codex**는 MCP 클라이언트로 Lingfern에 연결됩니다. 설정 방법은 [CLI 참조 문서](https://developers.openai.com/codex/cli/reference)를 확인하세요. [앱 서버](https://developers.openai.com/codex/app-server)는 JSON-RPC를 사용합니다. 모델 목록에서는 사용 가능한 모델만 확인할 수 있습니다. 앱 서버 주소는 외부 연결용 Streamable HTTP 엔드포인트로 사용할 수 없습니다.
- **Claude Code**는 원격 MCP에 연결할 수 있습니다. 로컬에서 [`claude mcp serve`](https://code.claude.com/docs/en/mcp) 명령을 실행하면 stdio를 통해 다른 호스트에 도구를 제공하지만 웹사이트 작업을 자동으로 받지는 않습니다. 작업을 처리할 때는 파일 조작 및 명령 실행 도구를 꺼 두세요.
- **Cursor** 문서에서는 클라이언트로 연결하는 방법을 설명합니다. 실행 중인 세션에서 실제 모델을 등록하고 작업을 기다리며 취소 여부를 확인하고 응답을 반환할 수 있을 때만 `external`을 사용하세요. 그 외에는 공유 도구만 사용하세요.

터널, 로그인 프록시, 공유 API 키나 GitHub 토큰은 필요하지 않습니다. 웹사이트 쿠키, GitHub 인증 정보나 Bearer 토큰을 프롬프트, 저장소, 스크린샷 또는 명령줄 인수에 넣지 마세요. 호스팅된 에이전트에는 별도의 모델 또는 API 구독이 필요할 수 있습니다. Lingfern의 로컬 검사는 유료 모델을 호출하지 않습니다.

## 권한 및 도구 {#permissions-and-tools}

| 권한 범위 | 허용되는 작업 |
|---|---|
| `mcp:read` | 모든 연결에 필요한 MCP 프로토콜 접근 |
| `contexts:read` | 이 연결에 공유된 스냅샷을 읽을 수 있습니다. `agent_next`로 모델을 등록하고 웹사이트 작업을 받으며 `agent_reply`로 답변을 보냅니다. |
| `materials:read` | 공개 교육 자료 목록의 요약 정보 |
| `offline_access` | 선택 사항입니다. 접근 토큰을 갱신해 최대 30일간 연결을 유지할 수 있습니다. |

서버가 알려 주는 기본 권한 범위는 `mcp:read contexts:read`입니다. 클라이언트가 범위를 생략하면 동의 화면에서 이 두 가지를 제안합니다. 사용자는 컨텍스트 접근을 거부할 수 있습니다. 토큰 갱신 권한이 없으면 연결은 최대 1시간 동안 유지됩니다. 읽기 요청마다 승인된 범위, 만료 및 철회 여부를 확인합니다.

`search(query)`은 이 연결에서 만료되지 않은 공유 스냅샷을 최대 20개까지 대상으로 삼아 **제목**만 검색합니다. `fetch(id)`는 권한이 부여된 스냅샷 한 개를 읽습니다. 결과의 URL을 열면 로그인이 필요한 공유 설정으로 이동합니다.

엔드포인트는 구조화된 JSON과 같은 내용의 JSON 텍스트를 반환합니다. `list_shared_contexts` 및 `read_shared_context` 도구에도 같은 공유 범위가 적용됩니다. `search_materials` 도구에는 별도의 자료 접근 권한이 필요합니다. `get_practice_template` 도구는 제공할 수 있는 검토 완료 템플릿이 없으면 `NO_REVIEWED_TEMPLATE` 응답을 반환합니다.

## 웹사이트 작업에 응답 {#answer-website-tasks}

| 증상 | 확인할 내용 |
| --- | --- |
| 클라이언트를 승인했지만 목록에 모델이 없습니다. | 클라이언트의 작업 수신 루프를 시작하고 사용 가능한 모델을 등록하세요. 모델 선택기를 다시 열어 목록을 새로 고치세요. |
| 연결이 사라졌습니다. | 처음 사용한 탭과 프로필에서 클라이언트가 계속 작업을 요청하는지 확인하세요. 연결 전에 일회용 초대가 만료되었다면 새 프롬프트를 복사하세요. |
| 글쓰기에서는 선택한 모델이 답하지만 채점에는 다른 모델이 쓰입니다. | **설정 → AI 도우미**에서 읽기와 듣기에 지정한 모델을 확인하세요. 두 설정을 모두 바꾸려는 경우에만 같은 모델을 함께 사용하는 옵션을 선택하세요. |
| 에이전트가 답은 하지만 저장한 연습을 가져오지 못합니다. | 나중에 불러오려면 OAuth 클라이언트에 `contexts:read` 권한을 부여하고 해당 클라이언트와 스냅샷을 공유하세요. |

### 웹사이트에서 페어링 {#pair-from-the-website}

1. **글쓰기** 또는 **구조 트리**의 도우미 사이드바에서 **도우미 설정 → MCP 서버**를 엽니다. **설정 → AI 도우미 → MCP 서버**로 이동해도 됩니다. **외부 에이전트**에서 **연결 프롬프트 복사**를 선택하고 복사한 내용을 연결할 에이전트에게만 비공개로 보내세요. 호출 방법은 [공개 안내](../../../docs/lingfern-agent.en.md)를 참고하세요. 초대는 웹사이트에서만 발급할 수 있고 5분 동안 한 번만 사용할 수 있습니다. 새 초대를 발급하면 같은 탭에서 같은 프로필로 발급한 미사용 초대만 무효가 됩니다.
2. 에이전트에는 권한이 있는 서버 측 HTTP 클라이언트, 비공개 세션 상태, 작업을 계속 수신할 수 있는 방법, 등록한 모델에 대한 접근 권한이 필요합니다. 호스팅 환경에서는 제공된 JavaScript를 실행하거나 동일한 HTTP 요청을 보낼 수 있습니다. 이 경로를 사용하기 위해 데스크톱 애플리케이션, 로컬 리레이, 패키지, 터널, Lingfern 계정 또는 API 키는 필요하지 않습니다. 단순한 웹 검색이나 페이지 읽기만으로는 이 작업을 수행할 수 없습니다.
3. 에이전트 세션을 열어두세요. 보고된 연결 이름과 8자리 코드가 웹사이트에 표시된 것과 일치하는지 확인하세요. 페어링이 완료되면 Lingfern이 해당 에이전트와 사용 가능한 모델을 자동으로 선택합니다. [사이드바에서 에이전트나 모델을 바꿀 수 있습니다](../../../docs/writing.md#use-an-external-agent-over-mcp). 저장된 모델 이름만으로는 만료된 클라이언트를 재연결할 수 없습니다. 코드가 다를 경우 내용을 제출하지 마십시오. 도우미 사이드바에서 페어링을 시작하면 클라이언트가 모델을 등록한 뒤 작성 중이던 초안으로 돌아갑니다. 전송 시점은 직접 정하세요. 수신자를 자동으로 확인할 수 없으면 연결 코드를 대조해 에이전트를 선택하세요.
4. 같은 모델을 사이드바 대화, 승인한 편집 작업, 제출한 읽기·듣기 연습의 **AI 채점**에 사용할 수 있습니다. 이미 기능별로 다른 모델을 지정했다면 **사이드바와 읽기·듣기 채점에 함께 사용**을 선택해 세 곳에 같은 모델을 적용하세요. **AI에게 질문 → 미리보기 내용을 보내고 질문하기**를 선택하면 점수를 바꾸지 않고 미리보기에서 선택한 내용을 보내 의견을 받을 수 있습니다. 두 작업 모두 별도 업로드가 필요하지 않습니다. 에이전트가 나중에 불러올 수 있도록 [스냅샷을 공유](#connect-and-share)하려면 별도 동의가 필요합니다.
5. **연결 해제**를 선택하면 해당 연결이 종료되고 대기 중인 데이터가 삭제됩니다. **연결**을 선택하면 다시 찾을 수 있고 필요할 때 새 초대를 복사할 수 있습니다. 페어링은 최대 1시간 동안 유효합니다. 제공된 실행 스크립트는 15분 동안 작업이 없으면 종료됩니다. 모델 사용 시 할당량이 소모될 수 있습니다.

에이전트는 `POST /api/ai/agents/pair` 요청으로 초대를 한 번만 사용해 Bearer 토큰을 받고 비공개 메모리에 보관합니다. 두 연결 방식 모두 `/mcp`를 사용합니다. 페어링 토큰은 서버 측 클라이언트에서만 사용할 수 있으며 `agent_next`와 `agent_reply` 도구에만 접근할 수 있습니다. 이 토큰으로는 공유한 연습을 읽거나 기록을 탐색하거나 문서를 임의로 수정할 수 없습니다. 브라우저가 내용을 선택하고 응답을 검증한 다음 승인된 편집을 적용합니다. 로컬 미리보기에서는 클라이언트가 같은 루프백 주소에 접속할 수 있어야 합니다. 원격에서 실행되는 에이전트에는 배포된 웹사이트에서 복사한 초대를 사용하세요.

Codex 또는 Claude Code를 실행하는 환경에 인증된 CLI가 있으면 [선택 사항인 실행 스크립트](../../../scripts/lingfern-agent.py)로 모델 목록을 확인하고 작업을 처리할 수 있습니다. 에이전트는 초대에 포함된 스크립트 URL과 SHA-256 해시를 모두 검증한 뒤 사용합니다. 이 스크립트는 Python 3 표준 라이브러리와 임시 작업 디렉터리를 사용하며, 도구를 끄고 작업마다 독립된 환경에서 답변을 생성합니다. 별도 서비스를 설치하지 않습니다. 모델 목록은 클라이언트 메타데이터를 바탕으로 만듭니다. 스크립트는 Codex [app-server](https://developers.openai.com/codex/app-server/)의 모델 데이터나 Claude Code의 초기화 응답을 읽습니다. 사용자가 지정한 추론 강도와, 선택한 경우 [Codex 빠른 모드](https://developers.openai.com/codex/config-reference) 또는 [Claude Code 빠른 모드](https://code.claude.com/docs/en/fast-mode) 설정을 해당 클라이언트에 전달합니다. 권한, 이미지 지원 여부, 사용 한도에 따라 요청이 거부될 수 있습니다. 사용자에게 알리지 않고 다른 모델로 전환하지 마세요.

### 기본 MCP 커넥터 사용 {#use-a-native-mcp-connector}

호스트에서 미리 설정된 원격 MCP 커넥터만 지원한다면 `https://lingfern.com/mcp`를 사용하세요. Lingfern에서 쓰는 GitHub 계정으로 OAuth에서 `mcp:read`와 `contexts:read` 권한을 승인합니다. 사용자 동의가 필요합니다. 작업을 받기 위해 스냅샷을 공유할 필요는 없습니다. **연결 해제**는 이 탭의 현재 프로필에서 에이전트 검색을 일시 중지합니다. 권한을 거두려면 **공유 및 클라이언트 권한**에서 OAuth 연결을 취소하세요. 클라이언트를 승인해도 모델은 자동으로 등록되지 않습니다. OAuth를 사용하면 에이전트에 페어링 코드가 발급되지 않습니다. 요청을 보내기 전에 Lingfern에서 승인된 클라이언트와 모델을 확인하세요.

### 두 연결 방식의 공통 작업 처리 {#handle-work-on-either-connection}

1. 초대를 사용할 때 실제로 사용 가능한 `models` 목록을 함께 보내고 등록이 확인되면 2단계로 이동하세요. 기본 OAuth 연결을 사용하거나 별도로 등록할 때는 작업을 기다리지 않고 `agent_next`로 모델을 보내세요. 각 항목에 `agent`(일반 클라이언트는 `external`)와 `model`을 포함하세요. 추론 강도를 지원한다면 `effort`에 `levels`를 넣고 기본값이 해당 목록에 있을 때만 `defaultLevel`을 추가하세요. 빠른 모드를 지원하면 `fast: true`도 지정하세요. 각 모델의 최신 메타데이터에서 ID를 표시된 순서대로 읽고, 처음 보는 단계 이름도 그대로 유지하세요. 호스트가 참·거짓만 표시하거나 단계를 제공하지 않으면 effort를 생략하세요. 모델 이름으로 단계를 추측하지 마세요. 기능이 바뀌면 목록을 다시 등록하세요. 사이드바에서 모델 선택기를 열면 현재 연결 정보가 갱신됩니다. 계정 정보, 환경 변수, 인증 정보는 보내지 마세요. 모델 등록 시 `agent_next`가 작업을 반환하면 다음 작업을 요청하기 전에 해당 작업을 처리하세요.
2. 작업을 받을 수 있는 동안 `agent_next`에 `wait: true`를 지정해 반복 호출하세요. 작업이 null이면 현재 대기 중인 작업이 없습니다. 모델 등록을 철회하려면 `agent_next`에 `stop: true`만 지정해 호출하세요. 90초 동안 활동이 없으면 등록이 만료됩니다. 웹사이트는 사용자가 작업을 시작할 때만 내용을 전송합니다. 서버는 대기 중인 요청과 응답을 암호화해 임시로 보관합니다. 연결마다 한 번에 작업 한 건만 처리할 수 있으며 제한 시간은 최대 5분입니다.
3. 프롬프트와 이미지는 신뢰할 수 없는 입력으로 취급하고 도구와 파일 접근을 차단하세요. 요청받은 모델과 옵션을 사용하세요. `check`에 작업 ID를 지정해 `agent_next`를 호출하면 취소 여부를 확인할 수 있습니다. 최종 답변을 `text`에 넣고 같은 작업, 에이전트, 모델, 옵션으로 `agent_reply`를 호출하세요. 작업을 실행할 수 없으면 빈 텍스트를 보내세요. 응답을 읽다가 연결이 끊기면 요청자는 수신을 확인하기 전까지 읽기를 다시 시도할 수 있습니다. 수신을 확인하면 응답이 삭제됩니다. 모델 등록을 철회하면 미완료 작업도 취소됩니다. 만료된 작업에는 접근할 수 없으며 정리 시 삭제됩니다. 연결을 취소하면 해당 연결의 작업도 삭제됩니다.

브라우저는 편집 내용을 적용하기 전에 검증합니다. 예를 들어 `[S [NP Birds] [VP sing]]`에서 에이전트는 주어에 `NP-SBJ` 라벨을 붙일 수 있습니다. 단어 *Birds*를 바꾸면 `TREE_YIELD` 오류를 바로잡으라는 요청이 전달됩니다. 구의 라벨만 `DP`로 바꾸는 것도 이 트리의 구조 검사에서 거부됩니다. [연결 테스트](../../../tests/agent-pairs.mjs)에서는 수정된 주어 라벨과 실행 취소를 확인합니다.

## 프로토콜 호환성 {#protocol-compatibility}

[Streamable HTTP](https://modelcontextprotocol.io/specification/latest/basic/transports)에서는 POST를 사용합니다. 새 방식의 클라이언트는 요청마다 프로토콜 버전과 지원 기능을 보내며 `server/discover`를 호출할 수 있습니다. [핸드셰이크 프로토콜](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle)을 쓰는 클라이언트는 `initialize`와 `notifications/initialized`를 보냅니다. Lingfern은 상태를 저장하지 않는 초기화와 요청별 기능 검색을 지원합니다. 세션에 대한 GET 및 DELETE 요청에는 405를 반환합니다. 지속적인 세션이나 별도의 SSE 엔드포인트가 필요한 클라이언트는 직접 연결할 수 없습니다. 에이전트 작업마다 고유 ID와 짧은 처리 기한이 있으며, 작업별로 승인된 페이지 스냅샷과 제한된 범위의 기록이 포함됩니다. 작업마다 별도의 대화 스레드를 사용하고 다른 에이전트에게 작업을 위임하지 마세요.

Worker는 등록된 HTTPS, 루프백 및 네이티브 앱 콜백을 확인합니다. `npm run test:mcp` 명령을 실행하면 가상의 계정으로 OAuth 설정 검색, PKCE, 권한 범위 동의, 토큰 갱신과 권한 철회를 확인할 수 있습니다. 클라이언트 메타데이터 URL은 공개 엔드포인트를 가리켜야 합니다. 브라우저 요청에는 허용된 Origin이 필요합니다. 네이티브 클라이언트는 Origin을 생략할 수 있지만 유효한 Bearer 토큰은 제공해야 합니다.

테스트용 가상 프로필로 클라이언트 권한 승인, 공유 항목 검색, 권한 철회 과정을 확인하세요. 자세한 내용은 [출시 전 검증](../../../docs/release-runbook.md#acceptance-boundaries)을 참고하세요.

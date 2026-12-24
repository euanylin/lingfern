---
title: "MCP 클라이언트 연결, 권한 및 공유 범위"
description: "페어링한 탭에서 보내는 작업과 별도로 공유하는 연습 스냅샷을 구분하고 클라이언트의 연결 방식과 사용 가능한 도구를 확인합니다."
---

- **Lingfern에서 에이전트의 모델을 사용합니다.** [AI 어시스턴트 설정](https://lingfern.com/settings/assistant)에서 초대장을 복사합니다. 학습자 장치에 설치가 필요하지 않으며, 클라이언트 요구사항에 따라 [웹사이트 작업 응답](#answer-website-tasks)을 따릅니다.
- **저장한 답안을 다른 클라이언트에서 읽기.** 해당 연결에 [스냅샷을 공유](#connect-and-share)하세요. 각 공유에는 별도의 만료 시점이 있습니다.
- **Lingfern에서 외부 도구를 호출합니다.** [MCP 서버 → 외부 도구](../../../docs/writing.md#imported-extensions)에 도구 서버의 승인된 HTTPS 주소를 입력합니다. 선택한 도구를 실행하거나 한 요청에 여러 도구를 제공할 수 있습니다. 각 호출과 결과는 검토가 필요합니다.

## 연결 및 공유 {#connect-and-share}

`https://lingfern.com/mcp`을 클라이언트의 **스트리밍 HTTP** 서버 설정에 추가합니다. Lingfern에서 사용하는 GitHub 아이디로 OAuth를 완료합니다. 연결 동의는 승인된 도구에 대한 접근을 제공합니다. 각 스토리보드는 별도의 공유를 요구합니다.

로컬 개발 시 [설정](https://lingfern.com/settings)에서 **AI 도우미** 카드에 표시된 주소를 복사합니다. 빌드된 미리보기는 자체 원산지를 사용합니다. Vite 개발 페이지는 로컬 워커를 가리킵니다. 클라이언트는 그 주소에 접근할 수 있어야 합니다. 호스팅된 애그런트는 자체 루프백 인터페이스를 통해 컴퓨터에 접근할 수 없습니다.

1. 완료된 연습 응답을 열고 **AI에게 질문**을 확장합니다. 포함할 자료, 답변 및 피드백을 선택하고 미리 확인합니다.
2. **연결된 도우미에 공유**를 확장한 후, **권한을 부여한 클라이언트 불러오기**를 선택합니다. 그 다음, **수신 클라이언트**를 선택하고, 표시된 내용을 확인한 후 **업로드 확인**을 선택합니다.
3. 로그인 상태에서 주요 **설정** 페이지의 **AI 도우미** 카드에서 **공유 및 클라이언트 권한**을 열고, 공유나 연결 목록을 새로고이기 위해 새로고이세요. 스크린샷은 업로드 후 24 시간 또는 연결 만료 시점 중 먼저 발생하는 시점에 만료됩니다.

직접 브라우저에서 방문할 경우 HTTP 401이 나타날 수 있습니다. MCP 클라이언트는 엔드포인트의 `WWW-Authenticate` 발견 도전을 통해 OAuth를 시작합니다. 저장소 동기화는 별도로 구성해야 합니다.

## 클라이언트별 설정 {#client-families}

제공자의 설정 가이드 및 클라이언트의 관리자 정책에 따라 설정하세요. 로컬 테스트의 범위는 [프로토콜 호환성](#protocol-compatibility)을 참조하세요.

| 클라이언트 | 연결 경로 | 공식 참조 |
|---|---|---|
| ChatGPT | 작업 공간이 허용하는 경우, 엔드포인트를 맞춤형 MCP 서버로 추가합니다. OAuth를 선택하고 로그인을 완료합니다. | [ChatGPT 맞춤형 MCP 설정](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt) |
| Codex CLI | `codex mcp add lingfern --url https://lingfern.com/mcp`을 실행하세요. 로그인 중인 경우 아직 완료되지 않았다면 `codex mcp login lingfern`을 실행하세요. | [코덱 MCP 설정](https://learn.chatgpt.com/docs/extend/mcp?surface=cli) |
| Claude / Claude Code | 격리된 HTTP MCP 서버를 추가하고 OAuth 로그인을 완료합니다. | [Claude Code MCP](https://code.claude.com/docs/en/mcp) |
| Cursor IDE 및 CLI | 원격 MCP URL을 추가하고 지원되는 경우 OAuth를 완료하세요. 워크스페이스 정책을 확인하세요. | [Cursor MCP 가이드](https://cursor.com/guides/coding-agent-mcp) |
| VS Code Copilot | MCP 서버를 MCP 서버 설정 화면 또는 관련 구성 파일을 통해 추가하고, 요청 시 인증을 수행합니다. | [VS Code MCP](https://code.visualstudio.com/docs/agent-customization/mcp-servers) |
| Gemini CLI | 스트리밍 가능한 HTTP 및 동적 OAuth 탐색을 위해 `httpUrl`을 사용합니다. 범위를 명시적으로 구성할 경우 `mcp:read`과 `contexts:read`을 사용합니다. | [Gemini CLI MCP](https://geminicli.com/docs/tools/mcp-server/) |
| Cherry Studio | OAuth를 지원하는 커스텀 서버에 대해 원격 Streamable HTTP 서버를 구성합니다. | [Cherry Studio MCP](https://www.cherryai.com.cn/docs/zh-cn/advanced-basic/extensions/mcp/) |
| Grok / Grok Bot / Team Bots | 적절한 제품 및 팀 정책이 허용하는 경우, 원격 HTTPS MCP 커넥터를 추가합니다. 자체 계정에 대한 OAuth를 완료합니다. 팀의 커넥터 정책은 다른 학습자의 공유 자료에 접근을 허용하지 않습니다. | [Grok 커넥터](https://docs.grok.com/grok/connectors), [Grok Bot MCP](https://docs.grok.com/grok-bot/mcp), [팀 보트](https://docs.grok.com/grok-bot/team-bots) |
| Grok Build | 격리된 HTTP MCP 서버를 추가하고 브라우저 OAuth 흐름을 완료합니다. | [Grok Build MCP](https://docs.grok.com/build/features/mcp-servers) |
| Grok / xAI 응답 API 및 기타 호스팅된 에이전트 SDKs | MCP URL을 제공하고 애플리케이션 자체의 OAuth 클라이언트에서 획득한 현재 토큰을 제공합니다. 모델 프롬프트 외부에서 토큰의 획득, 갱신 및 저장을 애플리케이션 내에서 처리합니다. | [xAI 원격 MCP](https://docs.x.ai/developers/tools/remote-mcp) |
| 다른 MCP 에이전트, 포함하여 편집 확장기와 봇들 | 클라이언트가 원격 Streamable HTTP 및 OAuth 발견/DCR 또는 CIMD를 지원할 경우 동일한 엔드포인트를 사용합니다. stdio만 또는 폐지된 두 엔드포인트 SSE 클라이언트는 지원되는 클라이언트/트랜스포트 업그레이드가 필요합니다. | [MCP 인증](https://modelcontextprotocol.io/specification/latest/basic/authorization) |

각 설정에서 애플리케이션은 Lingfern의 클라이언트입니다. 웹사이트 요청에 응답할 수 있는 것은 [작업 계약](#answer-website-tasks)을 구현한 활성 러닝만입니다. 보통의 도구 목록 조회나 성공적인 OAuth 로그인은 생성 기능을 제공하지 않습니다.

- **Codex**는 원격 엔드포인트를 소비할 수 있습니다. [CLI 참조](https://developers.openai.com/codex/cli/reference)는 독립된 MCP 서버 제거를 기록하고 있습니다. [앱 서버](https://developers.openai.com/codex/app-server)는 자체 JSON-RPC 프로토콜을 사용합니다. 모델 목록은 탐색용으로만 사용할 수 있으며, 외부 Streamable HTTP URL로 기능하지 않습니다.
- **Claude Code**는 원격 MCP를 소비할 수 있습니다. 로컬 [`claude mcp serve`](https://code.claude.com/docs/en/mcp)은 stdio를 통해 다른 호스트에 도구를 노출합니다. 자동으로 웹사이트 작업을 수락하지 않습니다. 작업을 제공할 때는 파일 및 명령 도구를 비활성화해야 합니다.
- **Cursor**는 클라이언트 연결을 기록합니다. 실제 모델을 등록할 수 있는 실행 세션에서만 `external`을 사용하고, 작업을 기다리고 취소 확인 및 응답을 반환할 수 있는 경우에만 사용합니다. 그 외에는 공유 도구만 사용합니다.

터널이 필요하지 않고, 로그인 프록시나 공유 API 키나 GitHub 토큰도 필요 없습니다. 웹사이트 쿠키, 상위 GitHub 자격 증명, 또는 베어러 토큰을 프롬프트, 저장소, 스크린샷, 또는 명령어 인수에 포함시키지 마십시오. 호스팅된 애그런트는 자체 모델/API 구독을 요구할 수 있으며, Lingfern의 로컬 검사에서는 결제 제공자 호출이 이루어지지 않습니다.

## 권한 및 도구 {#permissions-and-tools}

| 범위 | 접속 |
|---|---|
| `mcp:read` | MCP 프로토콜 접근, 모든 연결에 필요 |
| `contexts:read` | 이 연결과 공유된 스냅샷을 읽고, `agent_next` 및 `agent_reply`을 통해 모델 탐색 및 웹사이트 작업을 처리합니다. |
| `materials:read` | 공개 수업 캠퍼스 요약 |
| `offline_access` | 옵션으로 액세스를 새로고, 연결 기간은 최대 30일까지 가능합니다 |

발견은 `mcp:read contexts:read`을 제안한다. 클라이언트가 범위를 누락할 경우, 동의는 두 가지 범위를 제공한다. 사용자는 맥락 접근을 거부할 수 있다. 연결은 새로고침 없이 최대 1시간 동안 유지된다. 각 읽기 요청은 승인된 범위, 만료 기간 및 취소 여부를 확인한다.

`search(query)`은 이 연결에서 만료되지 않은 공유 스냅샷을 최대 20개까지 대상으로 삼아 **제목**만 검색합니다. `fetch(id)`는 권한이 부여된 스냅샷 한 개를 읽습니다. 결과의 URL을 열면 로그인이 필요한 공유 설정으로 이동합니다.

엔드포인트는 구조화된 JSON 및 일치하는 JSON 텍스트를 반환합니다. `list_shared_contexts`과 `read_shared_context`은 동일한 공유 경계를 사용합니다. `search_materials`은 별도의 자료 범위를 사용합니다. `get_practice_template`은 검토된 템플릿이 없을 경우 `NO_REVIEWED_TEMPLATE`을 반환합니다.

## 웹사이트 작업에 응답 {#answer-website-tasks}

| 당신이 보는 것 | 확인할 점 |
| --- | --- |
| 클라이언트는 허용되었지만 피커는 모델이 없습니다 | 클라이언트의 작업 루프를 시작하고 사용 가능한 모델을 등록합니다. 모델 선택기를 다시 열어 탐색을 갱신합니다. |
| 연결이 끊겼습니다 | 원본 탭 및 프로필을 사용하고, 클라이언트가 여전히 폴링하고 있는지 확인합니다. 쌍을 만들기 전에 한 번 사용 티켓이 만료된 경우 새 프롬프트를 복사합니다. |
| 글쓰기에서 모델 답은 있지만 평가 기능은 별도로 제공됩니다 | **설정 → AI 도우미**에서 읽기 및 듣기 과제를 확인합니다. 둘 다 대체하고자 할 경우 공유 모델 액션을 사용합니다. |
| 애그넷이 응답을 하지만 저장된 연습을 가져오지 못합니다 | 후에 다시 검색할 경우, `contexts:read`과 같은 OAuth 클라이언트를 허가하고, 해당 클라이언트와 스냅샷을 공유해야 합니다. |

### 웹사이트에서 페어링 {#pair-from-the-website}

1. 글쓰기 또는 트리 사이드바에서 **도우미 설정 → MCP 서버**를 클릭하거나, **설정 → AI 도우미 → MCP 서버**로 이동합니다. **외부 에이전트**에서 **연결 프롬프트 복사**을 선택하고 복사한 텍스트를 지정된 에이전트에게 개인적으로 전송합니다. [공개 지침](../../../docs/lingfern-agent.en.md)에는 호출 방법이 설명되어 있습니다. 웹사이트만 초대장을 생성합니다. 초대장은 5분 후에 만료되며, 한 번만 사용되며, 복사할 경우 다시 생성됩니다.
2. 에이전트에는 권한이 있는 서버 측 HTTP 클라이언트, 비공개 세션 상태, 작업을 계속 수신할 수 있는 방법, 등록한 모델에 대한 접근 권한이 필요합니다. 호스팅 환경에서는 제공된 JavaScript를 실행하거나 동일한 HTTP 요청을 보낼 수 있습니다. 이 경로를 사용하기 위해 데스크톱 애플리케이션, 로컬 리레이, 패키지, 터널, Lingfern 계정 또는 API 키는 필요하지 않습니다. 단순한 웹 검색이나 페이지 읽기만으로는 이 작업을 수행할 수 없습니다.
3. 아이전트 세션을 열어두세요. 보고된 연결 이름과 8자리 코드가 웹사이트에 표시된 것과 일치하는지 확인하세요. 페어링이 완료되면 Lingfern이 해당 에이전트와 사용 가능한 모델을 자동으로 선택합니다. [사이드바에서 에이전트나 모델을 바꿀 수 있습니다](../../../docs/writing.md#use-an-external-agent-over-mcp). 저장된 모델 이름만으로는 만료된 클라이언트를 재연결할 수 없습니다. 코드가 다를 경우 내용을 제출하지 마십시오. 도우미 사이드바에서 페어링을 시작하면 클라이언트가 모델을 등록한 뒤 작성 중이던 초안으로 돌아갑니다. 전송 시점은 직접 정하세요. 수신자를 자동으로 확인할 수 없으면 연결 코드를 대조해 에이전트를 선택하세요.
4. 읽기 및 듣기 연습 제출 시, 사이드바 채팅, 승인된 수정, **AI 채점**에 동일한 모델을 사용합니다. 일부 기능이 이미 자체 모델을 가지고 있다면 **사이드바와 읽기·듣기 채점에 함께 사용**을 선택하여 이 세 가지 기능에 해당 모델을 적용합니다. **AI에게 질문 → 미리보기 내용을 보내고 질문하기**는 댓글의 선택된 미리보기를 전송하면서 점수를 변경하지 않습니다. 이 두 작업은 별도의 업로드 없이 이루어집니다. [스냅샷 공유](#connect-and-share)는 이후 에이전트가 가져오기 위해 별도의 동의가 필요합니다.
5. **연결 해제**는 그 쌍을 종료하고 대기 중인 데이터를 삭제합니다. 필요할 경우 새로 발견하고 초대장을 복사하려면 **연결**을 선택합니다. 쌍은 최대 1시간 후에 만료됩니다. 제공된 러너는 15분 이상 비활성 상태가 되면 종료됩니다. 모델 사용은 할당량을 소비할 수 있습니다.

에이전트는 `POST /api/ai/agents/pair`으로 초대를 한 번만 교환하고 반환된 Bearer 토큰을 비공개 메모리에 보관합니다. 두 방법 모두 `/mcp`을 사용합니다. 페어링 자격 증명으로는 `agent_next`와 `agent_reply` 두 도구만 사용할 수 있습니다. 이 권한으로는 공유된 연습 답안을 읽거나 기록을 탐색하거나 독자적으로 문서를 수정할 수 없습니다. 브라우저는 콘텐츠를 선택하고 응답을 검증하며 허용된 수정을 적용합니다. 쌍 기반 인증은 서버 사이드 클라이언트에서만 수락됩니다. 루프백 미리보기에서는 클라이언트가 동일한 루프백 호스트에 도달할 수 있어야 합니다. 호스팅된 애그런트는 배포된 웹사이트에서 복사한 초대장을 사용해야 합니다.

Codex 또는 Claude Code 환경에 인증된 CLI가 있으면 [선택 사항인 실행 스크립트](../../../scripts/lingfern-agent.py)로 모델 목록을 확인하고 작업을 처리할 수 있습니다. 에이전트는 초대에 포함된 스크립트 URL과 SHA-256 해시를 모두 검증한 뒤 사용합니다. 실행 스크립트는 Python 3과 표준 라이브러리를 사용하며, 임시 작업 디렉터리를 사용하고 도구를 비활성화하고 작업마다 분리된 생성을 수행합니다. 서비스를 설치하지 않습니다. 모델 카탈로그는 클라이언트 메타데이터를 반영합니다. 실행 스크립트는 Codex [앱-서버](https://developers.openai.com/codex/app-server/) 모델 데이터 또는 Claude Code 초기화 응답을 읽습니다. 명시적인 제어를 위해 요청된 작업을 전달하며, 선택된 경우 [Codex 빠른 모드](https://developers.openai.com/codex/config-reference) 또는 [Claude Code 빠른 모드](https://code.claude.com/docs/en/fast-mode)도 해당 클라이언트에 전달합니다. 권한, 이미지 지원 여부, 사용 한도에 따라 요청이 거부될 수 있습니다. 다른 모델로 자동으로 전환하지 마십시오.

### 기본 MCP 커넥터 사용 {#use-a-native-mcp-connector}

호스트가 사전 설정된 원격 MCP 커넥터만 지원할 경우, `https://lingfern.com/mcp`과 OAuth를 함께 사용하고, Lingfern에서 사용하는 동일한 GitHub ID 및 `mcp:read`과 `contexts:read`를 제공합니다. 동의가 필요합니다. 공유 샷을 필요로 하지 않습니다. **연결 해제**은 이 탭에서 이 프로필의 탐지를 일시 중단합니다. **공유 및 클라이언트 권한**에서 OAuth 연결을 취소하여 그 권한을 해지합니다. 클라이언트를 인증하는 것은 모델을 등록하지 않습니다.

### 두 연결 방식의 공통 작업 처리 {#handle-work-on-either-connection}

1. 초대를 사용할 때 실제로 사용 가능한 `models`를 함께 보내고 등록이 확인되면 2단계로 이동하세요. 기본 OAuth를 사용하거나 별도로 등록할 때는 작업을 기다리지 않고 `agent_next`로 모델을 보내세요. 각 항목은 `agent` (일반 클라이언트에는 `external`을 사용), `model` 및 선택적으로 `effort`과 `levels` 및 `defaultLevel`을 포함하며, 지원되는 경우 `fast: true`도 포함됩니다. 각 모델의 현재 메타데이터에서 정렬된 ID를 읽어옵니다. 알려지지 않은 레벨 이름은 보고된 그대로 유지합니다. 호스트가 레벨을 Boolean 또는 없이만 보고할 경우 노력은 제외합니다. 모델 이름에서 레벨을 도출하지 않습니다. 해당 모델에 명시적으로 기본값이 지정되어 있을 경우에만 기본값을 포함합니다. 기능이 변경될 경우 새 카탈로그를 등록합니다. 사이드바는 선택기 열릴 때 활성 연결을 새로고입니다. 계정 정보, 환경 변수 또는 인증 정보를 전송하지 않습니다.
2. `agent_next`를 `wait: true`이 가능할 때 반복. 작업이 null이면 작업이 없습니다. `agent_next`를 `stop: true`과 함께 사용하여 목록을 철회합니다. 목록은 활동이 없으면 90초 후 만료됩니다. 사이트는 사용자가 작업을 시작할 때만 콘텐츠를 전송합니다. 서버는 대기 중인 요청과 응답을 임시 저장소에서 암호화한다. 하나의 연결당 활성화된 작업은 최대 5분까지 가능하다.
3. 프롬프트와 이미지를 신뢰하지 않는 입력으로 간주합니다. 도구 및 파일 접근을 비활성화합니다. 요청한 모델과 옵션을 사용합니다. 작업 ID에 `check`을 설정하여 취소 감지용으로 `agent_next`을 호출합니다. 최종 `text`을 포함하여 동일한 작업, 에이전트, 모델 및 옵션을 사용해 `agent_reply`을 호출합니다. 작업을 실행할 수 없을 경우 빈 텍스트를 전송합니다. 송신자는 읽기 실패 후 확인을 받을 때까지 재시도할 수 있습니다. 응답을 확인하면 해당 응답이 제거됩니다. 목록을 철회하면 진행 중인 작업도 취소됩니다. 만료된 작업은 접근 불가능하며 정리 과정에서 제거됩니다. 연결을 취소하면 그 연결의 작업도 삭제됩니다.

브라우저는 수정을 적용하기 전에 그 수정들을 검증합니다. 예를 들어 `[S [NP Birds] [VP sing]]`에서 에이전트는 주어 `NP-SBJ`을 라벨링할 수 있습니다. 단어 *Birds*를 변경하면 `TREE_YIELD` 복구 요청이 발생합니다. 표현 `DP`을 다시 라벨링하는 것만으로도 이 트리의 구조 검증을 통과하지 못합니다. [Pairing test](../../../tests/agent-pairs.mjs)는 수정된 주어 레이블과 롤백을 확인합니다.

## 프로토콜 호환성 {#protocol-compatibility}

[스트리밍 가능한 HTTP](https://modelcontextprotocol.io/specification/latest/basic/transports)에 대해 POST를 사용합니다. 현대 클라이언트는 각 요청마다 버전과 기능을 전송하며 `server/discover`을 호출할 수 있습니다. [핸드셰이크 프로토콜](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle)을 사용하는 클라이언트는 `initialize`과 `notifications/initialized`을 전송합니다. Lingfern은 상태 없이 초기화 및 요청 기반 탐색을 지원합니다. GET 및 DELETE 요청의 경우, 반환된 값은 405입니다. 지속적인 세션이 필요하거나 별도의 SSE 엔드포인트가 필요한 클라이언트는 직접 연결할 수 없습니다. 에이전트 작업마다 고유한 ID와 짧은 처리 시간이 있습니다. 각 작업에는 자체적인 권한이 부여된 페이지 스냅샷과 제한된 기록이 포함됩니다. 작업을 여러 번 수행하거나 작업을 재귀적으로 위임하지 말고, 하나의 에이전트 스레드를 여러 작업에 재사용하지 말 것.

워커는 등록된 HTTPS, 루프백, 네이티브 콜백을 확인합니다. OAuth 탐색, PKCE, 범위 동의, 리프레시 및 취소는 `npm run test:mcp`을 사용하여 합성된 식별자로 수행할 수 있습니다. 클라이언트 메타데이터 URL은 공개 엔드포인트로 해야 합니다. 브라우저 요청은 허용된 Origin을 요구합니다. 네이티브 클라이언트는 Origin을 생략할 수 있으며, 유효한 베어러 토큰을 제공해야 합니다.

클라이언트의 동의를 확인하고, 합성 프로필을 통해 발견 및 취소 흐름을 공유합니다. [릴리스 수용](../../../docs/release-runbook.md#acceptance-boundaries)

---
title: "Lingfern 로컬 개발 및 빌드 점검"
description: "개발 환경에서 미리 보기를 실행하고 빌드한 사이트를 검증하며 화면 로딩과 문서 변환 문제를 진단하는 방법을 설명합니다."
---

## 로컬 미리보기 {#local-preview}

[설치 안내](../../../README.md#readme-development)에 따라 사이트를 빌드한 뒤 [오늘 미리보기](http://127.0.0.1:8787/today)를 여세요. [`.nvmrc`](../../../.nvmrc)에 지정된 Node.js 버전으로 저장소 루트에서 명령을 실행하세요. 테스트에는 가상 프로필을 사용하세요.

변경 사항을 바로 확인하려면 두 번째 터미널에서 `npm run dev`를 실행하세요. Vite는 API, MCP, OAuth 요청을 `127.0.0.1:8787`의 Worker로 전달합니다. 로컬 프로필은 포트별로 저장됩니다. GitHub 로그인을 설정했다면 로그인 후 8787 포트로 돌아옵니다.

AI 요청이나 에이전트 페어링을 테스트하려면 `127.0.0.1`의 8787 또는 5173 포트에서 앱을 여세요. Playwright를 실행할 때는 테스트 서버가 5173을 사용하므로 `npm run dev -- --port 5197 --strictPort`는 화면 미리 보기에만 사용하세요.

기본 로컬 미리보기에서 `/api/session`에 요청을 보내면 HTTP 503과 `AUTH_NOT_CONFIGURED`가 반환됩니다. [Worker 테스트](../../../scripts/check-worker.mjs)에서 이 응답을 확인합니다. 로컬 프로필과 ‘오늘’, ‘소개’ 페이지는 계속 사용할 수 있습니다. 격리된 환경에서 클라이언트와 페어링을 테스트하려면 `npm run test:mcp`를 실행하세요.

## 검증 항목 {#checks}

```sh
npm run check -- --plan
npm run check
npm run check -- --full --browser
```

[테스트 선택](../../../scripts/local-check.mjs)은 커밋하지 않은 변경 사항이 있는 파일 경로를 기준으로 합니다. 커밋한 변경 사항까지 검사하려면 `--full`, 브라우저 상호작용을 확인하려면 `--browser`, Vitest와 Playwright의 워커를 각각 하나로 제한하려면 `--serial`을 사용하세요. Node 내장 테스트 실행기의 동시 실행 설정은 그대로 유지됩니다. 전체 로컬 검사에는 린트, 비공개 원본 없이 실행할 수 있는 테스트, 소스 내보내기 검증, 빌드, 자산 검사, 배포 모의 실행, 격리된 Worker 검증이 포함됩니다. 이 과정에서 사이트는 배포되지 않습니다.

Wikiquote와 사전 데이터 준비 테스트에는 Python 표준 라이브러리를 사용합니다. `python3` 명령을 찾을 수 없으면 두 테스트가 건너뛴 항목으로 표시됩니다.

| 개별 검사 | 실행 시점 |
| --- | --- |
| `npm run check:repo` | 문서의 링크, 명령어, 화면에 표시되는 항목 이름을 확인합니다. `npm ci` 실행 전에도 검사할 수 있습니다. |
| `npm run check:workflow` | `npm ci`로 의존성을 설치한 다음 백업, 검사, 배포 절차의 변경 사항을 테스트합니다. |
| `npm run test:source-evidence` | 공개 저장소 밖에 보관한 원본과 대조해 자료 준비 결과를 검증합니다. |
| `npm run test:worker -- --isolated` | 빌드된 사이트를 사용하여 임시로 로컬 Worker를 시작하고, 공개 및 비공개 라우트를 확인하며, 프리뷰 포트를 사용하지 않고 리소스 ZIP 파일들을 검증합니다. |
| `npm run test:worker` · `npm run test:first-screen` | 8787 포트에서 실행 중인 미리보기를 `dist`와 대조하고 14개 언어별로 새 Chrome 컨텍스트를 열어 ‘오늘’ 첫 화면에 필요한 JavaScript와 CSS 파일의 압축 크기를 측정합니다. |
| `npm run test:sync` · `npm run test:mcp` | 로컬 Worker, 임시 D1 데이터베이스, 모의 서비스 제공업체를 사용해 동기화와 MCP를 테스트합니다. 공유 만료를 확인하려면 MCP 테스트에 `-- --check-share-expiry`를 추가합니다. |
| `npm run worker:types -- --check` | Worker 설정 또는 Wrangler 변경 후 실행합니다. |
| `npm run test:e2e -- tests/browser/writing` | 8787 포트에서 빌드한 사이트를 미리 보고 5173 포트의 테스트 데이터 서버와 함께 글쓰기 기능을 테스트합니다. |
| `npm run test:offline` · `npm run test:update` | 오프라인 테스트 데이터 및 업데이트 복구. 이전 버전과 비교하려면 `node tests/sw-update.mjs --previous-dist=/path/to/previous/dist`을 사용하세요 |

전체 로컬 브라우저 테스트에는 Chrome과 Playwright의 WebKit 엔진이 필요합니다. `npx playwright install webkit`으로 WebKit을 설치합니다. `npm run test:e2e`를 실행하기 전에 사이트를 빌드하세요. 8787 포트에서 실행 중인 미리보기와 5173 포트의 **test-fixtures** 서버를 재사용할 수 있습니다. 일반 Vite 서버는 5173 포트에서 다른 데이터를 제공합니다. 테스트 중에는 사이트를 다시 빌드하지 마세요. `npm run test:offline`은 8788 포트를 비워 두고 별도로 실행하세요. 브라우저 및 오프라인 테스트 데이터는 각 프로젝트 사본의 `output/test-fixtures` 디렉터리에 따로 저장됩니다.

`node tests/sw-update.mjs --assistant-recovery --previous-dist=/path/to/previous/dist`를 실행할 때는 공통 모델 설정과 MCP 설정이 포함된 별도의 이전 빌드를 지정하세요. 임시 브라우저 프로필에서 실제 서비스 워커 업데이트를 적용한 후 암호화된 키, 전역 및 읽기 모델 선택, MCP 엔드포인트를 오프라인에서 확인합니다. 그런 다음 모의 응답으로 복구된 키를 테스트합니다.

### 배포용 번들 {#production-bundles}

`npm run build` 실행 후 `npm run check:dist`를 실행합니다. [자산 검사](../../../scripts/check-dist.mjs)는 서비스 워커와 공개 파일을 확인합니다. `dist/assets`의 JavaScript 파일은 모듈 워커를 포함해 파일당 기본 한도가 500,000바이트입니다. 다이어그램 레이아웃, 파서, Graphviz 모듈에는 각각 600,000바이트, 680,000바이트, 850,000바이트의 별도 한도가 있습니다. [번들 그룹](../../../scripts/build-chunks.ts)은 기능별 데이터와 편집기 코드를 필요할 때 불러오도록 분리합니다. [엔진 분리 로직](../../../scripts/bundle-modules.ts)은 미리 묶인 ESM 의존성을 처리합니다. 이 의존성을 변경한 뒤에는 빌드된 사이트의 미리보기에서 Word 편집, PDF 가져오기와 오프라인 복구를 확인합니다.

다운로드 패키지 업데이트가 중단되면 `content/resource-packs.json.retiring.tmp` 파일을 보관하고 같은 입력 파일로 `npm run packs:build` 명령을 다시 실행하세요. 목록에 없는 ZIP 파일 때문에 업데이트가 막히면 파일을 옮기기 전에 출처를 확인하세요.

### 가이드와 소개 페이지 {#guides-and-about}

[영어 가이드](../../../README.md)와 `docs/README.*.md`에 있는 13개 언어 번역본은 같은 앵커와 공개 링크 대상을 사용합니다. 중국어 간체 가이드는 파일 이름에 `zh-CN`, [화면 문구](../../../src/locales/zh-Hans/messages.json)에 `zh-Hans`를 사용합니다. 각 언어의 화면에 표시된 기능 이름과 일치하도록 작성하고 `npm run check:repo` 명령으로 링크, 명령어, 레이블을 확인하세요.

[소개 페이지](../../../src/app/About.tsx)는 모든 언어에서 같은 [영어 본문](../../../src/app/aboutCopy.ts)을 표시합니다. 뒤로 가기 링크와 [메타데이터](../../../src/shared/seo.ts)는 화면 언어에 맞춰 바뀝니다. [기여자 목록](../../../content/about-credits.json)과 원본의 고지 사항을 대조하세요. 소개 페이지나 기여자 목록, 사이트에서 제공하는 고지 사항, 각 언어의 `seo.json` 파일을 바꾸면 빌드 결과에 영향을 줍니다. 빌드 후 `npx vitest run tests/aboutCredits.test.ts tests/seo.test.ts` 및 `npm run test:e2e -- tests/browser/about` 명령을 실행하고 [오프라인 테스트](../../../tests/offline/about.spec.ts)로 로컬 라이선스 링크를 확인하세요.

[간접 의존 패키지 목록](../../../content/about-packages.json)은 브라우저 빌드의 소스 맵과 서비스 워커 및 서버에 코드가 포함된 모듈을 바탕으로 작성됩니다. 빌드 후 `node scripts/about-packages.mjs`을 실행해 목록을 비교하세요. 의존성이 바뀌면 `node scripts/about-packages.mjs --write`를 실행하고 차이를 검토한 뒤 다시 빌드하세요. [점검 스크립트](../../../scripts/about-packages.mjs)는 같은 패키지라도 번들에 들어간 사본별로 고지를 유지합니다. 포함된 WebAssembly, 글꼴, 데이터, 아이콘은 각각의 구성 요소 고지를 따로 확인하세요.

### 문서 사이트 관리 {#documentation-site}

공개 문서 목록은 `docs/site/catalogue.json`에 있습니다. 각 언어의 `docs/site/<locale>` 폴더에 Markdown으로 안내서를 추가하고 머리말에 `title`과 `description`을 입력하세요. 모든 언어에서 문서 주소와 `{#check}` 같은 제목 ID를 동일하게 유지하세요. `public/docs-media`에 넣는 화면 예시에는 가상 데이터만 사용합니다. 개인 기록, 이전 작업 메모, 공개가 제한된 자료는 목록에 넣지 마세요.

참고 자료를 수정할 때는 원문과 번역을 함께 갱신합니다. 링크, 코드, 예시를 확인한 다음 원본 파일의 SHA-256 값인 `digest`와 수정일인 `updated`를 갱신하세요. `npm run build`와 `npm run test:worker -- --isolated`를 실행합니다. `/docs`에서 브라우저 언어 따르기와 수동 선택을 확인하세요. JavaScript를 꺼도 문서가 열리고 새로 고친 뒤에도 각 절의 링크가 작동하는지 확인하세요.

모델 패키지는 동봉한 고지문을 `source`로 지정하고 `original`은 생략합니다. 영어를 포함한 모든 언어에 별도의 열람용 문서가 있습니다. 동봉한 고지문을 수정하면 패키지 해시가 바뀝니다.

### 도우미 요청 {#assistant-requests}

글쓰기, 구조 트리, 오늘의 친구 만들기, 연습 채점은 같은 [모델 선택기](../../../src/app/api/AssistantModels.tsx)를 사용합니다. API 모델을 쓰는 네 경로 모두 선택 사항인 출력 한도는 제공업체에 맡깁니다. Anthropic Messages에는 `max_tokens`이 필수입니다. Worker는 모델 목록의 값을 사용하고, 없으면 모델 정보를 조회합니다. 두 곳에 모두 값이 없을 때만 8192를 사용합니다. 5분 동안 데이터가 오지 않으면 클라이언트가 요청을 중지합니다. 데이터가 계속 들어오는 스트림에는 전체 시간제한이 없습니다. 버퍼에 저장하는 개별 응답, 이벤트, 도구 인수에는 메모리 한도가 적용됩니다. 제공업체가 길이 제한으로 생성을 멈추면 직접 다시 시도해야 합니다.

프로젝트 루트에서 `node tests/assistant-worker.mjs`를 실행하세요. [로컬 Worker 테스트](../../../tests/assistant-worker.mjs)는 외부 제공업체로 향하는 요청을 모두 가로챕니다. Responses를 포함한 네 가지 AI 경로, SDK 도구 서버, 허용 목록과의 정확한 일치, JSON 및 스트리밍 응답, 여러 청크에 걸친 유니코드 문자, 제공업체 오류, 도구 대체 처리와 동시 요청을 검증합니다. 키나 실행 중인 미리보기는 필요 없습니다. 문서, 트리, 오늘의 친구 및 채점 동작은 브라우저 테스트로 확인하세요.

[웹사이트 연결](../../../worker/agentPairs.ts)과 [OAuth 클라이언트](../../../docs/mcp-clients.md#use-a-native-mcp-connector)는 [작업 대기열 구현](../../../worker/agents.ts)을 공유하지만 테이블과 권한은 분리됩니다. 일회용 코드는 작업 수신자만 지정합니다. 브라우저에서 접근하려면 동일 출처의 HttpOnly 쿠키와 각 탭 및 프로필에 해당하는 그룹이 필요합니다. Worker는 초대 정보, 클라이언트의 Bearer 토큰, 브라우저 증명값을 해시한 뒤 저장합니다. 대기 중인 작업의 본문과 응답은 AES-GCM으로 암호화하며 수신자, 작업, 전송 방향을 추가 인증 데이터로 사용합니다. 각 대기열에 만료되지 않은 작업은 하나만 허용됩니다. 작업을 가져가는 순간 상태가 원자적으로 바뀝니다. [D1 일괄 처리](https://developers.cloudflare.com/d1/worker-api/d1-database/#batch)로 대기열 상태와 암호화된 조각을 함께 저장합니다. 수신 확인이 끝나면 해당 작업의 암호화된 조각을 지웁니다. [배포 전제 조건](../../../worker/identity-setup.md#writing-mcp-connections)

사이트를 빌드한 뒤 `npm run test:mcp`를 실행해 OAuth, 웹사이트 페어링, 옵션 검증, 응답 전달, 취소를 확인하세요. [격리된 브라우저 테스트](../../../tests/agent-pairs.mjs)는 공개 사이트로 가는 모든 요청을 가로채고 모의 에이전트로 신뢰할 수 있는 [설정 코드](../../../docs/lingfern-agent.en.md)를 실행합니다. [CLI 어댑터 테스트](../../../tests/browser/agent-pairing.spec.ts)는 Python 3과 별도 PATH에 둔 모의 실행 파일을 사용합니다. 두 테스트 모두 외부 모델에 접근할 수 있는지는 확인하지 않습니다. [Codex 앱 서버](https://developers.openai.com/codex/app-server)는 메타데이터를 제공합니다. 해당 에이전트가 선택 사항인 보조 도구를 실행할 때만 [Codex exec](https://developers.openai.com/codex/cli/reference) 또는 [Claude Code 출력 모드](https://code.claude.com/docs/en/cli-reference)로 응답을 생성합니다. 작업 내용과 이미지 데이터를 프로세스 인수로 전달하지 마세요.

[요청 관리](../../../src/app/api/request.ts) 및 [검증](../../../src/app/api/turn.ts)은 Vercel의 [채팅](https://github.com/vercel/ai/blob/main/packages/ai/src/ui/chat.ts) 및 [도구 파서](https://github.com/vercel/ai/blob/main/packages/ai/src/generate-text/parse-tool-call.ts)에서 사용하는 취소 및 수정 패턴에 따라 동작합니다. 취소되거나 대체된 요청은 이후 턴을 완료할 수 없습니다. 검증 실패는 한 번의 수정을 유도할 수 있습니다. 전송 중단은 턴을 종료합니다.

[공유 디코더](../../../src/shared/providerStream.ts)는 작업을 반환하기 전에 완료 여부를 확인합니다. 상위 프로토콜 변경 사항은 [OpenAI 선택 처리](https://github.com/openai/openai-node/blob/main/src/lib/ChatCompletionStream.ts), [Anthropic 콘텐츠 블록](https://github.com/anthropics/anthropic-sdk-typescript/blob/main/src/lib/MessageStream.ts) 및 [eventsource-parser 줄 처리](https://github.com/rexxars/eventsource-parser/blob/main/src/parse.ts)와 비교하세요. 편집기는 여전히 타겟과 리비전을 확인한 후 저장합니다.

카탈로그 탐색은 원본 제공자 URL에서 [Claude 페이지 나누기](https://platform.claude.com/docs/en/api/models/list) 및 [Gemini 페이지 토큰](https://github.com/googleapis/googleapis/blob/master/google/ai/generativelanguage/v1beta/model_service.proto)에 따라 이루어지며, 사용자 지정 게이트웨이는 목록을 직접 반환하거나 `data` 또는 `models` 필드로 제공할 수 있습니다. 탐색은 서버가 제공하는 URL을 따르지 않습니다.

[외부 요청 프록시](../../../worker/externalMcp.ts)는 [Streamable HTTP](https://modelcontextprotocol.io/specification/latest/basic/transports/streamable-http)의 일부를 구현합니다. 새로운 탐색 방식은 [기존 초기화와 세션 관리](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports)와 별도로 확인합니다. 브라우저는 영구 서버 토큰을 사용하지 않습니다. [공식 SDK](https://github.com/modelcontextprotocol/typescript-sdk)가 들어오는 MCP 요청을 처리하고 테스트 서버를 제공합니다. SDK의 [브라우저 검증기](https://github.com/cfworker/cfworker/tree/main/packages/json-schema)는 시간 제한이 있는 Web Worker에서 입력과 구조화된 출력을 검사합니다. 알 수 없는 스키마 방언이나 확인할 수 없는 참조가 있으면 실행 또는 결과 공유가 차단됩니다. `tests/mcp-transport.test.ts`는 어댑터를 검증하고 `tests/browser/assistant-runtime.spec.ts`는 로컬 SDK 서버와 모의 모델을 사용해 빌드된 화면을 테스트합니다.

[플래너](../../../src/app/api/toolLoop.ts)는 대화 차례마다 호출을 별도로 기록합니다. Chat Completions, Messages, Responses, Gemini는 조건에 맞는 기본 도구의 결과를 호출 ID와 연결해 다시 보냅니다. 텍스트로 된 계획이나 제공업체가 호출 ID를 생략한 경우에는 승인된 근거를 별도 요청으로 보냅니다. 비공개 추론 상태가 필요한 프로토콜에서는 어댑터가 검토한 근거로 새 요청을 시작합니다. Responses 어댑터는 저장을 끄도록 요청하고 완료 시점의 출력 전체를 읽습니다. [플래너 테스트](../../../tests/provider-runtime.test.ts)는 나뉘어 들어온 인수, 잘못된 수신자, 중복 호출, 취소, 읽기 중단을 확인합니다. 페이지 동작은 계획과 분리되며 자체 유효성 검사와 리비전 확인을 거칩니다.

### 오늘의 친구 {#todays-companion}

`node scripts/growth-resources.mjs --check` 명령으로 [형식 및 예제](../../../docs/growth.md)를 런타임 스키마와 내장 그림에 대조하세요. 갱신할 때는 `node scripts/growth-resources.mjs --overview` 명령을 실행합니다. 격리된 Chrome 환경과 가상 데이터로 작품 40종을 각각 네 성장 단계에서 그려 `output/playwright/growth/overview.html` 파일과 PNG 모음 이미지 세 장으로 저장합니다. 가져올 수 있는 ZIP 예제 두 개와 제작용 프롬프트 예시도 생성합니다.

오늘의 친구 기능을 확인하려면 `npx vitest run tests/growth*.test.ts`와 `npm run test:e2e -- tests/browser/growth`를 실행하세요. 오프라인 테스트에서는 작품과 이미지 복구를 검증합니다. 생성, 취소 및 재시도 테스트에는 로컬 모의 모델을 사용하세요. 프로필 백업과 양방향 동기화는 개별 작품의 가져오기 및 내보내기 형식과 별도로 확인하세요.

### 반복 가능한 업데이트 테스트 {#repeatable-update-matrix}

두 빌드에 실제로 사용한 입력을 기록하세요. 각 빌드에는 별도 체크아웃과 해당 체크아웃의 잠금 파일을 사용하세요. 이전 체크아웃에 [테스트 행렬 실행 스크립트](../../../tests/sw-update-matrix.mjs)가 없으면 후보 빌드의 스크립트를 사용하세요.

```bash
node tests/sw-update-matrix.mjs --record /absolute/dist COMMIT_SHA NODE_VERSION LOCKFILE_SHA256 'npm run build'
LINGFERN_SW_TEST_DIST=/absolute/candidate/dist node tests/sw-update-matrix.mjs /absolute/previous/dist /absolute/previous-retained/dist
```

이전 빌드와 후보 빌드에서 지연 로드하는 모듈 네 개(Dictionary, TreeDiagram, IpaChart, GrammarLookup)의 해시가 모두 같으면, 적어도 하나가 다른 과거 빌드를 별도로 기록하세요. 열어 둔 탭을 테스트할 때 이 빌드의 경로를 두 번째 인수로 전달합니다. 그 밖에는 첫 번째 경로만 필요합니다. 같은 빌드에서 대기 중인 서비스 워커만으로는 빌드 간 복구를 확인할 수 없습니다.

## 기기에서 Word 문서 변환 {#local-word-conversion}

선택 사항인 macOS 어댑터는 `sandbox-exec`로 변환기의 네트워크 접근을 차단합니다. `PATH`에서 `pandoc`을 실행할 수 있게 설정하세요. DOC를 읽거나 DOC 또는 PDF를 내보내려면 `soffice`가 필요하고, PDF를 읽으려면 `pdftotext`가 필요합니다. 스캔한 PDF에는 텍스트 레이어가 있어야 합니다. 입력과 출력 형식은 서로 달라야 하며 출력 파일은 새 경로를 지정해야 합니다. 입력과 출력 파일의 크기는 각각 최대 24 MiB입니다. [브라우저 지원 형식](../../../docs/writing.md#storage-and-exchange)

```sh
node scripts/writing-convert.mjs source.doc converted.html
node scripts/writing-convert.mjs draft.docx exported.doc
node scripts/writing-convert.mjs draft.md exported.docx
node scripts/writing-convert.mjs source.pdf extracted.md
```

LibreOffice를 통해 브라우저에서 DOC를 내보내려면 `soffice`가 `PATH`에 있는지 확인하고 일반 미리보기 서버를 중지하세요. 두 명령을 각각 별도의 터미널에서 실행하세요. 어댑터 검증에는 테스트용 프로필을 사용하세요.

```sh
npx wrangler dev --env local --local --ip 127.0.0.1 --port 8789
node scripts/writing-doc-preview.mjs
```

`http://127.0.0.1:8787`을 열어 DOC 내보내기를 테스트하세요. 생성된 DOCX 파일이 4,000,000바이트를 초과하면 Lingfern은 내장 변환기를 사용합니다.

## 유지 관리 {#maintenance}

의존성을 추가할 때는 [소개 페이지의 기여자 목록](../../../content/about-credits.json)을 갱신하고 `npm run notices` 및 `npx vitest run tests/aboutCredits.test.ts` 명령을 실행하세요. 빌드된 사이트에서 출처 링크와 오프라인 라이선스 사본을 확인하고 설치한 패키지와 수정해 사용한 자료를 모두 문서에 기록하세요.

[구조 트리의 언어 감지](../../../src/shared/tree-language.ts)에는 기기에서 실행되는 초소형 ELD 모델을 사용합니다. 언어 감지나 [분석기 선택](../../../docs/tree-analyzers.md)을 변경하면 `npx vitest run tests/tree-language.test.ts tests/tree-analyzers.test.ts` 명령을 실행하세요.

`npm run dictionary:index` 명령은 사전 검색 제안, 어형 변화표, 품사 색인을 생성합니다. `npm run dictionary:check` 명령은 파일에 쓰지 않고 내용을 확인합니다.

`npm run tree:lexicon` 명령으로 구조 트리용 어휘 사전을 다시 생성합니다. 추출 규칙을 변경한 경우 `python3 scripts/build-dictionary.py --clause-frames release.zip --check` 명령으로 결과를 확인합니다. 수식 관계가 모호하거나 품사를 결정하기 어려울 때는 문맥을 검토하세요. [모델 다시 빌드](../../../scripts/tree-neural/README.md) · [리소스 패키지](../../../community-content.md#reference-resources)

[소스 복구](../../../docs/project-backups.md) · [프로필 백업](../../../README.md#readme-backup) · [인증 설정](../../../worker/identity-setup.md) · [릴리스 및 복구](../../../docs/release-runbook.md)

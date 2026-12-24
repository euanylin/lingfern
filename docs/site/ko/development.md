---
title: "Lingfern 로컬 개발 및 빌드 점검"
description: "개발 환경에서 미리 보기를 실행하고 빌드한 사이트를 검증하며 화면 로딩과 문서 변환 문제를 진단하는 방법을 설명합니다."
---

## 로컬 미리보기 {#local-preview}

[오늘](http://127.0.0.1:8787/today)을 구성하려면 [설치 명령어](../../../README.md#readme-development)를 따르세요. [`.nvmrc`](../../../.nvmrc)에서 Node.js를 사용하고, 저장소의 루트에서 명령어를 실행하세요. 가상 프로필을 사용하세요.

리얼타임 편집을 위해 두 번째 터미널에서 `npm run dev`을 실행합니다. Vite는 API, MCP 및 OAuth 요청을 `127.0.0.1:8787`에 있는 워커로 프록시 처리합니다. 각 포트는 별도의 브라우저 저장소를 사용합니다. Playwright와 함께 편집할 경우 `npm run dev -- --port 5197 --strictPort`을 사용하여 테스트 서버가 5173을 사용할 수 있도록 합니다.

기본 로컬 프리뷰에서 `/api/session`에 대한 요청은 HTTP 503과 `AUTH_NOT_CONFIGURED`를 반환합니다. [워커 확인](../../../scripts/check-worker.mjs)은 이 응답을 검증합니다. 로컬 프로필, 오늘, About 기능은 여전히 정상 작동합니다. 고립된 클라이언트 및 쌍 연결 흐름은 `npm run test:mcp`을 사용합니다.

## 검증 항목 {#checks}

```sh
npm run check -- --plan
npm run check
npm run check -- --full --browser
```

[선택](../../../scripts/local-check.mjs)은 커밋되지 않은 경로를 사용합니다. 커밋된 작업을 포함하려면 `--full`을 사용하고, 상호작용 커버리지에 대해 `--browser`을, Vitest 및 Playwright에서 각 작업자에 한 개만 사용하려면 `--serial`을 사용합니다. Node의 내장 테스트 러너는 자체 동시성 설정을 유지합니다. 전체 로컬 검사는 lint, 포트블리티 테스트, 소스 xuất입 검증, 빌드, 자산 검사, 배포 드라이런 및 분리된 Worker를 수행합니다. 빌드를 배포하지 않습니다.

| 별도 검사 | 어떻게 사용할 것인가? |
| --- | --- |
| `npm run check:repo` · `npm run check:workflow` | 의존성 설치 전이나 워크플로우 자체에 대한 변경 전 문서 |
| `npm run test:source-evidence` | 공개 체크아웃 외부에 원본을 유지하면서 소스 준비 |
| `npm run test:worker -- --isolated` | 빌드된 사이트를 사용하여 임시로 로컬 Worker를 시작하고, 공개 및 비공개 라우트를 확인하며, 프리뷰 포트를 사용하지 않고 리소스 ZIP 파일들을 검증합니다. |
| `npm run test:worker` · `npm run test:first-screen` | 8787에 대한 실행 예시를 `dist`과 비교하고, 14 로케일에 대한 모든 지역에서 새로고침된 Chrome 컨텍스트에서 오늘의 결과를 측정합니다. |
| `npm run test:sync` · `npm run test:mcp` | 로컬 워커를 운용하고, 일시적인 D1 데이터베이스 및 시뮬레이션 제공자를 사용합니다. MCP 테스트에 `-- --check-share-expiry`을 추가하여 만료를 확인합니다. |
| `npm run worker:types -- --check` | 워커 구성 또는 워런거 변경 후 |
| `npm run test:e2e -- tests/browser/writing` | 현재 빌드와 반대 방향으로 작성. 테스트 틱스에 5173을 남겨두기 |
| `npm run test:offline` · `npm run test:update` | 오프라인 테스트 데이터 및 업데이트 복구. 이전 버전과 비교하려면 `node tests/sw-update.mjs --previous-dist=/path/to/previous/dist`을 사용하세요 |

전체 로컬 브라우저 툴킷은 Chrome과 Playwright WebKit 엔진이 필요합니다. 후자를 `npx playwright install webkit`으로 설치합니다. 실행 전에 `npm run test:e2e`을 빌드하세요. 툴킷은 8787에서 실행 중인 프리뷰와 5173에서 실행 중인 **테스트-파이프스** 서버를 재사용할 수 있습니다. 5173에 있는 일반적인 Vite 서버는 다른 데이터를 제공합니다. 테스트 중에 빌드를 안정적으로 유지하세요. `npm run test:offline`을 포트 8788이 자유롭게 되는 상태에서 별도로 실행하세요.

`node tests/sw-update.mjs --assistant-recovery --previous-dist=/path/to/previous/dist`를 공유 모델 및 MCP 설정을 포함한 구별된 빌드와 함께 사용하면, 일시적인 브라우저 프로필에서 실제 서비스 워커 업데이트가 활성화되며, 암호화된 키, 글로벌 및 읽기 모델 선택, MCP 엔드포인트 오프라인 상태를 확인한 후, 회복된 키를 합성 응답과 비교하여 검증합니다.

### 배포용 번들 {#production-bundles}

`npm run build`을 실행한 후 `npm run check:dist`을 수행합니다. [자산 검사](../../../scripts/check-dist.mjs)는 서비스 워커 및 공개 파일을 확인합니다. 기본 JavaScript 제한은 `dist/assets`에서 각 파일당 500,000바이트이며, 모듈 워커를 포함합니다. 다이어그램 레이아웃, 파서 및 Graphviz 채unk는 각각 600,000, 680,000 850,000 바이트의 제한을 가집니다. [Chunk 그룹](../../../scripts/build-chunks.ts)은 특성 데이터와 편집 코드를 지연 로드를 통해 숨깁니다. [엔진 분리](../../../scripts/bundle-modules.ts)는 사전 배포된 ESM 의존성을 처리합니다. 이 의존성 변경 후, Word 편집, PDF 임포트 및 오프라인 복구 기능을 구축된 미리보기와 함께 테스트합니다.

### 가이드와 About 페이지 {#guides-and-about}

[영어 가이드](../../../README.md) 및 `docs/README.*.md` 내의 13 번역 가이드는 공통 앵커와 공용 목적지를 공유합니다. 간단한 중국어 가이드는 파일 이름에 `zh-CN`을, [인터페이스 문자](../../../src/locales/zh-Hans/messages.json)에 `zh-Hans`을 사용합니다. 각 로케일에 맞는 컨트롤 이름을 매칭합니다. 링크, 명령, 라벨을 확인하기 위해 `npm run check:repo`을 실행합니다.

[소개](../../../src/app/About.tsx)는 모든 지역 설정에서 동일한 [영문 복사본](../../../src/app/aboutCopy.ts)을 표시합니다. 뒤로 가기 링크 및 [메타데이터](../../../src/shared/seo.ts)는 인터페이스 언어에 따라 설정됩니다. [크레딧 카탈로그](../../../content/about-credits.json)와 소스 공지사항을 함께 확인하세요. About의 변경, 저작권 정보 수정, 공지사항 또는 지역 설정의 `seo.json` 변경은 빌드된 사이트에 영향을 미칩니다. 빌드 후 `npx vitest run tests/aboutCredits.test.ts tests/seo.test.ts`과 `npm run test:e2e -- tests/browser/about`을 실행하세요. 로컬 라이센스 링크에 대한 [오프라인 검사](../../../tests/offline/about.spec.ts)를 포함하세요.

[간접 패키지 인덱스](../../../content/about-packages.json)는 브라우저 빌드의 소스맵과 서비스 워커 및 서버에 코드를 기여하는 모듈 입력에서 유래합니다. 빌드 후 `node scripts/about-packages.mjs`을 실행하여 인덱스를 비교합니다. 의존성에 변화가 있을 경우 `node scripts/about-packages.mjs --write`을 실행하여 차이를 검토하고 다시 빌드합니다. [검토 스크립트](../../../scripts/about-packages.mjs)는 동일한 패키지의 포함된 복사본에 대해 별도의 공지사항을 유지합니다. 웹어셈블리, 폰트, 데이터 및 아이콘은 구성 요소 공지사항을 사용하여 별도로 검토합니다.

### 문서 사이트 관리 {#documentation-site}

공개 문서 목록은 `docs/site/catalogue.json`에 있습니다. 각 언어의 `docs/site/<locale>` 폴더에 Markdown으로 안내서를 추가하고 머리말에 `title`과 `description`을 입력하세요. 모든 언어에서 문서 주소와 `{#check}` 같은 제목 ID를 동일하게 유지하세요. `public/docs-media`에 넣는 화면 예시에는 가상 데이터만 사용합니다. 개인 기록, 이전 작업 메모, 공개가 제한된 자료는 목록에 넣지 마세요.

참고 자료를 수정할 때는 원문과 번역을 함께 갱신합니다. 링크, 코드, 예시를 확인한 다음 원본 파일의 SHA-256 값인 `digest`와 수정일인 `updated`를 갱신하세요. `npm run build`와 `npm run test:worker -- --isolated`를 실행합니다. `/docs`에서 브라우저 언어 따르기와 수동 선택을 확인하세요. JavaScript를 꺼도 문서가 열리고 새로 고친 뒤에도 각 절의 링크가 작동하는지 확인하세요.

### 도우미 요청 {#assistant-requests}

글쓰기, 구조 트리, 콤팩턴 생성 및 실습 평가에서 [모델 선택](../../../src/app/api/AssistantModels.tsx)을 공유합니다. API 모델에 대해 네 가지 어시스턴트 라우트는 제공업체에 선택적 출력 제한을 제공합니다. 앤트로피 메시지에는 `max_tokens`이 필요합니다. 워커는 모델 카탈로그 값 사용하며, 필요할 경우 모델을 조회하고, 둘 다 값이 제공되지 않을 경우에만 8192으로 복귀한다. 클라이언트는 데이터가 없으면 5분 후 요청을 중단한다. 활성 스트림은 전체 시간 제한이 없다. 개별 버퍼링된 응답, 이벤트 및 도구 인수는 여전히 메모리 가드를 가지고 있습니다. 제공자 길이 종료는 수동 재시도를 요구합니다.

프로젝트 루트에서 `node tests/assistant-worker.mjs`을 실행합니다. [로컬 워커 테스트](../../../tests/assistant-worker.mjs)는 모든 업스트림 요청을 중간 처리합니다. 반응 4가지 AI 경로를 포함하며, SDK 도구 서버, 정확한 허용 목록, JSON 및 스트리밍 응답, Unicode 분리, 제공자 오류, 도구 복구 및 병렬 요청 기능을 제공합니다. 키나 프리뷰 실행이 필요 없습니다. 문서, 트리, 콤팩션, 평가 행위에 대한 브라우저 세트를 사용합니다.

[웹사이트 페어링](../../../worker/agentPairs.ts) 및 [OAuth 클라이언트](../../../docs/mcp-clients.md#use-a-native-mcp-connector)는 별도의 테이블과 인증을 사용하여 [작업 대기열 구현](../../../worker/agents.ts)을 공유합니다. 한 번 사용 가능한 코드는 작업 수신자만 설정합니다. 브라우저 접근은 동일 출처 HttpOnly 쿠키와 탭별, 프로필별 그룹을 필요로 합니다. 워커는 초대장, 클라이언트 베어, 브라우저 증명을 해시하여 저장 전에 처리합니다. 대기 중인 작업 본문과 응답은 수신자, 작업, 방향을 추가 데이터로 결합하여 AES-GCM을 사용합니다. 각 큐는 만료되지 않은 하나의 작업만을 수용합니다. 클레임은 상태를 원자적으로 변경합니다. [D1 배치](https://developers.cloudflare.com/d1/worker-api/d1-database/#batch)는 대기 상태와 암호화된 부분을 함께 커밋합니다. 확인(acknowledgement)은 암호화된 채unk들을 제거합니다. [배포 사전 요구사항](../../../worker/identity-setup.md#writing-mcp-connections)

빌드한 사이트에서 `npm run test:mcp`을 실행해 OAuth, 웹사이트 페어링, 옵션 검증, 응답 전달 및 취소를 확인합니다. [격리된 브라우저 테스트](../../../tests/agent-pairs.mjs)는 공개 사이트로 향하는 모든 요청을 가로채고 모의 에이전트로 검토된 [설정 코드](../../../docs/lingfern-agent.en.md)를 실행합니다. [CLI 어댑터 테스트](../../../tests/browser/agent-pairing.spec.ts)는 Python 3과 비공개 PATH에 있는 합성 실행 파일을 사용합니다. 이는 외부 모델에 접근하는 증거를 제공하지 않습니다. [Codex 앱 서버](https://developers.openai.com/codex/app-server)는 메타데이터를 제공합니다. Generation은 해당 에이전트가 선택적 헬퍼를 실행할 경우에만 [Codex exec](https://developers.openai.com/codex/cli/reference) 또는 [Claude Code print mode](https://code.claude.com/docs/en/cli-reference)를 사용합니다. 작업 및 이미지 데이터는 프로세스 인수에서 제외됩니다.

[소유권 요청](../../../src/app/api/request.ts) 및 [검증](../../../src/app/api/turn.ts)은 Vercel의 [채팅](https://github.com/vercel/ai/blob/main/packages/ai/src/ui/chat.ts) 및 [도구 파서](https://github.com/vercel/ai/blob/main/packages/ai/src/generate-text/parse-tool-call.ts)에서 사용하는 취소 및 수정 패턴에 따라 동작합니다. 취소되거나 대체된 요청은 이후 턴을 완료할 수 없습니다. 검증 실패는 한 번의 수정을 유도할 수 있습니다. 전송 중단은 턴을 종료합니다.

[공유 디코더](../../../src/shared/providerStream.ts)는 작업을 반환하기 전에 완료 여부를 확인합니다. 상위 프로토콜 변경 사항은 [OpenAI 선택 처리](https://github.com/openai/openai-node/blob/main/src/lib/ChatCompletionStream.ts), [Anthropic 콘텐츠 블록](https://github.com/anthropics/anthropic-sdk-typescript/blob/main/src/lib/MessageStream.ts) 및 [eventsource-parser 줄 처리](https://github.com/rexxars/eventsource-parser/blob/main/src/parse.ts)와 비교하세요. 편집기는 여전히 타겟과 리비전을 확인한 후 저장합니다.

카탈로그 탐색은 원본 제공자 URL에서 [Claude 페이지 나누기](https://platform.claude.com/docs/en/api/models/list) 및 [Gemini 페이지 토큰](https://github.com/googleapis/googleapis/blob/master/google/ai/generativelanguage/v1beta/model_service.proto)에 따라 이루어지며, 커스텀 게이트웨이에서는 `data` 또는 `models`을 제공할 수 있습니다. 탐색은 서버가 제공하는 URL을 따르지 않습니다.

[outbound proxy](../../../worker/externalMcp.ts)는 [Streamable HTTP](https://modelcontextprotocol.io/specification/latest/basic/transports/streamable-http)의 제한된 하위 집합을 구현합니다. 이는 [legacy 초기화 및 세션 관리](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports)와 별도로 현대 발견을 탐색합니다. 브라우저는 지속적인 서버 토큰을 사용하지 않습니다. [공식 SDK](https://github.com/modelcontextprotocol/typescript-sdk)는 수신되는 MCP 트래픽을 처리하고 테스트 서버를 제공합니다. [브라우저 검증기](https://github.com/cfworker/cfworker/tree/main/packages/json-schema)는 시간 제한된 Web Worker 내에서 입력과 구조화된 출력을 검사합니다. 알려지지 않은 방언과 해결되지 않은 참조는 실행 또는 결과 공유를 차단합니다. `tests/mcp-transport.test.ts`는 어댑터를 설명하며 `tests/browser/assistant-runtime.spec.ts`은 로컬 SDK 서버와 합성 모델을 사용하여 구현된 UI를 테스트한다.

[플래너](../../../src/app/api/toolLoop.ts)는 턴별 등록 기능을 제공합니다. 채팅 완료, 메시지, 응답 및 Gemini 재플레이 가능한 원본 도구 결과는 콜 ID 기준으로 등록됩니다. 텍스트 플랜과 생략된 제공자 ID는 승인된 증거를 기반으로 별도의 처리를 받습니다. 개인 상태가 필요한 추론 프로토콜에 대해 어댑터는 검토된 증거를 기반으로 새 라운드를 수행합니다. 응답 어댑터는 저장을 요구하지 않고 완료된 출력 스토리지를 읽습니다. [플래너 테스트](../../../tests/provider-runtime.test.ts)는 인수 분리, 유효하지 않은 수신자, 중복 호출, 취소 및 중단된 읽기를 포함합니다. 페이지 액션은 계획과는 별도로 존재하며 자체 검증 및 검토 절차를 거칩니다.

### 오늘의 학습 친구 {#todays-companion}

`node scripts/growth-resources.mjs --check`를 사용하여 [형식 및 예제](../../../docs/growth.md)를 러닝타임 스키마와 내장 그림들과 비교합니다. 업데이트하려면 `node scripts/growth-resources.mjs --overview`을 실행합니다. 이 작업은 4개의 성장 지점에서 40 디자인을 `output/playwright/growth/overview.html`으로 렌더링하고, 3개의 PNG 슬라이드와 2개의 임포트 가능한 ZIP 예제 및 샘플 프로덕션 프롬프트를 포함합니다. 단절된 Chrome과 합성 데이터를 사용합니다.

타겟된 검사를 위해 `npx vitest run tests/growth*.test.ts` 및 `npm run test:e2e -- tests/browser/growth`을 실행합니다. 오프라인 도구는 애니메이션 및 이미지 복구를 수행합니다. 생성, 취소 및 재시도 테스트에는 로컬 모델 스텔을 사용합니다. 프로필 아카이브와 동기화 라운드 트립은 포터블 작업 형식과 별도로 검토합니다.

### 반복 가능한 업데이트 테스트 {#repeatable-update-matrix}

두 가지 빌드의 실제 입력값을 각각 별도의 체크아웃에서 기록해 주세요. 각 체크아웃에는 고유한 잠금 파일이 있어야 합니다. 만약 더 오래된 체크아웃에 해당 기능이 없다면, 후보자의 [matrix runner](../../../tests/sw-update-matrix.mjs)를 사용하세요.

```bash
node tests/sw-update-matrix.mjs --record /absolute/dist COMMIT_SHA NODE_VERSION LOCKFILE_SHA256 'npm run build'
LINGFERN_SW_TEST_DIST=/absolute/candidate/dist node tests/sw-update-matrix.mjs /absolute/previous/dist /absolute/previous-retained/dist
```

이전 빌드가 사전, 트리 다이어그램, IPA 차트, 문법 검색과 같은 네 개의 레이지 채프를 모두 공유할 경우에만 별도의 retained-tab 전위를 제공한다. 동일 빌드를 기반으로 한 대기 작업자만으로는 버전 간 회복을 입증할 수 없다.

## 기기에서 Word 문서 변환 {#local-word-conversion}

선택적으로 사용할 수 있는 macOS 어댑터는, `sandbox-exec`에 의해 네트워크 접속이 차단된 상태에서 변환 작업을 수행합니다. `PATH`에 `pandoc`을 설치하세요. 또한, DOC 형식의 입력 파일을 처리할 때는 `soffice`을 추가하고, PDF 형식의 입력 파일을 처리할 때는 `pdftotext`을 추가해야 합니다. 스캔된 PDF 파일에는 텍스트 레이어가 필요합니다. 따라서 다른 형식을 사용하고, 새로운 대상 폴더를 지정해야 합니다. 입력과 출력 모두 24 MiB 이내로 제한됩니다. [브라우저 형식 지원](../../../docs/writing.md#storage-and-exchange)

```sh
node scripts/writing-convert.mjs source.doc converted.html
node scripts/writing-convert.mjs draft.docx exported.doc
node scripts/writing-convert.mjs draft.md exported.docx
node scripts/writing-convert.mjs source.pdf extracted.md
```

LibreOffice를 통한 브라우저 DOC xuất을 위해 `soffice`를 `PATH`에 입력하고 정상 프리뷰를 중단합니다. 명령어를 별도의 터미널에서 실행합니다. 어댑터 검증 시 합성 프로필을 사용합니다.

```sh
npx wrangler dev --env local --local --ip 127.0.0.1 --port 8789
node scripts/writing-doc-preview.mjs
```

## 유지 관리 {#maintenance}

새로운 의존성에 대해 [크레딧에 대해](../../../content/about-credits.json)를 업데이트하고, `npm run notices`을 실행하여 `npx vitest run tests/aboutCredits.test.ts`을 확인하세요. 빌드된 사이트에서 소스 링크와 오프라인 라이센스 복사본을 확인하세요. 수정된 자산과 설치된 패키지를 문서화하세요.

[언어 탐지 트리](../../../src/shared/tree-language.ts)는 로컬에서 추가 소형 ELD 모델을 사용합니다. 탐지 방법이나 [분석기 선택](../../../docs/tree-analyzers.md)을 변경할 때 `npx vitest run tests/tree-language.test.ts tests/tree-analyzers.test.ts`을 확인하세요.

`npm run tree:lexicon`으로 트리 렉시콘을 재생성합니다. `scripts/build-dictionary.py --clause-frames <source-zip> --check`을 통해 변경된 추출을 확인합니다. 모호한 연결과 해결되지 않은 카테고리는 맥락 기반 검토가 필요합니다. [모델 재구성](../../../scripts/tree-neural/README.md) · [리소스 패키지](../../../community-content.md#reference-resources)

[소스 복구](../../../docs/project-backups.md) · [프로필 백업](../../../README.md#readme-backup) · [인증 설정](../../../worker/identity-setup.md) · [릴리스 및 복구](../../../docs/release-runbook.md)

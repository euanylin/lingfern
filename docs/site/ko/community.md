---
title: "오프라인용 커뮤니티 강좌 ZIP 제작과 배포"
description: "기여자가 말뭉치 출처, 이용 조건과 저작자를 확인해 강좌를 묶고 주제별 읽기와 듣기 자료의 설치를 검증하는 방법을 안내합니다."
---

## ZIP 파일 설치 {#installing-a-zip}

[자료실](https://lingfern.com/library)에서 **자료 가져오기 → ZIP 가져오기**를 선택하세요. 한 번에 최대 100개까지 선택할 수 있으며 파일당 한도는 100 MiB입니다. Lingfern은 먼저 전체 파일 수와 크기를 확인한 다음 하나씩 검증하고 설치합니다. 도중에 취소하거나 오류가 발생해도 설치한 자료는 그대로 남습니다. 완료된 개수를 확인한 뒤 남은 파일만 다시 가져오세요.

| 파일 종류 | 사용 방법 |
| --- | --- |
| 주제별 자료 또는 커뮤니티 수업 ZIP | 수업을 사용할 프로필에서 원본 파일을 가져오세요. 복구할 때 쓸 수 있도록 ZIP을 보관하세요. |
| 현재 공개 다운로드 목록에서 받은 ZIP | 다시 압축하지 말고 그대로 가져오세요. 브라우저가 ZIP을 목록과 대조한 뒤 각 파일을 검증합니다. 설치한 공개 자료는 같은 브라우저의 모든 프로필에서 사용할 수 있습니다. |
| **직접 다운로드만 가능(ZIP 없음)** 표시가 있는 자료 | **오프라인 콘텐츠**에서 해당 자료를 선택하고 **다운로드**를 누르세요. AJ-BERT, Stanza 패키지 두 개와 Hol-CCG가 해당됩니다. |
| 프로필, 글쓰기 또는 친구 백업 파일 | 각각 [백업](../../../README.md#readme-backup), [글쓰기](../../../docs/writing.md#storage-and-exchange), [친구 편집기](../../../docs/growth.md)에서 복원하세요. |

## 커뮤니티 수업 ZIP 만들기 {#building-a-community-lesson-zip}

[테스트용 패키지 예시](../../../tests/communityPack.test.ts)와 [수업 스키마](../../../src/shared/content.ts)를 참고하세요. JSON 파일은 UTF-8로 저장해 ZIP의 최상위에 두고 Store 또는 Deflate 방식을 사용하세요. 미디어 파일은 아래 표의 경로로 추가하세요. 전체를 상위 폴더로 감싸거나 디렉터리 자체를 별도 항목으로 추가하지 마세요. [검증 도구](../../../src/data/communityPack.ts)는 최대 2,000개 항목, 압축 해제 후 총 300 MiB까지 허용합니다.

| 파일 | 필수 내용 |
| --- | --- |
| `manifest.json` (≤ 64 KiB) | `format` 값은 `lingfern-community-content`, `version` 값은 `1`, `language` 값은 `en`으로 지정합니다. `id`에는 영문 소문자, 숫자, 하이픈을 1–64자 사용하고 첫 글자는 소문자나 숫자로 시작합니다. 수업의 목표 수준은 `levels`에, 모든 수업의 자료 수 합계는 `materialCount`에 적습니다. `files`에는 나머지 각 경로별로 압축을 푼 뒤의 바이트 수 `bytes`와 소문자 16진수 `sha256`를 지정합니다. |
| `sources.json` (≤ 1 MiB) | 서로 다른 ID를 가진 출처를 1~100개 나열합니다. 각 출처에 `id`, `title`, `author`, `license`, `attribution`이 필요합니다. 선택 항목인 `sourceUrl`은 HTTPS를 사용하세요. |
| `lessons.json` | 최대 5 MiB로, 고유 ID가 있는 수업 50개와 자료 총 100개까지 담을 수 있습니다. 수업마다 유효한 `sourceId`, `teaching`, `workedExample`과 각각 `rootId`가 있는 자료가 두 개 이상 필요합니다. 첫 번째 자료의 각 문항에는 `hints`에 힌트를 정확히 세 개씩 넣으세요. 다국어 필드에는 `en`, `zh-Hans`, `zh-Hant`가 모두 필요합니다. 검증을 마친 읽기 또는 듣기 말뭉치가 있을 때만 수업 목록을 비워 둘 수 있습니다. |
| 선택 항목 | `dictionary.json` (≤ 1 MiB)에는 용어, 정의, 예시 및 출처 ID를 포함하여 최대 1,000개의 항목을 포함할 수 있습니다. 콘텐츠에서 모든 미디어 파일을 참조하고 해시를 일치시켜야 합니다. `media/clip-1.mp3` (≤ 20 MiB) 또는 `media/map.png` (≤ 2 MiB)과 같은 경로를 사용하세요. |

한 수업에서 자료 ID, `rootId` 값, 문항 ID는 각 범주 안에서 중복될 수 없습니다. UTF-16 코드 단위로 자료 ID는 최대 160, 가져오기 전 `rootId` 값은 최대 85, 문항 ID와 `variantGroup` 값은 최대 80입니다.

선택지, 근거로 제시하는 구절, 순서를 정할 단계, 표의 행 이름은 각 항목 안에서 중복되지 않아야 합니다. 공백만 다르면 같은 항목으로 봅니다. 빈칸 문제에서는 같은 표현이 여러 번 나오더라도 원문에서 비울 위치를 정확히 지정하세요. 허용하는 모든 답은 해당 빈칸의 단어 수 제한을 지켜야 합니다.

문장 완성, 빈칸 채우기, 표 채우기 문제는 화면에 보이는 대로 입력해도 정답으로 인정해야 합니다. `accepted`의 각 답안에는 눈에 보이는 문자가 있어야 합니다. 복사한 단어에 소프트 하이픈이나 너비가 0인 줄 바꿈 문자가 있으면 해당 문자를 뺀 표기도 `accepted`에 추가하세요. 근거 구간의 위치가 바뀌지 않도록 원문은 그대로 두세요.

`completion`에서는 부호를 포함한 숫자 전체가 인용한 원문과 일치해야 합니다. `-US$5`와 `US$-5`는 같은 답으로 처리되므로 `accepted`에 한 가지만 적으세요. 대분수 `2½`와 `2 1/2`는 같은 답으로 처리합니다. `21/2`는 2분의 21을 뜻합니다.

여러 수업에서 같은 `rootId`를 사용할 수 있습니다. 자료 선택 목록에는 해당 자료가 한 번만 표시되고 수업 이름이 함께 나옵니다. 저장할 수 있는 자료 ID는 최대 32개이며, 주제와 문항 유형을 포함한 설정의 JSON 길이는 UTF-16 코드 단위 6,000개 이하여야 합니다. 한도를 넘는 수업도 과제 목록에서 열 수 있습니다.

직접 만든 수업에서 자동 선별로 모든 자료를 다룰 수 없고 모든 문항이 필터 조건에 맞으면 원래 문항을 연습에 사용할 수 있습니다. 10,000문항을 넘으면 각 자료의 문항 수에 비례해 선택하되 자료마다 첫 문항과 마지막 문항을 남깁니다. 한 문항의 하위 문항은 나누지 않습니다. 가져온 수업은 그대로 유지됩니다.

가져올 때 참조와 미디어를 확인하고 가져온 수업은 초안으로 표시합니다. 가져오기에 성공하면 파일 호환성만 확인된 것입니다. 출처의 이용 권한과 교육 적합성은 따로 검토하세요. 아래에서 말뭉치 전용 형식과 필수 고지를 확인할 수 있습니다.

## 주제별 읽기 및 듣기 자료 다운로드 {#reading-and-listening-topic-downloads}

[말뭉치 안내서](../../../content/corpus/README.md)에서 요구하는 근거 자료를 보관하세요. 변경된 참조 팩을 다시 만들기 전에 지원 대상 클라이언트가 여전히 필요로 하는 이전 팩을 [보관 목록](../../../content/retained-resource-packs.json)에 추가하세요. 검토한 입력으로 `npm run corpus:rebuild-packs`를 실행해 다시 빌드하고 검증하세요. 이 명령은 더 이상 쓰지 않는 압축 파일을 삭제합니다.

ZIP 내용이 바뀌면 새 URL을 사용하세요. [배포 안내서](../../../docs/release-runbook.md)에 따라 파일과 해당 카탈로그를 스테이징 환경에 함께 배치하세요.

### 패키지 입력 파일 재현 {#reproducing-package-inputs}

`private/corpus/teaching-contexts/inputs.json`와 함께 [수업 맥락 패키지 도구](../../../scripts/teaching-source-packs.mjs)를 사용합니다. [주제 확장](../../../scripts/topic-expansion-packs.mjs) 시 원본, 복구한 음성, 출처, 정렬 정보 및 [검토 기록](../../../docs/history/README.md)을 프로젝트 스냅샷과 별도로 보관하세요. 다시 빌드하기 전에 `--check`로 입력을 확인하세요.

여러 입력 파일을 처리할 때는 다음 예시의 경로와 분할 파일 수를 검증된 내보내기 디렉터리와 실제 보관한 분할 파일 수로 바꾸세요. 생성된 파일 내용을 기존 패키지 검증 기록과 대조하세요.

```sh
CORPUS_BULK_EXPORT=private/corpus/verified-export
RETAINED_READING_SHARDS=8
node scripts/topic-expansion-packs.mjs \
  "$CORPUS_BULK_EXPORT/reading-complete" "$CORPUS_BULK_EXPORT/reading-reviewed" \
  "$CORPUS_BULK_EXPORT/listening-recovered" --append-after="$RETAINED_READING_SHARDS" --bulk-reading \
  --listening-review="$CORPUS_BULK_EXPORT/listening-adjudication.json" --check
```

## 주제별 패키지 구조 {#topic-package-structure}

[읽기 말뭉치 레코드](../../../src/core/corpus.ts) · [듣기 말뭉치 레코드](../../../src/core/spokenCorpus.ts) · [ZIP 검증](../../../src/data/zip.ts) · [패키지 검증](../../../src/data/communityPack.ts) · [카탈로그](../../../src/shared/resourceCatalogue.ts)

인용문은 각각 따로 저장하고 같은 작품을 녹음한 파일에는 동일한 작품 식별자를 사용하세요. 이용 권한, 음질, 자료가 각 문항의 근거를 제공하는지 여부를 따로 확인하세요. 검토 보고서를 보관하고 사용이 보류된 자료의 범위를 유지하세요. 학습자 프로필을 복원한 뒤 패키지를 다시 설치할 수 있도록 원본 ZIP을 보관하세요.

## 참고 자료 {#reference-resources}

[공개 리소스 검증기](../../../src/data/resourcePack.ts)는 카탈로그에 등록된 그룹과 버전에 해당하는 현재 `lingfern-public-resources` 압축 파일을 허용합니다. 참고 자료 ZIP 파일 하나당 최대 2,000개 항목을 담을 수 있으며, 크기 제한은 압축 시 20 MiB, 압축 해제 시 40 MiB입니다. `manifest.json`도 항목 하나로 세고 압축 해제 후 전체 크기에 이 파일의 바이트 수를 포함하세요. 직접 다운로드만 가능한 그룹에는 이 ZIP 제한이 적용되지 않습니다. [런타임 카탈로그](../../../public/resources/catalogue.json)의 `downloads.packs`에는 다운로드 가능한 ZIP 파일, `offline.groups`에는 그룹별 파일, `sources.packs`에는 주제별 패키지가 나열됩니다. 이전 클라이언트용으로 보관한 패키지는 현재 카탈로그에서 설치할 수 없을 수도 있습니다.

[다운로드 및 ZIP 가져오기](../../../README.md#readme-offline) · [구문 분석 모델](../../../README.md#readme-syntax-tree) · [모델 다시 빌드](../../../scripts/tree-neural/README.md) · [패키지 생성 도구](../../../scripts/resource-packs.mjs)

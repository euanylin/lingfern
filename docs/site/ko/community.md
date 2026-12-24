---
title: "오프라인용 커뮤니티 강좌 ZIP 제작과 배포"
description: "기여자가 말뭉치 출처, 이용 조건과 저작자를 확인해 강좌를 묶고 주제별 읽기와 듣기 자료의 설치를 검증하는 방법을 안내합니다."
---

## ZIP 파일 설치 {#installing-a-zip}

[자료실](https://lingfern.com/library)에서 **자료 가져오기 → ZIP 가져오기**를 선택합니다. 한 번에 최대 100개까지 선택할 수 있으며 파일당 용량 제한은 100 MiB입니다. Lingfern은 개수와 크기를 확인한 뒤 각 파일을 검증하고 설치합니다. 중간에 실패하거나 취소해도 설치가 끝난 자료는 유지됩니다. 누락된 패키지만 다시 설치하세요.

| 당신이 가지고 있는 것 | 어디에서 사용할 수 있나요? |
| --- | --- |
| 주제 또는 커뮤니티 수업 ZIP | 수업을 사용할 프로파일에서 원본 파일을 임포트하고, 복구를 위해 ZIP 파일을 보관합니다. |
| 현재 공개 다운로드 촉진에서 ZIP 파일 | 압축을 다시 패킹하지 않고 가져옵니다. 브라우저는 압축을 카탈로그와 비교하여 개별 파일을 검증합니다. 설치된 공용 자원은 해당 브라우저의 프로파일 간에 공유됩니다. |
| **직접 다운로드만 가능, ZIP 아님** | **오프라인 콘텐츠**에서 선택하고 **다운로드**을 선택하세요. 이는 AJ-BERT, Stanza 패키지 두 개 및 Hol-CCG를 포함합니다. |
| 프로필, 글쓰기 또는 동반 아카이브 | 각각 [백업](../../../README.md#readme-backup), [글쓰기](../../../docs/writing.md#storage-and-exchange) 또는 [동반 편집기](../../../docs/growth.md)에서 복원합니다. |

## 커뮤니티 수업 ZIP 만들기 {#building-a-community-lesson-zip}

[테스트된 패키지 예제](../../../tests/communityPack.test.ts) 및 [레슨 스키마](../../../src/shared/content.ts)를 사용하세요. 압축 아카이브의 루트에 파일을 저장하세요. UTF-8 JSON 형식을 사용하고, 일반 저장 또는 압축된 엔트리만 사용하며, 포함된 디렉터리 없이 처리하세요. [검증기](../../../src/data/communityPack.ts)은 최대 2,000개의 항목과 300 MiB의 압축 해제 크기를 지원합니다.

| 파일 | 필수 내용 |
| --- | --- |
| `manifest.json` | `format`는 `lingfern-community-content`이고, `version`는 `1`이며, `language`는 `en`입니다. `id`을 제공하되, 1–64 사이의 소문자, 숫자, 하이파en으로 구성되며, 처음에 문자 또는 숫자로 시작해야 합니다. 수업 목표 `levels`과 수업 전체 `materialCount`를 명시하세요. `files`에서 다른 모든 경로를 그 압축되지 않은 `bytes`과 소문자 16진수 `sha256`으로 매핑합니다. |
| `sources.json` | 유니크 ID를 가진 1–100 소스 목록. 각 항목은 `id`, `title`, `author`, `license` 및 `attribution`를 필요로 한다. HTTPS를 사용하여 선택적으로 `sourceUrl`을 제공합니다. |
| `lessons.json` | 유니크 ID를 가진 최대 50개의 수업과 총 최대 100개의 자료를 포함합니다. 각 수업은 유효한 `sourceId`를 필요로 하며, 각 자료는 유효한 `rootId`을 필요로 합니다. 유효한 읽기 또는 말하기 코르pus를 포함한 패키지만 비어 있는 수업 목록을 제공할 수 있습니다. |
| 선택 항목 | `dictionary.json`에는 용어, 정의, 예시 및 출처 ID를 포함하여 최대 1,000개의 항목을 포함할 수 있습니다. 콘텐츠에서 모든 미디어 파일을 참조하고 해시를 일치시켜야 합니다. `media/clip-1.mp3` 또는 `media/map.png`과 같은 경로를 사용하세요. |

인포트는 참고 자료와 미디어를 확인하고, 가져온 수업을 초안 상태로 표시합니다. 성공적인 인포트는 파일 호환성만 확인합니다. 원본 권한과 수업 적합성은 별도로 확인해야 합니다. 아래에서 특별한 코르pus 형식과 그에 따른 요구 사항을 설명합니다.

## 주제별 읽기 및 듣기 자료 다운로드 {#reading-and-listening-topic-downloads}

[corpus guide](../../../content/corpus/README.md)에 따라 보관해야 할 증거를 유지합니다. 변경된 참조 팩을 재구성하기 전에, 지원되는 클라이언트가 여전히 필요로 하는 이전 버전을 [보관 목록](../../../content/retained-resource-packs.json)에 추가합니다. `npm run corpus:rebuild-packs`을 통해 검토된 입력 기반으로 재구성하고 확인하여 오래된 아카이브를 제거합니다.

ZIP 바이트가 변경될 경우 새 버전의 URL을 사용합니다. 정확한 리소스와 카탈로그를 스테이징하기 위해 [리lease 러닝북](../../../docs/release-runbook.md)을 따릅니다.

### 패키지 입력 파일 재현 {#reproducing-package-inputs}

`private/corpus/teaching-contexts/inputs.json`와 함께 [수업 맥락 패키지 도구](../../../scripts/teaching-source-packs.mjs)를 사용합니다. [주제 확장](../../../scripts/topic-expansion-packs.mjs) 시 원본, 복구한 음성, 출처, 정렬 정보 및 [검토 기록](../../../docs/history/README.md)을 프로젝트 스냅샷과 별도로 보관하세요. 다시 빌드하기 전에 `--check`로 입력을 확인하세요.

대량 입력 세트의 경우 확인된 xuất 디렉토리와 유지된 샤드 수를 대체합니다. 생성된 바이트를 사용 가능한 패키지 증거와 비교합니다.

```sh
CORPUS_BULK_EXPORT=/path/to/verified/export
RETAINED_READING_SHARDS=8
node scripts/topic-expansion-packs.mjs \
  "$CORPUS_BULK_EXPORT/reading-complete" "$CORPUS_BULK_EXPORT/reading-reviewed" \
  "$CORPUS_BULK_EXPORT/listening-recovered" --append-after="$RETAINED_READING_SHARDS" --bulk-reading \
  --listening-review="$CORPUS_BULK_EXPORT/listening-adjudication.json" --check
```

## 주제별 패키지 구조 {#topic-package-structure}

[읽기 기록](../../../src/core/corpus.ts) · [청취 기록](../../../src/core/spokenCorpus.ts) · [ZIP 검증](../../../src/data/zip.ts) · [패키지 검증](../../../src/data/communityPack.ts) · [카탈로그](../../../src/shared/resourceCatalogue.ts)

인용을 별도로 유지하고 녹음 기록 간에 기반 작업의 정체성을 보존합니다. 출처 권리, 오디오 품질 및 질문에 대한 지원은 독립적인 결정입니다. 검토 보고서 및 보관 자료는 원래 범위를 유지합니다. 학습자 프로필 복구 후 복구를 위해 원본 ZIP 파일을 보관합니다.

## 참고 자료 {#reference-resources}

[공개 자산 검증기](../../../src/data/resourcePack.ts)는 지정된 그룹 및 버전에 대한 현재 `lingfern-public-resources` 압축 아카이브를 수용합니다. 제한은 20 MiB 압축 및 40 MiB 압축 해제입니다. [실행 카탈로그](../../../public/resources/catalogue.json)를 확인하여, `downloads.packs` 아래에 있는 다운로드 가능한 ZIP 파일들을 확인하세요. 또한, `offline.groups` 아래에는 개별 파일 목록이 있으며, `sources.packs` 아래에는 각 주제별 패키지들이 있습니다. 구형 클라이언트를 위해 남아 있는 패키지는 현재의 카탈로그에서는 설치할 수 없습니다.

[다운로드 및 ZIP 임포트](../../../README.md#readme-offline) · [문법 모델](../../../README.md#readme-syntax-tree) · [모델 재구성](../../../scripts/tree-neural/README.md) · [팩커지](../../../scripts/resource-packs.mjs)

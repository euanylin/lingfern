---
title: "굴절 패러다임을 활용한 다국어 어형 분석"
description: "독일어, 러시아어, 폴란드어, 헝가리어, 핀란드어의 굴절표 출처와 어형을 바탕으로 어간을 추정할 때의 한계를 설명합니다."
---

`content/morphology-{de,ru,pl,hu,fi}.json`에 있는 수정된 사전, `content/morphology-paradigm-profiles.json`에 있는 문자 수, 그리고 원본 기반 테스트 항목은 [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/)에 따라 공유됩니다. [전체 텍스트](../../../public/ipa/CC-BY-SA-3.0.txt)는 오프라인에서 사용 가능합니다. 아래 프로젝트와 기여자들을 인용하고, Lingfern 기여자들을 인용하며, 이 데이터의 변형에 대한 수정 사항을 명시하고, 공유 조건을 유지합니다.

## 출처 {#sources}

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). Lingfern은 독일어, 러시아어, 폴란드어, 홍가르시아, 페니시어의 파생형 및 러시아어, 홍가르시아, 페니시어의 변형에 대해 [v1 릴리스](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a)를 사용합니다. 위키토네리아 편집자들의 기여를 인식합니다.
- Khuyagbaatar Batsuren · [SIGMORPHON 2022 공유 작업 팀](https://aclanthology.org/2022.sigmorphon-1.11/)입니다. [러시아 및 헝가리어 단어 수준 훈련 세트](https://github.com/sigmorphon/2022SegmentationST/tree/ac161e1107e423577e922b05f8c43c6ebad6722a/data)는 세그먼테이션 증거와 정확한 복합어 쌍을 제공합니다. 개발 및 테스트 라벨은 선택적 비교 명령에만 사용됩니다.
- [UniMorph 프로젝트](https://unimorph.github.io/) 및 그 기여자. [독일어](https://github.com/unimorph/deu/tree/d226d2112d3490d8f04ece10d4538123d4297a39) 및 [헝가리어](https://github.com/unimorph/hun/tree/20d5e04211bbab3dd689c99637356a8eab7c5fd7)는 영어 위키단어사전에 대한 인용을 제공. 헝가리어 변환은 크리스토 키로프, 레이너 코터럴 및 향자바타르 바츠렌이 수행하였으며, 검증은 줄리트 악스와 가보르 벨라가 수행. [러시아어](https://github.com/unimorph/rus/tree/50dcabfd0a04bd4d187ffb0d5cdd54af94863dec) 및 [핀란드어](https://github.com/unimorph/fin/tree/fe0a2707244ed2ce2fe5d92a4a57c92271b32e1f) 버전은 위키피디아 기여자들에게 인용을 제공.
- [UniMorph Polish](https://github.com/unimorph/pol/tree/021f30fde6529be8433ec2f0e41b062f1c694c4c) · `pol.xz` · [Słownik gramatyczny języka polskiego (SGJP)](https://sgjp.pl/). 저자 · Marcin Woliński, Zygmunt Saloni, Robert Wołosz, Włodzimierz Gruszczyński, Danuta Skowrońska & Zbigniew Bronk. UniMorph 변환 · Witold Kieraś. Saloni et al., *Słownik gramatyczny języka polskiego*, 제3판 (2015). Woliński & Kieraś, *The On-Line Version of Grammatical Dictionary of Polish* (LREC 2016). 별도의 위키낱말사전 파일 `pol`은 비교에만 사용합니다.
- 트레이스는 아빈ash 보자나피의 [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs)을 기반으로 개선되었습니다. 원본 [MIT 공지](../../../public/licenses/english-morphology/Crosstem-MIT.txt)는 이 구현과 함께 제공됩니다.

## 변경 사항 및 제약 {#modifications-and-limits}

Lingfern은 맞춤법을 NFC 형식으로 정규화하고, 단어, 타입된 파생형, 특성 묶음 및 확인된 레마별 수정을 유지합니다. 행을 중복 제거하고, 지원되지 않는 다단어 및 부정 파라다임을 제외하며, 동일한 수정을 그룹화하고 각 사전을 별도로 압축합니다. 문자 수에 따라 라틴 문자 기반 검색 순서를 결정한다. 도출을 확립하지 않는다. 복합어 추측, 생산적 확장 및 경쟁적인 읽기들은 불확실하게 표시된다.

- 독일어 루프업에서 경우를 무시합니다. 컴파일러는 무한형 증거로부터 분리 가능한 입자들을 복원하고, 자르기 쉬운 복합어를 제외하며, -e 끝에 있는 보존된 형태와 함께 현대적 무표기 대명사 형태를 추가합니다. 분석기는 연결 요소와 경우 접미사를 구분하고, 연속되지 않은 부사형 표시를 처리합니다.
- 러시아어 룩업은 ё 기호가 누락되었을 경우 대체로 사용한다. 컴파일러는 최종 하드 사이그너를 최신화하고, 여러 출처 간의 갭을 채우며, 과거분사와 중복되는 형태를 가진 템프를 필터링한다. 반사 후위 접미사는 별도로 확인된 유한 형태 뒤에 따라올 수 있다. 연결된 명사들은 완전한 형태와 오 또는 에 주변의 표면 기초 형태를 유지한다. 복합형 형태는 별도로 나열된다.
- -sz 및 -cie를 가진 second-person 형태의 태그는 복수와 단수에 맞춰 정렬됩니다. 완성형 동사의 합성 비과거 형태는 미래 시제를 받습니다. 동사의 부정형 및 동사 명사는 그들의 변형을 유지합니다. 컴파일러는 최종 NEG 라벨이 누락된 부정적 활성 부사형도 제외한다.
- 헝가리어는 외부 경우 표지와 함께 나타나는 소유형을 사용하며, 통합된 접미사까지 포함한다. 페인스는 소유를 나타내는 경우와 소유형이 결합된 클리틱 시퀀스를 허용한다. 컴파일러는 소유하거나 형태가 변화한 단어를 새 레마로 지정하는 예를 필터링한다. 선택한 페인의 부사형 클래스를 käsi, vuosi, kieli, päivä 및 sade로 확장합니다. 페인의 주체 명사는 -aja/-äjä와 -ija/-ijä에 대해 별도의 클래스를 사용합니다.
- `scripts/morphology-supplements.mjs`는 추가적인 파라다임, 타입 수정 및 관계를 낮은 우선순위로 제공합니다. 이러한 분석은 단어를 고립하여 분석한 특정 읽기들을 설명합니다. 어휘화된 의미, 방언, 이름, 이상한 복합어 및 매우 생산적인 형태는 수동 분석이 필요할 수 있습니다.

## 빌드 재현 {#reproduction}

프로젝트 Node 버전 및 의존성과 `xz` 명령어를 사용합니다. 원본 바이트를 `scripts/morphology-paradigms-sources.json`의 바이너리 이름 하위에 저장합니다. 이 목록에는 변경되지 않는 URL과 SHA-256 값이 포함되어 있습니다. 16 빌드 입력은 5개의 MorphyNet 파생 테이블, 3개의 형태 변화 테이블(러시아 ZIP을 그대로 유지), 2개의 SIGMORPHON 훈련 파일, 그리고 UniMorph `deu`, `rus`, `pol.xz`, `hun`, `fin.1`, `fin.2`입니다. 두 압축된 입력을 풀지 말고 이름을 바꾸지 말라.

```sh
node --max-old-space-size=4500 scripts/morphology-paradigms.mjs /path/to/files --check
node scripts/morphology-paradigms-benchmark.mjs --check
node scripts/morphology-paradigms-benchmark.mjs --review --check
node scripts/morphology-paradigms-benchmark.mjs --evaluation
node scripts/morphology-paradigms-benchmark.mjs --index
node scripts/morphology-paradigms-benchmark.mjs --projections
node scripts/morphology-paradigms-benchmark.mjs ru /path/to/files/rus.word.test.gold.tsv
node scripts/morphology-paradigms-benchmark.mjs hu /path/to/files/hun.word.test.gold.tsv
node scripts/morphology-paradigms-benchmark.mjs de /path/to/files/deu.inflectional.v1.tsv
node scripts/morphology-paradigms-benchmark.mjs pl /path/to/files/pol
```

컴파일 시 `--check`을 제거하여 모든 사전과 조회 프로파일을 재생성합니다. 일반적인 빌드 및 실행 시간 분석은 이러한 저장소에 접근할 필요가 없습니다.

리그레션, 리뷰 및 필터링되지 않은 원본 샘플은 각 언어마다 별도의 어휘를 사용한다. 리뷰 세트는 경쟁 사례 및 표시되지 않은 복합어를 필터링한 후 원본 예시를 검토한다. 필터링되지 않은 세트는 이러한 갈등 사례를 유지하여 진단에 사용한다. 선택적 SIGMORPHON 비교는 레프 시퀀스를 측정하지만, 내부 연결, 카테고리 또는 부사형 정확성을 확인할 수 없습니다. 독립적인 독일 MorphyNet 및 폴란드 UniMorph 파일은 명사 사전 중복을 레마, 맞춤법, 경우 및 수에 따라 측정합니다. 업스트림 소스가 중복됩니다.

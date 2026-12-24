---
title: "영어 어근, 접사 및 굴절형 분석"
description: "분석기가 같은 어근을 공유하는 단어들의 관계를 따라 가능한 단어 형성 과정을 찾고 품사와 철자 변화에 따라 분석 후보의 순위를 매기는 방식을 설명합니다."
---

[프랑스어](../../../public/licenses/french-morphology/README.md), [이탈리아, 스페인 및 포르투갈](../../../public/licenses/romance-morphology/README.md) 및 [독일, 러시아, 폴란드, 흐르니안 및 페인](../../../public/licenses/paradigm-morphology/README.md) 분석기들은 동일한 그래프 탐색을 사용합니다. 각 연결된 공지에서는 데이터, 필터링, 라이선스 및 재구성 절차에 대한 정보가 제공됩니다.

## 알고리즘 {#algorithm}

Lingfern은 아빈ash 보자나피리의 [Crosstem 탐색](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs)을 개선한 버전을 사용합니다. 이 구현에는 [원본 MIT 공지](../../../public/licenses/english-morphology/Crosstem-MIT.txt)가 함께 포함되어 있습니다. Lingfern은 부모 링크를 기반으로 하는 폭포 탐색을 유지하며, 영어 가족 크기를 등급 신호로 사용합니다. 각 경로의 카테고리 및 연결 기록을 추적하며, 여러 경로가 동일한 기저에 도달할 수 있도록 지원하고, TypeScript에서 중간 구성 요소, 복합어 및 변형을 재구성합니다. 브라우저는 Python 또는 Rust 서비스 없이 실행됩니다.

## 데이터 {#data}

`content/morphology-en.json`에 포함된 수정된 영어 형태 지수는 [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/)에 따라 배포됩니다. [전체 라이선스](../../../public/ipa/CC-BY-SA-3.0.txt)는 오프라인에서 사용 가능합니다. 원본 자료는 각각의 라이선스 조건을 유지합니다.

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia (2021), [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). Lingfern은 MorphyNet의 [English v1](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/eng) 및 Wiktionary 기여자들로부터 [CC BY-SA 3.0](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license)을 사용합니다. Lingfern은 맞춤법 변화를 필터링하고, 카테고리 전이를 검사하며, 접두사에 따라 라이센스된 기초 단어들을 그룹화하고, 형태 변화 예외를 유지합니다.
- Khuyagbaatar Batsuren · [SIGMORPHON 2022 공유 작업 팀](https://aclanthology.org/2022.sigmorphon-1.11/), [영어 단어 수준 훈련 데이터](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv), [CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). 이 작업은 Wiktionary 기여자들의 작업, UniMorph, MorphyNet 및 Universal Dependencies를 통합한다. Lingfern은 복합어 경계를 추출하고 구성 요소를 사전과 비교하여 검증합니다. 추가적인 결합 형태는 반복적인 구성 요소와 사전 증거를 활용합니다. 트리 구조와 후보 순위는 Lingfern의 개선된 버전입니다.
- [오픈 영어 워드넷 2025](https://github.com/globalwordnet/english-wordnet/releases/tag/2025-edition) 및 프린스턴 워드넷. Lingfern은 단어 클래스, 변형 및 어휘 관계를 추출하여 지표를 검증하고 보완합니다. [사전 저작권 정보](../../../public/dictionary/oewn-2025/README.md), [CC BY 4.0](../../../public/dictionary/oewn-2025/LICENSE.md) 및 [프린스턴 워드넷 라이센스](../../../public/dictionary/oewn-2025/WNDB_License.txt)를 참조하세요.

## 빌드 재현 {#reproduction}

다음 네 개의 공개 파일을 소스 트리 외부에 있는 로컬 디렉터리에 함께 저장하세요. 컴파일러는 사용 전에 그들의 SHA-256 디지스트를 확인합니다.

- [eng.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.derivational.v1.tsv)
- [eng.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.inflectional.v1.tsv)
- [eng.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv)
- [english-wordnet-2025-json.zip](https://en-word.net/static/english-wordnet-2025-json.zip)

프로젝트 루트에서 `node scripts/morphology-lexicon.mjs /path/to/files --check`을 실행하여 컴파일된 인덱스를 바이트 단위로 비교합니다. `--check`을 생략하면 이를 재생성합니다. 일반 빌드와 앱은 커밋된 인덱스를 사용합니다. 이 다운로드 없이도 정상적으로 작동합니다.

## 평가 {#evaluation}

구성 요소 구조, 연결, 맞춤, 카테고리 및 편집 검사를 `node_modules/.bin/vitest run tests/morphology.test.ts tests/structure-tree.test.ts`으로 실행합니다. 복합어, 비정형 형태 및 이상 형태를 포함한 모든 파생 형태 간의 맞춤 복원 및 연결 링크를 검사하는 `node scripts/morphology-benchmark.mjs --index`을 실행합니다. 단일 노드 결과를 포함하지만 언어학적 정확성은 평가하지 않습니다.

분리된 세그먼테이션 디버이를 위해 [SIGMORPHON 영어 테스트 라벨](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.test.gold.tsv)을 소스 트리 외부에 저장하고 `node scripts/morphology-benchmark.mjs /path/to/eng.word.test.gold.tsv`을 실행합니다. 컴파일러는 이 파일을 절대 읽지 않습니다. 디버이에서는 소문자 ASCII 단어의 정확한 레이블 순서를 확인합니다. 첫 번째 선택과 임의 후보 매칭을 별도로 보고합니다. 소스는 MorphyNet과 중복됩니다. 라벨은 연결 순서, 단어 클래스 또는 대안 해석을 평가하지 않습니다. 특히, 불규칙 형태는 하나의 표면 세그먼트를 가지면서도 다른 기초 레마를 가질 수 있다.

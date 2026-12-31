---
title: "영어 어근, 접사 및 굴절형 분석"
description: "분석기가 같은 어근을 공유하는 단어들의 관계를 따라 가능한 단어 형성 과정을 찾고 품사와 철자 변화에 따라 분석 후보의 순위를 매기는 방식을 설명합니다."
---

[프랑스어](../../../public/licenses/french-morphology/README.md), [이탈리아어·스페인어·포르투갈어](../../../public/licenses/romance-morphology/README.md), [독일어·러시아어·폴란드어·헝가리어·핀란드어](../../../public/licenses/paradigm-morphology/README.md) 분석기는 같은 방식으로 그래프를 탐색합니다. 각 링크에서 데이터 출처, 선별 기준, 이용 허가 조건과 사전 재구성 방법을 확인할 수 있습니다.

## 알고리즘 {#algorithm}

Lingfern은 Avinash Bhojanapalli의 [Crosstem 탐색 알고리즘](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs)을 응용하며 [MIT 라이선스 원문](../../../public/licenses/english-morphology/Crosstem-MIT.txt)을 함께 제공합니다. 부모 노드를 따라 너비 우선 탐색을 수행하고 영어 단어군의 크기를 순위에 반영합니다. 경로별로 품사와 결합 순서를 기록하며 여러 경로가 같은 어기에 도달할 수 있습니다. 중간 구성 성분과 합성어, 굴절형은 TypeScript로 복원합니다. 브라우저에서 실행할 때 Python이나 Rust 서비스가 필요하지 않습니다.

## 데이터 {#data}

영어 형태론 색인을 조정한 `content/morphology-en.json` 파일과 이 색인을 바탕으로 만든 사전 검색용 표 `src/shared/dictionary-inflections.json` 파일은 [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/) 라이선스에 따라 배포됩니다. [라이선스 전문](../../../public/ipa/CC-BY-SA-3.0.txt)은 오프라인에서도 읽을 수 있습니다. 원본 자료에는 각각의 이용 조건이 적용됩니다.

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia (2021), [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). MorphyNet과 Wiktionary 기여자의 [영어 자료](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/eng)에는 [CC BY-SA 3.0](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license) 라이선스가 적용됩니다. Lingfern은 철자 변화를 선별하고 품사 전환을 확인하며 조건을 충족하는 어기를 접사별로 분류하고 불규칙 굴절형을 보존합니다.
- Khuyagbaatar Batsuren과 [SIGMORPHON 2022 공동 과제 팀](https://aclanthology.org/2022.sigmorphon-1.11/), [영어 단어 단위 훈련 자료](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv), [CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). 이 과제는 Wiktionary 기여자의 성과와 UniMorph, MorphyNet, Universal Dependencies의 자료를 통합합니다. Lingfern은 합성어 내부의 경계를 추출하고 구성 요소를 사전과 대조합니다. 반복해서 나타나는 요소와 사전 기록을 바탕으로 붙여 쓴 형태도 보완합니다. 단어 구조를 나타내는 트리와 분석 후보의 순위는 이 자료를 바탕으로 Lingfern이 자체적으로 생성합니다.
- [Open English WordNet](https://github.com/globalwordnet/english-wordnet/releases/tag/2025-edition)과 Princeton WordNet. Lingfern은 품사, 굴절형, 어휘 관계를 추출해 색인을 검증하고 보완합니다. [사전 출처](../../../public/dictionary/oewn-2025/README.md), [CC BY 4.0](../../../public/dictionary/oewn-2025/LICENSE.md), [Princeton WordNet 라이선스](../../../public/dictionary/oewn-2025/WNDB_License.txt)를 참조하세요.

## 빌드 재현 {#reproduction}

다음 네 개의 공개 파일을 소스 트리 외부에 있는 로컬 디렉터리에 함께 저장하세요. 컴파일러는 사용 전에 각 파일의 SHA-256 해시를 확인합니다.

- [eng.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.derivational.v1.tsv)
- [eng.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.inflectional.v1.tsv)
- [eng.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv)
- [english-wordnet-2025-json.zip](https://en-word.net/static/english-wordnet-2025-json.zip)

프로젝트 루트에서 `node scripts/morphology-lexicon.mjs /path/to/files --check`을 실행하여 컴파일한 색인과 저장소에 있는 색인을 바이트 단위로 비교합니다. `--check`을 빼면 색인을 다시 생성합니다. 일반 빌드와 앱은 저장소에 있는 색인을 사용하므로 원본 파일을 다운로드할 필요가 없습니다.

## 평가 {#evaluation}

`node_modules/.bin/vitest run tests/morphology.test.ts tests/structure-tree.test.ts` 명령으로 구성 성분의 구조, 접사의 결합, 철자, 품사와 편집기 동작을 확인합니다. `node scripts/morphology-benchmark.mjs --index` 명령으로 수록된 파생어, 합성어, 불규칙형의 철자가 복원되는지, 접사가 올바른 대상에 연결되는지 확인합니다. 노드가 하나뿐인 분석도 포함하며 언어학적 정확성은 평가하지 않습니다.

형태소 분할 결과를 별도로 확인하려면 [SIGMORPHON 영어 테스트 라벨](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.test.gold.tsv)을 소스 트리 밖에 저장하고 `node scripts/morphology-benchmark.mjs /path/to/eng.word.test.gold.tsv` 명령을 실행하세요. 컴파일러는 이 파일을 읽지 않습니다. 소문자 ASCII 문자로만 이루어진 단어에 대해 잎 노드의 레이블 순서가 정답과 정확히 일치하는지 확인합니다. 첫 번째 후보가 일치한 경우와 후보 중 하나라도 일치한 경우를 따로 집계합니다. 자료 출처는 MorphyNet과 일부 겹칩니다. 이 레이블로는 접사의 결합 순서, 품사 또는 다른 해석의 타당성을 평가할 수 없습니다. 불규칙형은 표면에서 한 부분으로만 분석되더라도 사전의 표제어와 다를 수 있습니다.

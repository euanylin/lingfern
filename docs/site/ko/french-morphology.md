---
title: "프랑스어 형태소 사전 구축과 평가"
description: "프랑스어 MorphyNet 등의 자료에서 항목을 선별해 색인으로 변환하는 과정과 이용 조건, 재현 및 평가 절차를 살펴봅니다."
---

## 출처 및 이용 조건 {#sources-and-terms}

Lingfern은 `content/morphology-fr.json` 파일의 수정된 프랑스어 색인을 [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/) 라이선스에 따라 배포합니다. [라이선스 전문](../../../public/ipa/CC-BY-SA-3.0.txt)은 오프라인에서도 읽을 수 있습니다. 원본 프로젝트와 위키낱말사전 및 Lingfern 기여자를 명시하세요. 변경 내용을 밝히고 이 데이터를 수정할 때 적용되는 동일조건변경허락 조항을 유지하세요.

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/), [프랑스어 자료](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/fra). [원본 라이선스](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license)는 Wiktionary에서 가져온 단어 쌍, 범주, 굴절형, 분할 정보에 적용됩니다.
- Khuyagbaatar Batsuren, [SIGMORPHON 2022 공동 과제 팀](https://aclanthology.org/2022.sigmorphon-1.11/), [프랑스어 단어 분할 훈련 자료](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv), [CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). 이 과제는 Wiktionary, MorphyNet, UniMorph, Universal Dependencies의 자료를 바탕으로 합니다. Lingfern은 훈련 자료에서 복합어 구성 요소의 경계, 분할하지 않는 단어와 반복되는 어간을 찾습니다.
- [UniMorph 기여자들이 제공한 프랑스어 굴절표](https://github.com/unimorph/fra/tree/f672f8cceb2d5f5a1e2241b5622c8845f8274635), [CC BY-SA 3.0](https://github.com/unimorph/fra/blob/f672f8cceb2d5f5a1e2241b5622c8845f8274635/README.md). Lingfern은 굴절 사전에 이미 수록된 동사에 한해 빠진 활용형을 보충합니다.
- 프랑스어와 [영어 분석기](../../../public/licenses/english-morphology/README.md)는 모두 부모 노드를 따라 너비 우선 탐색을 수행합니다. Avinash Bhojanapalli의 [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs)을 응용한 부분에는 [MIT 라이선스](../../../public/licenses/english-morphology/Crosstem-MIT.txt)가 적용됩니다.

Lingfern은 유니코드를 정규화하고 문법 자질을 대응시킵니다. 서로 충돌하는 항목과 구조가 불분명한 분석을 제외하고 불규칙형을 보완합니다. 표면형의 철자 변화를 기록하고 허용되는 변환 규칙을 굴절 유형별로 묶습니다. 분석기는 기기에서 트리를 복원해 후보의 순위를 정합니다. 추정한 관계와 중의적인 분석은 직접 확인해야 합니다. 표제어, 철자, 사용역과 분석 방식에 따라 수록 범위가 달라집니다.

## 빌드 재현 {#reproduction}

이 네 파일을 저장소 밖의 한 디렉터리에 넣으세요. 컴파일러는 사용 전에 각 파일의 SHA-256 해시를 확인합니다.

- [fra.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.derivational.v1.tsv)
- [fra.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.inflectional.v1.tsv)
- [fra.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv)
- [fra](https://raw.githubusercontent.com/unimorph/fra/f672f8cceb2d5f5a1e2241b5622c8845f8274635/fra)

프로젝트 루트에서 `node scripts/morphology-french.mjs /path/to/files --check`을 실행하여 인덱스를 바이트 단위로 비교합니다. `--check`을 생략하면 다시 생성합니다. 앱과 일반 빌드는 원본 자료를 제공하는 서버에 접속할 필요 없이 컴파일된 데이터를 사용합니다.

## 평가 {#evaluation}

`node scripts/morphology-french-benchmark.mjs` 명령으로 로컬 회귀 테스트를 실행합니다. `--index`를 붙이면 내장 색인 전체의 구조와 철자를 검사합니다. 형태소 분할 결과를 별도로 확인하려면 원본 [프랑스어 테스트 레이블](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.test.gold.tsv) 파일의 경로를 지정합니다. 컴파일러는 이 파일을 읽지 않습니다. 분할 레이블은 잎 노드의 배열만 나타내며 색인과 같은 원본 자료를 사용합니다. 접사의 결합 순서나 어떤 형태 분석이 적절한지는 평가할 수 없습니다.

---
title: "프랑스어 형태소 사전 구축과 평가"
description: "프랑스어 MorphyNet 등의 자료에서 항목을 선별해 색인으로 변환하는 과정과 이용 조건, 재현 및 평가 절차를 살펴봅니다."
---

## 출처 및 이용 조건 {#sources-and-terms}

Lingfern은 자체 수정된 프랑스어 인덱스를 `content/morphology-fr.json`에서 [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/)에 따라 제공합니다. [라이선스 텍스트](../../../public/ipa/CC-BY-SA-3.0.txt)는 오프라인에서 사용 가능합니다. 출처 프로젝트, 위키단어 기여자 및 Lingfern 기여자들을 인용하고, 변경 사항을 명시하며, 수정된 데이터에 적용되는 공유 조건을 유지하세요.

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/), [French v1](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/fra). [소스 라이센스](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license)는 위키단어리에서 파생된 쌍, 카테고리, 어형 및 분절을 포함합니다.
- Khuyagbaatar Batsuren · [SIGMORPHON 2022 공유 작업 팀](https://aclanthology.org/2022.sigmorphon-1.11/), [프랑스어 단어 훈련 분할](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv), [CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). 이 작업은 Wiktionary, MorphyNet, UniMorph 및 Universal Dependencies를 활용합니다. Lingfern은 이 분할을 복합 단어 경계, 전체 단어 및 반복되는 기초 형태의 증거를 위해 사용합니다.
- [UniMorph 기여자, 프랑스 파라다임](https://github.com/unimorph/fra/tree/f672f8cceb2d5f5a1e2241b5622c8845f8274635), [CC BY-SA 3.0](https://github.com/unimorph/fra/blob/f672f8cceb2d5f5a1e2241b5622c8845f8274635/README.md). Lingfern은 어휘에 기록된 동사에 대해 누락된 셀을 유지합니다.
- Lingfern은 [English analyzer](../../../public/licenses/english-morphology/README.md)에 breadth-first traversal의 부모 링크를 공유하며, 이는 Avinash Bhojanapalli가 개발한 [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs)에서 유래했습니다. 해당 수정 버전에 적용되는 [MIT notice](../../../public/licenses/english-morphology/Crosstem-MIT.txt)는 그에 따라 적용됩니다.

Lingfern은 Unicode를 정규화하고 문법적 특성들을 맵핑하며, 충돌하는 항목과 투명하지 않은 분석을 필터링하고, 비정상적인 형태를 보완하며, 표면 스피닝 변화를 기록하고, 라이센스된 리라이트를 파라다임에 따라 그룹화합니다. 분석기는 트리들을 재구성하고 장치에서 대안들을 우선순위를 부여합니다. 추론된 관계 및 모호한 해석은 검토가 필요합니다. 커버리지(보도)는 렌마, 맞춤법, 등급, 분석에 따라 달라집니다.

## 빌드 재현 {#reproduction}

이 네 개의 파일을 저장소 외부에 함께 저장하세요. 컴파일러는 각 SHA-256을 사용 전에 확인합니다.

- [fra.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.derivational.v1.tsv)
- [fra.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.inflectional.v1.tsv)
- [fra.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv)
- [fra](https://raw.githubusercontent.com/unimorph/fra/f672f8cceb2d5f5a1e2241b5622c8845f8274635/fra)

프로젝트 루트에서 `node scripts/morphology-french.mjs /path/to/files --check`을 실행하여 인덱스를 바이트 단위로 비교합니다. `--check`을 생략하면 다시 생성합니다. 애플리케이션 및 일반 빌드는 원본과 연관 없이 컴파일된 데이터를 사용합니다.

## 평가 {#evaluation}

로컬 회귀 세트를 위해 `node scripts/morphology-french-benchmark.mjs`을 실행하거나, 구조 및 맞춤 검사를 빌드된 인덱스에서 수행하려면 `--index`을 추가합니다. 별도의 세그먼테이션 진단을 원할 경우 원본 [프랑스 테스트 라벨](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.test.gold.tsv)의 경로를 전달합니다. 컴파일러는 그 파일을 읽지 않습니다. 세그먼테이션 라벨은 리프 시퀀스만을 포함합니다. 인덱스와 동일한 기반 출처를 공유하며, 첨부 순서나 읽기 선택을 평가하지 않습니다.

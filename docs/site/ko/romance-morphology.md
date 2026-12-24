---
title: "이탈리아어, 스페인어, 포르투갈어의 형태 자료"
description: "세 언어의 파생과 굴절 자료를 비교하고 사전에서 철자 변화, 불규칙형, 접어를 처리하는 방식을 소개합니다."
---

Lingfern은 수정된 사전 `content/morphology-{it,es,pt}.json` 및 문자 수 `content/morphology-profiles.json`을 [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/)에 따라 배포합니다. [전체 라이선스](../../../public/ipa/CC-BY-SA-3.0.txt)는 오프라인에서 사용 가능합니다. 소스 프로젝트, 그들의 기여자, 위키터미니와 위키피디아 기여자, 그리고 Lingfern 기여자에 대한 출처를 명시하고, 변경 사항을 식별하며, 변형된 데이터에 적용되는 공유 조건을 유지합니다.

## 출처 및 변경 사항 {#sources-and-changes}

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). v1 파생 및 부사형 파일에 [이탈리아어](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/ita), [스페인어](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/spa), [포르투갈어](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/por)에 대한 위키단어리에서 유래한 부모 쌍, 카테고리, 접두사 및 부사형 형태가 포함됨. [소스 라이센스](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license).
- [UniMorph](https://unimorph.github.io/) 기여자. Lingfern은 [이탈리아어](https://github.com/unimorph/ita/blob/fa2cc6ce173643e748bd8f4162709365bdc98805/README.md), [스페인어](https://github.com/unimorph/spa/blob/b9655efb0e5ce0f99809badaa7f4e93017ab8430/README.md), [포르투갈어](https://github.com/unimorph/por/blob/fc2778e08e2da476d9d2f27f15f218b1cbb25ad5/README.md)의 형태학적 패턴에서 누락된 동사 셀을 보완합니다. 각 링크된 릴리스는 그 기여를 명시하고 CC BY-SA 3.0 조건을 포함합니다.
- Khuyagbaatar Batsuren · [SIGMORPHON 2022 shared task team](https://aclanthology.org/2022.sigmorphon-1.11/). [이탈리아어](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/ita.word.train.tsv) 및 [스페인어](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/spa.word.train.tsv) 단어 훈련 스플릿은 전체 단어 및 경계 증거를 제공하며, 이탈리아 복합어 후보도 포함됩니다. [소스 라이센스 및 상위 출처 인용](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). 포르투갈어는 SIGMORPHON 스플릿을 사용하지 않습니다.
- 공유 너비 우선 부모 탐색은 Avinash Bhojanapalli의 [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs)을 기반으로 개선되었습니다. 이 구현에는 [MIT 라이선스](../../../public/licenses/english-morphology/Crosstem-MIT.txt)가 포함되어 있습니다.

Lingfern은 Unicode를 정규화하고, 특성 블록을 맵핑하며, 충돌하는 범주와 투명한 쌍을 필터링하고, 선택된 맞춤형 대안과 비정상 형태를 추가한 후, 레마를 기준으로 그룹화된 역행 재작성들을 컴파일합니다. 이 딕셔너리들로부터 정량화된 문자 트리그램 카운트를 도출하여 로컬 검색을 정렬한다. 추론된 또는 경쟁하는 읽기들은 수정이 필요할 수 있다. 읽기 순서는 히에리스틱이다.

다음의 문법 참고 항목은 개별 규칙을 설명합니다. 추가적인 표 또는 녹음 파일은 포함되어 있지 않습니다.

- 이탈리아 형용사는 [Treccani의 동의 규칙](https://www.treccani.it/enciclopedia/participio_%28La-grammatica-italiana%29/)에 따라 따릅니다. 보조 형태와 복합 부사형은 [Zanichelli](https://staticmy.zanichelli.it/catalogo/assets/a03.9788808128300.pdf#page=24), [Collins](https://www.collinsdictionary.com/it/coniugazione/italiano/avere) 및 [Treccani](https://www.treccani.it/enciclopedia/pronomi-personali_%28La-grammatica-italiana%29/)에 따라 따릅니다.
- 스페인어 익스클리틱 스트레스는 [RAE 스플링 가이드](https://www.rae.es/diccionario-estudiante/docs/ortografia.pdf#page=16)에 따라 적용됩니다.
- 브라질어의 불규칙 형식은 [Infopédia에서 'morrer'에 대해](https://www.infopedia.pt/dicionarios/verbos-portugueses/morrer) 및 [Priberam에서 'repor'](https://dicionario.priberam.org/conjugar/reposto)과 [eleger](https://www.dicionario.priberam.org/conjugar/eleger)에 대해 확인했습니다.
- 포르투갈어의 철자법과 접미사들은, Ciberdúvidas에서의 논의를 바탕으로 형성되었습니다. 그 논의 내용에는 [과거 시제의 끝 부분인 -ámos](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-norma-e-as-terminacoes--amos-e--amos/27730), [대명사의 첨가 방식](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/pronomes-pessoais/6149), 그리고 [-lo와 -no라는 형태들](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-origem-de--lo-e--no-pronome-pessoal--o/34400)에 관한 내용이 포함되어 있습니다.

## 빌드 재현 {#reproduction}

pin된 URL 및 SHA-256 값을 `scripts/morphology-romance-sources.json`에 사용하십시오. 열 개의 빌드 입력을 그들의 맨IFEST 이름에 따라 하나의 로컬 디렉터리에 배치하십시오. 스페인어 부사형 부분을 포함하고, 포르투갈어 파일 이름이 `pt.inflectional.v1.tsv`인 파일과 확장자가 없는 UniMorph 파일 `ita`, `spa`, `por`을 포함합니다. 네 개의 개발 및 테스트 파일은 선택사항이며 컴파일에서 제외됩니다.

Node 24,에서 저장소 루트에서 다음 명령을 실행합니다. 컴파일 명령에서 `--check`을 제거하여 인덱스를 다시 생성합니다. 검증은 로컬에서 공개 데이터 및 합성 회귀 사례를 읽습니다.

```sh
node scripts/morphology-romance.mjs /path/to/files --check
node scripts/morphology-romance-benchmark.mjs --check
node scripts/morphology-romance-benchmark.mjs --evaluation --check
node scripts/morphology-romance-benchmark.mjs --index
node scripts/morphology-romance-benchmark.mjs it /path/to/files/ita.word.test.gold.tsv
node scripts/morphology-romance-benchmark.mjs es /path/to/files/spa.word.test.gold.tsv
```

선택적 SIGMORPHON 검사는 지원하는 소문자 알파벳의 정확한 리프 시퀀스를 측정합니다. 소스 데이터는 다른 사전들과 중복됩니다. 이러한 비교는 부모 순서, 카테고리 또는 문법 특성의 유효성을 검증할 수 없습니다.

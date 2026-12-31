---
title: "이탈리아어, 스페인어, 포르투갈어의 형태 자료"
description: "세 언어의 파생과 굴절 자료를 비교하고 사전에서 철자 변화, 불규칙형, 접어를 처리하는 방식을 소개합니다."
---

Lingfern은 `content/morphology-{it,es,pt}.json` 파일의 수정된 사전과 `content/morphology-profiles.json` 파일의 문자별 출현 횟수를 [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/) 라이선스에 따라 배포합니다. [라이선스 전문](../../../public/ipa/CC-BY-SA-3.0.txt)은 오프라인에서도 읽을 수 있습니다. 원본 프로젝트와 해당 기여자, 위키낱말사전과 위키백과 및 Lingfern 기여자를 명시하세요. 변경 내용을 밝히고 이 데이터를 수정할 때 적용되는 동일조건변경허락 조항을 유지하세요.

## 출처 및 변경 사항 {#sources-and-changes}

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). [이탈리아어](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/ita), [스페인어](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/spa), [포르투갈어](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/por) 파생 및 굴절 파일에는 Wiktionary에서 가져온 어기와 파생어 쌍, 범주, 접사, 굴절형이 들어 있습니다. [원본 라이선스](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license).
- [UniMorph](https://unimorph.github.io/) 기여자. Lingfern은 [이탈리아어](https://github.com/unimorph/ita/blob/fa2cc6ce173643e748bd8f4162709365bdc98805/README.md), [스페인어](https://github.com/unimorph/spa/blob/b9655efb0e5ce0f99809badaa7f4e93017ab8430/README.md), [포르투갈어](https://github.com/unimorph/por/blob/fc2778e08e2da476d9d2f27f15f218b1cbb25ad5/README.md)의 동사 활용표를 참조해 누락된 활용형을 보충합니다. 각 링크에서 출처 표시 정보와 CC BY-SA 3.0 조건을 확인할 수 있습니다.
- Khuyagbaatar Batsuren과 [SIGMORPHON 2022 공동 과제 팀](https://aclanthology.org/2022.sigmorphon-1.11/). [이탈리아어](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/ita.word.train.tsv)와 [스페인어](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/spa.word.train.tsv)의 단어 분할 훈련 자료로 분할하지 않는 단어와 단어 내부 경계를 파악합니다. 이탈리아어 합성어 후보를 찾는 데도 사용합니다. [원본 자료의 라이선스와 출처](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license)를 참조하세요. 포르투갈어 분석에는 SIGMORPHON 자료를 사용하지 않습니다.
- 각 분석기에서 부모 노드를 따라 너비 우선 탐색을 수행하는 방식은 Avinash Bhojanapalli의 [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs)을 응용했습니다. 코드에는 원본 [MIT 라이선스](../../../public/licenses/english-morphology/Crosstem-MIT.txt)가 포함되어 있습니다.

Lingfern은 유니코드를 정규화하고 자질 묶음을 대응시킵니다. 품사가 충돌하거나 관계가 불분명한 단어 쌍을 제외한 뒤 일부 철자 교체와 불규칙형을 보완하고 가역 변환 규칙을 표제어별로 묶습니다. 사전에서 연속된 세 글자의 출현 빈도를 양자화해 기기 내 검색 순서를 정합니다. 순위는 추정치이며 여러 분석이 가능하거나 추론한 결과는 수정이 필요할 수 있습니다.

일부 규칙은 아래 문법 자료를 참고해 만들었습니다. 별도의 표나 녹음 파일은 포함되어 있지 않습니다.

- 이탈리아어 분사의 일치 규칙은 [Treccani의 설명](https://www.treccani.it/enciclopedia/participio_%28La-grammatica-italiana%29/)을 따릅니다. 조동사 형태와 대명사의 결합에는 [Zanichelli](https://staticmy.zanichelli.it/catalogo/assets/a03.9788808128300.pdf#page=24), [Collins](https://www.collinsdictionary.com/it/coniugazione/italiano/avere), [Treccani](https://www.treccani.it/enciclopedia/pronomi-personali_%28La-grammatica-italiana%29/)를 참고합니다.
- 스페인어 동사 뒤에 대명사가 붙을 때의 강세 표기는 [RAE 철자법 지침](https://www.rae.es/diccionario-estudiante/docs/ortografia.pdf#page=16)을 따릅니다.
- 포르투갈어 불규칙형은 [Infopédia의 morrer 항목](https://www.infopedia.pt/dicionarios/verbos-portugueses/morrer)과 Priberam의 [repor](https://dicionario.priberam.org/conjugar/reposto), [eleger](https://www.dicionario.priberam.org/conjugar/eleger) 항목을 대조합니다.
- 포르투갈어 철자와 후접 대명사는 Ciberdúvidas의 [과거형 어미 -ámos](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-norma-e-as-terminacoes--amos-e--amos/27730), [대명사 결합](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/pronomes-pessoais/6149), [-lo와 -no 형태](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-origem-de--lo-e--no-pronome-pessoal--o/34400)에 관한 설명을 따릅니다.

## 빌드 재현 {#reproduction}

`scripts/morphology-romance-sources.json`에 지정된 URL과 SHA-256 값을 사용하세요. 빌드에 필요한 12개 파일을 목록의 이름 그대로 기기의 한 디렉터리에 넣으세요. 스페인어 굴절 자료는 분할된 두 파일이 모두 필요합니다. 포르투갈어 파일 `pt.inflectional.v1.tsv`와 확장자가 없는 UniMorph 파일 `ita`, `spa`, `por`도 포함하세요. 개발 및 테스트용 파일 4개는 선택 사항이며 컴파일에서 제외됩니다.

저장소 루트에서 프로젝트가 지정한 Node.js 환경으로 다음 명령을 실행합니다. 색인을 다시 만들려면 컴파일 명령에서 `--check`을 뺍니다. 검증에는 로컬의 공개 데이터와 합성 회귀 테스트 사례를 사용합니다.

```sh
node scripts/morphology-romance.mjs /path/to/files --check
node scripts/morphology-romance-benchmark.mjs --check
node scripts/morphology-romance-benchmark.mjs --evaluation --check
node scripts/morphology-romance-benchmark.mjs --index
node scripts/morphology-romance-benchmark.mjs it /path/to/files/ita.word.test.gold.tsv
node scripts/morphology-romance-benchmark.mjs es /path/to/files/spa.word.test.gold.tsv
```

선택 사항인 SIGMORPHON 검사는 지원되는 소문자로 된 단어에서 잎 노드의 배열이 정답과 정확히 일치하는지 확인합니다. 원본 데이터는 다른 사전과 일부 겹칩니다. 이 검사는 상위 노드의 순서나 범주, 문법 자질의 타당성을 검증하지 않습니다.

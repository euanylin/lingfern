---
title: "굴절 패러다임을 활용한 다국어 어형 분석"
description: "독일어, 러시아어, 폴란드어, 헝가리어, 핀란드어의 굴절표 출처와 어형을 바탕으로 어간을 추정할 때의 한계를 설명합니다."
---

Lingfern은 `content/morphology-{de,ru,pl,hu,fi}.json` 파일의 수정된 사전, `content/morphology-paradigm-profiles.json` 파일의 문자별 출현 횟수, 원본 자료에서 추출한 테스트 항목을 [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/) 라이선스에 따라 배포합니다. [라이선스 전문](../../../public/ipa/CC-BY-SA-3.0.txt)은 오프라인에서도 읽을 수 있습니다. 아래에 나열된 프로젝트와 기여자, Lingfern 기여자를 명시하세요. 변경 내용을 밝히고 이 데이터를 수정할 때 적용되는 동일조건변경허락 조항을 유지하세요.

## 출처 {#sources}

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). Lingfern은 [이 파일들](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a)을 독일어, 러시아어, 폴란드어, 헝가리어, 핀란드어의 파생과 러시아어, 헝가리어, 핀란드어의 굴절 분석에 사용합니다. 기여한 Wiktionary 편집자를 출처에 명시하세요.
- Khuyagbaatar Batsuren과 [SIGMORPHON 2022 공동 과제 팀](https://aclanthology.org/2022.sigmorphon-1.11/). [러시아어와 헝가리어의 단어 단위 훈련 자료](https://github.com/sigmorphon/2022SegmentationST/tree/ac161e1107e423577e922b05f8c43c6ebad6722a/data)를 바탕으로 형태소의 경계와 합성어를 이루는 두 요소를 확인합니다. 개발 및 테스트용 레이블은 선택 사항인 비교 명령에만 사용합니다.
- [UniMorph 프로젝트](https://unimorph.github.io/)와 기여자. [독일어](https://github.com/unimorph/deu/tree/d226d2112d3490d8f04ece10d4538123d4297a39)와 [헝가리어](https://github.com/unimorph/hun/tree/20d5e04211bbab3dd689c99637356a8eab7c5fd7) 자료에는 영어 위키낱말사전이 출처로 명시되어 있습니다. 헝가리어 자료 변환은 Christo Kirov, Ryan Cotterell, Khuyagbaatar Batsuren이, 검증은 Judit Ács와 Gábor Bella가 맡았습니다. [러시아어](https://github.com/unimorph/rus/tree/50dcabfd0a04bd4d187ffb0d5cdd54af94863dec)와 [핀란드어](https://github.com/unimorph/fin/tree/fe0a2707244ed2ce2fe5d92a4a57c92271b32e1f) 자료에는 위키백과 기여자가 명시되어 있습니다.
- [UniMorph Polish](https://github.com/unimorph/pol/tree/021f30fde6529be8433ec2f0e41b062f1c694c4c) · `pol.xz` · [Słownik gramatyczny języka polskiego (SGJP)](https://sgjp.pl/). 저자 · Marcin Woliński, Zygmunt Saloni, Robert Wołosz, Włodzimierz Gruszczyński, Danuta Skowrońska & Zbigniew Bronk. UniMorph 변환 · Witold Kieraś. Saloni et al., *Słownik gramatyczny języka polskiego*, 제3판 (2015). Woliński & Kieraś, *The On-Line Version of Grammatical Dictionary of Polish* (LREC 2016). 별도의 위키낱말사전 파일 `pol`은 비교에만 사용합니다.
- 탐색 방식은 Avinash Bhojanapalli의 [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs)을 바탕으로 합니다. 구현에는 원래의 [MIT 라이선스 고지](../../../public/licenses/english-morphology/Crosstem-MIT.txt)가 함께 제공됩니다.

## 변경 사항 및 제약 {#modifications-and-limits}

Lingfern은 철자를 NFC로 정규화하고 단일 단어, 유형이 표시된 파생 관계, 자질 묶음과 용례가 확인된 표제어별 변환 규칙을 남깁니다. 중복 행과 지원하지 않는 복수 단어 및 부정형 패러다임을 제외하고 같은 규칙끼리 묶어 사전별로 압축합니다. 문자 빈도는 라틴 문자로 쓴 단어의 검색 순서에만 쓰입니다. 추정한 합성어와 생산적 규칙으로 확장한 형태, 서로 경합하는 분석에는 불확실하다는 표시를 합니다.

- 독일어 검색은 대소문자를 구분하지 않습니다. 컴파일러는 부정사 자료로 분리 전철을 복원하고 잘린 합성어를 제외합니다. 아직 쓰이는 -e 여격형과 함께 현대 독일어의 무표 여격형도 수록합니다. 분석기는 연결 요소와 격 접미사를 구별하며 어간 양쪽에 나뉘어 붙는 분사 표지도 처리합니다.
- 러시아어에서는 ё의 두 점을 생략한 е도 검색할 수 있습니다. 컴파일러는 어말 경음 부호를 현대 철자법에 맞게 처리하고 여러 출처로 누락을 보완하며 과거 분사와 중복되는 잘린 시제 표지를 제외합니다. 독립적으로 확인된 정형 동사 뒤에 재귀 후접사가 붙을 수 있습니다. 합성어를 이루는 명사는 온전한 형태와 연결 모음 о 또는 е 양쪽의 실제 어간을 보존합니다. 확인된 보충형은 따로 수록합니다.
- 폴란드어에서 -sz와 -cie로 끝나는 2인칭 형태는 각각 단수와 복수로 표시합니다. 완료상 동사의 한 단어로 나타내는 비과거형은 미래 시제로 분류합니다. 긍정형 분사와 동명사는 격변화 정보를 유지합니다. 마지막 NEG 표지가 빠진 부정 능동분사는 제외합니다.
- 헝가리어는 소유 표지 뒤에 격 표지가 붙은 실제 용례를 사용하며 동화된 접미사도 포함합니다. 핀란드어는 격 표지가 소유 표지보다 앞설 수 있고 접어의 연속에는 제한이 있습니다. 소유 표지가 붙거나 격변화한 형태가 새 표제어로 잘못 등재된 예는 제외합니다. käsi, vuosi, kieli, päivä, sade에도 해당 굴절 유형을 적용합니다. 핀란드어 행위자 명사의 -aja/-äjä와 -ija/-ijä는 서로 다른 유형입니다.
- `scripts/morphology-supplements.mjs`에는 추가 굴절표, 유형별 교정 사항과 우선순위가 낮은 관계가 나옵니다. 분석은 문맥이 없는 단어의 일부 해석만 다룹니다. 어휘화된 의미, 방언, 고유명사, 드문 합성어와 생산성이 높은 형태는 직접 분석해야 할 수 있습니다.

독일어에서는 두 명사와 그 파생 관계가 사전에 있으면 -en을 파생 접미사로 분석할 수 있습니다. 비분리 접두사 뒤에는 분사 표지 ge-를 덧붙이지 않습니다. -er 또는 -em으로 끝나는 형용사 바로 뒤에 대문자로 시작하는 명사가 오면 해당 명사와의 일치를 고려해 후보 순서를 정합니다. 편집기에는 우선순위에 따라 최대 6개의 해석이 표시됩니다. 같은 해석에 여러 단어 구조가 가능하면 목록 끝에 트리가 최대 2개 더 표시됩니다.

헝가리어에서는 +로 경계를 표시하면 기록된 어간 교체와 -ik 파생을 인식할 수 있습니다. 독립적인 굴절 체계를 갖춘 명사에서 짧은 구성 요소의 어간이 복수형에서 바뀌면 낱말 전체의 분석이 먼저 나올 수 있습니다. 합성어 분석도 선택할 수 있습니다. 동사 핵에서 파생된 관계도 확인되면 합성어 전체의 구조가 MorphyNet으로 표시된 분석보다 먼저 나옵니다. 두 분석 모두 수식 성분을 유지합니다.

## 빌드 재현 {#reproduction}

프로젝트의 Node.js 환경과 의존 패키지, `xz` 명령을 사용하세요. `scripts/morphology-paradigms-sources.json` 에서 파일 이름, 원본 URL, SHA-256 값을 확인하세요. 컴파일러는 파일 16개를 읽습니다. MorphyNet 파생표 5개와 러시아어·헝가리어·핀란드어 굴절표 3개, SIGMORPHON 훈련 파일 2개, UniMorph 파일 6개(`deu`, `rus`, `pol.xz`, `hun`, `fin.1`, `fin.2`)가 필요합니다. 러시아어 ZIP과 폴란드어 XZ는 압축을 풀거나 이름을 바꾸지 마세요.

```sh
node --max-old-space-size=4500 scripts/morphology-paradigms.mjs /path/to/files --check
node scripts/morphology-paradigms-benchmark.mjs --check
node scripts/morphology-paradigms-benchmark.mjs --review --check
node scripts/morphology-paradigms-benchmark.mjs --evaluation --check
node scripts/morphology-paradigms-benchmark.mjs --index
node scripts/morphology-paradigms-benchmark.mjs --projections
node scripts/morphology-paradigms-benchmark.mjs ru /path/to/files/rus.word.test.gold.tsv
node scripts/morphology-paradigms-benchmark.mjs hu /path/to/files/hun.word.test.gold.tsv
node scripts/morphology-paradigms-benchmark.mjs de /path/to/files/deu.inflectional.v1.tsv
node scripts/morphology-paradigms-benchmark.mjs pl /path/to/files/pol
```

`--check` 옵션을 빼면 사전과 검색 프로필을 다시 생성합니다. 일반 빌드와 로컬 분석에는 원본 저장소에 연결할 필요가 없습니다.

`--check`를 사용하면 언어별로 각 평가 세트에 같은 기준이 적용됩니다. 200건 중 170건 이상에서 첫 번째 분석이 정답과 일치해야 하며, 대조 단어 100개 중 잘못 분할된 단어는 3개 이하여야 합니다.

언어별로 회귀 검사, 검토, 진단에 쓰는 주석 어휘는 서로 겹치지 않습니다. 검토 표본에서는 격을 여러 가지로 해석할 수 있는 어형과 구성 요소의 경계 표시가 없는 복합어를 제외합니다. 진단용 원자료에는 그대로 둡니다. SIGMORPHON과 비교할 때는 잎 노드의 순서만 확인하므로 내부 결합 관계, 품사, 굴절의 정확도는 판단할 수 없습니다. 별도의 독일어 MorphyNet 파일과 폴란드어 UniMorph 파일로 표제어, 철자, 격, 수에 따라 명사 항목의 일치도를 측정합니다. 원자료에는 중복이 있습니다.

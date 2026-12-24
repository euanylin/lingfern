---
title: "다국어 형태소 사전의 출처와 수록 범위"
description: "일본어와 현대 표준 아랍어를 포함한 13개 언어의 어휘 자료, 항목 선정 기준, 분석의 한계, 색인을 다시 만드는 절차를 설명합니다."
---

Lingfern은 13개 언어의 컴파일된 데이터를 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)로 배포합니다. [라이선스 전문](../../../public/ipa/CC-BY-SA-4.0.txt)은 오프라인에서도 볼 수 있습니다. 아래의 각 자료에는 해당 원본의 조건이 적용됩니다. 데이터 패키지는 앱 코드 및 평가 자료와 별개입니다.

## 영어 위키낱말사전 {#english-wiktionary}

© [English Wiktionary contributors](https://en.wiktionary.org/wiki/Wiktionary:Copyrights), CC BY-SA 4.0에 따라 사용됨. 항목에 대한 인용을 위해 [English Wiktionary](https://en.wiktionary.org/wiki/Special:Search)의 언어 섹션과 그 **역사 보기** 탭을 사용합니다. 주소는 `https://en.wiktionary.org/wiki/HEADWORD#LANGUAGE`이며, 헤드워드를 URL 인코딩하고 공백을 언더스코어로 대체합니다. 형태 변화 및 대체 맞춤법에 대해 관련된 레마와 그 완전한 맞춤법에 대한 항목을 확인하세요. [예시 항목](https://en.wiktionary.org/wiki/学校#Japanese) 및 [편집 기록](https://en.wiktionary.org/w/index.php?title=学校&action=history).

언어 파일은 [kaikki.org](https://kaikki.org/dictionary/) 후처리된 2026-10-01 영어 위키토니어 백업 데이터이며, 2026-10-30에 [Wiktextract](https://github.com/tatuylonen/wiktextract/tree/19f9a3006a405fb7bfb40193dca41c7117a009a5) 및 [wikitextprocessor](https://github.com/tatuylonen/wikitextprocessor/tree/6f96ddf5f3466707f1869fe6618390fd77dfd109)를 사용하여 추출되었습니다. Tatu Ylonen 및 추출 도구 기여자들에게 감사의 말씀을 전합니다. 아래에 제시된 소스 URL들은 더 최신의 스토리지를 제공할 수 있습니다.

- [타갈로그어](https://kaikki.org/dictionary/Tagalog/kaikki.org-dictionary-Tagalog.jsonl.gz) · `tl`
- [스와힐리어](https://kaikki.org/dictionary/Swahili/kaikki.org-dictionary-Swahili.jsonl.gz) · `sw`
- [베트남어](https://kaikki.org/dictionary/Vietnamese/kaikki.org-dictionary-Vietnamese.jsonl.gz) · `vi`
- [태국어](https://kaikki.org/dictionary/Thai/kaikki.org-dictionary-Thai.jsonl.gz) · `th`
- [페르시아어](https://kaikki.org/dictionary/Persian/kaikki.org-dictionary-Persian.jsonl.gz) · `fa`
- [힌디어](https://kaikki.org/dictionary/Hindi/kaikki.org-dictionary-Hindi.jsonl.gz) · `hi`
- [우르두어](https://kaikki.org/dictionary/Urdu/kaikki.org-dictionary-Urdu.jsonl.gz) · `ur`
- [타밀어](https://kaikki.org/dictionary/Tamil/kaikki.org-dictionary-Tamil.jsonl.gz) · `ta`
- [히브리어](https://kaikki.org/dictionary/Hebrew/kaikki.org-dictionary-Hebrew.jsonl.gz) · `he`
- [한국어](https://kaikki.org/dictionary/Korean/kaikki.org-dictionary-Korean.jsonl.gz) · `ko`
- [일본어](https://kaikki.org/dictionary/Japanese/kaikki.org-dictionary-Japanese.jsonl.gz) · `ja`
- [중국어](https://kaikki.org/dictionary/Chinese/kaikki.org-dictionary-Chinese.jsonl.gz) · `zh`
- [아랍어](https://kaikki.org/dictionary/Arabic/kaikki.org-dictionary-Arabic.jsonl.gz) · `ar`

Lingfern은 언어, 글씨 및 사용 가능한 어휘 클래스에 따라 항목을 필터링하고, 맞춤법을 정규화하며, 변형과 구조화된 복합어, 접두어 및 반복 정보를 선택하고, 중복 기록을 병합하며 데이터를 압축합니다. 중국어 패키지에는 글자 위치 수와 변형 대응도 포함됩니다. 우르두 패키지는 힌디 헤드워드에서 명시된 우르두 맞춤법을 수용합니다. 아랍어 패키지는 보조 기능 단어의 읽기 방식을 사용합니다. 인덱스에는 정의와 예시가 포함되지 않습니다. Lingfern이 제안한 구조와 등급이 생성됩니다.

## 일본어 {#japanese}

이 애플리케이션은 [JMdict](https://www.edrdg.org/dokuwiki/doku.php?id=wiki_index.php_jmdict-edict_dictionary_project)을 사용하며, 저작권은 제임스 윌리엄 브리언과 전자사전 연구 및 개발 그룹이 소유하고 있습니다. [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 참조. [EDRDG 라이센스 문서](https://www.edrdg.org/edrdg/licence.html), [HTML 소스 형식의 로컬 복사본](../../../public/licenses/multilingual-morphology/EDRDG-licence.txt), [Wiki 형식의 프로젝트 문서](../../../public/licenses/multilingual-morphology/JMdict-documentation.txt)를 확인하세요.

영문 버전은 [scriptin/jmdict-simplified](https://github.com/scriptin/jmdict-simplified)에 의해 [release 3.6.2+20261215195728](https://github.com/scriptin/jmdict-simplified/releases/download/3.6.2%2B20261215195728/jmdict-eng-3.6.2%2B20261215195728.json.zip)에서 JSON 형식으로 변환되었습니다. Lingfern은 글자 형태, 읽기, 단어 유형, 일반 형태 및 동사와 형용사 유형을 선택한 후 일본어 위키단어 데이터와 결합합니다. JMdict 용어를 배포하지 않습니다.

## 현대 표준 아랍어 {#modern-standard-arabic}

[Camel Morph MSA v1.0](https://github.com/CAMeL-Lab/camel_morph) © 2024 by [New York University Abu Dhabi](https://nyuad.nyu.edu)는 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)에 따라 라이센스를 받았습니다. [지역 라이센스 텍스트](../../../public/licenses/lingfern/CC-BY-4.0.txt).

Christian Khairallah, Salam Khalifa, Reham Marzouk, Mayar Mohamadein Nassar and Nizar Habash (2024). [Camel Morph MSA. A Large-Scale Open-Source Morphological Analyzer for Modern Standard Arabic](https://aclanthology.org/2024.lrec-main.240/). LREC-COLING 2024.

Lingfern은 [공식 데이터베이스](https://raw.githubusercontent.com/CAMeL-Lab/camel_morph/aaa39653c2a53ebacf087f0b98e7f7cfb55cca81/official_releases/lrec-coling2024_release/databases/camel-morph-msa/camel_morph_msa_v1.0.db)에서 스텝, 레마 스플링, 루트, 검증된 패턴, 문법 특성, 클리틱 기록, 호환성 표 및 어휘 가중치를 선택하고 압축한다. 특별명 클래스, 백오프 항목 및 글로스는 제외한다. 이 애플리케이션은 자체적으로 매칭, 실현 및 등급 부여 코드를 제공합니다. 조합된 데이터 팩은 위키터미니어의 상기된 추가 읽기들을 포함합니다.

## 빌드 재현 {#reproduction}

Lingfern 소스 배포판에는 원본 파일 이름, 원본 주소 및 SHA-256 디지스트가 `scripts/morphology-dictionaries-sources.json`에 포함되어 있습니다. 원본 파일은 애플리케이션 외부에 보관하십시오. 고정된 JMdict 영어 파일을 `jmdict-eng.json`으로 압축해 언패킹합니다. 저장소 루트에서 Node 24은 압축된 데이터를 재생성하고 오프라인으로 확인할 수 있습니다.

```sh
node scripts/morphology-dictionaries.mjs /path/to/sources --check
```

일반적인 애플리케이션 빌드와 로컬 분석기들은 소스 서비스에 요청을 보내지 않습니다.

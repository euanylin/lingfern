---
title: "다국어 형태소 사전의 출처와 수록 범위"
description: "일본어와 현대 표준 아랍어를 포함한 13개 언어의 어휘 자료, 항목 선정 기준, 분석의 한계, 색인을 다시 만드는 절차를 설명합니다."
---

Lingfern은 13개 언어의 컴파일된 데이터를 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)로 배포합니다. [라이선스 전문](../../../public/ipa/CC-BY-SA-4.0.txt)은 오프라인에서도 볼 수 있습니다. 아래의 각 자료에는 해당 원본의 조건이 적용됩니다. 데이터 패키지는 앱 코드 및 평가 자료와 별개입니다.

## 영어 위키낱말사전 {#english-wiktionary}

© [영어 위키낱말사전 기여자](https://en.wiktionary.org/wiki/Wiktionary:Copyrights). CC BY-SA 4.0에 따라 사용합니다. 개별 항목의 출처를 표시할 때는 [영어 위키낱말사전](https://en.wiktionary.org/wiki/Special:Search)의 표제어와 해당 언어 항목, **View history** 탭을 확인하세요. 주소는 `https://en.wiktionary.org/wiki/HEADWORD#LANGUAGE`입니다. 표제어의 공백을 밑줄로 바꾸고 URL 인코딩을 적용합니다. 굴절형이나 다른 표기인 경우에는 연결된 기본형과 전체 철자에 해당하는 항목도 참조하세요. [항목 예시](https://en.wiktionary.org/wiki/学校#Japanese)와 [편집 기록](https://en.wiktionary.org/w/index.php?title=学校&action=history).

각 언어 파일은 [kaikki.org](https://kaikki.org/dictionary/)에서 후처리한 자료입니다. 2026-10-01자 영어 위키낱말사전 덤프에서 2026-10-30에 [Wiktextract](https://github.com/tatuylonen/wiktextract/tree/19f9a3006a405fb7bfb40193dca41c7117a009a5)와 [wikitextprocessor](https://github.com/tatuylonen/wikitextprocessor/tree/6f96ddf5f3466707f1869fe6618390fd77dfd109)로 데이터를 추출했습니다. Tatu Ylonen과 추출 도구 기여자에게 감사를 표합니다. 아래 링크에서 더 최근의 스냅샷이 제공될 수 있습니다.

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

Lingfern은 언어, 문자 체계와 지원 품사에 따라 항목을 선별하고 철자를 정규화합니다. 굴절형과 구조가 명시된 합성·접사·중첩 정보를 추려 중복을 합친 뒤 압축합니다. 중국어 팩에는 글자의 위치별 빈도와 이체자 대응표도 들어 있습니다. 우르두어 팩은 힌디어 표제어에 명시된 우르두어 철자를, 아랍어 팩은 기능어의 추가 분석을 포함합니다. 색인에는 뜻풀이와 예문이 없습니다. 구조와 순위는 Lingfern이 정합니다.

## 일본어 {#japanese}

Lingfern은 [JMdict](https://www.edrdg.org/dokuwiki/doku.php?id=wiki_index.php_jmdict-edict_dictionary_project)를 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 라이선스에 따라 사용합니다. 저작권은 James William Breen과 Electronic Dictionary Research and Development Group에 있습니다. [EDRDG 라이선스 안내](https://www.edrdg.org/edrdg/licence.html), [HTML 소스 형식의 로컬 사본](../../../public/licenses/multilingual-morphology/EDRDG-licence.txt), [위키 형식의 로컬 프로젝트 문서](../../../public/licenses/multilingual-morphology/JMdict-documentation.txt)를 참조하세요.

Lingfern은 [JMdict의 영어판 JSON 데이터](https://github.com/scriptin/jmdict-simplified)를 [scriptin/jmdict-simplified](https://github.com/scriptin/jmdict-simplified/releases/download/3.6.2%2B20261215195728/jmdict-eng-3.6.2%2B20261215195728.json.zip)에서 가져옵니다. 철자, 읽는 법, 품사, 자주 쓰이는 형태, 동사와 형용사의 분류를 위키낱말사전의 일본어 자료와 합칩니다. JMdict의 뜻풀이는 제외합니다.

## 현대 표준 아랍어 {#modern-standard-arabic}

[Camel Morph MSA](https://github.com/CAMeL-Lab/camel_morph) © 2024 [New York University Abu Dhabi](https://nyuad.nyu.edu). [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 라이선스가 적용됩니다. [라이선스 전문의 로컬 사본](../../../public/licenses/lingfern/CC-BY-4.0.txt)

Christian Khairallah, Salam Khalifa, Reham Marzouk, Mayar Mohamadein Nassar and Nizar Habash (2024). [Camel Morph MSA. A Large-Scale Open-Source Morphological Analyzer for Modern Standard Arabic](https://aclanthology.org/2024.lrec-main.240/). LREC-COLING 2024.

Lingfern은 [공식 데이터베이스](https://raw.githubusercontent.com/CAMeL-Lab/camel_morph/aaa39653c2a53ebacf087f0b98e7f7cfb55cca81/official_releases/lrec-coling2024_release/databases/camel-morph-msa/camel_morph_msa_v1.0.db)에서 어간, 표제어 철자, 어근, 검증된 패턴, 문법 자질, 접어 정보, 호환표와 어휘 가중치를 선별해 압축합니다. 고유명사 유형, 대체 검색 항목과 뜻풀이는 제외합니다. 대조, 형태 생성과 순위 결정에는 앱의 자체 코드를 사용합니다. 통합 팩에는 위에서 출처를 밝힌 위키낱말사전의 추가 분석도 들어 있습니다.

## 빌드 재현 {#reproduction}

원본 파일 이름, 출처 주소와 SHA-256 해시는 `scripts/morphology-dictionaries-sources.json`에 나옵니다. 원본은 앱 외부에 보관합니다. 지정된 영어판 JMdict 파일의 압축을 풀어 `jmdict-eng.json`로 저장합니다. 저장소 루트에서 프로젝트의 Node.js 환경으로 다음 명령을 실행하면 오프라인에서 팩을 다시 만들고 검증할 수 있습니다.

```sh
node scripts/morphology-dictionaries.mjs /path/to/sources --check
```

일반 빌드나 기기 내 분석 시에는 자료 제공 서버에 요청을 보내지 않습니다.

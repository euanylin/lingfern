---
title: "말레이어와 인도네시아어의 형태소 사전"
description: "MALINDO Morph와 Wordnet Bahasa를 공통 색인으로 구성하고 접사, 중첩어, 중의적 어형을 분석할 때 고려할 점을 설명합니다."
---

Lingfern 기여자들은 아래의 출처에서 가져온 공유 사전을 `content/morphology-malindo.json`에서 수정하여 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)에 제공하였으며, [전체 약관](../../../public/licenses/lingfern/CC-BY-4.0.txt)과 함께 Wordnet Bahasa의 저작권 및 사용 허가 사항이 포함되어 있습니다. 이 저작권 표시를 유지하고, 수정 사항을 식별하며, 재배포 시 해당 적용 사항의 공지사항을 포함해야 합니다.

## 출처 및 변경 사항 {#sources-and-changes}

- [MALINDO Morph · 2024](https://github.com/matbahasa/MALINDO_Morph/tree/e3ab07c435343d39d6ab3cb87cd9ba57c27f49d3), Hiroki Nomoto, Hannah Choi, David Moeljadi & Francis Bond. [프로젝트 문서 및 라이선스 고지 · CC BY 4.0](https://github.com/matbahasa/MALINDO_Morph/blob/e3ab07c435343d39d6ab3cb87cd9ba57c27f49d3/readme.md). Nomoto et al. (2018), *MALINDO Morph*. Nomoto (2020), [Towards genuine stemming and lemmatization in Malay/Indonesian](https://www.anlp.jp/proceedings/annual_meeting/2020/pdf_dir/F4-3.pdf).
- [Wordnet Bahasa](https://github.com/omwn/omw-data/tree/406bf83b3c507a3d1f26e88252d5d66893fd36bf/wns/msa)는 Open Multilingual Wordnet에서 제공됩니다. 저작권은 2011–2015 Francis Bond와 그 공헌자들에게 있습니다. [원본 MIT 공지문](../../../public/licenses/malindo-morphology/Wordnet-Bahasa-MIT.txt)에는 모든 저작권자들의 정보가 명시되어 있습니다. 인도네시아어와 표준 말레이어로 작성된 정의들은 각 언어의 특성과 어휘적 성격을 나타내는 데 사용됩니다. 정의들 자체는 포함되어 있지 않습니다.
- Lingfern은 Kamus, Leipzig, Frogstory-David 및 Melayu-Standard-Lisan에서 체크된 MALINDO 행(`cc` 및`ec`)을 선택합니다. 형태와 가족을 두 사전과 비교하여, 정규표기 및 지원되지 않는 분석을 필터링하고, 맞춤법 및 카테고리 규칙을 적용하며, 각 경로를 표면적으로 재구성하여 검증하고, 동일한 경로를 병합하고 결과를 압축한다. 소스 ID는 경로에 대한 증거를 식별한다. ID는 활성 형태나 생성된 형태의 기초 호스트를 가리킬 수 있다.
- 전치형 기초형은 무형형과 통제형을 허용할 수 있으며, 일부 생산적인 종결은 두 언어 간에 더 낮은 신뢰도로 유지된다. 알려진 명사와 연결된 부사나 입자에 대한 정기적인 반복은 쿼리 시에 허용된 호스트와 비교하여 검토된다. Lingfern은 생성된 트리, 순서, 맞춤법 변경, 언어 선호도 및 해석을 제공합니다. 중복된 맞춤법, 어휘화된 형태, 비공식 언어, 불완전한 사전, 불확실한 연결은 수동 선택이 필요할 수 있습니다.

## 오프라인 재빌드 {#offline-rebuild}

프로젝트에서 지정한 Node.js 버전을 사용하세요. `scripts/morphology-malindo-sources.json`에 명시된 URL에서 `malindo_dic_2024.tsv`, `wn-data-ind.tab`, `wn-data-zsm.tab`을 내려받아 파일 이름과 내용을 바꾸지 않고 같은 디렉터리에 저장합니다. 저장소 루트에서 `node scripts/morphology-malindo.mjs /path/to/files --check`의 경로를 실제 디렉터리로 바꿔 실행하면 해시를 검증하고 다시 생성한 파일이 저장소의 파일과 바이트 단위로 일치하는지 확인할 수 있습니다. 패키지를 다시 생성하려면 `--check`를 생략하세요. 컴파일과 분석은 모두 오프라인에서 실행됩니다.

선택적 외부 평가에 쓰이는 주석 데이터 · [UniMorph Indonesian](https://github.com/unimorph/ind) · Clara Vania, Totok Suhardijanto & Zahroh Nuriah. 빌드에 쓰이지 않으며 배포되는 사전에도 포함되지 않습니다.

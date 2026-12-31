---
title: "말레이어와 인도네시아어의 형태소 사전"
description: "MALINDO Morph와 Wordnet Bahasa를 공통 색인으로 구성하고 접사, 중첩어, 중의적 어형을 분석할 때 고려할 점을 설명합니다."
---

Lingfern 기여자들은 아래 자료를 바탕으로 두 언어의 공통 사전 `content/morphology-malindo.json`을 만들었습니다. 가공한 자료는 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 라이선스에 따라 배포하며 [라이선스 전문](../../../public/licenses/lingfern/CC-BY-4.0.txt)과 Wordnet Bahasa의 저작권 및 사용 허가 고지문을 함께 제공합니다. 재배포할 때는 출처 표시를 유지하고 변경 사항을 명시한 뒤 해당 고지문을 첨부하세요.

## 출처 및 변경 사항 {#sources-and-changes}

- [MALINDO Morph · 2024](https://github.com/matbahasa/MALINDO_Morph/tree/e3ab07c435343d39d6ab3cb87cd9ba57c27f49d3), Hiroki Nomoto, Hannah Choi, David Moeljadi & Francis Bond. [프로젝트 문서 및 라이선스 고지 · CC BY 4.0](https://github.com/matbahasa/MALINDO_Morph/blob/e3ab07c435343d39d6ab3cb87cd9ba57c27f49d3/readme.md). Nomoto et al. (2018), *MALINDO Morph*. Nomoto (2020), [Towards genuine stemming and lemmatization in Malay/Indonesian](https://www.anlp.jp/proceedings/annual_meeting/2020/pdf_dir/F4-3.pdf).
- [Wordnet Bahasa](https://github.com/omwn/omw-data/tree/406bf83b3c507a3d1f26e88252d5d66893fd36bf/wns/msa)는 Open Multilingual Wordnet에서 제공합니다. © 2011–2015 Francis Bond 및 기여자. [MIT 라이선스 원문](../../../public/licenses/malindo-morphology/Wordnet-Bahasa-MIT.txt)에 모든 저작권자가 명시되어 있습니다. 인도네시아어와 표준 말레이어 각각의 표제어 필드를 바탕으로 단어가 속하는 언어와 품사를 판별합니다. 뜻풀이는 수록하지 않습니다.
- Lingfern은 Kamus, Leipzig, Frogstory-David, Melayu-Standard-Lisan에서 검토한 MALINDO 항목(`cc`, `ec`)을 선별합니다. 철자와 분석 유형을 확인한 뒤 단어 형태와 단어군을 두 사전과 대조하고 철자 및 품사 규칙을 적용합니다. 각 경로에서 표면형을 복원해 검증하고 같은 경로를 합쳐 압축합니다. 출처 식별자는 경로의 근거인 능동형이나 생성형의 바탕이 되는 형태를 가리킬 수 있습니다.
- 타동사 어간은 접사가 없는 형태와 피동형의 근거가 될 수 있습니다. 두 언어에서 생산적으로 쓰이는 일부 접미사는 신뢰도를 낮춰 유지합니다. 검색할 때는 등재된 명사의 규칙적 중첩과 대명사·불변화사의 결합이 허용되는지 확인합니다. Lingfern이 트리, 후보 순위, 철자 변화, 언어 우선순위와 해석을 결정합니다. 동철어, 어휘화된 표현, 구어, 사전의 누락이나 결합 위치의 모호성 때문에 직접 선택해야 할 수 있습니다.

## 오프라인 재빌드 {#offline-rebuild}

프로젝트에서 지정한 Node.js 버전을 사용하세요. `scripts/morphology-malindo-sources.json`에 명시된 URL에서 `malindo_dic_2024.tsv`, `wn-data-ind.tab`, `wn-data-zsm.tab`을 내려받아 파일 이름과 내용을 바꾸지 않고 같은 디렉터리에 저장합니다. 저장소 루트에서 `node scripts/morphology-malindo.mjs /path/to/files --check`의 경로를 실제 디렉터리로 바꿔 실행하면 해시를 검증하고 다시 생성한 파일이 저장소의 파일과 바이트 단위로 일치하는지 확인할 수 있습니다. 패키지를 다시 생성하려면 `--check`를 생략하세요. 컴파일과 분석은 모두 오프라인에서 실행됩니다.

선택적 외부 평가에 쓰이는 주석 데이터 · [UniMorph Indonesian](https://github.com/unimorph/ind) · Clara Vania, Totok Suhardijanto & Zahroh Nuriah. 빌드에 쓰이지 않으며 배포되는 사전에도 포함되지 않습니다.

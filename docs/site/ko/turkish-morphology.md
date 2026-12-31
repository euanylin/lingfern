---
title: "튀르키예어 어간과 접미사 분석"
description: "TRmorph와 Turkish Morphology Lexicon에서 제공하는 어간, 품사, 음운 교체 정보와 기기용 색인을 다시 만드는 방법을 안내합니다."
---

Lingfern은 두 어휘 자료로 튀르키예어의 로컬 색인을 만듭니다.

- Çağrı Çöltekin의 [TRmorph](https://github.com/coltekin/TRmorph/tree/fbceb1133fbdc51bd63693d448b7cb75672e2256)에서 어간 유형, 예외적인 음운 교체, 동사 유형, 시간 표현, 대명사와 고유명사을 가져옵니다. [MIT 라이선스 원문](../../../public/licenses/turkish-morphology/TRmorph-LICENSE.txt)
- turkish-nlp-suite의 [Turkish Morphology Lexicon](https://github.com/turkish-nlp-suite/turkish-morph-lexicon/tree/680cbe5b56ba98c875408d8af4214c056b567297)에서 명사·동사·형용사·대명사의 어근, 한 단어로 된 부사, 소유 관계의 합성어와 고유명사를 가져옵니다. [MIT 라이선스 원문](../../../public/licenses/turkish-morphology/TMorph-LICENSE.txt)

컴파일러는 지원하는 품사에서 한 단어로 된 항목을 골라 튀르키예어 철자법에 따라 대소문자를 통일하고 곡절 부호를 보존합니다. 주석으로 표시된 어간 교체는 플래그로 변환합니다. 표제어와 품사가 모두 같은 항목은 출처를 유지한 채 합칩니다. 고유명사 색인은 아포스트로피 앞의 고유명사 어간을 인식하고 별도로 등재된 온전한 명사의 분석도 뒷받침합니다. Lingfern은 기기에서 접미사 연쇄를 생성해 순위를 정합니다. 사전 항목이 있다고 해서 생성한 모든 중간 형태와 해석이 검증되는 것은 아닙니다.

## 오프라인에서 다시 빌드하기 {#rebuilding-offline}

`scripts/morphology-tr-sources.json`에 적힌 파일 이름 그대로 원본을 받아 앱 바깥에 보관합니다. 저장소 루트에서 프로젝트의 Node.js 환경으로 `node scripts/morphology-tr.mjs /path/to/files`를 실행하면 팩을 다시 만듭니다. `--check`를 추가하면 원본 해시, 두 라이선스 고지문과 배포용 팩을 확인합니다. 일반 빌드는 저장소에 포함된 팩을 사용합니다. 평가 말뭉치와 외부 분석기는 앱과 별개입니다.

---
title: "튀르키예어 어간과 접미사 분석"
description: "TRmorph와 Turkish Morphology Lexicon에서 제공하는 어간, 품사, 음운 교체 정보와 기기용 색인을 다시 만드는 방법을 안내합니다."
---

Lingfern은 두 언어 자료를 기반으로 지역 터키어 인덱스를 구축한다.

- [TRmorph at fbceb11](https://github.com/coltekin/TRmorph/tree/fbceb1133fbdc51bd63693d448b7cb75672e2256)를 Çağrı Çöltekin이 제공하여 어휘 클래스, 특이한 음소 변형, 동사 클래스, 시간 표현, 부사 및 이름을 제공합니다. [원본 MIT 공지](../../../public/licenses/turkish-morphology/TRmorph-LICENSE.txt)
- [터키어 형태학 사전 680cbe5](https://github.com/turkish-nlp-suite/turkish-morph-lexicon/tree/680cbe5b56ba98c875408d8af4214c056b567297)은 터키어-NLP 툴킷에서 제공하는 명사, 동사, 형용사 및 부사의 기초 형태, 단어 단위 부사, 소유형 복합어 및 특수명사들을 포함합니다. [원본 MIT 공지](../../../public/licenses/turkish-morphology/TMorph-LICENSE.txt)

컴파일러는 지원되는 어휘 클래스에서 일어나는 단어 항목을 선택하고, 터키어 맞춤법에 따라 대소문자를 통합하며, 원형을 유지하고, 어노테이션된 줄기 변형을 플래그로 변환한다. 동일한 줄기와 카테고리 쌍을 병합하고 각 항목의 출처를 유지한다. 이름 인덱스는 야금 기호 전에 정확한 이름 토막을 허용한다. 또한 독립적으로 나열된 전체 명사와도 확인할 수 있다. Lingfern은 로컬에서 후보 문자열을 생성하고 순위를 매긴다. 단어 사전 항목은 어휘 분석에 지원되며, 생성된 중간 결과나 해석이 모든 항목을 인증하지는 않습니다.

## 오프라인에서 다시 빌드하기 {#rebuilding-offline}

`scripts/morphology-tr-sources.json`에 있는 파일을 정확한 파일 이름으로 가져옵니다. 원본 파일은 애플리케이션 외부에 유지합니다. Node 24,에서 저장소 루트에서 `node scripts/morphology-tr.mjs /path/to/files`을 실행하여 다시 생성하거나 추가하고, `--check`을 통해 원본 해시를 확인하여 알림과 배포된 패키지의 해시를 검증합니다. 일반 빌드는 체크아웃된 패키지를 사용합니다. 평가용 코퍼라와 외부 분석기들은 애플리케이션과 별도입니다.

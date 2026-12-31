---
title: "영어 사전의 Open English WordNet 자료"
description: "정의와 예문의 출처, 원본 파일 확인 방법, 오프라인으로 검색할 수 있는 자료를 알아봅니다."
---

원본은 <https://en-word.net/downloads>의 `2025-edition` 항목에 있는 `english-wordnet-2025-json.zip` 파일입니다.
원본 압축 파일의 SHA-256 값은 `7d749f6e2c39e6970e4997839dcf6e42fd281f3c2fae0171d2192bae8cfa4b51`입니다.

JSON 항목은 표기를 정규화한 표제어와 첫 글자에 따라 묶입니다. 뜻마다 ID와 정의를 유지하고 일반 텍스트 예문이 있으면 첫 번째 예문을 싣습니다. 인용 예문과 어휘 관계는 제외합니다. 항목 수는 `manifest.json`에서 확인할 수 있습니다. 사전 본문은 CC BY 4.0을 따릅니다. 재사용하기 전에 `LICENSE.md` 및 원본 자료에 포함된 `WNDB_License.txt` 파일을 읽어 보세요. 출처는 [Open English WordNet](https://en-word.net/), [Princeton WordNet](https://wordnet.princeton.edu/), [Lingfern](https://lingfern.com/)입니다. `content/dictionary-course.json`의 수업용 간단한 뜻풀이는 Lingfern이 직접 작성한 것으로 Open English WordNet(OEWN)에 포함되지 않습니다.

오프라인 사전 패키지에는 단어 파일, 어형 파일과 검색 제안 색인 `headwords.json`이 들어 있습니다. 색인에는 OEWN 표제어, 검색 가능한 어형와 수업 어휘가 중복 없이 실리며 뜻풀이는 포함되지 않습니다. 앱에는 `24/7`, `km/h`처럼 기호가 들어간 표기를 위한 보조 색인도 있습니다. 사전을 설치하면 오프라인에서도 단어를 검색하고 추천 항목을 볼 수 있습니다.

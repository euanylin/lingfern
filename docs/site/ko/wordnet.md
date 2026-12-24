---
title: "영영사전의 원본 데이터와 뜻풀이 구성"
description: "Open English WordNet 2025년판에서 뜻풀이와 예문을 가져와 오프라인 검색용으로 정리한 과정과 출처 표기 방법을 안내합니다."
---

소스: <https://en-word.net/downloads> — `2025-edition`, `english-wordnet-2025-json.zip`.
원본 아카이브 SHA-256: `7d749f6e2c39e6970e4997839dcf6e42fd281f3c2fae0171d2192bae8cfa4b51`.

이것은 Lingfern용 적응본입니다: 정규화된 헤드워드와 첫 번째 문자별로 JSON 항목이 그룹화되며, 의미 ID, 정의, 그리고 첫 번째 평문 예시는 유지되며, 인용된 예시는 제외됩니다. 어휘 관계는 제외됩니다. 개수는 `manifest.json`을 참조하세요. 디ctionary 텍스트는 CC BY 4.0 라이센스를 받았습니다. 재사용 전에 `LICENSE.md`과 상속받은 `WNDB_License.txt`을 읽어 보십시오. 출처: [Open English WordNet](https://en-word.net/), [프린스턴 워드넷](https://wordnet.princeton.edu/), 그리고 [Lingfern](https://lingfern.com/). `content/dictionary-course.json`에 기재된 과정별 간단한 정의는 Lingfern 개발 초안이며, OEWN에 포함되지 않은 별도 작성된 내용입니다.

이 파일들은 Lingfern 원본에서 제공됩니다. `headwords.json`은 OEWN 헤드워드, 쿼리 가능 형태, 그리고 Lingfern 코스 용어로부터 생성된 중복 제거된 검색 제안 인덱스이며, 정의를 포함하지 않습니다. 검증된 사전 오프라인 패키지에는 이 인덱스, 단어 버킷, 그리고 형태 파일이 포함되어 있어, 실시간 사전 서비스 없이도 검색과 제안 기능이 정상적으로 작동합니다.

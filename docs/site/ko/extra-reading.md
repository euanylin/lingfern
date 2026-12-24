---
title: "추가 읽기 자료의 출처와 선정 조건"
description: "기관별 후보 지문의 출처를 찾고 이용 범위와 주제 분류, 읽기 자료 팩에 포함하는 기준을 확인합니다."
---

[읽기 인덱스](../../../content/corpus/additional.json) · [주제 맵](../../../content/corpus/additional-topics.json) · [물 순환](../../../content/corpus/usgs-water-cycle.json) · [저널 리뷰](../../../content/corpus/reading-expansion-source-review.json)

## 자료 제공 기관 {#agency-sources}

지역 검사를 위해 `node scripts/additional-corpus.mjs --test`을 실행합니다. 보관된 아카이브가 제공되면 `node scripts/additional-corpus.mjs`은 프로젝트 루트에서 NASA, NOAA 및 USGS 기록을 재구성합니다. NASA 및 NOAA의 누락된 입력은 승인된 공식 사이트에서 가져옵니다. USGS만을 위한 경우 `node scripts/additional-corpus.mjs --usgs`을 사용합니다.

뱅크에 인용문과 다이어그램에 의존하는 부분을 포함시키지 마십시오. 생성된 테스크나 요약 내용을 공식 기관의 공식 출판물로 제시하지 마십시오.

`raw/`에 있는 아카이브 콘텐츠를 [provenance](../../../content/corpus/additional/provenance.json) 및 `policies/`의 조건과 비교하여 확인하세요. 실시간 URL은 변경될 수 있습니다. 추출 내용에는 탐색, 제3자 미디어 및 표시 기호를 제외하세요.

NASA는 사실 또는 편집적 재사용을 허용하지만, 인용과 함께 제공되며 암시적 승인은 제공하지 않습니다. 공식 NASA 정책 및 제3자 미디어, 식별자 및 AI 출력에 대한 귀속에 대한 별도 제한은 유지됩니다. NOAA는 지정되지 않은 경우 공개 정보의 복사 및 배포를 허용하지만, 제3자에 대한 인용과 정부의 오해를 유도하지 않도록 요구합니다. 두 출처는 Lingfern 콘텐츠로 재단계되거나 CC0 또는 전 세계적 정부 공공 도메인 주장으로 간주되지 않습니다. 여기서는 제3자 사진, 녹음, 다이어그램, 동영상 또는 표시물이 배포되지 않습니다.

보존된 원본 리뷰를 활용하여 포함된 섹션, 제외 사항, 저작권 정보 및 해시 값을 확인합니다. 코르pus 스키마 및 생성자 검사를 통해 실습 예제를 분석합니다. 원본 수용을 학습 수준, 설치된 플레이백 및 배포 검증과 별도로 해석합니다.

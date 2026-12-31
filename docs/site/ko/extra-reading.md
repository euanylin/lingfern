---
title: "추가 읽기 자료의 출처와 선정 조건"
description: "기관별 후보 지문의 출처를 찾고 이용 범위와 주제 분류, 읽기 자료 팩에 포함하는 기준을 확인합니다."
---

[읽기 자료 색인](../../../content/corpus/additional.json) · [주제 대응표](../../../content/corpus/additional-topics.json) · [물의 순환](../../../content/corpus/usgs-water-cycle.json) · [학술지 기사 출처 검토](../../../content/corpus/reading-expansion-source-review.json)

## 자료 제공 기관 {#agency-sources}

자료를 수집하지 않고 로컬 검사만 하려면 `node scripts/additional-corpus.mjs --test`를 실행합니다. 보관된 아카이브가 제공되면 `node scripts/additional-corpus.mjs`은 프로젝트 루트에서 NASA, NOAA 및 USGS 기록을 재구성합니다. NASA 및 NOAA의 누락된 입력은 승인된 공식 사이트에서 가져옵니다. USGS만을 위한 경우 `node scripts/additional-corpus.mjs --usgs`을 사용합니다.

인용문과 도표가 없으면 의미가 불완전한 문단은 자료에 포함하지 마세요. 발췌문이나 생성한 연습 문제를 해당 기관의 공식 출판물로 소개하지 마세요.

`raw/`의 보관 사본을 [출처 기록](../../../content/corpus/additional/provenance.json) 및 `policies/`의 조건과 대조하세요. 원본 URL은 바뀔 수 있습니다. 발췌문에서 탐색 메뉴, 타사의 미디어와 표장을 제외하세요.

NASA는 출처를 밝히고 NASA의 지지를 암시하지 않는 조건으로 사실 전달이나 편집 목적의 재사용을 허용합니다. 제3자 미디어, 식별 표지, AI 출력물의 출처 표기에 관한 개별 제한을 포함해 NASA의 공식 정책을 보존하세요. NOAA는 별도 표시가 없는 한 공개 정보의 복제와 배포를 허용합니다. 출처를 명시하고 정부가 작성하거나 보증한 것으로 오해하게 해서는 안 됩니다. 두 기관의 자료에 Lingfern 자체 라이선스나 CC0를 적용하거나 전 세계에서 일괄적으로 퍼블릭 도메인에 속하는 정부 저작물로 간주하지 않습니다. 여기서는 제3자의 사진, 녹음, 도표, 동영상이나 표지를 배포하지 않습니다.

보관된 출처 검토 자료로 수록 문단, 제외 항목, 출처 표기와 해시를 확인합니다. 말뭉치 스키마와 생성기 검사로 실제 연습 문제를 검토합니다. 출처의 수록 여부는 학습자 수준, 설치 후 재생 여부 및 배포 검증과 구분해 판단합니다.

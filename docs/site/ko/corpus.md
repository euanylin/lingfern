---
title: "읽기와 듣기 말뭉치 선정 및 검증"
description: "지문과 녹음의 출처를 추적하고 자료 팩에 포함하기 위한 심사 조건과 기기에서 연습 문제를 만들 때 쓰는 근거를 확인합니다."
---

[자료 선정 기록](../../../content/corpus/runtime-audit.json) · [학습 목표](../../../docs/teaching-coverage-matrix.md) · [설치 가능한 패키지](../../../public/resources/catalogue.json)

기사, 발췌문, 녹음, 학습 목표, ZIP 파일을 각각 집계합니다. 카탈로그의 `sources.packs`에는 읽기와 듣기 주제별 패키지, `offline.groups`에는 각 오프라인 자료에 포함된 파일, `downloads.packs`에는 ZIP으로 내려받을 수 있는 자료가 나옵니다. 설치 경로와 일괄 작업을 재개하는 방법은 [ZIP 설치](../../../community-content.md#installing-a-zip)를 참고하세요.

## 검토 범위 {#review-scope}

자료가 바뀌지 않았다면 수집 당시의 이용 권한 판단을 유지합니다. 출처, 사용 판본, 이용 조건이 추가되거나 바뀐 경우 또는 근거가 서로 다를 경우 다시 검토합니다. 권리나 문맥이 불분명한 자료는 보류하고 검토자, 범위, 해시와 제외 항목을 기록합니다. AI의 도움을 받을 수 있으며 직접 들어 볼지는 선택할 수 있습니다. 자동 음성 인식(ASR) 결과가 텍스트와 일치한다는 사실만으로는 녹음이 해당 원문과 정확히 대응하는지, 수업에 적합한지 판단할 수 없습니다. 초급 듣기에 합성 음성을 쓰려면 출력물의 이용 권한을 따로 확인하고 합성 음성임을 밝힌 뒤 출처를 기록하세요.

대량 수집에는 직접 관리하는 Colab CLI 런타임을 사용합니다. 명시적으로 허용한 공개 데이터와 코드만 사용하고 Drive를 마운트하거나 인증 정보나 비공개 자료를 전달하지 마세요. 측정한 처리 속도와 비용에 따라 하드웨어를 선택하고 결과를 내려받아 검증한 다음 런타임을 해제합니다. 매번 새로 수집한 적격 발췌문 중 Wikiquote 이외의 출처에서 가져온 발췌문이 Wikiquote에서 가져온 것보다 많아야 합니다. 오늘의 인용문은 영어판 Wikiquote에서만 가져오며 성경과 종교적 성격이 강한 자료는 제외합니다.

## 복구와 출처 추적 {#recovery-and-provenance}

작업 공간을 옮길 때는 `private/corpus/spoken/` 경로를 별도로 백업합니다. 작업 재개용 색인, 녹음, 원본 HTML, 저작자 표시 정보를 함께 보관하세요. [수집 보고서](../../../content/corpus/spoken-report.json)

[처리 프로그램](../../../scripts/spoken-process.mjs)은 한 번에 하나만 실행합니다. 중단된 작업은 체크포인트에서 재개하세요. [복구 테스트](../../../tests/spoken-process-batch.test.mjs)

## 참고 출처 {#source-references}

- <https://commons.wikimedia.org/wiki/Category:Spoken_English_Wikipedia>
- <https://www.mediawiki.org/wiki/API:Categorymembers>
- <https://www.mediawiki.org/wiki/API:Imageinfo>
- <https://api.wikimedia.org/core/v1/wikipedia/en/revision/82457296/html> (해당 판본의 전체 API 응답 확인 완료)
- <https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use>

녹음별 라이선스는 그대로 유지합니다. 원문의 권리와 저작자 표시 요건은 오디오 권리와 별도로 확인합니다. CC BY-SA 자료에는 동일조건변경허락 조항이 적용되며, 프로젝트 전체 라이선스로 개별 조건을 대체할 수 없습니다.

## 선택적 진단 및 갱신 {#optional-diagnostics-and-refresh}

일부 자료만 확인하려면 준비 환경에 설치한 mlx-audio-notes 전사 도구와 캐시된 모델을 사용해 `HF_HUB_OFFLINE=1 "$HOME/.local/share/uv/tools/mlx-whisper/bin/python" scripts/spoken-audit.py 1000` 명령을 실행합니다. [검토 보고서](../../../content/corpus/spoken-audit-report.json)에서 비교 가능한 쌍의 수와 실제로 검토한 쌍의 수를 구분하세요. Python과 모델 가중치는 준비 환경에서만 사용합니다.

실행 중인 수집 작업을 확인한 후 요청된 범위의 메타데이터만 갱신합니다. 원본 바이트, 수정 정보와 제외 내역을 보존하세요. 기존 CC BY 및 CC BY-SA 녹음에는 각 라이선스의 저작자 표시 요건과 해당하는 경우 동일조건변경허락 조항이 적용됩니다. 목록을 갱신할 때 제외한 녹음이 다시 포함되지 않도록 합니다.

클라우드 준비 절차는 [읽기 및 Wikiquote](../../../scripts/wikiquote-colab-cli.md)와 [듣기](../../../scripts/listening-colab.md)를 참고하세요. 로컬 패키지에 대해서는 [주제별 패키지 구성](../../../community-content.md)을, 공개 전 점검 항목은 [배포 지침](../../../docs/release-runbook.md)을 참고하세요.

---
title: "읽기와 듣기 말뭉치 선정 및 검증"
description: "지문과 녹음의 출처를 추적하고 자료 팩에 포함하기 위한 심사 조건과 기기에서 연습 문제를 만들 때 쓰는 근거를 확인합니다."
---

[준비 결정](../../../content/corpus/runtime-audit.json) · [교육 목표](../../../docs/teaching-coverage-matrix.md) · [설치 가능한 패키지](../../../public/resources/catalogue.json)

아티클, 요약, 녹음, 목표, ZIP 파일을 각각 세운다. 카탈로그에서는 `sources.packs`이 읽기와 듣기용 주제 패키지를 나타낸다. `offline.groups`은 각 오프라인 자원에 포함된 파일들을 설명하고, `downloads.packs`은 그 자원 중 ZIP 파일이 포함된 것을 나열한다. ZIP 설치 경로 및 배치를 다시 시작하는 방법은 [ZIP 설치](../../../community-content.md#installing-a-zip)를 참조하세요.

## 검토 범위 {#review-scope}

컬렉션 타임 권리 결정은 변경되지 않은 자료를 의미합니다. 새 또는 변경된 출처, 편집본, 용어 및 모순된 증거는 검토가 필요합니다. 해결되지 않은 권리나 맥락은 일시적으로 보관됩니다. 검토자, 범위, 해시 값 및 제외 사항을 기록합니다. AI를 지원한 검토는 수용됩니다. 아우디션은 선택 사항입니다. ASR 동의만으로는 소스 정렬이나 교육 적합성도 확보할 수 없습니다. 초보 음성에 대한 합성 녹음은 별도의 출력 권한, 라벨링 및 출처 기반을 요구합니다.

대량 획득은 명시적으로 허용된 공개 데이터와 코드를 사용하는 자체 소유 Colab CLI 러untime을 통해 수행됩니다. 드라이브 마운트, 인증 정보 또는 개인 입력이 필요하지 않습니다. 하드웨어 선택은 측정된 통과량과 비용에 따라 결정됩니다. 결과를 검색하고 확인한 후에 해당 러untime을 배포합니다. 신규 허용되는 Non-Wikiquote 축약문항이 획득 배치에서 허용되는 Wikiquote 축약문항을 초과해야 합니다. 영문 Wikiquote는 유일한 일일 인용 소스입니다. 성경 및 강한 종교적 내용에 대한 제외를 유지합니다.

## 복구와 출처 추적 {#recovery-and-provenance}

워크스페이스를 이동할 때 `private/corpus/spoken/`을 별도로 백업합니다. 다시 사용할 수 있는 인덱스, 녹음, 원본 HTML 및 저작권 정보는 함께 유지합니다. [수집 보고서](../../../content/corpus/spoken-report.json)

한 번에 하나의 [processor](../../../scripts/spoken-process.mjs)만 실행합니다. 중단된 작업을 체크포인트에서 복구합니다. [복구 테스트](../../../tests/spoken-process-batch.test.mjs)

## 참고 출처 {#source-references}

- <https://commons.wikimedia.org/wiki/Category:Spoken_English_Wikipedia>
- <https://www.mediawiki.org/wiki/API:Categorymembers>
- <https://www.mediawiki.org/wiki/API:Imageinfo>
- <https://api.wikimedia.org/core/v1/wikipedia/en/revision/82457296/html> (확인된 완전한 개정 응답)
- <https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use>

개별 녹음 라이센스는 변경되지 않으며, 텍스트 권리와 저작권은 오디오 권리와 별도입니다. CC BY-SA 콘텐츠는 그에 따른 공유조건을 유지합니다. 전체 프로젝트 라이센스는 그 조건을 대체해서는 안 됩니다.

## 선택적 진단 및 갱신 {#optional-diagnostics-and-refresh}

범위 기반 진단을 수행하려면 `HF_HUB_OFFLINE=1 "$HOME/.local/share/uv/tools/mlx-whisper/bin/python" scripts/spoken-audit.py 1000`을 설치된 mlx-audio-notes 텍스트 변환기와 캐시된 모델을 사용하여 실행합니다. 제공되는 쌍들과 [검토 보고서](../../../content/corpus/spoken-audit-report.json)에 기재된 실제 검토된 수를 비교합니다. Python 및 모델 가중치는 준비 환경에 속합니다.

활동 중인 컬렉터를 확인한 후 요청된 범위에 대해 메타데이터만 새로고침. 원본 바이트, 수정 버전 및 제외 항목을 유지. 더 오래된 CC BY/CC BY-SA 녹음은 자체적인 저작권 표시 및 공유 조건을 유지하며, 새로고침된 디렉터리 메타데이터는 거절된 녹음들을 수용할 수 없다.

클라우드 준비를 위해 [읽기 및 Wikiquote 워크플로우](../../../scripts/wikiquote-colab-cli.md) 및 [청취 워크플로우](../../../scripts/listening-colab.md)를 사용하십시오. 로컬 패키지에 대한 정보는 [주제 패키징](../../../community-content.md)을 참조하시고, 출시 점검은 [리lease 러닝북](../../../docs/release-runbook.md)을 참조하십시오.

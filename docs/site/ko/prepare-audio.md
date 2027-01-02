---
title: "Colab에서 영어 듣기 자료 준비하기"
description: "녹음 출처에 따라 처리 방법을 고르고 전용 런타임에서 음성을 준비합니다. FLEURS 등 데이터의 이용 범위와 수록 조건을 확인합니다."
---

설정된 Colab CLI와 해당 작업에 배정되어 사용이 승인된 런타임을 사용하세요. 공개 입력, 개인정보, 하드웨어, 검수에 관한 [말뭉치 사용 조건](../../../content/corpus/README.md#review-scope)을 따르세요. 로컬 패키지 구성은 [커뮤니티 콘텐츠](../../../community-content.md)를 참조하세요. 준비 기록을 해석할 때는 명세 파일과 코드의 해시를 확인하세요.

## 출처별 처리 절차 선택 {#choose-a-source-specific-pipeline}

입력 파일 목록과 사용이 보류된 출처를 확인하세요. 이미 수집한 파일의 바이트와 수집 범위가 요구 사항에 맞으면 다시 사용합니다.

| 자료 출처 | 처리 순서 |
|---|---|
| LibriSpeech test-clean과 NOAA 및 NASA의 프로그램 5편과 해당 녹음 | `listening-expansion-colab.py` → `listening-asr-colab.py` → `listening-original-text-colab.py` → `listening-agency-colab.py` → `listening-agency-asr-colab.py` → `listening-candidates-colab.mjs`. 같은 작업 디렉터리에서 순서대로 실행합니다. 마지막 단계에는 두 자료의 처리 결과가 모두 필요합니다. 정렬 스크립트는 `/content/spoken-align.py`에 두고 `spoken-listening-clips.mjs`는 `listening-candidates-colab.mjs`와 같은 디렉터리에 둡니다. |
| FLEURS 영어 | `fleurs-listening-allowlist.json` → `python3 -E listening-fleurs-colab.py --stage self-test` → `--stage acquire --workers 4`. 수집이 끝나도 모든 후보는 사용 보류 상태입니다. |
| LibriSpeech train-clean-360 | `listening-diverse-scope.json` → `python3 -E listening-diverse-colab.py --stage self-test` → `--stage run`. 후보 생성, 내보내기, 로컬 검증 단계마다 `--partition train-clean-360` 옵션을 지정하세요. |
| LibriSpeech train-clean-100 | `python3 -E listening-scale-colab.py --stage acquire` → `--stage text` → `--stage asr` → `listening-scale-candidates-colab.py` → `python3 -E listening-scale-export.py --stage export --source-parts` |

`train-clean-100` 또는 `train-clean-360`를 처리할 때는 `listening-scale-colab.py`, `listening-original-text-colab.py`, `listening-asr-colab.py`를 해당 파티션의 다른 스크립트와 같은 디렉터리에 두세요. 두 파티션 모두 자동 음성 인식(ASR)에 CUDA를 지원하는 GPU가 필요합니다. `train-clean-360` 실행 스크립트에는 A100 GPU가 필요합니다.

원본 FLAC 파일, 전사문, 메타데이터, 판본 정보와 권리 증빙을 모두 보관하세요. 원본을 끝까지 디코딩하고 지정된 공식 호스트, 압축 해제, 파일 일치 여부, 출처별 선행 조건을 확인하는 스크립트의 검사를 유지하세요.

별도의 자동 음성 인식은 진단용입니다. 모델 리비전과 파일 해시, 의존성, 설정, 기기를 기록하세요. 검토를 거친 변경안이 새 비교 근거를 제시하지 않는 한 기존 대규모 처리 모델에서 `word_timestamps=True`을 유지하고 VAD를 끈 채 빔 크기를 1로 두세요. 모델, 옵션 및 소스 해시가 일치할 경우 캐시된 진단을 재사용합니다. 성능을 측정하여 하드웨어를 선택합니다.

## 처리한 오디오의 적합성 검증 {#qualify-prepared-audio}

출처 심사를 통과할 때까지 후보를 비공개로 두고 사용을 보류하세요. 원작과 정확한 원문을 기록하고 지역별로 텍스트와 녹음의 이용 권리를 별도로 확인하세요. 전사문과 근거 자료가 끊김 없이 대응하는지, 전체 디코딩 결과, 샘플과 시간 경계, 기술적 여유 범위, 원래 맥락을 기록하세요. 종교색이 강한 작품은 전체를 보류하고 맥락이 불분명한 자료도 보류하세요. 기관 프로그램의 음악과 제삼자의 음성은 따로 확인하세요. 원래의 대문자 전사문을 보존하고 표시할 텍스트를 정확한 원문 구간과 연결하세요. 오디오를 이어 붙이거나 빈 구간을 채우지 마세요.

수업과 채점에 적합한지, 같은 훈련에 사용하는 자료의 원작이 서로 다른지 확인하세요. 설치 후 오프라인에서 재생, 재생 위치 이동, 답안 저장과 복구를 시험하고 실제 기기와 시험 환경을 기록하세요. ASR 결과의 일치, 디코딩, 데이터 세트 라이선스, 재생 여부는 각각 해당 항목만 입증합니다. 청취 검토 메타데이터와 출처별 보류 기록을 보존하세요. 자료를 채택하려면 출처, 권리, 정렬, 미디어, 교육 적합성을 모두 확인해야 합니다.

## FLEURS 영어 공개 데이터 범위 {#fleurs-english-public-input-scope}

[공개 허용 목록](../../../scripts/fleurs-listening-allowlist.json)에 있는 자료만 수집하세요. 원문 기사마다 권리와 출처를 별도로 입증해야 합니다. 원작을 확인한 뒤 중복을 제외하고 작품 수를 세세요. 심사 대기 중인 항목은 모두 보류하세요. [데이터 세트 설명](https://huggingface.co/datasets/google/fleurs/blob/d7c758a6dceecd54a98cac43404d3d576e721f07/README.md)

새 FLEURS 작업을 시작할 때 허용 목록과 수집 스크립트, `listening-scale-colab.py` 파일을 `/content/lingfern-listening-diverse-20261011/processing-code/fleurs/` 디렉터리에 두세요. 이곳에서 FLEURS 명령을 실행하고 파일은 원본 그대로 보관하세요. 음성 인식에는 `listening-asr-colab.py` 파일과 A100 GPU가, 내보내기에는 `listening-scale-export.py` 파일이 추가로 필요합니다.

지정된 공개 허용 목록과 처리 스크립트만 작업 전용 런타임에 업로드하세요. 설정된 Colab CLI로 실행하고 Drive나 학습자의 비공개 입력은 사용하지 마세요.

```sh
python3 -E listening-fleurs-colab.py --stage self-test
python3 -E listening-fleurs-colab.py --stage acquire --workers 4
```

세 분할의 데이터를 모두 확보하고 원본과 바이트 및 해시가 정확히 일치하는지 확인하세요. 원본 아카이브, 메타데이터, 전체 디코딩 결과, 파일 및 레코드 해시, 제외 항목, 코드 해시, 작업 로그를 보존하세요. 별도 승인을 받아 `python3 -E listening-fleurs-asr-colab.py --stage run --workers 4` 명령을 실행하면 원본 파일과 메타데이터를 확인한 뒤 지정된 모델로 진단합니다. `--stage self-test` 옵션으로 로컬 처리 범위를 점검합니다. 모델, 옵션, 의존성, 원본과의 연결 정보, CPU/GPU 예열 후의 표본, 실패 내역, 소요 시간을 실행 기록과 함께 보관하세요.

GPU를 진단할 때는 런타임에서 CUDA와 cuDNN 라이브러리에 접근할 수 있는지 확인하고 실제 사용할 모델로 예열한 결과를 기록하세요. [GPU 요구 사항](https://github.com/SYSTRAN/faster-whisper#gpu)

## 자체 점검과 클라우드 실행 기록 {#self-check-and-cloud-evidence}

PyAV와 전체 프레임 테스트에 필요한 의존성을 갖춘 클라우드 환경에서 `python3 -E listening-scale-colab.py --stage self-test` 명령을 실행하세요. 수집, 텍스트와 출처 확인, ASR, 인코딩과 디코딩, 의미나 미디어 문제로 인한 보류 판정을 구분하세요. 단계별로 실제 처리 코드 경로, SHA, 소요 시간을 기록하고 내보내기 전에 코드를 고정하세요. 중단된 작업과 변경할 수 없는 단계별 출력 및 각 단계의 제외 항목을 보관하세요.

LibriSpeech를 내보내기 전에 작업 디렉터리에 `processing-code/phase-code-manifest.json` 파일을 만드세요. `train-clean-100`의 작업 디렉터리는 `/content/lingfern-listening-scale-20261009`이고 `train-clean-360`은 `/content/lingfern-listening-diverse-20261011/librispeech-360`입니다. 각 단계(`acquire`, `text`, `asr`, `candidates`)의 JSON 객체에서 `path`에는 실제 사용한 스크립트의 `processing-code/`로 시작하는 상대 경로를, `sha256`에는 해당 파일의 해시값을 소문자로 입력하세요.

필요한 경우 실행 범위가 제한된 백그라운드 작업과 전송 도구를 사용하고 비공개 CLI 상태는 출력하지 마세요. 전체 원본 아카이브 또는 해시가 있는 원본 분할 파일을 처리 결과, 명세 파일, 제외 항목, 출처와 권리 설명 페이지, 진단 증빙과 함께 내보내세요.

FLEURS의 세 분할 데이터에 대한 진단 결과가 모두 준비되면 Colab에서 `python3 -E listening-fleurs-export.py --stage export` 명령을 실행하세요.

## 로컬로 가져온 파일 검증 {#local-retrieval-verification}

예시 경로를 비공개 경로로 바꾸고 출력에는 새 이름을 사용하세요. 내보낼 때마다 Colab에서 별도로 기록한 매니페스트 해시를 각각 `FLEURS_MANIFEST_SHA256` 및 `SCALE_MANIFEST_SHA256` 변수에 설정하세요.

test-clean 검증에는 통합 아카이브와 해당 검증 대장을 사용합니다. 제외되지 않은 각 후보의 ASR 기록과 NOAA 및 NASA 프로그램 5편의 기록이 각각 하나씩 필요합니다. 듣기 스크립트는 같은 디렉터리에 두고 `hashlib.file_digest`와 `tarfile.data_filter`를 지원하는 Python 환경을 사용하세요.

```sh
python3 -E scripts/listening-colab-check.py --self-test
python3 -E scripts/listening-colab-check.py private/test-clean.zip private/test-clean-manifest.json private/test-clean-checked private/test-clean-verification.json
```

NOAA 또는 NASA 자료만 따로 내보낼 경우 기관별 스크립트의 출력과 명세 파일, 아카이브 안의 각 파일, 출처, 오디오, 권리를 대조하세요. 이 경우 test-clean 검증기를 사용하지 마세요. 아카이브의 무결성만으로 출처를 승인할 수 없습니다.

다음 명령으로 FLEURS 원본 전체와 증빙을 확인하세요.

```sh
python3 -E scripts/listening-fleurs-export.py --stage self-test
python3 -E scripts/listening-fleurs-export.py --stage check --parts private/fleurs-parts --destination private/fleurs-checked --manifest-sha256 "$FLEURS_MANIFEST_SHA256"
```

CLI에서 대용량 분할 파일 전송이 실패하면 검증한 파일은 보관하세요. 지정된 허용 목록에서 동일한 공식 파일 6개(아카이브와 TSV)를 가져오세요. 크기와 SHA가 클라우드 사본과 정확히 일치하는지 확인하고 검증 명령에 `--original-sources private/fleurs-originals` 옵션을 지정하세요. 바이트가 동일한 원본을 복구하고 로컬에서 대체 말뭉치를 전처리하지 마세요. 모든 증빙 파일과 원본 파일 전체, 원본 오디오 각각을 원래 메타데이터 및 진단 기록과 대조합니다. 원작 미확인 기록과 사용 보류 상태를 유지하세요. 비공개 원본과 클라우드 증빙은 프로젝트 스냅샷에 포함되지 않으므로 별도 복구 수단이 필요합니다.

다음 명령으로 일괄 내보내기 결과를 검증하세요.

```sh
python3 -E scripts/listening-scale-export.py --stage self-test
python3 -E scripts/listening-scale-export.py --stage check --parts private/scale-parts --destination private/scale-checked --original-archive private/train-clean-100.tar.gz --manifest-sha256 "$SCALE_MANIFEST_SHA256"
```

`--stage check`에서 원본 아카이브를 지정하지 않았고 명세 파일에도 내보낸 원본 분할 파일이 없으면 `--data-only`로 검증을 계속할 수 있습니다. `--source-parts`로 내보낸 원본 분할 파일을 검증하려면 `--original-archive`와 그 경로를 생략하세요. 원본 아카이브를 지정하면 해당 분할 파일의 검증을 건너뜁니다. `scale-local-verification.json`에서 `completeSourceArchivePending`이 `true`이면 검수 전에 원본 아카이브와 내부 파일을 검증하세요.

train-clean-360은 후보 생성, 내보내기, 로컬 검증 단계마다 `--partition train-clean-360` 옵션을 지정하세요. 재개한 단계를 포함해 수집, 텍스트 처리, ASR, 후보 생성에 사용한 코드와 보조 스크립트를 내보내기 전에 모두 고정하세요. 새 대상 폴더를 사용하고 각 분할 파일, 복원된 ZIP, 내부 파일 하나하나와 공식 원본의 해시를 확인하세요. 로컬에서 받은 공식 아카이브가 원본과 바이트 단위로 일치하면 원본 증빙이 됩니다. 원본별 처리 결과를 기록하고 보류 중인 클립은 최종 처리와 주제 그룹에서 제외하세요.

필요한 결과를 가져와 검증한 뒤 이 작업 전용 런타임이 유휴 상태일 때만 해당 런타임을 해제하세요. 실제 작업 상태와 해제 여부를 기록하세요. 승인된 출처에 한해 승인된 패키지 제작 및 배포 절차로 공개하세요.

## 다운로드 복구 및 FLORES 출처 확인 재개 {#download-recovery-and-flores-provenance-continuation}

해시가 맞지 않는 부분 파일과 기존 원본을 그대로 보관하세요. 드라이버와 디코더의 해시를 해당 실행의 파일 목록과 대조합니다.

`python3 -E listening-fleurs-provenance-colab.py --stage inspect` 명령은 공식 FLORES 원본 아카이브와 지정된 커밋의 권리 문서를 가져온 뒤 tar 내부 파일을 모두 확인하고 아카이브를 보관합니다. `--stage map` 실행 전에 메타데이터 헤더를 확인하세요. `rawTranscription` 원문이 일치하는 레코드를 연결하고 일치하는 항목이 없거나 여러 개인 행은 그대로 보관합니다.

## 원본 도서 및 전송 검증 {#original-book-and-transfer-checks}

중단된 원서 처리를 재개하기 전에 `python3 -E scripts/listening-original-text-colab.py --self-test` 명령을 실행하세요. 처리에 실패한 출처는 계속 보류하세요. 부분 복구에는 검증된 체크섬을 제공하고 로컬 일괄 검증에는 독립적으로 기록한 명세 파일의 SHA를 제공하세요.

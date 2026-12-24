---
title: "Colab에서 영어 듣기 자료 준비하기"
description: "녹음 출처에 따라 처리 방법을 고르고 전용 런타임에서 음성을 준비합니다. FLEURS 등 데이터의 이용 범위와 수록 조건을 확인합니다."
---

구성된 Colab CLI 및 권한을 가진 작업 소유 러닝을 사용합니다. 공개 입력, 개인정보, 하드웨어 및 수용 기준에 따라 [corpus constraints](../../../content/corpus/README.md#review-scope)을 준수합니다. [Community content](../../../community-content.md)은 로컬 패키징을 소유합니다. 준비 기록을 해석할 때 매파스트와 코드 해시를 확인합니다.

## 출처별 처리 절차 선택 {#choose-a-source-specific-pipeline}

입력 맨ifes와 소스 홀드를 읽고, 요구되는 바이트와 스코프와 일치하는 획득을 재사용합니다.

| 범위 | 존재하는 단계, 의존성 순서에 따라 |
|---|---|
| LibriSpeech 테스트-클린 | `listening-expansion-colab.py` → `listening-asr-colab.py` → `listening-original-text-colab.py` → `listening-candidates-colab.mjs` |
| 공식 기관 프로그램/오디오 쌍 수정 | `listening-agency-colab.py` → `listening-agency-asr-colab.py` → `listening-candidates-colab.mjs` |
| FLEURS 영어 | `fleurs-listening-allowlist.json` → `listening-fleurs-colab.py --stage self-test` → `--stage acquire --workers 4`. 획득은 보유된 모든 후보를 유지합니다 |
| LibriSpeech train-clean-360 | `listening-diverse-scope.json` → `listening-diverse-colab.py --stage self-test` → `--stage run`. 적용 가능한 스케일 단계에는 `--partition train-clean-360`을 사용하세요 |
| LibriSpeech train-clean-100 | `listening-scale-colab.py --stage acquire` → `--stage text` → `--stage asr` → `listening-scale-candidates-colab.py` → `listening-scale-export.py --stage export --source-parts` |

원본 FLAC, 텍스트, 메타데이터, 편집 정보 및 권리 증거를 완전히 보존합니다. 원본을 완전히 복호화하고 스크립트의 공식 호스트, 추출, 정체성 및 소스 사전 요구 사항 보호를 유지합니다.

별도의 자동 음성 인식은 진단용입니다. 모델 리비전과 파일 해시, 의존성, 설정, 기기를 기록하세요. 검토를 거친 변경안이 새 비교 근거를 제시하지 않는 한 기존 대규모 처리 모델에서 `word_timestamps=True`을 유지하고 VAD를 끈 채 빔 크기를 1로 두세요. 모델, 옵션 및 소스 해시가 일치할 경우 캐시된 진단을 재사용합니다. 성능을 측정하여 하드웨어를 선택합니다.

## 처리한 오디오의 적합성 검증 {#qualify-prepared-audio}

후보자들을 비공개 및 입소문 처리하고 원본 작업 및 정확한 텍스트를 기록하며, 지역별 텍스트와 녹음 권한을 분리하고, 지속적인 전문 텍스트/증거 일치, 완전한 디코드, 샘플 및 시간 경계, 기술적 마진 및 원본 맥락을 보관합니다. 전체적으로 강한 종교적 작품과 해결되지 않은 맥락을 유지합니다. 애그레시브 음악 및 제3자 목소리에 대해 별도로 확인합니다. 대문자 원본 전문을 유지하고 표시되는 텍스트를 정확한 원본 스피언과 연결합니다. 조각이나 패딩을 피합니다.

가능한 수업 및 점수 처리, 동일한 작업에 대한 구별된 원본 루트, 오프라인 플레이백 설치 여부, 검색 및 정답 저장/복구 기능 확인. 실제 기기 및 테스트 환경 기록. ASR 계약, 디코딩, 데이터셋 라이센스 및 플레이백은 각각 자체 범위를 포함합니다. 오디션 메타데이터 및 원본 보유를 유지합니다. 입학은 여기에 나열된 원본, 권리, 정렬, 미디어 및 교육 검토를 사용합니다.

## FLEURS 영어 공개 데이터 범위 {#fleurs-english-public-input-scope}

[공개 허용 목록](../../../scripts/fleurs-listening-allowlist.json)은 획득을 관리합니다. 각 기초 문서는 독립된 권리와 출처 증거를 요구합니다. 작품의 근본을 식별한 후에만 중복되지 않는 작품을 세웁니다. 모든 대기 중인 행은 일시적으로 보관합니다. [출처 카드](https://huggingface.co/datasets/google/fleurs/blob/d7c758a6dceecd54a98cac43404d3d576e721f07/README.md)

고정된 공개 허용 목록과 처리 스크립트만 작업 소유 러닝에 업로드하고, 드라이브나 개인 학습자 입력 없이 구성된 Colab CLI를 통해 실행합니다.

```sh
python3 listening-fleurs-colab.py --stage self-test
python3 listening-fleurs-colab.py --stage acquire --workers 4
```

모든 세 개의 파티션과 정확한 바이트 및 해시 보존을 요구합니다. 원본 압축 파일, 메타데이터, 완전한 디코드 결과, 파일 및 기록 해시, 제외 항목, 코드 해시 및 작업 로그를 보존합니다. 개별적으로 허용된 `listening-fleurs-asr-colab.py --stage run --workers 4`은 원본 파일 및 메타데이터를 확인한 후 고정 버전 진단을 수행합니다. 그의 `--stage self-test`은 로컬 경계를 검사합니다. 모델, 옵션, 의존성, 소스 바인딩, 예열된 CPU/GPU 샘플, 실패 사례 및 실행 기록과 함께 타임링을 유지합니다.

GPU 다이어그나이스를 위해 러닝 타임에 접근 가능한 CUDA 및 cuDNN 라이브러리를 확인하고, 정확한 모델을 사용하여 워밍업을 기록하세요. [공개된 GPU 요구 사항](https://github.com/SYSTRAN/faster-whisper#gpu)

## 자체 점검과 클라우드 실행 기록 {#self-check-and-cloud-evidence}

클라우드에서 `listening-scale-colab.py --stage self-test`을 실행하여 실제 PyAV/풀프레임 테스트 의존성을 제공하는 환경에서 수행합니다. 데이터 획득, 텍스트/소스, ASR, 인코딩/디코딩 및 의미/미디어 유지 단계를 각각 분리하여 실제 처리 코드 경로/SHA와 타임링을 기록합니다. 출판 전에 빌드 단계 코드를 고정합니다. 각각에 적용된 제외 조건을 기반으로 중단된 작업과 변경되지 않는 단계 출력을 유지합니다.

필요할 경우 제한된 배경/전송 도우미를 사용하고, 프라이버트 CLI 상태를 출력하지 않습니다. 원본 아카이브 또는 해시 기반 소스 부분을 완전히 xuất하고, 처리된 출력, 매크로, 제외 항목, 소스/권리 페이지 및 진단 증거를 함께 제공합니다. `--data-only`은 원본 소스 데이터의 완전한 수신이 아니라, 불완전한 원본 소스 회수입니다.

## 로컬로 가져온 파일 검증 {#local-retrieval-verification}

고정 테스트-클린 아카이브를 사용할 경우 Python 3.12+와 맞는 테스트-클린 레더를 사용하세요:

```sh
python3 scripts/listening-colab-check.py --self-test
python3 scripts/listening-colab-check.py <downloaded-zip> <manifest-json> <new-private-destination> <verification-json>
```

기관이 내보내는 데이터는 자체적으로 매크로/멤버/소스/오디오/라이트 확인이 필요하며, 일반적인 아카이브 무결성만으로 소스 수용을 판단하지 말고, 고정 테스트-클린 검증기를 실행하지 말라.

FLEURS 완전 원본 및 증거:

```sh
python3 scripts/listening-fleurs-export.py --stage self-test
python3 scripts/listening-fleurs-export.py --stage export
python3 scripts/listening-fleurs-export.py --stage check --parts <downloaded-parts> --destination <new-private-directory> --manifest-sha256 <independently-recorded-cloud-manifest-sha>
```

CLI 대용량 전송이 실패할 경우, 확인된 부분을 유지합니다. 동일한 여섯 공식 아카이브/TSV 바이트를 고정된 허용 목록에서 가져오고, 클라우드/공식 크기와 SHA를 정확히 확인한 후 `--original-sources <verified-original-directory>`을 검증용으로 전달합니다. 이것은 로컬 대체 코퍼스 전처리가 아닌 바이트-아이디언티 원본 검색입니다. 검증은 모든 증거 멤버, 각 완전한 원본 파일 및 각 원본 오디오 멤버가 메타데이터/디버이너스에 대해 정확히 일치하는지 확인하며, 해결되지 않은 루트와 허용된 상태를 유지합니다. 개인 원본과 클라우드 증거는 별도로 복구되어야 하며, 프로젝트 스토리보드는 이를 제외합니다.

스케일 익스포트의 경우:

```sh
python3 scripts/listening-scale-export.py --stage self-test
python3 scripts/listening-scale-export.py --stage check --parts <downloaded-directory> --destination <new-private-directory> --original-archive <complete-original-tar> --manifest-sha256 <independently-recorded-cloud-manifest-sha>
```

train-clean-360, 파라미터 `--partition train-clean-360`을 캡턴으로 전달하고, 출력 및 로컬 검토. 실제 수집, 텍스트, ASR 및 캡턴 코드와 모든 도우미 코드를 출력 전에 동결하고, 복구된 단계를 포함하여 모두 동결. 새로운 목적지로 설정하고 각 부분을 확인하세요. 재구성된 ZIP 파일, 각 구성 요소 및 공식 원본 디지스트를 확인합니다. 바이트 수준으로 일치하는 공식 아카이브를 로컬에서 획득함으로써 원본 소스 증거를 제공합니다. 최종 준비 및 주제 그룹에서 원본 및 유지된 클립의 결과를 기록합니다.

필요한 출력을 가져오고 검증한 후, 작업 소유의 비활동 실행 환경만을 방출하고, 실제 작업 및 방출 상태를 기록한다. 승인된 패키징 및 방출 절차를 통해만 인정된 소스를 공개한다.

## 다운로드 복구 및 FLORES 출처 확인 재개 {#download-recovery-and-flores-provenance-continuation}

틀린 해시 부분과 기존 원본을 유지합니다. 드라이버 및 디코더 해시를 그들의 실행 맨ifest와 비교하여 확인합니다.

`listening-fleurs-provenance-colab.py --stage inspect`는 공식 FLORES 원본 아카이브 및 수정된 커밋 권한 문서를 가져오고, 모든 tar 구성 요소를 검사하며 아카이브를 보존합니다. `--stage map` 전에 메타데이터 헤더를 검사하고, `rawTranscription`을 문자열로 결합하여 일치하지 않는 및 모호한 행을 유지합니다.

## 원본 도서 및 전송 검증 {#original-book-and-transfer-checks}

중단된 책 준비를 계속하기 전에 `python3 scripts/listening-original-text-colab.py --self-test`을 실행하세요. 실패한 소스는 보류됩니다. 부분 복구를 위해 유효한 체크섬을 제공하고, 로컬 스케일 검사에 사용할 수 있는 독립적으로 기록된 맨테이프 SHA를 제공하세요. `--data-only`은 원본 멤버 검증을 보류합니다.

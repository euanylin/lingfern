---
title: "Colab CLI로 읽기 지문과 위키인용집 인용문 준비하기"
description: "지문과 인용문을 따로 처리하고 공개 자료의 표본 범위를 제한한 뒤 결과를 통합하기 전에 출처 기록을 확인합니다."
---

개인정보, 하드웨어, 표본 추출, 검수에 관한 [말뭉치 사용 조건](../../../content/corpus/README.md#review-scope)을 따르세요. 로컬 패키지 구성은 [커뮤니티 콘텐츠](../../../community-content.md)를 참조하세요. Wikiquote 수집 명세, 원본 해시, 제외 결정은 `private/wikiquote/`에 보관하세요.

## 공개 데이터 처리 범위 설정 {#prepare-a-scoped-public-workload}

1. 이용 권한과 사용 보류 대상을 확인한 뒤 [출처 기록](../../../content/corpus/README.md#recovery-and-provenance)에서 처리할 자료를 고르세요. PG4710은 계속 사용을 보류하고 업로드하지 마세요. 허용 목록에 명시된 공개 자료만 업로드할 수 있습니다.
2. 처리 스크립트의 입력과 출력을 확인하세요. Wikiquote에는 아래 패키지 생성 및 실행 스크립트, 판본과 저작물의 허용 목록, 원문 일치 여부를 검사하는 도구를 사용합니다.
3. 첫 번째 명령은 기존 Wikiquote ZIP 파일을 검증합니다. 파일이 없으면 명령 끝에 `--inputs private/wikiquote/colab/inputs` 옵션을 추가하세요. 지정한 별도 디렉터리에 검증된 사본에서 35권으로 고정된 `content/corpus/gutenberg.json` 파일과 `content/corpus/raw/`, `private/wikiquote/` (`inventory.py`, `disambiguation-pageids.json`, `expansion/`)의 입력 자료를 복원하세요. 작업 중인 말뭉치는 그대로 두세요. 로컬 `--self-test`는 합성 ZIP 파일로 경로, 매니페스트, 파일 무결성, 결과 덮어쓰기 방지 기능을 검사합니다. 인용문 파서 테스트는 클라우드에서 실행합니다.

```sh
python3 -E scripts/wikiquote-colab-bundle.py
python3 -E scripts/wikiquote-colab-run.py --self-test
```

생성한 패키지와 매니페스트의 해시를 실행 스크립트에 지정된 값과 각각 대조하세요. 로컬 자체 검사 결과와 클라우드 실행 증거를 구분해 기록하세요.

Wikiquote 이외의 읽기 자료를 처리하는 세 스크립트에는 보관해 둔 원본 파일, 라이선스 문서, 출처 기록이 필요합니다. `reading-expansion-additional-colab.py` 또는 `reading-expansion-scope-colab.py`를 실행하기 전에 `reading-expansion-colab.py`를 수정하지 않고 `/content/reading-expansion-colab-scope-reviewed.py`에 복사하세요. 범위 검사에는 지정된 2,424개 문단과 해당 출처 기록의 메타데이터만 사용할 수 있습니다. 새 자료의 출처와 사용 권한은 별도로 확인하세요.

## 작업 전용 런타임에서 실행 {#execute-on-a-task-owned-runtime}

설정된 Colab CLI와 비공개 상태 파일 `private/colab-cli/sessions.json`을 사용하세요. 설치된 CLI의 도움말을 읽고 런타임이 이번 작업 전용인지, 현재 어떤 상태인지 확인한 뒤 `LINGFERN_COLAB_SESSION`을 이번 작업의 세션 ID로 설정하세요. 인증 정보는 공개하지 말고 Drive는 마운트하지 마세요.

```sh
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" upload -s "$LINGFERN_COLAB_SESSION" private/wikiquote/colab/public-corpus-bundle.zip /content/public-corpus-bundle.zip
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" exec -s "$LINGFERN_COLAB_SESSION" -f scripts/wikiquote-colab-run.py --timeout 1800
```

실제 클라우드 작업 환경에서 원본 무결성 확인, 제외 처리, 자료 준비 절차를 모두 수행하고 해당하는 경우 종교 관련 내용도 심사하세요. 원문의 구분 경계, 인용문과 저작물의 출처, 정확한 라이선스와 판본 근거를 보존하고 후보별로 승인·보류·제외 결과를 기록하세요. 의미와 출처는 따로 검토하세요. 구조 검사를 통과한 것만으로는 인용문으로 채택할 수 없습니다.

전송에 실패하면 검증한 조각과 실패 기록을 보관하세요. 용량이 큰 공개 입력 및 출력 파일은 한 번에 전송할 양을 제한하는 도구로 나누어 보내세요. 무결성과 경로 검사를 유지하고 클라우드에서 생성한 출력을 보관하세요. 진행 중인 처리가 끝난 뒤 하드웨어를 변경하세요.

## 결과 가져오기, 통합 및 런타임 해제 {#retrieve-integrate-and-release}

CLI를 통해 아카이브, 파일별 매니페스트, 코드 해시, 제외 및 출처 기록과 함께 실행 내용, 장치, 소요 시간에 관한 기록을 가져오세요. 각 조각과 재구성한 아카이브, 그 안의 모든 파일을 검증하고 공식 입력 체크섬이 있으면 대조하세요. 입력과 출력을 비교해 모든 자료의 처리 결과를 확인하고 실패하거나 보류된 자료의 원본도 보관하세요.

검사를 마치고 이용 권한의 근거를 확인한 결과만 기존 주제 및 리소스 처리 과정에 반영하세요. 클라우드에서 실행되었는지 확인한 뒤 해당하는 출처, 패키지, 생성기, 채점, 설치 후 동작, 오프라인 사용 및 복구 검사를 수행하세요. 일반 연습을 생성할 때는 세션별 Wikiquote 사용 한도를 유지하세요.

필요한 출력을 모두 가져와 검증하고 이번 작업 전용 런타임이 유휴 상태인지 확인한 뒤 해당 런타임만 해제하세요.

```sh
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" stop -s "$LINGFERN_COLAB_SESSION"
```

실제 실행, 결과 가져오기, 런타임 해제 내역을 날짜가 있는 비공개 작업 일지에 기록하세요. 공개 전에는 이용 권한 검토와 제품 검수를 각각 마치고 공개 승인을 받아야 합니다.

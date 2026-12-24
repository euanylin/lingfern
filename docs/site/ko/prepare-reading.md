---
title: "Colab CLI로 읽기 지문과 위키인용집 인용문 준비하기"
description: "지문과 인용문을 따로 처리하고 공개 자료의 표본 범위를 제한한 뒤 결과를 통합하기 전에 출처 기록을 확인합니다."
---

개인정보, 하드웨어, 샘플링 및 수용에 대한 제약은 [corpus constraints](../../../content/corpus/README.md#review-scope)을 따르세요. [Community content](../../../community-content.md)은 로컬 패키징을 소유합니다. Wikiquote 획득 명세서, 원본 해시 및 제외 결정은 `private/wikiquote/`에 보관하세요.

## 공개 데이터 처리 범위 설정 {#prepare-a-scoped-public-workload}

1. 권한과 보유 사항을 확인한 후 [소스 기록](../../../content/corpus/README.md#recovery-and-provenance)에서 작업을 선택합니다. PG4710을 보유한 상태로 유지합니다. 명시적으로 허용된 공개 입력만 업로드합니다.
2. 드라이버의 입력과 출력을 확인합니다. Wikiquote는 아래의 브랜드와 실행 스크립트, 편집 및 작업 허용 목록, 정확한 텍스트 매칭을 사용합니다. 새로운 Wikiquote 읽기에서 허용 목록이 맞을 경우 `reading-expansion-colab.py`, `reading-expansion-additional-colab.py`, `reading-expansion-scope-colab.py`를 사용합니다.
3. Wikiquote 공용 빌드를 수행하고 로컬 파서/패스/매니페스트 자체 검사를 실행합니다:

```sh
python3 scripts/wikiquote-colab-bundle.py
python3 scripts/wikiquote-colab-run.py --self-test
```

생성된 배리어와 맨이프스트 해시를 드라이버의 피닝과 비교합니다. 로컬 자체 검증은 클라우드 실행 증거와 별도로 유지합니다.

## 작업 전용 런타임에서 실행 {#execute-on-a-task-owned-runtime}

구성된 Colab CLI 및 개인 상태 파일 `private/colab-cli/sessions.json`을 사용합니다. CLI 도움말을 확인하고 소유권과 상태를 검증한 후 `LINGFERN_COLAB_SESSION`을 작업 세션 식별자로 설정합니다. 보안 정보는 비밀로 유지하고 드라이브는 마운트되지 않도록 합니다.

```sh
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" upload -s "$LINGFERN_COLAB_SESSION" private/wikiquote/colab/public-corpus-bundle.zip /content/public-corpus-bundle.zip
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" exec -s "$LINGFERN_COLAB_SESSION" -f scripts/wikiquote-colab-run.py --timeout 1800
```

실제 클라우드 작업 환경에서 전체 원본 무결성 확인, 제외 처리, 준비 작업 및 해당하는 종교 자료 선별 절차를 수행하세요. 원본 경계, 인용문과 저작물의 출처, 정확한 라이선스와 판본 근거, 후보별 승인·보류·제외 결과를 보존하세요. 의미/소스 결과를 별도로 검토하고, 구조적 후보는 인용문으로 인정되지 않습니다.

전송 실패 시 확인된 부분과 실패 시도 증거를 보관합니다. 대규모 공개 입력 및 출력에는 제한된 전송 도구를 사용합니다. 무결성 및 경로 검사를 유지하고, 클라우드에서 생성된 출력을 보관한 후, 하드웨어를 변경하기 전에 활성 처리가 완료될 때까지 기다립니다.

## 결과 가져오기, 통합 및 런타임 해제 {#retrieve-integrate-and-release}

CLI를 통해 아카이브, 파일별 맨테이스트, 코드 해시, 제외 및 원천 로그, 실행, 장치 및 타임링 증거를 가져옵니다. 각 부분, 재구성된 아카이브, 각 구성 요소 및 공식 입력 채크섬을 확인합니다. 입력/출력 보존을 확인하고 실패 또는 보류된 원본을 유지합니다.

검사된이고 권리가 보장된 출력을 기존 주제 및 리소스 파이프라인에 적용합니다. 클라우드 실행을 확인한 후, 적용 가능한 소스, 패키지, 생성기, 스코어링, 설치/오프라인 및 복구 체크를 수행합니다. 일반 생성 시 세션 수준의 Wikiquote 제한을 유지합니다.

필요한 출력이 안전하게 가져오거나 확인되고, 소유한 러닝 타임이 비어 있을 때만 그 러닝 타임을 해제한다:

```sh
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" stop -s "$LINGFERN_COLAB_SESSION"
```

일정된 개인 일지에 실제 실행, 검색 및 실행 중 종료를 기록합니다. 공식 출판 전에 별도의 권리 및 제품 이용 동의를 적용합니다.

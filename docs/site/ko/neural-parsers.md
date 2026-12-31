---
title: "신경망 구문 분석기 패키지 다시 빌드하기"
description: "Stanza와 Hol-CCG 등 선택 모델의 의존성을 비교하고 브라우저용 패키지를 재현하는 데 필요한 입력 파일과 검증 절차를 안내합니다."
---

[편집기](../../../docs/structure-tree.md#选择英语离线分析器)는 트리 유형에 따라 설치된 영어 파서를 선택합니다. 두 Stanza 패키지는 서로 다른 작업을 수행합니다. 두 패키지 모두 UDPipe 패키지를 필요로 하며, AJ-BERT도 UDPipe를 필요로 합니다. Hol-CCG는 자체 토크나이저를 사용합니다. [기기 내 형태론 사전](../../../docs/tree-analyzers.md)은 이러한 구문 분석 모델과 별도로 제공됩니다.

지원되는 기기에서는 영어 구성 성분 트리를 자동으로 분석할 때 설치가 완료된 [AJ-BERT 파서](../../../scripts/tree-neural/aj-bert/README.md)를 우선 사용합니다. 이 24계층 모델은 WebAssembly 커널을 직접 실행하며, 압축된 매개변수 조각 9개와 별도로 설치한 UDPipe를 사용합니다. 아래 ONNX 절차는 다른 모델에 적용됩니다.

## 빌드 재현에 필요한 입력 {#inputs-for-an-exact-rebuild}

- Hol-CCG는 [지정된 소스 코드](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26), [RoBERTa-base 체크포인트](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4), 원본 모델의 트리뱅크 규칙을 사용합니다.
- Stanza의 구성 성분 분석은 [지정된 영어 모델 파일](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models)을 사용합니다. 체크포인트 디렉터리로 `constituency/ptb3-revised_charlm.pt`, `pretrain/conll17.pt`, `forward_charlm/1billion.pt`, `backward_charlm/1billion.pt`가 들어 있는 로컬 `en` 모델 디렉터리를 지정하세요.
- Stanza의 의존 구문 분석에는 [별도로 지정된 영어 모델](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models)을 사용합니다. `pos/ewt_nocharlm.pt`, `depparse/ewt_nocharlm.pt`, `pretrain/conll17.pt`을 별도의 `en` 디렉터리에 넣으세요. [내보내기 도구](../../../scripts/tree-neural/export_dependency.py)는 세 파일 각각의 SHA-256을 확인한 뒤 불러옵니다.
- Stanza 및 Hol-CCG Python 의존성을 자체 로컬 환경에 설치합니다. 원본 모델 파일을 로드할 때는 확인된 지정된 체크포인트만 사용합니다.
- 두 Stanza 팩 모두 CoNLL 2017 단어 벡터를 사용합니다. [단어 벡터의 이용 조건](../../../public/resources/tree-dependency-v1/README.md#word-vectors-and-noncommercial-use)은 모델 저장소의 Apache-2.0 고지와 별도로 검토하세요. 공개하기 전에 사용 목적과 배포 방식이 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/)에 맞는지 확인하세요.
- 브라우저는 고정된 ONNX Runtime Web CPU WASM 빌드와 Hugging Face 토크나이저를 사용합니다. 내장된 모듈은 `dist/ort.wasm.bundle.min.mjs`과 `dist/tokenizers.min.mjs`이며, 소스맵 참조가 제거되었습니다. 동일한 ONNX Runtime npm 빌드의 원본 `dist/ort-wasm-simd-threaded.wasm` 파일을 사용하세요. 패키징할 때 Node가 `scripts/portable-wasm.mjs` 스크립트를 실행해 입력 파일의 해시를 확인하고 진단 메시지의 빌드 경로를 길이가 같은 상대 경로로 바꿉니다. 실행 코드와 모델 가중치는 그대로 유지됩니다.

## 임시 배치 및 검증 {#stage-and-verify}

의존성 조건에 맞춰 Python 환경을 각각 따로 만드세요.

```sh
# Hol-CCG
python -m pip install -r scripts/tree-neural/requirements/hol-ccg.txt
# Stanza constituency
python -m pip install -r scripts/tree-neural/requirements/stanza-constituency.txt
# Stanza dependency
python -m pip install -r scripts/tree-neural/requirements/stanza-dependency.txt
```

지정한 브라우저용 패키지에서 서로 호환되는 WASM, 번들, 토크나이저 파일을 가져오세요.

```sh
packages=$(mktemp -d)
xargs npm pack --pack-destination "$packages" < scripts/tree-neural/requirements/browser.txt
printf '%s\n' "$packages"
```

각 내보내기 도구를 별도의 Python 환경에서 실행하세요. 저장소 루트에서 아래 명령을 실행할 때 검증한 로컬 입력 파일과 앱 디렉터리 외부에 새로 만든 내보내기 및 임시 저장 디렉터리를 지정하세요. `$ort_wasm`은 원본 ONNX Runtime WASM 파일입니다. Hol-CCG의 경우 `$checkpoint` 디렉터리에 토크나이저 파일도 있어야 합니다.

Hol-CCG 가상 환경을 활성화합니다. 위에서 지정한 리비전의 소스 코드를 로컬에 준비하고 아래 `PYTHONPATH`에 `holccg` 패키지의 상위 디렉터리 절대 경로를 입력합니다. 내보내기에 사용할 Python 인터프리터가 먼저 패키지를 가져올 수 있는지, 경로가 올바른지 확인합니다.

```sh
(
  set -e
  export PYTHONPATH="/absolute/path/to/holccg-parent"
  python - <<'PY'
import os
from pathlib import Path
import holccg
from holccg import InferenceOptions, Parser

if not Path(holccg.__file__).resolve().is_relative_to(Path(os.environ["PYTHONPATH"]).resolve()):
    raise SystemExit("Unexpected holccg source")
PY
  python scripts/tree-neural/export_hol_ccg.py "$checkpoint" "$exported"
  python scripts/tree-neural/package_models.py hol-ccg "$exported" "$ort_wasm" "$staged" --checkpoint "$checkpoint"
)
```

```sh
python scripts/tree-neural/export_stanza.py "$stanza_en" "$stanza_exported"
python scripts/tree-neural/package_models.py stanza "$stanza_exported" "$ort_wasm" "$stanza_staged"

python scripts/tree-neural/export_dependency.py "$dependency_en" "$dependency_exported"
python scripts/tree-neural/package_models.py dependency "$dependency_exported" "$ort_wasm" "$dependency_staged"
```

영어 의존 구문 분석 워커는 원래 UDPipe 출력에서 단어 경계와 표제어를 가져오며 분석에 실패하면 이 출력을 사용합니다. 두 ONNX 세션은 행 단위로 양자화한 벡터 표를 공유합니다. 워커는 해당 문장에 필요한 행만 복원하고, 품사 태거의 XPOS 인덱스를 파서의 어휘 목록에 맞게 변환한 뒤 루트가 하나인 최대 신장 트리를 구합니다. [팩 안내](../../../public/resources/tree-dependency-v1/README.md)와 [디코더 검사](../../../tests/tree-dependency-decoder.test.mjs)를 참고하세요. 그래프, 메타데이터, 벡터 조각과 런타임은 함께 보관하세요. 로컬에서 이전 방식으로 돌아가려면 오프라인 콘텐츠에서 Stanza 의존 구문 분석 팩만 제거하세요. 별도로 설치한 UDPipe 팩은 그대로 작동합니다.

검증된 팩을 통합할 때는 출처가 적힌 README와 라이선스를 유지하세요. `npm run offline:manifest`와 `npm run resources:catalogue`를 실행해 오프라인 파일 목록과 런타임 목록을 다시 만든 뒤 원문 문장 분석과 오프라인 편집기 검사를 다시 실행합니다. Stanza와 Hol-CCG는 자료실에서 직접 내려받고 파일을 개별적으로 검증합니다. [리소스 패키지](../../../community-content.md#reference-resources)와 [아홉 가지 트리 유형의 회귀 테스트](../../../tests/tree-nine-form-audit.test.ts)를 참고하세요.

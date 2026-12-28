---
title: "신경망 구문 분석기 패키지 다시 빌드하기"
description: "Stanza와 Hol-CCG 등 선택 모델의 의존성을 비교하고 브라우저용 패키지를 재현하는 데 필요한 입력 파일과 검증 절차를 안내합니다."
---

[편집기](../../../docs/structure-tree.md#选择英语离线分析器)는 트리 유형에 따라 설치된 영어 파서를 선택합니다. 두 Stanza 패키지는 서로 다른 작업을 수행합니다. 두 패키지 모두 UDPipe 패키지를 필요로 하며, AJ-BERT도 UDPipe를 필요로 합니다. Hol-CCG는 자체 토크나이저를 사용합니다. [지역 형태 사전](../../../docs/tree-analyzers.md)은 이러한 문법 모델과 별도로 제공됩니다.

지원되는 기기에서 자동 선택은 영어 구성 트리에 대한 완전히 설치된 [AJ-BERT 파서](../../../scripts/tree-neural/aj-bert/README.md)를 우선으로 선택합니다. 이 24계층 모델은 직접 웹 어셈블리 커널, 구조화된 9개의 패키지 및 별도의 UDPipe 설치를 사용합니다. 아래 ONNX 단계는 다른 모델에 대한 내용을 포함합니다.

## 빌드 재현에 필요한 입력 {#inputs-for-an-exact-rebuild}

- Hol-CCG는 [소스 리비전 0213ca8](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26) 및 [RoBERTa-base 체크포인트 5d8a7ea](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4)을 사용합니다. 소스 모델의 트리뱅크 규칙이 사용됩니다.
- Stanza 구성 요소는 [핀된 영어 모델 파일](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models)을 사용합니다. 체크포인트 디렉터리는 로컬 `en` 모델 디렉터리로, `constituency/ptb3-revised_charlm.pt`, `pretrain/conll17.pt`, 그리고 `forward_charlm/1billion.pt`과 `backward_charlm/1billion.pt`를 포함합니다.
- Stanza 의존성은 [별도의 영어 모델 리비전](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models)을 사용합니다. `pos/ewt_nocharlm.pt`, `depparse/ewt_nocharlm.pt`, `pretrain/conll17.pt`을 별도의 `en` 디렉터리 아래에 놓습니다. [에็ก스포터](../../../scripts/tree-neural/export_dependency.py)는 세 개의 파일에 대해 SHA-256 값을 확인한 후 그들을 로드합니다.
- Stanza 및 Hol-CCG Python 의존성을 자체 로컬 환경에 설치합니다. 원본 모델 파일을 로드할 때는 확인된 피니드 체크포인트만 사용합니다.
- [CoNLL 2017 벡터 용어](../../../public/resources/tree-dependency-v1/README.md#word-vectors-and-noncommercial-use)를 모델 저장소의 Apache-2.0 선언과 별도로 검토하세요. Stanza 패키지 모두가 이 임베딩을 사용합니다. 발표 전에 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/)와 비교하여 의도된 사용 및 배포를 확인하세요.
- 브라우저는 고정된 ONNX Runtime Web CPU WASM 빌드와 Hugging Face 토크이저를 사용합니다. 내장된 모듈은 `dist/ort.wasm.bundle.min.mjs`과 `dist/tokenizers.min.mjs`이며, 소스맵 참조가 제거되었습니다. 동일한 ONNX Runtime npm 빌드의 원본 `dist/ort-wasm-simd-threaded.wasm` 파일을 사용하세요. 패키징할 때 Node가 `scripts/portable-wasm.mjs` 스크립트를 실행해 입력 파일의 해시를 확인하고 진단 메시지의 빌드 경로를 길이가 같은 상대 경로로 바꿉니다. 실행 코드와 모델 가중치는 그대로 유지됩니다.

## 임시 배치 및 검증 {#stage-and-verify}

대응하는 제약 조건을 가진 별도의 Python 환경을 생성하세요.

```sh
# Hol-CCG
python -m pip install 'torch==2.13.0' 'transformers==5.14.1' 'onnx==1.23.2' 'numpy==2.5.5'
# Stanza constituency
python -m pip install 'stanza==1.15.1' 'torch==2.15.0' 'onnx==1.23.2' 'numpy==2.5.5'
# Stanza dependency (Python 3.13)
python -m pip install 'stanza==1.15.1' 'torch==2.15.0' 'onnx==1.23.0' 'numpy==2.5.5'
```

핀된 브라우저 패키지에서 일치하는 WASM, 배치 및 토크너 파일을 사용합니다.

```sh
npm pack onnxruntime-web@1.31.1 @huggingface/tokenizers@0.2.0
```

각 엑스포터를 자체 Python 환경에서 실행합니다. 리포지토리 루트에서 예제는 확인된 로컬 입력과 애플리케이션 외부에 있는 새로 생성된 엑스포트 및 스테이징 디렉터리로 지정합니다. `$ort_wasm`은 원본 ONNX Runtime WASM 파일입니다. Hol-CCG의 경우 `$checkpoint`에는 토크나이저 파일도 포함되어야 합니다.

```sh
python scripts/tree-neural/export_hol_ccg.py "$checkpoint" "$exported"
python scripts/tree-neural/package_models.py hol-ccg "$exported" "$ort_wasm" "$staged" --checkpoint "$checkpoint"

python scripts/tree-neural/export_stanza.py "$stanza_en" "$stanza_exported"
python scripts/tree-neural/package_models.py stanza "$stanza_exported" "$ort_wasm" "$stanza_staged"

python scripts/tree-neural/export_dependency.py "$dependency_en" "$dependency_exported"
python scripts/tree-neural/package_models.py dependency "$dependency_exported" "$ort_wasm" "$dependency_staged"
```

영문 의존성 워커는 단어 경계, 레마(lemmas) 및 복구용으로 원래 UDPipe 출력을 사용합니다. 두 ONNX 세션은 한 행 양자화 벡터 테이블을 공유합니다. Worker는 이 문장의 행만 확장하며, 태그ger의 XPOS 인덱스를 파서 어휘로 매핑하고, 단일 루트 최대 스팩트리를 디코드합니다. [팩킹 알림](../../../public/resources/tree-dependency-v1/README.md) 및 [디코더 체크](../../../tests/tree-dependency-decoder.test.mjs)를 참조하세요. 그래프, 메타데이터, 벡터 채프 및 러닝 타임을 함께 유지합니다. 로컬에서 되돌리려면 Offline content에서 Stanza 의존성 패키지를 단순히 제거하시면 됩니다. 독립된 UDPipe 패키지는 계속 작동합니다.

검증된 팩을 통합할 때는 그 팩의 출처를 나타내는 README 및 라이센스를 유지합니다. `npm run offline:manifest`과 `npm run resources:catalogue`을 사용하여 오프라인 맨ifest 및 러닝 카탈로그를 재생성한 후, raw-sentence 및 오프라인 편집 체크를 다시 실행합니다. Stanza와 Hol-CCG는 각각 검증된 라이브러리 다운로드를 사용합니다. [자원 패키지](../../../community-content.md#reference-resources)와 [나인뷰 회귀](../../../tests/tree-nine-form-audit.test.ts)를 확인하세요.

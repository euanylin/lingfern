---
title: "AJ-BERT 빌드와 오프라인 추론 검증"
description: "압축 모델 파일을 다시 생성하고 수치 결과를 대조한 뒤 호환 기기에서 오프라인 영어 구 구조 분석을 시험합니다."
---

지원되는 기기에서 [자동 선택](../../../public/tree-parser/README.md#aj-bert)은 모델과 UDPipe가 모두 준비되어 있을 경우 AJ-BERT를 사용합니다. 독립적인 비교를 위해 편집기에서 파서를 명시적으로 선택하고 생성된 트리에서 활성 엔진을 확인하세요.

두 개의 맞춤형 WebAssembly 커널, 9개 파라미터 샤드, 어휘 및 텐서 설명이 하나의 버전 관리 모델을 구성합니다. 이 모델과 함께 [모델 알림 및 라이선스 파일](../../../public/resources/tree-aj-bert-v1/README.md)을 유지합니다. POS 태그를 위해만 [UDPipe 팩](../../../public/resources/tree-parser-v1/README.md)이 필요하며, [Charniak](../../../public/resources/tree-constituency-v1/README.md)은 선택적 대체 기능을 제공합니다. AJ 경로는 Stanza, 외부 벡터, 또는 서버를 사용하지 않습니다.

## 패키지 재현 {#reproduce-the-pack}

공개 및 리lease 트리 외부의 확인된 로컬 입력을 사용합니다. 다음 두 파일을 포함하는 디렉터리에 `inputs`를 설정합니다. 빌드 또는 테스트 단계는 체크포인트를 다운로드하지 않습니다.

| 파일 | 소스 | SHA-256 |
| --- | --- | --- |
| `ptb_bert_graph.pth` | [저자 체크포인트 at 2a1f6bc](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) | `c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016` |
| `vocab.txt` | [BERT large uncased](https://huggingface.co/google-bert/bert-large-uncased) | `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3` |

참조 호스트는 macOS arm64이며 Python 3.13.14, torch 2.13.0, numpy 2.5.1, tokenizers 0.21.4, Apple clang 21.0.0 (clang-2100.5.3.3), Zig 0.14.1 및 Node 24.24.0를 사용했습니다. JS 의존성을 프로젝트에 설치하여 사용합니다. 엑스포터는 CPU에서 PyTorch의 웨이트만 모드로 로드되기 전에 입력 디지스트를 확인합니다. 추론 파라미터와 레이블 어휘만을 유지합니다.

리포지토리 루트에서 실행하십시오. 새 개인 `stage` 디렉터리를 사용하십시오. `python`, `clang`, `zig`에 고정된 도구를 클릭하거나 `--cc` 및 `--zig`를 사용하여 컴파일러 경로를 전달합니다.

```sh
set -eu
tools=scripts/tree-neural/aj-bert
pack=public/resources/tree-aj-bert-v1
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 PYTHONDONTWRITEBYTECODE=1
for run in 1 2; do
  python "$tools/export.py" "$inputs" "$stage/model$run" --work "$stage/build$run"
done
for first in "$stage/model1/"*; do
  file=$(basename "$first")
  cmp "$first" "$stage/model2/$file"
  cmp "$first" "$pack/$file"
done
node "$tools/verify.mjs" "$stage/model1"
```

빌드는 320개의 합성 캘리브레이션 문장과 시드 1220을 사용하여 16개 단위로 배치하여 생성합니다. 0부터 23까지의 레이어를 유지하고, 활성화 순서에 따라 하향식으로 2차 모멘트를 사용하며, 1.5% 억제, 128 열의 블록, 그리고 3개의 행 스케일링 정밀화를 적용한다. 임베딩과 BERT 레이어당 6개의 주요 행렬은 3비트 코드를 사용한다. 위치 테이블, 태스크 프로젝션 및 그래프 레이어는 4-비트 코드를 사용합니다. 스케일, 페어 및 정규화는 부동 소수점 형식을 유지합니다. 원본 빠른 수학 축소 순서를 사용하여 원본 스케일 검색을 수행합니다. 브라우저 어텐션 구현에서는 수축 및 빠른 수학 기능을 비활성화합니다.

기대되는 연결 파라미터 크기는 148,788,404 바이트이며 SHA-256은 `82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84`입니다. 컴파일러나 수치적 차이가 필요합니다. 발표된 버전을 덮어쓰지 마십시오. [워커](../../../public/tree-parser/aj-bert-v1.js), [디코더](../../../public/tree-parser/aj-bert-model-v1.js)와 매파인은 모델 레이아웃, 커널, 어휘 및 POS 입력을 정의한다. 새로운 형식은 호환성 있는, 별도로 버전 관리되는 스크립트, 헤더 규칙 및 자산 경로를 요구한다.

## 수치 검증 및 오프라인 인수 테스트 {#numerical-checks-and-offline-acceptance}

위의 첫 번째 명령은 커널 연산, 비트 언패킹 및 어텐션을 검사한 후, 그래프 재사용과 전체 재계산을 비교하며, 합성 텍스트에서 두 가지 SIMD 경로를 테스트합니다. 패킹 디렉토리 다음에 `--kernels`을 두 번째 인수로 사용하여 빠른 커널 검사를 수행합니다. 옵션 float 비교를 위해 `id`과 `text`을 포함하는 프라이빗 JSON 배열을 사용합니다. 모든 문장 수준의 입력 및 중간 결과를 프라이빗 스테이징 디렉토리에 유지합니다.

```sh
node --input-type=module - "$stage" <<'JS'
import { readFileSync, writeFileSync } from 'node:fs'
import { treebankTokens } from './public/tree-parser/hol-ccg-tokenizer-v1.js'
const dir = process.argv[2]
const data = JSON.parse(readFileSync(dir + '/speed.json', 'utf8'))
const tokens = data.map(({id, text}) => ({ id, leaves: treebankTokens(text) }))
writeFileSync(dir + '/leaves.json', JSON.stringify(tokens), { flag: 'wx' })
JS
python "$tools/reference.py" "$inputs" "$stage/leaves.json" "$stage/float.jsonl"
node "$tools/verify.mjs" "$pack" "$stage/leaves.json" "$stage/float.jsonl"
npm run build
npm run check:dist
for mode in aj standard light solo; do
  node "$tools/benchmark.mjs" "$mode" "$stage/speed.json"
done
```

float 체크는 WordPiece ID와 단어 끝을 비교한다. float와 양자화된 가중치 간 그래프 액션의 차이를 별도로 세운다. 양자화된 전체 그래프, 캐시된 그래프 및 엄격한 SIMD 실행은 일치해야 한다. 754-케이스 수용을 위해, `id`, `text` (또는 `source`) 및 선택적으로 `gold`를 [프로젝트 스코어](../../../scripts/tree-constituency-evaluation.mjs)가 사용하는 중첩된 펜 형식의 정렬된 배열로 전달하세요. 스크립트는 루프백 서버를 시작하고 실제 패키지를 설치한 후 설치 페이지를 닫고, 오프라인 Chrome 페이지에서 파서와 구축된 편집 워커를 실행합니다. 단지 집계 결과와 요약 정보만을 출력합니다. psutil을 사용하여 Python 해석기에 `AJ_BENCH_PYTHON`을 설정하고, 25ms 간격으로 가장 큰 단일 렌더러의 RSS를 샘플링합니다.

비교 시마다 동일한 문장 순서를 사용합니다. 타이밍 샘플은 754-케이스 시퀀스에서 1–124, 430 및 452의 일-based 위치를 사용합니다. 첫 번째 요청은 캐시된 모델을 읽는 것을 포함합니다. 남은 125에 대해 중간값과 최근 순위 P95를 계산합니다. AJ, 표준, 라이트 모드를 각 모드당 새 브라우저 프로세스 3개에서 회전합니다. 중간값과 최악의 실행 결과를 별도로 보고합니다. 설치, 전체 페이지 편집 및 취소는 [브라우저 테스트](../../../tests/browser/tree-aj-bert.spec.ts)에서 다루어집니다.

## 패키징 및 롤백 {#packaging-and-rollback}

버전 디렉터리에서 네 개의 저작권 파일을 13 생성 파일과 함께 유지합니다. [오프라인 자원](../../../scripts/offline-resources.mjs)에 대체 항목을 등록하고, [ZIP 생성](../../../scripts/resource-packs.mjs)에서 제외한 후 `npm run offline:manifest`, `npm run resources:catalogue`, `npm run offline:check`, `npm run packs:check`, `npm run resources:check`을 실행합니다. 배포 전 [component credits](../../../content/about-credits.json), CSP 및 [release runbook](../../../docs/release-runbook.md)을 확인하세요. 이 패키지는 원본 체크포인트, 최적화 상태, Penn Treebank 텍스트 또는 평가 자료를 포함하지 않습니다.

AJ-BERT을 로컬에서 사용하지 않으려면 다른 설치된 구성 요소 파서 또는 내장 규칙을 선택하세요. 이 방법은 오프라인에서 작동하며 수정된 트리와 설치된 종속성을 유지합니다. 일반적인 순서로 돌아오기 위해 자동 선택을 다시 선택하세요. 릴리스 롤백 시 영향을 받은 버전을 제공하지 않으며, 호환 가능한 캐시 버전을 유지하고 최종 확인된 스크립트와 카탈로그를 복원합니다. 패키지가 누락되거나 호환되지 않으면 네트워크 복구 없이 로컬 파싱으로 fallback합니다.

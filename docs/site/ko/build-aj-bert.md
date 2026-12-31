---
title: "AJ-BERT 빌드와 오프라인 추론 검증"
description: "압축 모델 파일을 다시 생성하고 수치 결과를 대조한 뒤 호환 기기에서 오프라인 영어 구성 성분 분석을 시험합니다."
---

지원되는 기기에서 [자동 선택](../../../public/tree-parser/README.md#aj-bert)은 모델과 UDPipe가 모두 준비되어 있을 경우 AJ-BERT를 사용합니다. 독립적인 비교를 위해 편집기에서 파서를 명시적으로 선택하고 생성된 트리에서 활성 엔진을 확인하세요.

전용 WebAssembly 커널 2개, 9개로 나눈 매개변수, 어휘 목록과 텐서 정의는 한 모델을 구성하므로 같은 버전으로 관리합니다. [모델 고지문 및 라이선스 파일](../../../public/resources/tree-aj-bert-v1/README.md)도 함께 보관하세요. 품사 태깅에는 [UDPipe 패키지](../../../public/resources/tree-parser-v1/README.md)만 별도로 설치하면 됩니다. [Charniak](../../../public/resources/tree-constituency-v1/README.md)은 예비 분석기로 사용할 수 있습니다. AJ-BERT는 Stanza, 외부 벡터, 서버를 사용하지 않습니다.

## 패키지 재현 {#reproduce-the-pack}

공개 파일 및 배포 디렉터리 밖에 있는 검증된 로컬 입력 파일을 사용하세요. `inputs`에 다음 두 파일이 있는 디렉터리를 지정합니다. 빌드와 테스트 과정에서는 체크포인트를 다운로드하지 않습니다.

| 파일 | 소스 | SHA-256 |
| --- | --- | --- |
| `ptb_bert_graph.pth` | [저자가 제공한 체크포인트(2a1f6bc)](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) | `c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016` |
| `vocab.txt` | [BERT large uncased](https://huggingface.co/google-bert/bert-large-uncased) | `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3` |

[도구 모음 설정](../../../scripts/tree-neural/aj-bert/toolchain.json)과 프로젝트에 설치된 JavaScript 의존성을 사용합니다. 내보내기 도구는 입력 파일의 해시를 확인한 뒤 PyTorch의 가중치 전용 모드로 CPU에 불러오고 추론 매개변수와 레이블만 남깁니다.

저장소 루트에서 실행하고 `stage`에 새 비공개 디렉터리를 지정합니다. `python`, `clang`, `zig`가 지정한 도구를 가리키는지 확인하세요. `--cc`와 `--zig`로 컴파일러 경로를 지정해도 됩니다.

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

난수 시드 1220으로 보정용 합성 문장 320개를 생성해 16개씩 처리합니다. 0층부터 23층까지 유지하며 2차 모멘트를 사용해 활성화 값의 내림차순으로 처리합니다. 감쇠율은 1.5%이고 블록당 열은 128개이며 각 행의 배율을 세 번 조정합니다. 임베딩과 BERT 각 층의 주요 행렬 6개는 3비트로, 위치표와 작업별 투영 및 그래프 층은 4비트로 인코딩합니다. 배율, 편향, 정규화 매개변수는 부동 소수점 형식을 유지합니다. 네이티브 배율 탐색은 원래의 fast-math 집계 순서를 유지하고, 브라우저의 어텐션 계산에서는 부동 소수점 연산 융합과 fast-math를 끕니다.

매개변수 조각을 연결한 결과는 148,788,404바이트이고 SHA-256은 `82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84`이어야 합니다. 컴파일러나 계산 결과가 다르면 다시 평가하세요. 배포한 파일은 덮어쓰지 마세요. 모델 구조, 커널, 어휘, 품사 입력은 [Worker](../../../public/tree-parser/aj-bert-v1.js), [디코더](../../../public/tree-parser/aj-bert-model-v1.js), 매니페스트에 함께 지정돼 있습니다. 새 형식에는 해당 형식과 호환되는 스크립트, 헤더 규칙, 리소스 경로를 별도로 지정하세요.

## 수치 검증 및 오프라인 인수 테스트 {#numerical-checks-and-offline-acceptance}

위 명령 블록의 마지막에 실행하는 `verify.mjs`는 커널 연산, 비트 압축 해제와 어텐션을 검사합니다. 이어서 계산 그래프를 재사용한 결과와 전체를 다시 계산한 결과를 비교하고 합성 문장으로 두 SIMD 경로를 테스트합니다. 커널만 빠르게 검사하려면 패키지 디렉터리 뒤에 두 번째 인수로 `--kernels` 옵션을 지정하세요. 부동 소수점 모델과 비교할 때는 비공개 파일 `$stage/speed.json`에 각 항목이 `id`와 `text`를 포함하는 JSON 배열을 저장하세요. 문장별 입력과 중간 결과는 모두 비공개 임시 디렉터리에 보관하세요.

```sh
node --input-type=module - "$stage" <<'JS'
import { readFileSync, writeFileSync } from 'node:fs'
import { treebankTokens } from './public/tree-parser/hol-ccg-tokenizer-v1.js'
const dir = process.argv[2]
const data = JSON.parse(readFileSync(dir + '/speed.json', 'utf8'))
const tokens = data.map(({id, text, source}) => ({ id, leaves: treebankTokens(text ?? source) }))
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

`verify.mjs`는 WordPiece ID와 단어 끝 위치를 대조합니다. `matchingFloatActions`는 부동 소수점 가중치와 양자화된 가중치에서 그래프 연산 순서가 완전히 일치한 사례 수를 별도로 집계합니다. 양자화된 모델에서 그래프 전체를 다시 계산한 결과, 캐시를 사용한 결과, 엄격한 SIMD 경로의 결과가 모두 일치해야 합니다.

사례 754개를 검증하려면 `benchmark.mjs`에 정해진 순서로 정렬한 배열을 전달하세요. 각 항목에는 `id`와 `text`(또는 `source`)가 있어야 합니다. 모든 항목에 `gold`가 있어야 F1을 계산합니다. 이 필드에는 [프로젝트 채점 도구](../../../scripts/tree-constituency-evaluation.mjs)가 사용하는 중첩 Penn 형식을 씁니다. 스크립트는 루프백 서버를 시작하고 실제 패키지를 설치한 뒤 설치 페이지를 닫습니다. 오프라인 Chrome 페이지에서 분석기와 빌드한 편집기 Worker를 실행하고 집계 결과와 해시만 출력합니다. 25밀리초마다 단일 렌더러 프로세스 중 가장 큰 RSS를 측정하려면 `AJ_BENCH_PYTHON`에 psutil을 설치한 Python 인터프리터 경로를 지정하세요.

시간을 측정할 때는 전체 예시 754개에서 표본을 따로 추출합니다.

```sh
node --input-type=module - "$stage" <<'JS'
import { readFileSync, writeFileSync } from 'node:fs'
const dir = process.argv[2]
const data = JSON.parse(readFileSync(dir + '/speed.json', 'utf8'))
if (!Array.isArray(data) || data.length !== 754) throw Error('Expected 754 cases')
const sample = [...data.slice(0, 124), data[429], data[451]]
writeFileSync(dir + '/timing.json', JSON.stringify(sample), { flag: 'wx' })
JS
for mode in aj standard light  standard light aj  light aj standard; do
  node "$tools/benchmark.mjs" "$mode" "$stage/timing.json"
done
```

비교 시마다 동일한 문장 순서를 사용합니다. 전체 예시 754개를 1번부터 세어 1~124번, 430번, 452번을 선택합니다. 첫 번째 요청은 캐시된 모델을 읽는 것을 포함합니다. 나머지 125건의 중앙값과 최근접 순위법에 따른 P95를 계산합니다. AJ, 표준, 경량 모드의 실행 순서를 바꿔 가며 각 모드를 새 브라우저 프로세스에서 세 번씩 실행합니다. 중앙값과 가장 느린 실행 결과를 따로 보고합니다. 설치, 전체 페이지 편집 및 취소는 [브라우저 테스트](../../../tests/browser/tree-aj-bert.spec.ts)에서 다루어집니다.

## 패키징 및 롤백 {#packaging-and-rollback}

배포 디렉터리의 저작권 표시 파일 4개를 생성된 파일 13개와 함께 보관하세요. 대체 팩을 [오프라인 리소스](../../../scripts/offline-resources.mjs)에 등록하고 [ZIP 생성 대상](../../../scripts/resource-packs.mjs)에서 제외한 다음 `npm run offline:manifest`, `npm run resources:catalogue`, `npm run offline:check`, `npm run packs:check`, `npm run resources:check` 명령을 실행하세요. 배포 전에 [구성 요소 출처](../../../content/about-credits.json), CSP 및 [배포 절차서](../../../docs/release-runbook.md)를 확인하세요. 이 팩에는 원본 체크포인트, 옵티마이저 상태, Penn Treebank 텍스트나 평가 자료가 포함되지 않습니다.

이 기기에서 AJ-BERT를 사용하지 않으려면 이미 설치한 다른 구성 성분 분석기나 내장 규칙을 선택하세요. 오프라인에서도 가능하며 편집한 트리와 설치된 의존성은 유지됩니다. 자동 선택으로 돌아가면 기본 순서가 복원됩니다. 배포를 되돌릴 때는 문제가 있는 팩의 제공을 중단하고 호환되는 캐시를 유지한 채 마지막으로 검증된 스크립트와 목록을 함께 복원합니다. 팩이 없거나 호환되지 않으면 네트워크를 통한 복구 없이 기기에서 다른 방식으로 분석합니다.

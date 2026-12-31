---
title: "기기에서 실행하는 영어 구문 분석기 비교"
description: "구성 성분 트리, 의존 구문 트리, CCG 도출에 쓰이는 분석기별로 필요한 파일, 자동 선택 순서, 실행할 수 없을 때의 대체 방법을 정리합니다."
---

자동 선택 시 영어 의존 구문 트리는 [Stanza 의존 구문 모델](../../../public/resources/tree-dependency-v1/README.md)을 먼저 시도하고 다음으로 UDPipe를 사용합니다. Stanza 모델 두 가지와 AJ-BERT 모두 UDPipe가 필요하므로 모델을 바꿔도 삭제하지 마세요. CCG 도출에는 [Hol-CCG](../../../public/resources/tree-hol-ccg-v1/README.md)를 사용합니다. 모델을 다운로드하지 않아도 내장 규칙을 쓸 수 있습니다.

## AJ-BERT {#aj-bert}

영어 구성 성분 트리의 자동 선택에서는 기기가 [AJ-BERT](../../../public/resources/tree-aj-bert-v1/README.md)를 지원하고 AJ-BERT와 UDPipe가 모두 준비되어 있으면 AJ-BERT를 우선 사용합니다. 그렇지 않으면 [Stanza 구성 성분 모델](../../../public/resources/tree-stanza-v1/README.md), [Charniak](../../../public/resources/tree-constituency-v1/README.md) 순으로 사용 가능한 모델을 찾습니다. AJ-BERT를 선택한 뒤 분석에 실패하면 이번 분석에서는 Stanza를 건너뜁니다. 사용 가능한 경우 Charniak을 시도하고 마지막으로 내장 규칙을 사용합니다. 분석기를 바꿔도 현재 트리는 유지됩니다.

이 분석기는 [Kaiyu Yang과 Jia Deng의 attach-juxtapose 모델](https://github.com/princeton-vl/attach-juxtapose-parser)과 [Google의 BERT 인코더](https://huggingface.co/google-bert/bert-large-uncased)를 사용해 기기의 CPU에서 추론합니다. [모델 고지 사항](../../../public/resources/tree-aj-bert-v1/NOTICE.txt) · [분석기 라이선스](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) · [BERT 라이선스](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt)

## 트리 배치 및 편집 {#tree-layout-and-editing}

형제 노드의 순서를 바꾸거나 부모 노드를 변경하는 기능은 [Hierplane](https://github.com/allenai/hierplane) (Apache-2.0)를 참고했습니다. 트리 배치에는 A.J. van der Ploeg의 [퍼블릭 도메인 Java 알고리즘](https://github.com/cwi-swat/non-layered-tidy-trees/blob/e84be1bb8cc825fbe16ff000443cb8cf25ce8dd8/treelayout/algorithm/Paper.java#L3-L8)을 Michael Wong이 옮긴 [JavaScript 구현](https://github.com/stetrevor/non-layered-tidy-tree-layout)을 사용합니다. [이식 코드 라이선스](../../../public/licenses/non-layered-tidy-tree-layout@2.0.2/LICENSE)

## UDPipe 빌드 {#building-udpipe}

[UDPipe 엔진](https://github.com/ufal/udpipe/tree/v1.3.1)과 [udpipe-wasm](https://github.com/exp-ouroborous/udpipe-wasm/tree/d4cc8b12b2f591c860e74b2e925ebd82dca872b6)의 [Embind 연결 코드](../../../public/tree-parser/binding.cpp)에는 [Mozilla Public License](../../../public/tree-parser/LICENSE-engine.txt)가 적용됩니다. Worker는 동적 코드 평가를 비활성화한 ES 모듈을 불러옵니다.

프로젝트 루트에서 압축을 푼 소스 경로를 인수로 전달해 [빌드 스크립트](../../../scripts/build-udpipe.mjs)를 실행하세요. 출력 파일 두 개가 담긴 임시 디렉터리 경로가 표시됩니다. [모델 및 출처 정보](../../../public/resources/tree-parser-v1/README.md)는 별도로 제공됩니다.

```sh
node scripts/build-udpipe.mjs /path/to/udpipe
```

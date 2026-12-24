---
title: "기기에서 실행하는 영어 구문 분석기 비교"
description: "구 구조, 의존 관계, CCG 도출에 쓰이는 분석기별로 필요한 파일, 자동 선택 순서, 실행할 수 없을 때의 대체 방법을 정리합니다."
---

영문 의존성 편집기에서는 UDPipe를 자체적으로 사용하거나 [Stanza 의존성 패키지](../../../public/resources/tree-dependency-v1/README.md)와 함께 사용할 수 있습니다. [Stanza 구성성 패키지](../../../public/resources/tree-stanza-v1/README.md) 및 AJ-BERT 파서도 UDPipe를 사용합니다. 이들 사이를 전환할 때 공유 패키지를 설치해 두어야 합니다. 내장된 규칙은 모델 다운로드 없이도 사용 가능합니다.

## AJ-BERT {#aj-bert}

지원되는 기기에서 자동 선택은 영어 구성 트리에 대한 전체 AJ-BERT 설치를 우선시합니다. 다른 파서를 사용하려면 편집기에서 선택하세요. 이 설정을 변경하면 기존 트리가 유지됩니다. 이전 설치 지침은 [원본 팩 기록](../../../public/resources/tree-aj-bert-v1/README.md)에서 팩을 준비할 때 사용된 수동 선택을 설명합니다.

이 파서는 [Kaiyu Yang과 Jia Deng이 개발한 attach-juxtapose 모델](https://github.com/princeton-vl/attach-juxtapose-parser)과 Google의 [BERT 인코더](https://huggingface.co/google-bert/bert-large-uncased)를 활용하여 로컬 CPU에서 인식 작업을 수행합니다. [변환 설명](../../../public/resources/tree-aj-bert-v1/NOTICE.txt) · [파서 라이선스](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) · [BERT 라이선스](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt)

## 트리 배치 및 편집 {#tree-layout-and-editing}

트리 편집기는 형제 노드의 순서 변경 및 노드의 부모 변경을 위해 [Hierplane](https://github.com/allenai/hierplane) (Apache-2.0)을 따릅니다. 레이아웃은 마이클 우ông의 [JavaScript 버전](https://github.com/stetrevor/non-layered-tidy-tree-layout)을 기반으로 하며, A.J. van der Ploeg의 [공개 도메인 Java 알고리즘](https://github.com/cwi-swat/non-layered-tidy-trees/blob/e84be1bb8cc825fbe16ff000443cb8cf25ce8dd8/treelayout/algorithm/Paper.java#L3-L8)을 참고했습니다. [버전 라이선스](../../../public/licenses/non-layered-tidy-tree-layout@2.0.2/LICENSE)

## UDPipe 빌드 {#building-udpipe}

UDPipe 1.3.1 및 Embind 브리지는 [Mozilla Public License 2.0](../../../public/tree-parser/LICENSE-engine.txt) 하에서 배포됩니다. 전체 엔진 소스는 [UFAL UDPipe v1.3.1](https://github.com/ufal/udpipe/tree/v1.3.1)에서 얻을 수 있습니다. 포함된 바인딩은 [udpipe-wasm](https://github.com/exp-ouroborous/udpipe-wasm/tree/d4cc8b12b2f591c860e74b2e925ebd82dca872b6)과 동일합니다. Lingfern은 ES 모듈을 특정 워커에 컴파일하여 동적 JavaScript 평가를 비활성화합니다.

추출된 `udpipe-1.3.1` 소스와 [binding.cpp](../../../public/tree-parser/binding.cpp)을 포함하는 디렉터리에서 Emscripten 6.0.1,을 사용합니다.

```sh
make -C udpipe-1.3.1/src_lib_only udpipe.cpp
em++ -Oz -std=c++17 udpipe-1.3.1/src_lib_only/udpipe.cpp binding.cpp -Iudpipe-1.3.1/src_lib_only --bind \
  -s MODULARIZE=1 -s EXPORT_ES6=1 -s EXPORT_NAME=createUDPipe -s ENVIRONMENT=worker \
  -s ALLOW_MEMORY_GROWTH=1 -s MAXIMUM_MEMORY=268435456 -s FORCE_FILESYSTEM=1 -s INVOKE_RUN=0 \
  -s DYNAMIC_EXECUTION=0 -s 'EXPORTED_RUNTIME_METHODS=["FS"]' -o udpipe.js
```

두 출력을 `tree-parser/udpipe-v1.js` 및 `resources/tree-parser-v1/udpipe.wasm`으로 설치합니다. [모델 및 그 기여도](../../../public/resources/tree-parser-v1/README.md)는 별도로 제공됩니다.

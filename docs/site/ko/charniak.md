---
title: "Charniak 분석기와 영어 WSJ 모델"
description: "BLLIP의 1단계 구문 분석기와 함께 제공되는 영어 모델의 출처, 브라우저용으로 옮긴 구성 요소와 매개변수, 이용 조건을 확인합니다."
---

Lingfern은 첫 번째 단계 Charniak 파서와 영어 WSJ 모델을 사용하며, 이 모델은 [Apache-2.0 BLLIP 배포판](https://github.com/BLLIP/bllip-parser/tree/0eb1ed848a7be0f222e23d451d786a6a0ac24e08)에 포함되어 있습니다. `first-stage/DATA/EN` 폴더 내의 모델 파일은 [브라우저 포트](https://github.com/antimatter15/charniak-emscripten/tree/786e47c7ffdffd67ddaaea43d698f535f39c245c)에 있는 파일과 바이트 단위로 일치합니다. [Apache-2.0](../../../public/resources/tree-constituency-v1/LICENSE.txt) 및 [NOTICE](../../../public/resources/tree-constituency-v1/NOTICE.txt) 참조. 이 패키지는 블라인드 모델을 포함하고, 리랭커 및 별도로 발표된 모델을 제외합니다.

브라우저 포트는 퀸 쿨이 개발했습니다. [수정된 바인딩](../../../public/tree-parser/charniak-binding.cpp)은 이전 샘플의 null 해제 문제를 해결하고 입력 객체를 해제합니다. GZIP 압축된 `model.bin`은 Emscripten의 preload 레이아웃에 따라 원본 영어 모델 파일들을 포함하고 있습니다. SHA-256: `f4e5a31887832b735dde42c927f0c2163a3cb5f4bcbcacba715c7847e91b739e`. 런타임 알림: [Emscripten](../../../public/resources/tree-constituency-v1/LICENSE-emscripten.txt), [musl](../../../public/resources/tree-constituency-v1/LICENSE-musl.txt), [libc++](../../../public/resources/tree-constituency-v1/LICENSE-libcxx.txt), [libc++abi](../../../public/resources/tree-constituency-v1/LICENSE-libcxxabi.txt)

옵션 패키지는 동일 출처 웹 워커에서 실행됩니다. 페어는 원본 단어를 모델 트리와 비교하여 인식된 보조 태그를 펜스테일 POS 라벨로 변환합니다. 모호한 보조 태그나 형식이 잘못되었거나 변경된 텍스트는 규칙을 사용합니다. 규칙이 이동 흔적을 발견할 경우, 편집자는 그 분석을 유지합니다. 다른 트리 표현들은 각각 자체 생성 경로를 가지고 있습니다.

Emscripten 6.0.1,로 연결된 브라우저 포트를 압축해제하고 `port`에 절대 경로를 설정합니다. Lingfern 루트에서:

```sh
src="$port/first-stage/PARSE"
printf '%s\n' 'extern "C" void progress_indicator(int, int) {}' > /tmp/charniak-progress.cpp
sources=$(sed -n '/^COMMON_OBJS =/,/^PARSEANDEVAL_OBJS/p' "$src/Makefile" |
  sed -nE 's/^[[:space:]]*([A-Za-z]+)\.o.*/\1.C/p')
(
  cd "$src"
  em++ -std=c++14 -O2 $sources "$OLDPWD/public/tree-parser/charniak-binding.cpp" /tmp/charniak-progress.cpp -I. --no-entry \
    -s DYNAMIC_EXECUTION=0 -s MODULARIZE=1 -s EXPORT_ES6=1 -s ENVIRONMENT=web,worker,node \
    -s INITIAL_MEMORY=134217728 -s ALLOW_MEMORY_GROWTH=1 -s MAXIMUM_MEMORY=201326592 \
    -s 'EXPORTED_FUNCTIONS=["_load_model","_parse_sentence","_set_nth"]' -s 'EXPORTED_RUNTIME_METHODS=["cwrap","HEAPU8"]' \
    --preload-file '../DATA/EN@/model' -o /tmp/parser.mjs
)
gzip -n -c /tmp/parser.data > model.bin
```

`parser.mjs`를 `/tree-parser/charniak-v1.js`으로 설치하고 `parser.wasm`과 `model.bin`을 이 리소스 디렉토리에 넣습니다.

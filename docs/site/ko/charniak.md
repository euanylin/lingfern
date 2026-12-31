---
title: "Charniak 분석기와 영어 WSJ 모델"
description: "경량 구성 성분 분석기에 쓰이는 모델과 편집기가 원문을 대조하고 이동 흔적을 보완하는 방식을 알아봅니다."
---

Charniak은 UDPipe 없이도 기기에서 실행됩니다. BLLIP의 1단계 분석기와 영어 WSJ 모델을 사용하며 재순위화 모듈과 다른 모델은 포함하지 않습니다.

편집기는 원문과 단어를 대조하고 식별한 조동사 태그를 Penn Treebank 품사 태그로 바꿉니다. 모델이 생성한 트리에서 이동을 확인할 수 있으면 흔적을 보완합니다. 단어가 일치하지 않거나 트리 구조에 오류가 있거나 조동사 태그를 구별할 수 없으면 내장 규칙으로 분석할 수 있습니다.

- [BLLIP](https://github.com/BLLIP/bllip-parser/tree/0eb1ed848a7be0f222e23d451d786a6a0ac24e08) · [Kevin Kwok](https://github.com/antimatter15/charniak-emscripten/tree/786e47c7ffdffd67ddaaea43d698f535f39c245c) · [C++](../../../public/tree-parser/charniak-binding.cpp) · [Apache-2.0](../../../public/resources/tree-constituency-v1/LICENSE.txt) · [NOTICE](../../../public/resources/tree-constituency-v1/NOTICE.txt)
- [Emscripten](../../../public/resources/tree-constituency-v1/LICENSE-emscripten.txt) · [musl](../../../public/resources/tree-constituency-v1/LICENSE-musl.txt) · [libc++](../../../public/resources/tree-constituency-v1/LICENSE-libcxx.txt) · [libc++abi](../../../public/resources/tree-constituency-v1/LICENSE-libcxxabi.txt)

`model.bin` · SHA-256 `f4e5a31887832b735dde42c927f0c2163a3cb5f4bcbcacba715c7847e91b739e`

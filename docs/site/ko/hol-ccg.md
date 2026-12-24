---
title: "Hol-CCG를 활용한 영어 CCG 도출"
description: "영어 구문 도출에 쓰이는 RoBERTa 모델과 범주 분류기의 출처, 브라우저 구현 방식, 각 구성 요소의 기여자를 소개합니다."
---

선택적 브라우저 엔진에 쓰이는 체크포인트 · [Hol-CCG RoBERTa-base](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4) · Ryosuke Yamaki, Tadahiro Taniguchi & Daichi Mochihashi · MIT. [소스 코드 · MIT NOTICE](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26) · [라이선스](../../../public/licenses/hol-ccg/LICENSE).

Lingfern은 인코더 및 스팬/카테고리 분류기들을 ONNX 형식으로 xuất하고, 큰 인코더 행렬에 대해 채널당 서명 8-비트 저장을 사용합니다. 브라우저 포트는 체크포인트에서 추출한 카테고리 및 문법 통계를 기반으로 원형 상관관계와 CKY를 구현합니다. 이 패키지에는 CCGbank 문장, Boxer 코드, C&C 문법 엔진 또는 비상업적 C&C 자원이 포함되어 있지 않습니다. 모든 생성된 범주와 도출은 검토를 위한 제안입니다.

단어 분할은 NLTK의 Treebank 토크나이저를 기반으로 하며 (저작권 2001–2026 NLTK 프로젝트, Edward Loper, Michael Heilman 및 Tom Aarsen) [NLTK Apache-2.0 라이선스](../../../public/licenses/nltk-treebank/LICENSE.txt)를 사용합니다. RoBERTa 하위단어 토크나이저는 Hugging Face [Tokenizers.js 0.2.0](https://github.com/huggingface/tokenizers.js)을 사용하며 [Apache-2.0 라이선스](../../../public/licenses/tokenizers@0.2.0/LICENSE)를 따릅니다. CPU 웹어셈블리 추론은 [ONNX Runtime Web 1.31.1](https://registry.npmjs.org/onnxruntime-web/1.31.1), [MIT 라이선스](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE) 및 [제3자 공지](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt)를 사용합니다.

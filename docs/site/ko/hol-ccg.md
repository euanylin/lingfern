---
title: "Hol-CCG를 활용한 영어 CCG 도출"
description: "영어 CCG 도출에서 범주와 결합 방식을 확인하고 모델 출처를 살펴봅니다."
---

Hol-CCG는 기기에서 영어 문장에 범주를 할당하고 도출 후보를 제시합니다. 결과를 사용하기 전에 단어별 범주와 인접한 구성 성분의 결합 방식을 확인하세요.

RoBERTa와 구간·범주 분류기, 순환 상관, CKY 탐색을 사용합니다. 큰 인코더 행렬은 채널별 배율을 적용한 부호 있는 8비트 값입니다. CCGbank 예문, Boxer 코드, C&C 엔진과 C&C의 비영리용 리소스는 포함되어 있지 않습니다.

- Ryosuke Yamaki, Tadahiro Taniguchi & Daichi Mochihashi · [Hol-CCG RoBERTa-base](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4) · [소스 코드](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26) · [MIT](../../../public/licenses/hol-ccg/LICENSE)
- © 2001–2026 NLTK Project, Edward Loper, Michael Heilman & Tom Aarsen · [NLTK Treebank (Apache-2.0)](../../../public/licenses/nltk-treebank/LICENSE.txt)
- [Hugging Face Tokenizers.js](https://github.com/huggingface/tokenizers.js) · [Apache-2.0](../../../public/licenses/tokenizers@0.2.0/LICENSE)
- [ONNX Runtime Web](https://registry.npmjs.org/onnxruntime-web/1.31.1) · [MIT](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE) · [고지 사항](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt)

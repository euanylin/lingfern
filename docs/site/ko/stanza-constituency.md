---
title: "Stanza 영어 구성 성분 분석 모델의 구성"
description: "Stanza가 단어를 구로 묶는 방식과 품사 태그를 제공하는 모델을 확인합니다."
---

단어 경계와 Penn Treebank 품사 태그를 제공하는 [UDPipe](../../../public/resources/tree-parser-v1/README.md)도 설치하세요. Stanza는 단어를 구로 묶으며 모델 자체는 이동 연결선이나 흔적을 추가하지 않습니다. 편집기가 모델이 생성한 트리를 원문과 대조하고 이동을 확인할 수 있는 곳에 흔적을 보완합니다.

기기의 CPU에서 PTB3-revised 체크포인트, 1billion 문자 모델 두 개, CoNLL 영어 단어 벡터 25만 항목을 사용합니다. ONNX 모델의 가중치 일부는 부호 있는 8비트 정수로 저장되며 분석 과정은 Stanza의 중위 순회 전이 제약을 따릅니다.

- [Stanford NLP](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models) · [Apache-2.0](../../../public/licenses/stanza/LICENSE)
- [CoNLL 단어 벡터](../../../public/resources/tree-dependency-v1/README.md#word-vectors-and-noncommercial-use) · CC BY-NC-SA 4.0
- [ONNX Runtime Web](https://registry.npmjs.org/onnxruntime-web/1.31.1) · [MIT](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE) · [고지 사항](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt)

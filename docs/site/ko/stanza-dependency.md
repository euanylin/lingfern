---
title: "Stanza 영어 의존 구문 분석과 학습 데이터"
description: "Stanza가 각 단어의 지배어를 정하는 방식과 단어 벡터 이용 조건을 살펴봅니다."
---

영어 의존 구문 트리를 자동으로 분석할 때 Stanza를 먼저 시도합니다. [UDPipe](../../../public/resources/tree-parser-v1/README.md)가 단어 경계와 기본형을 제공합니다. 기기에서 EWT 태거와 그래프 분석기가 연결 후보를 평가하고 편집기는 루트가 하나인 트리를 원문과 대조합니다.

- [Stanford NLP](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models) · [Stanza](https://huggingface.co/stanfordnlp/stanza-en) · [고지 사항](../../../public/licenses/stanza/LICENSE) · [Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0) · [ONNX Runtime Web](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE)

## 단어 벡터와 비영리 이용 {#word-vectors-and-noncommercial-use}

두 Stanza 분석기 모두 CoNLL 영어 단어 벡터를 사용합니다. 각 100차원 행에는 부호 있는 8비트 값과 행별 배율을 사용합니다. 가공한 벡터에도 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/)가 적용됩니다. 출처와 변경 사항을 밝히고 비영리 목적으로만 이용하며 수정한 결과는 같은 조건으로 공유하세요.

Filip Ginter, Jan Hajič, Juhani Luotolahti, Milan Straka & Daniel Zeman (2017). [CoNLL 2017 Shared Task – Automatically Annotated Raw Texts and Word Embeddings](https://hdl.handle.net/11234/1-1989). [LINDAT/CLARIN](https://lindat.mff.cuni.cz/repository/xmlui/handle/11234/1-1989) · [Stanza](https://stanfordnlp.github.io/stanza/word_vectors.html)

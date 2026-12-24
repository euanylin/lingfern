---
title: "Stanza 영어 의존 구문 분석과 학습 데이터"
description: "영어 EWT 태거와 의존 구문 분석기, 공유 단어 벡터의 출처를 확인하고 UDPipe의 역할과 구성 요소별 라이선스를 살펴봅니다."
---

이 선택 패키지는 Stanza v1.15.0에 포함된 [Stanford NLP 영어 모델 체크포인트](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models)를 사용합니다. [모델 저장소](https://huggingface.co/stanfordnlp/stanza-en)에 명시된 라이선스는 Apache-2.0입니다. [Stanza 고지 사항](../../../public/licenses/stanza/LICENSE), [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0), [ONNX Runtime Web 1.31.1](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE)도 참고하세요.

Lingfern은 문자 단위 언어 모델을 쓰지 않는 EWT 태거와 그래프 기반 의존 구문 분석기를 ONNX 형식으로 변환하고 일부 매개변수를 양자화합니다. 두 모델은 행별로 양자화한 CoNLL 2017 영어 단어 벡터 표를 공유합니다. 별도로 설치하는 [UDPipe 패키지](../../../public/resources/tree-parser-v1/README.md)는 토큰 경계와 기본형을 제공합니다. 브라우저의 Web Worker가 기기에서 의존 관계 후보에 점수를 매겨 루트가 하나인 의존 구문 트리를 선택하면 편집기가 원문과 대조합니다. 원격 추론은 필요하지 않습니다.

## 단어 벡터와 비영리 사용 {#word-vectors-and-noncommercial-use}

Filip Ginter, Jan Hajič, Juhani Luotolahti, Milan Straka, Daniel Zeman (2017). [CoNLL 2017 Shared Task – Automatically Annotated Raw Texts and Word Embeddings](https://hdl.handle.net/11234/1-1989). LINDAT/CLARIN. [원본 자료의 기록](https://lindat.mff.cuni.cz/repository/xmlui/handle/11234/1-1989)에 따르면 이 단어 벡터에는 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) 라이선스가 적용됩니다.

영어 단어 벡터는 [Stanza 사전 학습 자료](https://stanfordnlp.github.io/stanza/word_vectors.html)에서 가져옵니다. Lingfern은 어휘 목록을 메타데이터로 저장하고 각 100차원 벡터를 부호 있는 8비트 정수와 행별 배율로 저장합니다. 가공한 벡터에도 CC BY-NC-SA 4.0이 적용됩니다. 출처와 변경 내용을 밝히고 비영리 목적으로만 사용해야 하며, 수정본을 공유할 때도 같은 조건을 적용해야 합니다. 선택 사항인 Stanza 구 구성 분석 패키지도 이 CoNLL 2017 영어 단어 벡터를 사용합니다.

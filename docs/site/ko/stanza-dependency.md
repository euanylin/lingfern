---
title: "Stanza 영어 의존 구문 분석기"
description: "영어 의존 구문 분석 모델과 학습 데이터의 출처 및 라이선스를 확인합니다."
---

이 선택적 패키지는 Stanza 리소스 v1.15.0에서 제공하는 [Stanford NLP의 영어 검사점](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models)을 사용합니다. [모델 저장소](https://huggingface.co/stanfordnlp/stanza-en)는 Apache-2.0를 선언하고 있습니다. [Stanza 공지](../../../public/licenses/stanza/LICENSE) · [Apache 라이센스 2.0](https://www.apache.org/licenses/LICENSE-2.0) · [ONNX Runtime Web 1.31.1](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE)

Lingfern은 EWT no-character-LM 태그ger 및 그래프 파서를 ONNX로 변환하고, 선택된 파라미터를 쿼티즈하며, 두 세션 간에 행 쿼티즈된 CoNLL 2017 영어 벡터 테이블을 공유합니다. 별도의 [UDPipe 패키지](../../../public/resources/tree-parser-v1/README.md)는 토큰 경계와 레마를 제공합니다. 지역 작업자는 애트치먼트를 점검하고 편집자가 원래 문장과 비교하여 유효성을 확인하기 전에 단일 루트 의존 트리를 선택합니다. 원격 추론이 필요하지 않습니다.

## 단어 벡터와 비영리 사용 {#word-vectors-and-noncommercial-use}

필리프 기너트, 잼 하이치, 주하니 루오타라히, 미란 스트라카 및 다니엘 제만 (2017), [CoNLL 2017 공유 태스크 – 자동으로 애너테이트된 원시 텍스트 및 단어 임베딩](https://hdl.handle.net/11234/1-1989), LINDAT/CLARIN. [원본 기록](https://lindat.mff.cuni.cz/repository/xmlui/handle/11234/1-1989)은 임베딩 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/)을 지정한다.

영어 서브셋은 [Stanza의 사전 훈련 자료](https://stanfordnlp.github.io/stanza/word_vectors.html)에서 유래했습니다. Lingfern은 어휘와 100차원 행을 메타데이터로 저장하며, 각 행에 대한 스케일을 가진 서명 8비트 벡터로 표현합니다. 조정된 임베딩은 CC BY-NC-SA 4.0를 유지합니다. 인용을 유지하고, 수정 사항을 나타내며, 비상업적 목적에 한하여 사용하고, 변형을 동일한 조건으로 공유합니다. 선택적 Stanza 구성 요소 패키지도 CoNLL 2017 영어 벡터를 사용합니다.

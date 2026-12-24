---
title: "AJ-BERT 영어 구 구조 분석 모델"
description: "브라우저가 AJ-BERT를 우선 선택하는 조건과 모델의 출처, 변환 방법, 기기에서의 검증 절차 및 사용상 제약을 설명합니다."
---

이 모델은 로컬 CPU 워커에서 실행됩니다. 자동 선택 기능은 AJ-BERT와 UDPipe가 준비되어 있을 경우 지원되는 기기에서 영어 구성 트리에 대해 우선적으로 해당 파서를 시도합니다. 다른 파서를 선택하면 설치된 자원과 기존 다이어그램을 유지합니다. [파서 선택](../../../public/tree-parser/README.md#aj-bert)

## 출처 및 변경 사항 {#sources-and-changes}

- Kaiyu Yang & Jia Deng, [Strongly Incremental Constituency Parsing with Graph Neural Networks](https://github.com/princeton-vl/attach-juxtapose-parser). [PTB BERT · 체크포인트](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) · BSD-2-Clause. [소스 코드](https://github.com/princeton-vl/attach-juxtapose-parser/blob/main/LICENSE) · 동일한 라이선스. 패키지에 [저작권, 조건 및 책임 제한](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) 및 [공지사항](../../../public/resources/tree-aj-bert-v1/NOTICE.txt)을 함께 포함합니다.
- [BERT-large-uncased 어휘](https://huggingface.co/google-bert/bert-large-uncased)은 수정되지 않았습니다. 컨텍스트 모델은 페인트된 체크포인트에 포함되어 있습니다. [Apache 라이센스 2.0](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt)을 참조하세요.
- Lingfern은 모든 24 컨텍스트 계층 및 단어 임베딩 테이블을 3-비트 인덱스로 변환하여 행 스케일을 적용했습니다. 태스크 매트릭스와 위치 임베딩은 4-비트 인덱스를 사용합니다. 페인트와 계층 정규화는 부동 소수점 값을 유지합니다. 변환 과정에서는 사용되지 않은 pooler 및 훈련 상태를 제외한다. 오프라인 캘리브레이션은 생성된 문장만을 사용한다. 양자화 접근법은 [GPTQ](https://arxiv.org/abs/2210.17323)을 참고한다.
- 브라우저 구현은 NLTK를 따르는 [Treebank 토큰화](../../../public/tree-parser/hol-ccg-tokenizer-v1.js)과 로컬 WordPiece 인코더, WebAssembly SIMD, 그리디 앵커/접합 결정 및 캐시된 그래프 프로젝션을 사용합니다. 표시되는 POS 태그에는 [별도 설치된 UDPipe 모델 및 러닝타임](../../../public/resources/tree-parser-v1/README.md)을 사용합니다. [Charniak 패키지](../../../public/resources/tree-constituency-v1/README.md)는 대체용으로 선택 가능합니다. 이 패키지는 자체적인 용어를 유지합니다.

## 무결성 및 한계 {#integrity-and-limitations}

소스 체크포인트 SHA-256은 `c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016`입니다. 어휘 SHA-256은 `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3`입니다. 패키지된 파라미터는 148,788,404 바이트이며 SHA-256 `82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84`입니다. 러닝 타입 카탈로그는 각 파일을 개별적으로 검증합니다. 버전화된 로더는 설치된 캐시에서 9개의 셰이드를 소비합니다. 검증 실패, 부적절한 플랫폼 또는 리소스 오류는 로컬 페이크를 허용합니다. 성공적인 설치만으로는 추론에 충분한 메모리가 보장되지 않는다.

이 모델에는 Penn Treebank 데이터나 평가 문장이 포함되어 있지 않습니다. [LDC 코퍼라](https://www.ldc.upenn.edu/data-management/using/licensing)의 용어는 체크포인트 라이센스와 별도로 적용됩니다. 모델 카드는 모든 훈련 데이터 계약의 역사를 확인할 수 없습니다.

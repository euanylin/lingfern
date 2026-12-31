---
title: "AJ-BERT 영어 구성 성분 분석 모델"
description: "AJ-BERT에 필요한 리소스와 기기 메모리가 부족할 때의 동작을 확인합니다."
---

호환되는 휴대전화, 태블릿 또는 컴퓨터에 AJ-BERT와 [UDPipe](../../../public/resources/tree-parser-v1/README.md)를 설치하면 자동 선택 시 영어 구성 성분 트리에 AJ-BERT를 먼저 사용합니다. UDPipe가 화면에 표시할 품사 태그를 제공합니다. [Charniak](../../../public/resources/tree-constituency-v1/README.md)도 예비 분석기로 설치할 수 있습니다. 분석기를 바꿔도 현재 트리는 유지됩니다. [분석기 선택](../../../public/tree-parser/README.md#aj-bert)

## 모델과 출처 {#sources-and-changes}

기기의 CPU 작업 스레드에서 Treebank와 WordPiece 토큰화, WebAssembly SIMD, 부착·병치 알고리즘을 사용합니다. 문맥 층 24개와 단어 임베딩에는 3비트 인덱스를, 작업 행렬과 위치 임베딩에는 4비트 인덱스를 사용합니다. 편향과 층 정규화 매개변수는 부동소수점 값입니다.

- Kaiyu Yang & Jia Deng · [Strongly Incremental Constituency Parsing with Graph Neural Networks](https://github.com/princeton-vl/attach-juxtapose-parser)
- [PTB BERT](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) · [소스 코드](https://github.com/princeton-vl/attach-juxtapose-parser/blob/main/LICENSE) · [BSD-2-Clause](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) · [고지 사항](../../../public/resources/tree-aj-bert-v1/NOTICE.txt)
- [BERT-large-uncased](https://huggingface.co/google-bert/bert-large-uncased) · [Apache-2.0](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt) · [GPTQ](https://arxiv.org/abs/2210.17323) · [Treebank](../../../public/tree-parser/hol-ccg-tokenizer-v1.js)

## 파일 검증과 제약 사항 {#integrity-and-limitations}

브라우저가 매개변수 파일 9개를 각각 검증합니다. 저장 공간은 148,788,404바이트이며 추론 시 더 많은 메모리가 필요할 수 있습니다. 검증에 실패하거나 기기에서 모델을 실행할 수 없으면 다른 로컬 분석기를 사용할 수 있습니다.

- 원본 체크포인트 · SHA-256 `c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016`
- 어휘 목록 · SHA-256 `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3`
- 패키지 매개변수 · SHA-256 `82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84`

저작권 표시, 이용 조건, 면책 조항을 패키지와 함께 보관하세요. Penn Treebank 데이터와 평가용 문장은 포함되어 있지 않습니다. [LDC](https://www.ldc.upenn.edu/data-management/using/licensing) 말뭉치에는 별도 이용 조건이 적용됩니다.

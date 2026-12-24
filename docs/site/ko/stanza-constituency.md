---
title: "Stanza 영어 구 구조 분석 모델의 구성"
description: "PTB3 모델, 문자 언어 모델, 단어 벡터의 출처와 ONNX 변환 과정, UDPipe를 별도로 설치해야 하는 이유를 안내합니다."
---

옵션으로 제공되는 브라우저 엔진은 Stanford NLP의 영어 PTB3-revised 문자 기반 LM 체크포인트를 사용하며, 이는 10억 문자 모델 두 개를 포함하고, 체크포인트의 ConLL17 단어 벡터는 구성된 250,000 개 항목에 제한됩니다. [Stanford 모델 저장소](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models)는 Apache-2.0를 선언하며, [Stanza 라이선스](../../../public/licenses/stanza/LICENSE)를 따릅니다.

Lingfern 포트는 신경 네트워크 연산을 ONNX로 변환하고 선택된 가중치를 부호화 8-비트 저장에 양자화합니다. 브라우저는 Stanza의 순서 기반 그리디 전이 제약 조건을 유지합니다. 별도로 설치된 UDPipe 패키지는 단어와 Penn Treebank POS 태그를 제공합니다. 파서는 이동 링크나 흔적을 방출하지 않습니다. 편집기에서는 단어 보존을 검증하며, 이동이 포함된 경우 기존의 규칙 트리를 유지합니다.

모델은 [ONNX Runtime Web 1.31.1](https://registry.npmjs.org/onnxruntime-web/1.31.1)의 CPU WebAssembly 버전으로 로컬에서 실행됩니다. [MIT 라이선스](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE) 및 [제3자 공지사항](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt).

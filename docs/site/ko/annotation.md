---
title: "로컬 말뭉치 문장 분리와 언어 주석"
description: "단계별 사용 모델을 확인하고 문장 경계, 품사와 의존 관계를 문맥에 맞게 검토한 뒤 선정한 지문을 통합합니다."
---

문맥에 맞게 문장 경계, 품사와 의존 관계를 검토하세요. 태그 하나만으로는 오답 선택지가 적절한지 판단하거나 학습자의 수준을 정할 수 없습니다.

[모델 릴리스](https://github.com/explosion/spacy-models/releases/tag/en_core_web_sm-3.8.0)의 [호환성 메타데이터](https://raw.githubusercontent.com/explosion/spacy-models/master/meta/en_core_web_sm-3.8.0.json)에서 필요한 spaCy 버전 범위를 확인하세요. 라이브러리와 모델, 학습 데이터 출처에 관한 고지를 각각 이 파일과 함께 보관하세요.

격리된 환경에서 지정된 버전의 spaCy와 공식 모델 wheel 파일을 사용해 재현합니다. 설치된 패키지 목록은 private/corpus/spoken/nlp-environment.txt입니다. 프로젝트 루트에서 실행합니다.

```sh
private/nlp-env/bin/python scripts/annotate-corpus.py private/corpus/spoken/processed.json private/corpus/spoken/nlp-annotations.jsonl --self-check
```

새 출력 경로를 사용합니다. 모델과 함께 생성된 주석 파일은 외부에 공개하지 마세요. 오프셋 계산에 사용된 정규화된 표시 텍스트를 정확히 보존합니다.

## 최종 지문 통합 {#final-passage-integration}

텍스트를 수정한 뒤에는 각 지문의 최종본에 다시 주석을 다세요. 메타데이터를 반영하기 전에 오프셋, 원본 자료의 이용 권한과 편집 용도를 확인하세요. 녹음 식별 정보와 출처 표기, 품질 문제로 인한 보류 상태를 유지하세요. [범위 테스트](../../../tests/reading-annotations.test.ts)

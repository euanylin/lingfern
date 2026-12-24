---
title: "로컬 말뭉치 문장 분리와 언어 주석"
description: "단계별 사용 모델을 확인하고 문장 경계, 품사와 의존 관계를 문맥에 맞게 검토한 뒤 선정한 지문을 통합합니다."
---

문장 경계, 명사 태그 및 종속성에 대한 맥락 기반 검토가 필요합니다. 단일 태그만으로는 유효한 방해 요소나 학습자 수준을 정의할 수 없습니다.

[모델 라이선스](https://github.com/explosion/spacy-models/releases/tag/en_core_web_sm-3.8.0)는 [호환성 메타데이터](https://raw.githubusercontent.com/explosion/spacy-models/master/meta/en_core_web_sm-3.8.0.json)에서 spaCy의 사용 범위를 명시하고 있습니다. 이 파일과 함께, 별도의 라이브러리, 모델, 훈련 소스에 대한 정보도 함께 보관해야 합니다.

단독 환경에서 실행되며, spaCy 버전과 공식 모델 웨이를 고정하여 재현합니다. 설치된 패키지 목록은 private/corpus/spoken/nlp-environment.txt입니다. 프로젝트 루트에서 실행합니다.

```sh
private/nlp-env/bin/python scripts/annotate-corpus.py private/corpus/spoken/processed.json private/corpus/spoken/nlp-annotations.jsonl --self-check
```

새 출력 경로를 사용합니다. 모델 및 사이드카 파일은 개인적으로 유지합니다. 오프셋 계산에 사용된 정규화된 표시 텍스트를 정확히 보존합니다.

## 최종 지문 통합 {#final-passage-integration}

텍스트 변경 후 각 최종 문장에 재분석하세요. 메타데이터를 인정하기 전에 오프셋, 원본 권리, 편집 사용을 확인하세요. 녹음 식별, 저작권 및 품질 보유를 유지하세요. [범위 테스트](../../../tests/reading-annotations.test.ts)

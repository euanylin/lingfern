---
title: "응용언어학 연구 스킬의 출처와 수정 사항"
description: "글쓰기에서 사용하는 연구 스킬의 원본 버전과 브라우저용 변경 사항, 재현 절차, 원저작자와 이용 조건을 확인합니다."
---

이 브라우저 어댑션은 Euan의 [업스트림 커밋 03d44e3](https://github.com/euanylin/applied-linguistics-research-skill-pack/tree/03d44e3b5fc80066862146d348650270cdda707a)을 사용합니다. 업스트림 자료는 원래의 약관을 유지합니다. Lingfern 라이센스는 이를 재라이센스하지 않습니다.

소스를 재현하려면 해당 커밋의 깨끗한 체크아웃에서 `python3 scripts/build_skill_pack.py`을 실행한 후 `python3 tests/verify_package.py --archive outputs/distribution/applied-linguistics-skills.pyz`을 수행합니다. 설치 프로그램의 SHA-256은 `680357273c093c854a245f291467c61a79dc4aec4e379a2b75385bc25f2b0076`입니다.

- 13개 항목은 설치 프로그램의 스킬 이름과 설명을 사용합니다. 브라우저용 지침에서는 로컬 셸 명령을 작업 안내와 `scripts/decisions.py`의 검토 항목(`TASKS`)으로 바꿉니다. 저장된 스킬 ID를 유지하려면 Lingfern의 기존 등록 순서를 지키세요.
- 참조 자료는 프로젝트 가이드와 `AXES`, `CONTRASTS` 그리고 `scripts/writing_rules.py`에서 제공된 섹션 및 연계 추상 검토를 결합한다. 이 모델은 제공된 텍스트에 이를 적용한다. 브라우저는 Python 검사를 수행하지 않는다.
- 저널 파일은 `payload/journals/*.json`에서 5개의 부분 규칙 집합을 나타냅니다. 규칙 업데이트 시 각 규칙의 카테고리, 출처, 날짜, 적용 범위 및 검증 상태를 유지합니다. 스크랩샷은 현재 준수 상태를 확인할 수 없습니다.

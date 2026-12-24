---
title: "IPA 음소와 음성 표기 및 지역별 발음"
description: "13개 언어의 음운표에서 음소와 실제 발음을 구별하는 방법, 비교 기준이 되는 지역별 발음과 예시 녹음의 범위를 설명합니다."
---

**자료실 → 참고 자료**에서 [IPA 발음표](https://lingfern.com/library/ipa)을 열어라. 이 자료는 14개의 인터페이스 언어에서 13개의 언어 사전을 포함하고 있다. 중국어 인터페이스는 모두 동일한 마나도 언어 사전을 사용한다.

## 언어 비교 {#comparing-languages}

두 언어 메뉴는 설정에서 사용하는 영문 알파벳 순서를 따릅니다. 중국어는 한글 위치에 해당하는 중국어 위치에 배치됩니다. 언어를 선택하는 순서는 그 언어들의 역할과 상세 열의 순서를 결정합니다.

Simple는 하나의 방언을 그룹화하여 각 항목의 역할에 따라 표시합니다. 상세 버전은 같은 항목들을 음성 차트에서 위치를 확인할 수 있도록 합니다. 두 번째 언어를 선택하여 첫 번째 언어와 비교할 수 있습니다. 주요 항목을 클릭하여 비교 언어를 보여주거나, 둘 다 클릭하여 IPA 참조 차트를 확인할 수 있습니다. 참조 모드에서는 티바르 예시가 [t͡s] 및 [k͡p]입니다. 상징을 선택하면 그 예시가 표시되며 상세 패널을 열지 않습니다. Simple는 상세 모드에서 선택이 없을 경우 기본 언어를 기억합니다. 언어를 변경하면 참조 모드로 전환되며, 새 기본 언어와 중복되지 않도록 하기 위해 두 번째 선택을 유지합니다.

실선 원은 기본 언어, 점선 원은 비교 언어를 나타냅니다. 원이 두 개이면 두 목록에 **같은 기호**가 있다는 뜻입니다. 조음 방식이나 음운론적 지위는 다를 수 있습니다. **음소만**은 선택한 분석의 모음과 자음 음소만을 포함하여 각 언어의 원형을 제한합니다. 외래 음소도 포함됩니다. **모든 기호**을 선택하면 선택된 언어의 각 항목에 원형을 그립니다. **표시 안 함**을 선택하면 원형을 숨깁니다. 차트, 예시 및 오디오는 세 가지 모드에서 모두 사용 가능합니다.

선택기는 현재 선택된 항목과 맞물려 있습니다. 언어를 확인하거나 제거할 때 메뉴는 자리에 머무릅니다. 세 번째 언어를 선택하려 할 때는 한계가 잠시 나타나며, 두 선택 항목은 그대로 유지됩니다. [차트 설정](../../../src/app/useIpaPreferences.ts)은 IndexedDB에 저장된 프로필 내에서 로컬로 작동합니다. 마크업이 활성화된 영문은 기본 설정입니다. 인터페이스 언어를 변경해도 선택된 언어는 유지됩니다. 상세 모드에서는 차트 헤딩, 축, 카테고리 이름 및 설명 노트가 항상 영문으로 표시됩니다. 언어 설정, 역할, 소리 분류 및 가용성 메시지들은 인터페이스 언어에 따라 설정됩니다.

## 언어별 음운 목록 읽기 {#reading-the-inventories}

[목록 어댑터](../../../src/app/ipaInventories.ts)는 검증된 [영어 목록](../../../public/ipa/entries.json)을 다른 언어의 자료와 합칩니다. 두 보기 모두 **음소 / /** 와 **단음 [ ]** 을 구별합니다. 간단히 보기에서 변이음은 단음에 속합니다. detailed한, articulatory class들처럼 *tap*과 *nasal*은 폰을 설명한다. 대비가 음운적으로 중요한지 여부는 언어의 다양성에 따라 달라진다. [언어학의 본질, §4.1](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/4-1-phonemes-and-allophones/) 참조.

| 기호 | 무엇을 보여주는지 | 예시 |
| --- | --- | --- |
| / / | 소리학적 형태. 음소 섹션에서 각 항목은 하나의 대비 단위로 표현되며, 여러 글자로 작성되어도 그럴 수 있다. | 중국어 · 鸡 /t͡ɕ/ / 七 /t͡ɕʰ/ |
| [ ] | 폰트의 음, 시퀀스 또는 톤 컨트로의 음성 기록. | 중국어 · 诗 [ɻ̩] / 小 [iau] |
| / / → [ ] | 예시에서 나타날 수 있는 한 가지 구현. 소스는 시퀀스나 추상 단위일 수도 있다. | 영어 · *butter* /t/ → [ɾ], 독일어 · *besser* /əʁ/ → [ɐ] |
| T3 → [˧˩˧] | 톤 카테고리와 그에 해당하는 쿼테이션 컨트로. 톤은 음절과 자음의 수에 따라 구분되는 단어를 독립적으로 구분할 수 있다. | 중국어 · 马 *mǎ* |

/t/을 선택하여 *butter*과 *button*의 두 알로폰을 듣기 바랍니다. 스페인어 /ɾ/에서 *pero*와 /r/에서 *perro*를 비교해 보세요. 영어-스페인어 비교에서 ɾ은 기본적으로 두 개의 루프를 가지며, **음소만**에서만 스페인어 루프가 나타납니다. [The Open University on Spanish rhotics](https://www.open.edu/openlearn/mod/oucontent/view.php?id=106240&section=_unit5.6.1)

상세 정보에서 한 분절음만 다른 녹음 예시(*tea* / *key*, 鸡 / 七, [불 / 뿔 / 풀](https://www.korean-linguistics.com/wp-content/uploads/2020/08/0631_AATK_perception-of-three-way-contrast_NaYoung.pdf), *avó* / *avô*, лук / люк, [डाल / ढाल](https://api.pageplace.de/preview/DT0400.9781317306580_A25638504/preview-9781317306580_A25638504.pdf))를 비교할 수 있습니다. 영어 유성음·무성음 표는 자질별로 음을 짝지어 보여 줍니다. 예시 단어들이 최소 쌍을 이루지 않아도 된다. 검색 기록은 원래 심볼만 저장하므로 언어를 추론하거나 변형 브래킷을 추가하지 않고 그 원래 심볼을 표시한다.

테이블은 **교육 항목 수**를 기준으로 합니다. 이 수치는 특정 맥락에서 나타나는 음, 외래 음 및 조합을 포함합니다. 이는 대비되는 음소의 수를 나타내지 않습니다. 예시는 특정 방언에서 나타나는 음을 보여줍니다. 조건된 실현, 지음(지음) 형태, 글라이드 연속체 및 덜 흔한 대출어 목록은 선택적이다. 범위는 세그먼트(단위)와 마이드 씽션 톤을 포함한다. 사드니, 연속 음성 과정, 피치 액센트 및 인토네이션은 이 비교 범위를 초과한다.

| 언어 및 모델 | 간단 / 상세 | 분석 및 출처 |
| --- | ---: | --- |
| 영어, 일반 미국 방언 | 43 / 43 | 모음 뒤의 r을 발음하고 LOT과 THOUGHT를 구별합니다. [예일대 표기 관례](https://documents.law.yale.edu/sites/default/files/pronunciation_notes_charis_sil_0.pdf)에 따라 [강세가 있는 [ɝ]와 강세가 없는 [ɚ]](https://nascl.rc.nau.edu/gramle-transcription/)를 모두 /əɹ/로 적습니다. 두 보기 모두 41개 항목 외에 환경에 따른 /t/의 실현형 [ɾ]와 [ʔ]를 보여 줍니다. [미국 영어의 탄설음화](https://sites.class.unt.edu/~leubank/chapter.two.pdf) · [*button*의 성문 파열음](https://apling.engl.iastate.edu/wp-content/uploads/sites/221/2019/07/10th-Annual-PSLLT-Proceedings-FINAL.pdf#page=429) |
| 마이너드, 베이징 | 53 / 53 | /i y u a ə/의 [다섯 모음 분석](https://researchers.westernsydney.edu.au/files/94853159/uws_71052.pdf#page=119)을 사용합니다. 중모음은 鹅에서 [ɤ]로 실현됩니다. 儿의 [ɚ]는 기저형을 지정하지 않은 발음 예시입니다. 성절 접근음, 활음, 복합 운모도 음성 항목에 포함됩니다. 네 가지 인용 컨트로우는 [Lee & Zee](https://doi.org/10.1017/S0025100303001208)을 기반으로 하며, 달리 [˧˩˧] 형태를 포함한다. 중성 톤은 맥락에 따라 달라진다. [중간 모음 분석](https://www.sciencedirect.com/science/article/pii/S0024384117302450) · [마이드 모음과 톤](https://www.phonetik.uni-muenchen.de/studium/skripten/languagedemos/Demos/mandarin.html) |
| 일본어, 도쿄 | 37 / 37 | 다섯 모음에는 장단 대립이 있습니다. /N/과 /Q/은 각각 한 모라를 이루는 비음과 겹자음의 첫 모라를 나타냅니다. [ɴ]은 /N/의 실현형 중 하나로, [발화 끝에서도 달라집니다](https://www.cambridge.org/core/journals/journal-of-the-international-phonetic-association/article/production-of-the-utterancefinal-moraic-nasal-in-japanese-a-realtime-mri-study/560B70DE7334F30F54E18D0486785E66). 파찰음 분석은 [Okada](https://doi.org/10.1017/S002510030000445X)를 따릅니다. [이토, 쿠보존 & 메스터에 대한 점성](https://people.ucsc.edu/~ito/papers/2017_ito_kubozono_mester_geminate.pdf) |
| 한국어, 현대 서울 | 48 / 48 | 7개의 모노폰트가 ㅐ와 ㅔ가 융합된 형태로 작성됨. /e/으로 일반적으로 표현됨. 열개의 글라이드 시퀀스는 별개임. 정지음과 약화음은 약한, 비어 있는, 그리고 긴 시리즈로 구분됨. 코다에서 여러 대비는 [neutralize](https://linguistics.berkeley.edu/PhonLab/documents/2015/Kang_dissertation_2015.pdf#page=47)에 따라 해제됨. 옷의 [t̚]에 대한 출처는 그 단어에 특화된 것임. [이, 김 & 정, §2](https://www.isca-archive.org/interspeech_2022/lee22k_interspeech.pdf) · [서울 자음](https://openscholar.uga.edu/record/26936/files/Lee_uga_0077E_16065.pdf) |
| 프랑스, 파리 | 35 / 35 | 세 개의 대비되는 난소리. 이 모델에서는 /œ̃/ 또는 /ɑ/의 별도 없음. 최종 /ŋ/은 외래어에 속함. [Fougeron & Smith](https://doi.org/10.1017/S0025100300004874) |
| 스페인, 중부 스페인 | 46 / 46 | 다이스턴스와 도시 이스미스. /θ/과 /s/이 대조된다. 합쳐진 팔탈 시리즈를 /ʝ/으로 사용한다. 간격에 있는 [β̞ ð̞ ɣ̞]은 정지음의 약화된 실현을 보여준다. 타프는 트릴과 대조된다. [Martínez-Celdrán, Fernández-Planas & Carrera-Sabaté](https://doi.org/10.1017/S0025100303001373) |
| 독일어, 북부 표준 | 46 / 46 | 긴 /ɛː/의 대비를 유지한다. 길이가 명시적이다. [ç]와 [χ]는 이 분석에서 /x/의 맥락적 읽기이다. 음성화된 [ɐ]는 -er 끝자리의 특성을 나타낸다. 어프리카트는 조합 형태로 표시된다. [Kohler](https://doi.org/10.1017/S0025100300004084) |
| 포르투갈어, 브라질 상파울루 지역 | 49 / 49 | 일곱 개의 강조된 입음. 목소리 음소에 대해 우리는 음소에 나스알 코다 /N/를 추가하여 분석하며, 중심 음소에는 [ɐ̃]를 사용한다. 강한 로트릭 음소는 이 모델에서 후두실화를 가지며, [tʃ dʒ]는 고도의 앞 음소 앞에서 나타난다. [Barbosa & Albano](https://doi.org/10.1017/S0025100304001756) |
| 이탈리아, 중앙 주류 | 37 / 37 | 강세를 받는 모음 일곱 개와 독립된 /j w/가 있으며 자음의 길이도 대립합니다. 모음 사이의 [ɾ]는 /r/의 예입니다. [Rogers & d’Arcangeli](https://doi.org/10.1017/S0025100304001628) |
| 러시아어, 현대 표준 | 46 / 46 | 스페츠버그 그림은 6개의 모음 분석을 사용한다. 우리는 sibilant 시리즈를 /ʂ ʐ t͡ɕ ɕː/로 표현하며, 팔탈라이즈된 쌍을 구분하고, 일부 모음 축소를 실제 발화 형태로 나타낸다. [Yanushevskaya & Bunčić](https://doi.org/10.1017/S0025100314000395) |
| 아랍어, 현대 표준 아랍어 | 38 / 38 | 접촉음으로 나타나는 ج, 중간 지점에서 나타나는 ظ, 후두 지점에서 나타나는 خ와 غ. 네 가지 강조된 음은 ˤ을 유지한다. 긴 모음과 짧은 모음은 대립한다. 복합음과 두 디프톤은 완전한 항목을 가지고 있다. [Aljasser & Vitevitch, 표 1–2](https://sll.ku.edu/sites/sll/files/images/PDFs/AljasserVitevitch.pdf) · [Thelwall & Sa’adeddin](https://doi.org/10.1017/S0025100300004266) |
| 힌디어, 북부 표준 | 58 / 58 | 치아 및 후치형 시리즈, 비어 있는 음성과 숨을 내쉬는 음성의 정지음, 플랩, 길이와 난소화. /æ/은 영어 빌드에서 경계적이다. [Ohala](https://sail.usc.edu/~lgoldste/General_Phonetics/Final_Project/Hindi.pdf) · [Pandey, table 6](https://cse.iitk.ac.in/users/cs671/2015/resources/pandey-14_akshara-to-sound-rules-for-hindi.pdf) · [힌디 예시 발음](https://docs.aws.amazon.com/polly/latest/dg/ph-table-hindi.html) |
| 인도네시아어, 표준 | 36 / 36 | 여섯 개의 모음, 세 개의 루트 끝 다이프트롱 및 선택된 클로즈 사이클 변형. 디엔탈 /t̪/은 모델에서 알벌러 /d/과 대조된다. [ʔ]은 코다 /k/를 나타낸다. 외래 음소는 라벨링된다. [Soderberg & Olson](https://doi.org/10.1017/S0025100308003320) |

## 발음표와 녹음의 범위 {#chart-and-recording-boundaries}

이 차트는 [Andika 7.000](https://software.sil.org/downloads/r/andika/Andika-7.000.zip)의 두 개의 로컬 WOFF2 서브셋을 [SIL Open Font License](../../../public/licenses/fern-phonetic/OFL.txt)에 따라 사용합니다. Fern Phonetic을 재구성하려면 `fonttools[woff]==4.69.1`을 고립된 Python 환경에 설치한 후 `python scripts/subset-ipa-font.py /path/to/Andika-7.000`을 실행합니다. 기초 문자와 조합 기호를 같은 폰트에서 유지해야 브라우저가 폰트의 위치 설정 표를 사용할 수 있습니다.

각 기호는 하나의 비교 대상이 있습니다. 기존의 /tʃ dʒ/ 발음은 선택적 티바를 생략합니다. 정확한 기초 셀을 가진 기호가 없는 음은 모음, 폐기 콘sonant 또는 톤에 따라 그룹화됩니다. 디프톤과 로틱 모음은 모든 언어에서 동일한 카테고리 행을 사용합니다. 각 행은 선택된 인벤토리들의 합집합을 포함합니다. /pʰ/, /ɕː/, /t̪ʰ/, /ɑ̃/과 같은 음소는 그 modifiers를 유지합니다. 다이아크리틱 예시들인 ẽ는 인벤토리에 해당 음소가 포함되어 있어도 표기 예시로 남습니다. 공백된 자음 자리들은 지정되지 않았음을 의미합니다. 색칠된 슬롯은 불가능한 어트리케이션을 나타냅니다.

상단의 상징은 정적 제목입니다. 차트에서 상징을 클릭하면 그 녹음이 재생됩니다. 언어 행의 전기형을 클릭하면 해당 언어의 예시를 듣습니다. 현재 활성화된 음소를 다시 선택하면 재생을 중단합니다. 중국어와 영어는 기호 ɚ를 함께 씁니다. 기본 언어의 소리가 먼저 재생됩니다. 중국어 행의 [ɚ]와 영어 행에서 /əɹ/ → 뒤의 [ɚ]를 선택하세요. 예시를 눌러 儿과 *father*의 강세 없는 모음을 비교합니다.

[소리 카탈로그](../../../public/ipa/full-sounds.json)은 126 기호를 125 파일로 맵핑합니다. 7개의 맵핑은 5개의 디프톤과 2개의 로틱 모음에 대해 영어 특화 샘플을 사용합니다. 이들은 영어에서 선택된 샘플만을 사용하며 해당 내용을 명시합니다. 나머지 119 개의 맵핑은 IPA 소리들을 보여줍니다. 보조 음절은 자음과 함께 나타날 수 있다. [ʜ]과 [ʢ]의 녹음은 트릴된 에피글로타리 실현을 사용한다. 영어 교육 항목들은 39개의 녹음 예시에 연결된다. [추가 녹음](../../../public/ipa/LANGUAGE_SOURCES.json)은 언어, 자원 유형 및 정확한 예시나 음소에 따라 일치한다. 녹음이 특정 언어에 맞춰졌을 경우, 그 차트는 해당 언어를 위해만 사용됩니다. 두 녹음이 다를 경우, 상세 정보는 별도의 플레이백 제어를 제공합니다. 언어 이름은 행에 나타납니다. 접근 가능한 버튼 라벨과 설명은 일반적인 IPA 녹음 및 언어별 샘플을 식별합니다. 오디오가 누락된 경우 패널에 표시됩니다. 빌드는 차트에 대한 경로만 추출합니다. 녹음 파일명, 저자, 라이센스 링크, 수정 ID, 소스 SHA-1, 로컬 SHA-256 및 수정 사항은 오프라인 기록에 남아 있습니다. 녹음이 누락된 경우 플레이백 대체가 제공되지 않습니다. 파일 무결성 및 브라우저 플레이백 검사는 귀 기준으로 모든 녹음의 어조나 정확성을 보증하지 않습니다.

## 오디오 및 오프라인 사용 {#audio-and-offline-use}

두 개의 작은 차트 카탈로그는 애플리케이션과 함께 사전 캐싱됩니다. 서비스 워커가 제어를 받아들이면, 연결이나 설치된 IPA 오디오 패키지 없이도 차트를 열 수 있습니다. IPA 리소스 패키지를 설치하면 모든 배포된 오디오를 오프라인으로 재생할 수 있습니다. 브라우저가 온라인 상태가 되면 실패한 촉매 요청을 재시도합니다. 수동 재시도는 오래된 HTTP 캐시 항목을 무시합니다. 언어를 변경하면 플레이백이 중단되고 이전 오디오 소스가 삭제됩니다. 상세 패널은 스크롤 시 항상 하단에 남습니다.

예시는 녹음된 속도로 재생됩니다. 각 단어의 읽기와 문장의 일부 내용이 포함되어 있습니다. 클립은 어휘, 음절 또는 일련의 음을 분리할 수 있습니다. 예를 들어, 아랍어 동사 'عَلَّمَ'는 'فعلمه'에서 유래하며, 부사와 목적어가 제거된 형태입니다. “خُبْز”라는 단어의 발음은, [아랍어 FLEURS 테스트 세트](https://huggingface.co/datasets/google/fleurs/blob/70bb2e84b976b7e960aa89f1c648e09c59f894dd/data/ar_eg/test.tsv)에 있는 “الخبز”에서 유래했습니다. 한국어로는 “세 · 새”라는 쌍을 사용하여 두 가지 발음을 나타냅니다.

일부 음성 예시는 운반 성분, 인접 성분의 일부, 또는 장성 모음의 닫힘을 포함한다. 이 목록에는 114 개의 연장된 예시가 포함되어 있다. 일부는 [Praat overlap-add](https://www.fon.hum.uva.nl/praat/manual/Sound__Lengthen__overlap-add____.html)과 점점 줄어드는 [duration tier](https://www.fon.hum.uva.nl/praat/manual/DurationTier.html)를 사용한다. 다른 사람들은 원래 피치 컨트로를 사용하여 음성된 간격에서 인접한 사이클 사이에 삽입하여 중간 값을 산출한다. 각 크레딧은 해당 선택된 영역에서 사용하는 방법과 최대 지속 시간 요소를 제공한다. 자연스러운 타이밍을 판단하기 위해 예시를 사용한다.

만다린 [uə]와 [iu]는 ‘婚’과 ‘胸’이라는 단어에서 비음이 나는 부분을 구분해냅니다. 두 경우 모두 같은 소스 녹음을 사용합니다. 길이가 긴 부분들은 피치 동기화 방식으로 처리되며, 175Hz와 4.8kHz의 주파수로 필터링되어 잡음이 줄어듭니다. 이 설정들은 두 개의 음성 예시에 특화되어 있습니다. 공명과 마찰을 동일한 방식으로 필터링하면 유용한 정보를 숨길 수 있습니다.

여섯 시범 음성은 원본을 느리게 재생하는 별도 사본을 씁니다. 중국어 蛙의 [ua], 일본어 いい의 /iː/, 한국어 왜·예·와의 [we]·[je]·[wa], 스페인어 hoy의 [oi̯]입니다. 한국어 위만 `demonstrates`를 통해 예시 녹음 전체를 [wi]와 공유합니다.

처리는 고역이 필터와 저역이 필터, 적응형 스펙트럼 노이즈 감소, 조용한 간격에서의 약화 및 짧은 엣지 페이드를 포함할 수 있습니다. 처리 노트는 예시, 페이드, 증폭 및 플레이백 마진의 원본 구간을 식별합니다. [browser regression](../../../tests/browser/ipa-languages.spec.ts)는 음성 지속 시간을 각 클립의 가장 큰 음량 프레임에 대해 19 dB 범위 내의 10 ms 프레임 수로 측정한다. 조용한 패딩은 제외된다. 반복된 자음 표시 사이의 조용한 간격을 확인하고, 해독된 [uə] 및 [iu] 표시에서 잔여 저주파 및 고주파를 측정한다. 이러한 점검들은 청각 테스트와 보완된다.

마이드 목소리 샘플은 [Wolfdog의 네 가지 톤에 대한 *ma* 음절](https://commons.wikimedia.org/wiki/File:FourMandarinTones.ogg)에서 따온 독립적인 부분입니다. 각 톤에 대해, 톤의 곡선과 해당 예시는 두 보기에서 모두 동일한 클립을 재생합니다. 자료에 马의 별도 녹음도 있지만 제3성은 나머지 세 성조와 같은 화자의 목소리입니다. 무음 구간에서 잘랐으며, 발췌본에도 원본의 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 라이선스를 유지합니다.

기록된 변형들은 교육 모델을 설명한다. 말하는 위치와 방언 메타데이터는 파일마다 다를 수 있다. 소스 및 음성 검토가 각 단어의 지역 방언이나 맥락에 따른 실현을 독립적으로 인증할 수 없다. 모호하거나 허용되지 않은 녹음은 카탈로그에서 제외한다.

### 녹음이 있는 소리 {#recording-coverage}

**학습 항목 572개**에서 재생할 수 있는 **언어와 예시의 조합은 총 542가지**입니다. 이 항목들은 서로 다른 IPA 기호 223개를 다룹니다. 언어별로 집계하며 한 언어에서 여러 항목이 같은 예시를 써도 한 번만 셉니다. 참고 차트에 있는 113개의 인터랙티브 심볼들도 모두 시각적 표현을 가지고 있습니다. 기호들의 예시들은 여전히 시각적 도구로서의 역할을 합니다.

언어 카탈로그는 500개의 예시 녹음과 172개의 설명을 포함하며, 네 톤 클립도 포함되어 있습니다. 125개의 기초 녹음과 39개의 영어 차트 예시와 함께 총 836개의 MP3 파일이 포함됩니다. 오프라인 패키지도 저장된 듣기 활동을 위한 모든 39 원본 영어 파일을 유지하며, 총 875개의 MP3 파일을 제공합니다. [영어 크레딧](../../../public/ipa/SOURCES.json) 링크의 `playback` 필드는 처리된 차트 복사본으로 연결됩니다.

| 언어 | 녹음 예시 / 구별 가능한 예시 | 예시 / 항목 |
| --- | ---: | ---: |
| 영문 | 41 / 41 | 43 / 43 |
| 마이너드 | 53 / 53 | 53 / 53 |
| 일본어 | 37 / 37 | 37 / 37 |
| 한국어 | 44 / 44 | 48 / 48 |
| 프랑스어 | 34 / 34 | 35 / 35 |
| 스페인어 | 41 / 41 | 46 / 46 |
| 독일어 | 44 / 44 | 46 / 46 |
| 포르투갈어 | 46 / 46 | 49 / 49 |
| 이탈리아어 | 35 / 35 | 37 / 37 |
| 러시아 | 43 / 43 | 46 / 46 |
| 아랍어 | 36 / 36 | 38 / 38 |
| 힌디 | 53 / 53 | 58 / 58 |
| 인도네시아 | 35 / 35 | 36 / 36 |

녹음 쿠피트에 포함된 음성-단어 맵핑 예시는 다음과 같다.

| 언어 | 소리 | 녹음 예시 |
| --- | --- | --- |
| 이탈리아어 | /ɲ/ | [gnomi](https://en.wiktionary.org/wiki/gnomi), *gnomo*의 복수형 |
| 힌디 | /ʈ/ | [टोप](https://en.wiktionary.org/wiki/टोप) |
| 힌디 | /ɖʱ/ | [ढाल](https://en.wiktionary.org/wiki/ढाल), 동일한 말하는 사람의 동일한 발음에서 'डाल'과 함께 |
| 힌디 | [kː] | [मक्का](https://en.wiktionary.org/wiki/मक्का) |
| 인도네시아 | /oj/ | [aboi](https://en.wiktionary.org/wiki/aboi) |

## 데이터 및 출처 {#data-and-attribution}

클립을 추적하려면 [소개](https://lingfern.com/settings/about)을 열어야 합니다. 참고 차트는 **IPA chart demonstrations**을, 영어 예시는 **English IPA word list**을, 다른 사전은 **Additional IPA recordings**을 확장하여 확인할 수 있습니다. 각 항목은 출처로 연결되어 기여자, 용어 및 수정 사항을 나열합니다.

- [분류](../../../src/app/fullIpa.ts) · [품목 및 녹음](../../../tests/reference.test.ts) · [언어 비교](../../../tests/browser/ipa-languages.spec.ts) · [재생 및 레이아웃](../../../tests/browser/ipa-tables.spec.ts)
- 국제 음성 연합의 2026 차트는 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)에 따른 수정된 분류를 제공한다. 녹음 및 애플리케이션 코드는 각각 독립적인 용어를 유지한다. 공식 차트 및 재사용 조건은 [국제 음성 연합](https://www.internationalphoneticassociation.org/content/ipa-chart)에서 확인할 수 있다.
- 파일별 저작권 정보, 원본 수정 기록, 해시 값 및 라이센스는 [phoneme recording credits](../../../public/ipa/PHONEME_SOURCES.json) 및 [example credits](../../../public/ipa/SOURCES.json)에서 확인할 수 있습니다. 녹음 자료는 위키미디어 공용에서 제공되었으며, Dvortygirl의 저작물도 포함됩니다. IPA 인터랙티브 차트는 별도의 오디오 용어를 가진 외부 참고 자료입니다.
- [언어 녹음 저작권 정보](../../../public/ipa/LANGUAGE_SOURCES.json)는 각 클립에 대한 원본, 말하는 사람 또는 프로젝트, 라이센스, 원본 해시, 로컬 해시 및 처리 정보를 포함합니다. 적용되는 경우에도 아카이브 멤버, 예외 범위 및 두 번째 원본에 대한 저작권 정보를 명시합니다. 소스 해시는 압축 파일 내부의 원본 오디오 파일에 적용됩니다. 빌드는 로컬 오디오만을 제공합니다.
- 단어 목록과 예시는 [Wikimedia Commons 및 Lingua Libre](https://commons.wikimedia.org/wiki/Help:Lingua_Libre/Download_datasets), [Shtooka 및 기타 SWAC 컬렉션](https://fsi-languages.yojik.eu/audiocollections/audiocollections.html) 그리고 [Tofugu 및 WaniKani](https://github.com/tofugu/japanese-vocabulary-pronunciation-audio)을 포함한다.
- 다른 읽기들은 [MLCommons 다국어 구술 단어 코퍼스](https://mlcommons.org/datasets/multilingual-spoken-words/), [Google FLEURS](https://huggingface.co/datasets/google/fleurs), [다국어 LibriSpeech](https://www.openslr.org/94/) 및 [디지털 그린](https://huggingface.co/datasets/DigiGreen/Agri_STT_Benchmarking_Dataset)에서 유래합니다. 마샤엘 무하나는 Storybooks Canada를 위해 [لِنَعُدَّ الحَيَوَانَاتِ](https://storybookscanada.ca/stories/ar/0327/)과 [صغير الحمار](https://storybookscanada.ca/stories/ar/0201/)을 읽었습니다.
- [ipachart.com](https://www.ipachart.com/)는 레이아웃 참조입니다. [Cambridge](https://dictionary.cambridge.org/us/help/phonetics) 및 [Oxford](https://www.oxfordlearnersdictionaries.com/about/english/pronunciation_english)은 영어 발음 및 기록 결정에 기여했습니다.

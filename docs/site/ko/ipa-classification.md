---
title: "IPA 음소와 음성 표기 및 지역별 발음"
description: "13개 언어의 음운표에서 음소와 실제 발음을 구별하는 방법, 비교 기준이 되는 지역별 발음과 예시 녹음의 범위를 설명합니다."
---

**자료실 → 참고 자료**에서 [IPA 발음표](https://lingfern.com/library/ipa) 항목을 엽니다. 14개 언어로 화면을 표시할 수 있으며 13개 언어의 소리 목록을 제공합니다. 중국어 간체와 번체 화면에서는 같은 표준 중국어 음성 목록을 사용합니다.

## 언어 비교 {#comparing-languages}

두 메뉴 모두 설정 화면과 같이 언어의 영어 이름을 기준으로 알파벳순으로 정렬합니다. 표준 중국어는 간체와 번체를 합쳐 중국어 자리에 한 번만 표시됩니다. 선택한 순서에 따라 기본 언어와 비교 언어가 정해지고 세부 정보의 열도 같은 순서로 나옵니다.

‘간단히’에서는 한 언어 변이형의 항목을 역할별로 묶어 보여 주고, ‘자세히’에서는 같은 항목을 음성 기호표에 표시합니다. 두 번째 언어를 선택하면 두 언어의 분석을 비교할 수 있습니다. 기본 언어를 해제하면 비교 언어가 기본 언어가 됩니다. 둘 다 해제하면 IPA 기본표가 나타납니다. 여기서는 [t͡s]와 [k͡p]가 연결 부호의 예입니다. 기본표에서 기호를 선택하면 세부 정보 창을 열지 않고 녹음을 재생합니다. ‘자세히’에서 언어를 모두 해제해도 ‘간단히’에는 기본 언어가 기억됩니다. 기본 언어를 바꾸면 참조 모드가 끝나며, 비교 언어는 새 기본 언어와 같을 때만 해제됩니다.

실선 원은 기본 언어, 점선 원은 비교 언어를 나타냅니다. 원이 두 개이면 두 목록에 **같은 기호**가 있다는 뜻입니다. 조음 방식이나 음운론적 지위는 다를 수 있습니다. **음소만**을 선택하면 각 언어에서 모음이나 자음 음소로 분석한 기호에만 원이 표시됩니다. 차용어 음소도 포함됩니다. **모든 기호**를 선택하면 선택한 언어의 모든 항목에 원이 표시됩니다. **표시 안 함**을 선택하면 원이 사라집니다. 세 모드 모두 표와 예시를 보고 녹음을 들을 수 있습니다.

언어 선택란의 너비는 선택 내용에 맞게 바뀌며, 언어를 선택하거나 해제해도 메뉴 위치는 그대로입니다. 세 번째 언어를 선택하려 하면 제한 안내가 잠깐 표시되고 기존 두 언어는 유지됩니다. [기호표 설정](../../../src/app/useIpaPreferences.ts)은 프로필별로 기기의 IndexedDB에 저장됩니다. 처음에는 영어가 선택되고 기호에 원이 표시됩니다. 화면 언어를 바꿔도 선택은 유지됩니다. ‘자세히’에서 표의 제목, 축, 분류명, 설명은 항상 영어로 표시됩니다. 언어 선택 메뉴와 각 언어의 역할, 세부 정보의 소리 분류와 이용 가능 여부 안내에는 화면 언어가 적용됩니다.

## 언어별 음운 목록 읽기 {#reading-the-inventories}

[목록 어댑터](../../../src/app/ipaInventories.ts)는 검증된 [영어 목록](../../../public/ipa/entries.json)과 다른 언어의 자료를 합칩니다. 두 보기에서 같은 범례로 **음소 / /** 및 **단음 [ ]** 항목을 구분합니다. ‘간단히’에서는 변이음을 단음 항목에 넣습니다. ‘자세히’에서 *tap* (탄음), *nasal* (비음) 같은 분류는 단음의 조음 방법을 가리킵니다. 두 소리가 음소로 대립하는지는 언어 변이형에 따라 달라집니다. [Essentials of Linguistics 4.1절](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/4-1-phonemes-and-allophones/)을 참고하세요.

| 기호 | 무엇을 보여주는지 | 예시 |
| --- | --- | --- |
| / / | 음운 표기입니다. 음소 항목은 여러 기호로 적더라도 각각 뜻을 구별하는 하나의 단위를 나타냅니다. | 중국어 · 鸡 /t͡ɕ/ / 七 /t͡ɕʰ/ |
| [ ] | 하나의 소리, 소리의 연쇄 또는 음높이의 변화를 나타내는 음성 표기입니다. | 중국어 · 诗 [ɻ̩] / 小 [iau] |
| / / → [ ] | 예에서 가능한 발음 중 하나입니다. 화살표 왼쪽에는 여러 단위의 연쇄나 추상적인 단위가 올 수도 있습니다. | 영어 · *butter* /t/ → [ɾ], 독일어 · *besser* /əʁ/ → [ɐ] |
| T3 → [˧˩˧] | 성조의 유형과 한 음절을 따로 발음할 때의 음높이 변화입니다. 모음과 자음이 같아도 성조로 단어를 구별할 수 있습니다. | 중국어 · 马 *mǎ* |

영어에서 /t/를 선택해 *butter*와 *button*에서 들리는 두 변이음을 비교해 보세요. 스페인어에서는 *pero*의 /ɾ/와 *perro*의 /r/를 들어 보세요. 두 언어를 비교하면 기본적으로 ɾ 둘레에 원이 두 개 표시됩니다. **음소만**을 선택하면 스페인어를 나타내는 원만 남습니다. [영국 오픈 대학교의 스페인어 r 발음 설명](https://www.open.edu/openlearn/mod/oucontent/view.php?id=106240&section=_unit5.6.1)

상세 정보에서 한 분절음만 다른 단어의 녹음을 비교할 수 있습니다. 예를 들어 *tea* / *key*, 鸡 / 七, [불 / 뿔 / 풀](https://www.korean-linguistics.com/wp-content/uploads/2020/08/0631_AATK_perception-of-three-way-contrast_NaYoung.pdf), *avó* / *avô*, лук / люк, [डाल / ढाल](https://api.pageplace.de/preview/DT0400.9781317306580_A25638504/preview-9781317306580_A25638504.pdf) 등을 들어 보세요. 영어의 유성음·무성음 표에서는 소리를 자질에 따라 짝짓습니다. 예시 단어가 반드시 최소 대립쌍을 이루는 것은 아닙니다. 검색 기록에는 원래 기호만 저장됩니다. 언어를 추정하거나 발음 표기용 괄호를 덧붙이지 않고 그대로 표시합니다.

표의 숫자는 **학습 항목 수**입니다. 특정 환경에서 나타나는 소리, 차용어에 쓰이는 소리, 여러 소리의 결합도 포함하므로 뜻을 구별하는 음소의 수와는 다릅니다. 각 예는 한 언어 변이형에서 해당 소리를 어떻게 발음하는지 보여 줍니다. 환경에 따른 발음, 장자음, 활음이 포함된 연쇄, 드물게 쓰이는 차용음은 일부만 실었습니다. 비교 대상은 분절음과 표준 중국어에서 한 음절을 따로 발음할 때의 성조입니다. 성조 변동, 이어 말할 때의 음운 변화, 고저 악센트와 억양은 다루지 않습니다.

| 언어 및 모델 | 간단히 / 자세히 | 분석 및 출처 |
| --- | ---: | --- |
| 영어 · 일반 미국식 | 43 / 43 | 모음 뒤의 r을 발음하고 LOT과 THOUGHT를 구별합니다. [예일대 표기 관례](https://documents.law.yale.edu/sites/default/files/pronunciation_notes_charis_sil_0.pdf)에 따라 [강세가 있는 [ɝ]와 강세가 없는 [ɚ]](https://nascl.rc.nau.edu/gramle-transcription/)를 모두 /əɹ/로 적습니다. 두 보기 모두 41개 항목 외에 환경에 따른 /t/의 실현형 [ɾ]와 [ʔ]를 보여 줍니다. [미국 영어의 탄설음화](https://sites.class.unt.edu/~leubank/chapter.two.pdf) · [*button*의 성문 파열음](https://apling.engl.iastate.edu/wp-content/uploads/sites/221/2019/07/10th-Annual-PSLLT-Proceedings-FINAL.pdf#page=429) |
| 중국어 · 베이징 표준어 | 53 / 53 | /i y u a ə/의 [다섯 모음 분석](https://researchers.westernsydney.edu.au/files/94853159/uws_71052.pdf#page=119)을 사용합니다. 중모음은 鹅에서 [ɤ]로 실현됩니다. 儿의 [ɚ]는 기저형을 지정하지 않은 발음 예시입니다. 성절 접근음, 활음, 복합 운모도 음성 항목에 포함됩니다. 한 음절을 따로 읽을 때의 네 가지 성조는 [Lee & Zee](https://doi.org/10.1017/S0025100303001208)의 설명을 따릅니다. 제3성은 음높이가 내려갔다가 다시 올라갑니다 [˧˩˧]. 경성의 음높이는 문맥에 따라 달라집니다. [중모음 분석](https://www.sciencedirect.com/science/article/pii/S0024384117302450) · [표준 중국어의 모음과 성조](https://www.phonetik.uni-muenchen.de/studium/skripten/languagedemos/Demos/mandarin.html) |
| 일본어 · 도쿄 | 37 / 37 | 다섯 모음에 길이 대립이 있습니다. /N/은 한 모라를 차지하는 비음, /Q/는 긴 자음의 첫 모라입니다. [ɴ]은 /N/이 실현되는 한 예이며 [발화 끝에서도 발음이 달라집니다](https://www.cambridge.org/core/journals/journal-of-the-international-phonetic-association/article/production-of-the-utterancefinal-moraic-nasal-in-japanese-a-realtime-mri-study/560B70DE7334F30F54E18D0486785E66). 파찰음 분석은 [Okada](https://doi.org/10.1017/S002510030000445X)를 따릅니다. [Ito, Kubozono & Mester](https://people.ucsc.edu/~ito/papers/2017_ito_kubozono_mester_geminate.pdf) |
| 한국어 · 서울 | 48 / 48 | 단모음은 7개입니다. 합류한 ㅐ와 ㅔ는 넓은 전사에서 /e/로 적습니다. 활음이 들어간 10개 연쇄는 따로 제시합니다. 파열음과 파찰음은 평음·격음·경음으로 나뉘며 음절 말에서는 [일부 대립이 중화됩니다](https://linguistics.berkeley.edu/PhonLab/documents/2015/Kang_dissertation_2015.pdf#page=47). 옷의 [t̚]에 표시한 기저형은 이 단어에만 해당합니다. [Lee, Kim & Chung, §2](https://www.isca-archive.org/interspeech_2022/lee22k_interspeech.pdf) · [서울말의 자음](https://openscholar.uga.edu/record/26936/files/Lee_uga_0077E_16065.pdf) |
| 프랑스어 · 파리 | 35 / 35 | 세 비모음이 대립합니다. 이 모델에서는 /œ̃/와 /ɑ/를 독립된 음소로 구별하지 않습니다. 어말의 /ŋ/은 차용어에 나타납니다. [Fougeron & Smith](https://doi.org/10.1017/S0025100300004874) |
| 스페인어 · 스페인 중부 | 46 / 46 | /θ/와 /s/를 구별하고(distinción) 도시의 yeísmo를 따릅니다. 합류한 경구개음은 /ʝ/로 적습니다. 모음 사이의 [β̞ ð̞ ɣ̞]는 파열음이 접근음으로 실현되는 예입니다. 탄음과 전동음은 대립합니다. [Martínez-Celdrán, Fernández-Planas & Carrera-Sabaté](https://doi.org/10.1017/S0025100303001373) |
| 독일어 · 북부 표준어 | 46 / 46 | 장모음 /ɛː/의 대립을 유지하고 길이를 명시합니다. 이 분석에서 [ç]와 [χ]는 환경에 따라 달라지는 /x/의 실현형입니다. [ɐ]는 어말 -er의 모음화 예입니다. 파찰음은 소리의 결합으로 표시합니다. [Kohler](https://doi.org/10.1017/S0025100300004084) |
| 포르투갈어 · 상파울루 | 49 / 49 | 강세를 받는 구강 모음은 7개입니다. 비모음은 모음과 음절 말 비음 /N/의 결합으로 분석하며 중설 모음은 [ɐ̃]로 적습니다. 이 모델에서 강한 r은 연구개음으로 실현됩니다. 전설 고모음 앞에는 [tʃ dʒ]가 나타납니다. [Barbosa & Albano](https://doi.org/10.1017/S0025100304001756) |
| 이탈리아어 · 중부 표준어 | 37 / 37 | 강세를 받는 모음은 7개이고 /j w/는 별도 항목으로 제시합니다. 자음 길이가 의미를 구별합니다. 모음 사이의 [ɾ]는 /r/의 실현 예입니다. [Rogers & d’Arcangeli](https://doi.org/10.1017/S0025100304001628) |
| 표준 러시아어 | 46 / 46 | 상트페테르부르크 발음에 대한 기술에서는 모음을 6개로 분석합니다. 치찰음 계열은 /ʂ ʐ t͡ɕ ɕː/로 적습니다. 구개음화 여부에 따라 대립하는 자음 쌍을 구별하며, 일부 모음 약화는 실제 발음의 예로 제시합니다. [Yanushevskaya & Bunčić](https://doi.org/10.1017/S0025100314000395) |
| 현대 표준 아랍어 | 38 / 38 | ج는 파찰음, ظ는 치간음, خ와 غ는 구개수음으로 발음합니다. 네 강조 자음에는 ˤ 표시를 유지합니다. 장모음과 단모음이 대립합니다. 긴 자음과 두 이중 모음은 각각 하나의 항목으로 제시합니다. [Aljasser & Vitevitch, 표 1–2](https://sll.ku.edu/sites/sll/files/images/PDFs/AljasserVitevitch.pdf) · [Thelwall & Sa’adeddin](https://doi.org/10.1017/S0025100300004266) |
| 표준 힌디어 · 인도 북부 | 58 / 58 | 치음과 권설음 계열, 유기 파열음과 숨 섞인 유성 파열음, 탄음, 소리의 길이와 비음화를 다룹니다. /æ/는 일부 영어 차용어에 드물게 나타납니다. [Ohala](https://sail.usc.edu/~lgoldste/General_Phonetics/Final_Project/Hindi.pdf) · [Pandey, 표 6](https://cse.iitk.ac.in/users/cs671/2015/resources/pandey-14_akshara-to-sound-rules-for-hindi.pdf) · [힌디어 예시의 철자](https://docs.aws.amazon.com/polly/latest/dg/ph-table-hindi.html) |
| 표준 인도네시아어 | 36 / 36 | 모음 6개, 어근 끝의 이중 모음 3개와 폐음절에서 나타나는 이음 일부를 제시합니다. 치음 /t̪/와 치경음 /d/를 구별합니다. [ʔ]는 음절 말 /k/가 실현되는 한 예입니다. 차용된 마찰음은 따로 표시합니다. [Soderberg & Olson](https://doi.org/10.1017/S0025100308003320) |

## 발음표와 녹음의 범위 {#chart-and-recording-boundaries}

Fern Phonetic은 [SIL Open Font License](../../../public/licenses/fern-phonetic/OFL.txt)에 따라 [Andika](https://software.sil.org/downloads/r/andika/Andika-7.000.zip)의 WOFF2 하위 집합 두 개를 기기에 저장해 사용합니다. 브라우저가 결합 기호를 올바르게 배치할 수 있도록 [글꼴 처리 스크립트](../../../scripts/subset-ipa-font.py)는 기본 문자와 결합 기호를 같은 글꼴에 유지합니다.

비교표에서 각 기호는 한 곳에만 표시됩니다. /tʃ dʒ/ 표기에서는 선택 사항인 연결 부호를 생략합니다. 기본 표에 알맞은 칸이 없는 소리는 모음, 폐 기류 자음 또는 성조 영역에 유형별로 묶습니다. 이중 모음과 r음화 모음은 모든 언어에서 같은 분류 행을 씁니다. 각 행에는 선택한 언어 중 하나라도 해당되는 소리가 모두 나옵니다. /pʰ/, /ɕː/, /t̪ʰ/, /ɑ̃/의 부가 기호도 그대로 유지합니다. ẽ 같은 부가 기호 예시는 그 조합이 특정 언어에 있어도 표기 예로 남습니다. 자음표에서 빈칸은 따로 지정되지 않은 자리이고, 음영이 있는 칸은 조음이 불가능하다고 보는 조합입니다.

세부 정보 창 맨 위의 기호는 제목입니다. 녹음을 들으려면 표에서 기호를 선택하세요. 특정 언어의 발음은 해당 언어 행의 발음 표기를 선택하면 들을 수 있습니다. 재생 중인 소리를 다시 선택하면 멈춥니다. 예를 들어 표준 중국어와 영어에 공통으로 쓰이는 기호 ɚ를 선택하면 기본 언어의 소리가 먼저 재생됩니다. 중국어 행의 [ɚ]와 영어 행에서 /əɹ/ → 뒤의 [ɚ]를 선택하세요. 예시를 눌러 儿과 *father*의 강세 없는 모음을 비교해 보세요.

[소리 목록](../../../public/ipa/full-sounds.json)에는 기호 126개에 대응하는 파일 125개가 있습니다. 영어 모음 ɝ와 ɚ는 같은 녹음을 사용합니다. 이중 모음 5개와 r음화 모음 2개는 영어 전용으로 표시되며 영어를 선택했을 때만 재생됩니다. 나머지 119개 항목은 일반 IPA 발음 예시입니다. 일부 자음에는 보조 모음이 따라옵니다. [ʜ]와 [ʢ] 녹음에서는 후두개가 떨리는 소리를 들을 수 있습니다. 영어 학습 항목에는 서로 다른 예시 단어 녹음 39개가 연결됩니다. [추가 녹음](../../../public/ipa/LANGUAGE_SOURCES.json)은 언어, 녹음 유형, 예시 단어 또는 소리가 정확히 일치할 때 사용됩니다. 언어마다 별도의 행이 있습니다. 녹음이 다르면 재생 버튼도 따로 표시되며 화면 읽기 프로그램용 레이블로 일반 예시와 언어별 예시를 구분합니다. 녹음이 없으면 누락으로 표시하고 다른 녹음으로 대체하지 않습니다. 표는 로컬 경로를 사용합니다. 오프라인 출처 정보에는 녹음 제목, 기여자, 라이선스 링크, 리비전 ID, 원본의 SHA-1, 로컬 파일의 SHA-256, 편집 내역이 나옵니다. 파일 무결성과 재생 테스트만으로 모든 녹음의 발음이나 억양을 확인할 수는 없습니다.

## 오디오 및 오프라인 사용 {#audio-and-offline-use}

앱은 발음표에 쓰는 작은 목록 두 개을 미리 캐시에 저장합니다. 서비스 워커가 페이지를 제어하기 시작하면 오디오 팩을 설치하지 않아도 오프라인에서 표를 열 수 있습니다. 모든 녹음을 오프라인으로 들으려면 IPA 팩을 설치하세요. 목록을 불러오지 못하면 연결이 복구될 때 자동으로 다시 시도합니다. 수동으로 다시 시도하면 오래된 HTTP 캐시 항목을 건너뜁니다. 언어를 바꾸면 재생이 멈추고 이전 오디오 소스가 해제됩니다. 스크롤해도 세부 정보 패널은 화면 아래에 남습니다.

예시는 녹음 당시의 속도로 재생됩니다. 단어 전체를 읽은 녹음도 있고, 긴 구절에서 어간이나 음절 또는 연속된 소리만 잘라 낸 예시도 있습니다. 아랍어 동사 عَلَّمَ 의 음성은 فعلّمه 에서 접속사와 목적격 대명사를 제외한 부분입니다. خُبْز 의 발음은 [FLEURS 아랍어 테스트 세트](https://huggingface.co/datasets/google/fleurs/blob/70bb2e84b976b7e960aa89f1c648e09c59f894dd/data/ar_eg/test.tsv)의 الخبز 에서 가져왔습니다. 한국어 세 · 새는 각각 출처가 표시된 두 녹음이 이 순서대로 재생됩니다.

일부 발음 시범에는 보조 모음, 이웃한 모음의 일부 또는 긴 자음의 폐쇄 구간이 포함됩니다. 목록에는 길이를 늘린 시범 녹음이 114개 있습니다. 일부는 [Praat의 중첩 가산법](https://www.fon.hum.uva.nl/praat/manual/Sound__Lengthen__overlap-add____.html)과 양 끝에서 완만하게 변하는 [지속 시간 곡선](https://www.fon.hum.uva.nl/praat/manual/DurationTier.html)을 사용했습니다. 나머지는 원래의 음높이 곡선에 따라 유성 구간에서 이웃한 주기 사이를 보간했습니다. 각 녹음의 출처에서 처리 방식과 선택 구간의 최대 연장 배율을 확인할 수 있습니다. 자연스러운 길이는 예시 단어 녹음으로 확인하세요.

표준 중국어 [uə]와 [iu]는 각각 ‘婚’과 ‘胸’의 예시 녹음에서 끝의 비음 앞에 있는 활음과 모음을 잘라 낸 것입니다. 두 유성 구간을 기본 주기에 맞춰 보간해 길이를 늘리고, 175 Hz 고역 통과 필터와 4.8 kHz 저역 통과 필터로 저음의 울림과 고음의 잡음을 줄였습니다. 이 설정은 두 구간에만 맞춘 것입니다. 기식이나 마찰음에 같은 처리를 하면 소리를 구별하는 단서가 약해집니다.

여섯 시범 음성은 원본을 느리게 재생하는 별도 사본을 씁니다. 중국어 蛙의 [ua], 일본어 いい의 /iː/, 한국어 왜·예·와의 [we]·[je]·[wa], 스페인어 hoy의 [oi̯]입니다. 한국어 위만 `demonstrates`를 통해 예시 녹음 전체를 [wi]와 공유합니다.

녹음에 따라 고역·저역 통과 필터, 적응형 스펙트럼 잡음 제거, 조용한 구간의 음량 감소, 양 끝의 짧은 페이드를 사용합니다. 처리 기록에는 원본에서 잘라 낸 구간, 페이드, 이득, 재생 전후의 여백이 나옵니다. [브라우저 테스트](../../../tests/browser/ipa-languages.spec.ts)는 녹음을 10 ms 단위로 나누고 가장 큰 프레임과의 차이가 19 dB 이내인 프레임만 세어 들리는 시간을 측정합니다. 추가한 무음은 제외됩니다. 자음이 반복될 때의 간격과 디코딩한 [uə], [iu]에 남은 저주파 및 고주파 성분도 확인합니다. 이 측정은 직접 듣고 확인하는 과정을 보완합니다.

표준 중국어 성조 예시는 [Wolfdog이 *ma*를 네 가지 성조로 발음한 녹음](https://commons.wikimedia.org/wiki/File:FourMandarinTones.ogg)에서 한 음절씩 잘라 낸 것입니다. 두 보기 모두 성조 곡선을 누르거나 해당 예시를 누르면 같은 녹음이 재생됩니다. 팩에는 马의 별도 녹음도 있지만, 제3성 시범은 다른 세 성조와 같은 화자의 녹음을 사용합니다. 음절 사이의 무음 구간에서 나누었으며 원본과 같은 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 라이선스가 적용됩니다.

여기서 설명하는 언어 변이형은 학습용 발음 모델입니다. 화자의 지역과 방언에 관한 정보는 파일마다 다릅니다. 출처와 음향 특성만으로는 각 단어의 지역 억양이나 문맥에 따른 실제 발음을 보장할 수 없습니다. 정보가 서로 맞지 않거나 불분명한 녹음, 이용 허가가 없는 녹음은 목록에서 제외합니다.

### 녹음이 있는 소리 {#recording-coverage}

**학습 항목 572개**에 서로 다른 IPA 기호 223개가 나옵니다. **언어와 예시의 조합 542개**에 대해 녹음을 들을 수 있습니다. 언어별로 집계하며, 같은 언어에서 여러 항목이 같은 예시를 써도 한 번만 셉니다. IPA 기본표에서 선택할 수 있는 기호 113개에도 모두 발음 시범 녹음이 있습니다. 표기 예시는 눈으로 확인하는 자료입니다.

언어별 목록에는 예시 녹음 500개와 네 성조를 포함한 발음 시범 녹음 172개가 있습니다. 기본 녹음 125개와 영어 표의 예시 39개를 합치면 MP3 파일은 836개입니다. 오프라인 팩에는 저장된 듣기 활동을 위해 영어 원본 파일 39개도 보관하므로 총 875개가 들어 있습니다. [영어 녹음 출처](../../../public/ipa/SOURCES.json)의 `playback` 필드는 표에서 재생하는 처리된 파일로 연결됩니다.

| 언어 | 녹음이 있는 예시 수 / 중복을 제외한 전체 예시 수 | 발음 시범이 있는 항목 수 / 전체 항목 수 |
| --- | ---: | ---: |
| 영어 | 41 / 41 | 43 / 43 |
| 중국어 | 53 / 53 | 53 / 53 |
| 일본어 | 37 / 37 | 37 / 37 |
| 한국어 | 44 / 44 | 48 / 48 |
| 프랑스어 | 34 / 34 | 35 / 35 |
| 스페인어 | 41 / 41 | 46 / 46 |
| 독일어 | 44 / 44 | 46 / 46 |
| 포르투갈어 | 46 / 46 | 49 / 49 |
| 이탈리아어 | 35 / 35 | 37 / 37 |
| 러시아어 | 43 / 43 | 46 / 46 |
| 아랍어 | 36 / 36 | 38 / 38 |
| 힌디어 | 53 / 53 | 58 / 58 |
| 인도네시아어 | 35 / 35 | 36 / 36 |

녹음 출처 목록에서 소리와 예시 단어가 어떻게 연결되는지 몇 가지 예를 살펴보세요.

| 언어 | 소리 | 녹음 예시 |
| --- | --- | --- |
| 이탈리아어 | /ɲ/ | [gnomi](https://en.wiktionary.org/wiki/gnomi), *gnomo*의 복수형 |
| 힌디어 | /ʈ/ | [टोप](https://en.wiktionary.org/wiki/टोप) |
| 힌디어 | /ɖʱ/ | [ढाल](https://en.wiktionary.org/wiki/ढाल) (같은 화자가 발음한 डाल과 비교) |
| 힌디어 | [kː] | [मक्का](https://en.wiktionary.org/wiki/मक्का) |
| 인도네시아어 | /oj/ | [aboi](https://en.wiktionary.org/wiki/aboi) |

## 데이터 및 출처 {#data-and-attribution}

녹음의 출처를 확인하려면 [소개](https://lingfern.com/settings/about)를 여세요. IPA 기본표의 녹음은 **IPA chart demonstrations**, 영어 예시는 **English IPA word list**, 그 밖의 언어는 **Additional IPA recordings** 항목을 펼치면 됩니다. 각 항목에서 원본 링크, 기여자, 이용 조건과 편집 내용을 확인할 수 있습니다.

- [분류](../../../src/app/fullIpa.ts) · [소리 목록과 녹음](../../../tests/reference.test.ts) · [언어 비교](../../../tests/browser/ipa-languages.spec.ts) · [재생과 배치](../../../tests/browser/ipa-tables.spec.ts)
- 소리 분류는 국제음성학회의 2026년 표를 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)에 따라 조정한 것입니다. 녹음과 앱 코드에는 각각 별도의 이용 조건이 적용됩니다. 공식 표와 재사용 조건은 [국제음성학회](https://www.internationalphoneticassociation.org/content/ipa-chart) 웹사이트에서 확인할 수 있습니다.
- [발음 시범 녹음](../../../public/ipa/PHONEME_SOURCES.json)과 [예시 녹음](../../../public/ipa/SOURCES.json)의 출처 목록에는 파일별 기여자, 원본의 수정 식별자, 해시와 라이선스가 나옵니다. 녹음은 위키미디어 공용에서 가져왔으며 Dvortygirl의 녹음도 포함됩니다. 외부 참고 자료인 대화형 IPA 표의 음성에는 별도의 이용 조건이 적용됩니다.
- [언어별 녹음 출처](../../../public/ipa/LANGUAGE_SOURCES.json)에는 각 녹음의 출처, 화자 또는 프로젝트, 라이선스, 원본과 로컬 파일의 해시, 처리 방식이 나옵니다. 해당하는 경우 압축 파일 안의 파일명, 발췌한 구간의 시작과 끝, 두 번째 출처의 기여자도 표시합니다. 원본 해시는 압축 파일 안에 있는 원래 오디오 파일을 기준으로 계산합니다. 앱은 로컬 음성 파일만 제공합니다.
- 단어 목록과 발음 시범에는 [위키미디어 공용과 Lingua Libre](https://commons.wikimedia.org/wiki/Help:Lingua_Libre/Download_datasets), [Shtooka를 비롯한 SWAC 자료 모음](https://fsi-languages.yojik.eu/audiocollections/audiocollections.html), [Tofugu와 WaniKani](https://github.com/tofugu/japanese-vocabulary-pronunciation-audio)의 자료가 포함됩니다.
- 다른 낭독 자료는 [MLCommons Multilingual Spoken Words Corpus](https://mlcommons.org/datasets/multilingual-spoken-words/), [Google FLEURS](https://huggingface.co/datasets/google/fleurs), [Multilingual LibriSpeech](https://www.openslr.org/94/), [Digital Green](https://huggingface.co/datasets/DigiGreen/Agri_STT_Benchmarking_Dataset)에서 가져왔습니다. Storybooks Canada의 [لِنَعُدَّ الحَيَوَانَاتِ](https://storybookscanada.ca/stories/ar/0327/) 및 [صغير الحمار](https://storybookscanada.ca/stories/ar/0201/) 낭독은 Mashael Muhanna가 맡았습니다.
- 표의 배치는 [ipachart.com](https://www.ipachart.com/)을 참고했습니다. 영어 발음과 전사에는 [Cambridge](https://dictionary.cambridge.org/us/help/phonetics)와 [Oxford](https://www.oxfordlearnersdictionaries.com/about/english/pronunciation_english)의 자료를 참고했습니다.

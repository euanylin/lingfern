---
title: "IPA の音素・単音と地域による発音の違い"
description: "13 言語の音韻表で音素と単音をどう区別し、どの地域の発音を比較の基準にしているかを解説します。"
---

**資料室 → 参考資料** から [IPA発音表](https://lingfern.com/library/ipa) を開きます。表示言語は14種類で、13言語の音を比較できます。簡体字と繁体字の画面では、中国語の普通話の同じ一覧を使います。

## 言語を比較する {#comparing-languages}

どちらのメニューも設定画面と同じく、言語の英語名のアルファベット順です。普通話は簡体字・繁体字共通で、中国語の位置に一度だけ表示されます。選んだ順に主言語と比較言語が決まり、詳細欄の列もその順に並びます。

「簡易版」では一つの言語変種の音を役割別にまとめ、「詳細版」では同じ項目を音声記号表の上に示します。2言語目を選ぶと両者の分析を比較できます。主言語の選択を解除すると比較言語が主言語になります。両方を解除すると IPA 一覧表が表示され、結合記号の例として [t͡s] と [k͡p] が載っています。一覧表で記号を選ぶと詳細欄を開かずに音声を再生します。「詳細版」で言語を選んでいなくても、「簡易版」は主言語を記憶しています。主言語を変えると参照モードが終了し、新しい主言語と重複しない限り比較言語はそのまま残ります。

実線の丸は主言語、破線の丸は比較言語を表します。丸が 2 つあれば、両方の言語の一覧に**同じ記号**があるという意味です。調音方法や音韻上の位置づけは異なることがあります。**音素のみ**を選ぶと、各言語の分析で母音・子音の音素とされる記号だけに丸が付きます。借用語の音素も含まれます。**すべての記号**を選ぶと、選んだ言語の全項目に丸が付きます。**囲まない**では丸を表示しません。3 通りの設定のどれでも表と例を確認し、録音を再生できます。

言語選択欄の幅は選択内容に合わせて変わります。言語を選んだり解除したりしてもメニューの位置は変わりません。3言語目を選ぼうとすると上限が短く表示され、選択済みの2言語はそのままです。[表の設定](../../../src/app/useIpaPreferences.ts) はプロファイルごとに端末の IndexedDB に保存されます。初期設定は英語で、記号を囲む丸が表示されます。画面の表示言語を変えても選択は保持されます。「詳細版」の表の見出し、軸、分類名、注釈は常に英語です。言語の選択欄と役割、詳細欄の音の分類、利用可否のメッセージには画面の表示言語が使われます。

## 各言語の音の一覧の読み方 {#reading-the-inventories}

[音の一覧をまとめるアダプター](../../../src/app/ipaInventories.ts)は、検証済みの[英語の一覧](../../../public/ipa/entries.json)と他の言語のデータを組み合わせます。どちらの表示でも **音素 / /** と **単音 [ ]** の凡例を使います。「簡易版」では異音を単音の欄に載せています。「詳細版」の *tap*（はじき音）や *nasal*（鼻音）といった分類は、単音の調音方法を表します。二つの音が音素として対立するかどうかは、言語変種によって異なります。[Essentials of Linguistics 第4.1節](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/4-1-phonemes-and-allophones/) を参照してください。

| 記号 | 何を示しているか | 例 |
| --- | --- | --- |
| / / | 音韻表記です。音素の欄では、複数の記号で書く場合も、各項目が意味の違いを生む一つの単位を表します。 | 中国語 · 鸡 /t͡ɕ/ / 七 /t͡ɕʰ/ |
| [ ] | 単音、音の連なり、または声の高さの変化を示す音声表記です。 | 中国語 · 诗 [ɻ̩] / 小 [iau] |
| / / → [ ] | 例に見られる発音の一つです。矢印の左側には、複数の単位の連なりや抽象的な単位が来ることもあります。 | 英語 · *butter* /t/ → [ɾ], ドイツ語 · *besser* /əʁ/ → [ɐ] |
| T3 → [˧˩˧] | 声調の種類と、音節を単独で発音したときの高さの変化です。母音と子音が同じでも、声調によって語を区別できます。 | 中国語 · 马 *mǎ* |

英語の /t/ を選ぶと、異音の例 *butter* と *button* を聞けます。スペイン語の *pero* の /ɾ/ と *perro* の /r/ も比べてください。英語とスペイン語を比較すると、通常 ɾ に二つの輪が付きますが、**音素のみ**にするとスペイン語の輪だけが残ります。[スペイン語の r 音に関するオープン大学の解説](https://www.open.edu/openlearn/mod/oucontent/view.php?id=106240&section=_unit5.6.1)

詳細欄では、音が一つだけ異なる録音例 *tea* / *key*, 鸡 / 七, [불 / 뿔 / 풀](https://www.korean-linguistics.com/wp-content/uploads/2020/08/0631_AATK_perception-of-three-way-contrast_NaYoung.pdf), *avó* / *avô*, лук / люк, [डाल / ढाल](https://api.pageplace.de/preview/DT0400.9781317306580_A25638504/preview-9781317306580_A25638504.pdf) を聞き比べられます。英語の有声・無声の対照表では、音声の特徴ごとに対を示します。例語同士が必ずしも最小対をなすとは限りません。検索履歴には元の記号だけを保存します。言語の推定や表記用の括弧の追加はせず、記号をそのまま表示します。

表は**学習用の項目**を数えたものです。特定の環境で現れる音、借用語に見られる音、複数の音の組み合わせも含むため、項目数から音素の総数は分かりません。例はそれぞれ特定の言語変種での発音を示します。環境による音の変化、重子音、わたり音を含む音列、まれな借用音については代表例のみを掲載しています。比較の対象は分節音と、中国語の普通話で音節を単独で発音したときの声調です。変調、連続発話に伴う音の変化、高低アクセント、イントネーションは扱いません。

| 言語とモデル | 簡易版 / 詳細版 | 分析と出典 |
| --- | ---: | --- |
| 英語 · 一般米語 | 43 / 43 | 母音の後の r を発音し、LOT と THOUGHT を区別します。[イェール大学の表記法](https://documents.law.yale.edu/sites/default/files/pronunciation_notes_charis_sil_0.pdf)に従い、[強勢のある [ɝ] と強勢のない [ɚ]](https://nascl.rc.nau.edu/gramle-transcription/) をともに /əɹ/ と表記します。どちらの表示でも 41 項目に加え、環境によって生じる /t/ の [ɾ] と [ʔ] を示します。 [アメリカ英語の弾き音化](https://sites.class.unt.edu/~leubank/chapter.two.pdf) · [*button* の声門閉鎖音](https://apling.engl.iastate.edu/wp-content/uploads/sites/221/2019/07/10th-Annual-PSLLT-Proceedings-FINAL.pdf#page=429) |
| 中国語 · 北京の標準語 | 53 / 53 | /i y u a ə/ の[五母音分析](https://researchers.westernsydney.edu.au/files/94853159/uws_71052.pdf#page=119)を採用します。中母音は「鹅」で [ɤ] と発音します。「儿」の [ɚ] には基底形を指定せず、音声例として示します。音節主音となる接近音、わたり音、複合韻母にも音声項目があります。単独で発音したときの四つの声調は [Lee & Zee](https://doi.org/10.1017/S0025100303001208) の記述に基づきます。第三声は一度下がってから上がります [˧˩˧]。軽声の高さは前後の音によって変わります。[中母音の分析](https://www.sciencedirect.com/science/article/pii/S0024384117302450) · [中国語の母音と声調](https://www.phonetik.uni-muenchen.de/studium/skripten/languagedemos/Demos/mandarin.html) |
| 日本語 · 東京 | 37 / 37 | 5 種類の母音に長短の対立があります。/N/ は撥音、/Q/ は長子音の最初の 1 モーラ（促音）を表します。[ɴ] は /N/ の実現の一例で、[発話末でも発音は一定ではありません](https://www.cambridge.org/core/journals/journal-of-the-international-phonetic-association/article/production-of-the-utterancefinal-moraic-nasal-in-japanese-a-realtime-mri-study/560B70DE7334F30F54E18D0486785E66)。破擦音の分析は [Okada](https://doi.org/10.1017/S002510030000445X) に従います。 [Ito, Kubozono & Mester](https://people.ucsc.edu/~ito/papers/2017_ito_kubozono_mester_geminate.pdf) |
| 韓国語 · ソウル | 48 / 48 | 単母音は 7 種類です。合流した ㅐ と ㅔ は広い表記で /e/ とし、わたり音を含む 10 種類の音列は別に示します。破裂音と破擦音は平音・激音・濃音を区別します。音節末では[いくつかの対立が中和されます](https://linguistics.berkeley.edu/PhonLab/documents/2015/Kang_dissertation_2015.pdf#page=47)。옷 の [t̚] に示す元の形は、この語に限ったものです。[Lee, Kim & Chung, §2](https://www.isca-archive.org/interspeech_2022/lee22k_interspeech.pdf) · [ソウル方言の子音](https://openscholar.uga.edu/record/26936/files/Lee_uga_0077E_16065.pdf) |
| フランス語 · パリ | 35 / 35 | 鼻母音を 3 種類区別します。このモデルでは /œ̃/ と /ɑ/ を独立した音素としません。語末の /ŋ/ は借用語に現れます。 [Fougeron & Smith](https://doi.org/10.1017/S0025100300004874) |
| スペイン語 · スペイン中部 | 46 / 46 | /θ/ と /s/ を区別し（distinción）、都市部の yeísmo を採用します。合流した硬口蓋音は /ʝ/ と表します。母音間の [β̞ ð̞ ɣ̞] は破裂音が接近音として実現する例です。はじき音とふるえ音を区別します。 [Martínez-Celdrán, Fernández-Planas & Carrera-Sabaté](https://doi.org/10.1017/S0025100303001373) |
| ドイツ語 · 北部標準音 | 46 / 46 | 長母音 /ɛː/ の対立を保ち、長さを明記します。ここでは [ç] と [χ] を環境によって変わる /x/ の実現とします。[ɐ] は語尾 -er での母音化の例です。破擦音は音の組み合わせとして示します。 [Kohler](https://doi.org/10.1017/S0025100300004084) |
| ポルトガル語 · サンパウロ | 49 / 49 | 強勢のある口母音は 7 種類です。鼻母音を母音と音節末の鼻音 /N/ の組み合わせと分析し、中舌母音には [ɐ̃] を使います。このモデルでは強い r が軟口蓋音として現れます。前舌狭母音の前には [tʃ dʒ] が現れます。 [Barbosa & Albano](https://doi.org/10.1017/S0025100304001756) |
| イタリア語 · 中部標準音 | 37 / 37 | 強勢のある母音は 7 種類で、/j w/ には個別の項目があります。子音の長短で意味が変わります。母音間の [ɾ] は /r/ の実現の一例です。 [Rogers & d’Arcangeli](https://doi.org/10.1017/S0025100304001628) |
| 標準ロシア語 | 46 / 46 | サンクトペテルブルクの発音の記述に沿って母音を 6 種類とします。歯擦音の系列には /ʂ ʐ t͡ɕ ɕː/ を用い、口蓋化の有無で対立する子音を区別します。母音弱化の例は実際の発音として示します。 [Yanushevskaya & Bunčić](https://doi.org/10.1017/S0025100314000395) |
| 現代標準アラビア語 | 38 / 38 | ج は破擦音、ظ は歯間音、خ と غ は口蓋垂音です。4 つの強調子音には ˤ を付けます。短母音と長母音を区別します。長子音と 2 つの二重母音は、それぞれ分割せず 1 項目にまとめています。 [Aljasser & Vitevitch, 表 1–2](https://sll.ku.edu/sites/sll/files/images/PDFs/AljasserVitevitch.pdf) · [Thelwall & Sa’adeddin](https://doi.org/10.1017/S0025100300004266) |
| 標準ヒンディー語 · 北インド | 58 / 58 | 歯音とそり舌音の系列、有気の破裂音と息もれ声を伴う有声破裂音、はじき音、長さ、鼻音化を扱います。/æ/ は一部の英語借用語に現れる周辺的な音です。[Ohala](https://sail.usc.edu/~lgoldste/General_Phonetics/Final_Project/Hindi.pdf) · [Pandey, 表 6](https://cse.iitk.ac.in/users/cs671/2015/resources/pandey-14_akshara-to-sound-rules-for-hindi.pdf) · [ヒンディー語の例の綴り](https://docs.aws.amazon.com/polly/latest/dg/ph-table-hindi.html) |
| 標準インドネシア語 | 36 / 36 | 母音 6 種類、語根末の二重母音 3 種類、閉音節に現れる異音の例を示します。歯音 /t̪/ と歯茎音 /d/ を区別します。[ʔ] は音節末の /k/ の実現の一例です。借用語に由来する摩擦音には印を付けています。 [Soderberg & Olson](https://doi.org/10.1017/S0025100308003320) |

## 発音表と録音の適用範囲 {#chart-and-recording-boundaries}

Fern Phonetic は [SIL Open Font License](../../../public/licenses/fern-phonetic/OFL.txt) に基づく [Andika](https://software.sil.org/downloads/r/andika/Andika-7.000.zip) の WOFF2 サブセット 2 種類を端末上で使います。ブラウザーが結合記号を正しく配置できるよう、[フォント処理スクリプト](../../../scripts/subset-ipa-font.py)は基底文字と結合記号を同じフォントに残します。

比較表では各記号を一か所にまとめます。/tʃ dʒ/ では任意の結合記号を省いています。基本表に対応するマスがない音は、母音、肺臓気流による子音、声調の各欄で種類別にまとめます。二重母音と r 音性母音の行は全言語で共通です。各行には選んだ言語のどれかに含まれる該当の音がすべて並びます。/pʰ/、/ɕː/、/t̪ʰ/、/ɑ̃/ などの補助記号も残します。ẽ などの補助記号の用例は、同じ組み合わせが言語別の一覧にあっても表記例として扱います。子音表の空欄は未指定で、網掛けは調音が不可能とされる組み合わせです。

詳細欄の上部の記号は見出しです。録音を聞くには表の記号を選びます。言語別の発音は、その言語の行にある音声表記を選ぶと聞けます。再生中の音をもう一度選ぶと停止します。例えば、中国語の普通話と英語では ɚ が共通で、主言語の音が先に流れます。中国語の行では [ɚ] を、英語の行では /əɹ/ → の後の [ɚ] を選びます。例を聞いて「儿」と *father* の強勢のない母音を比べてください。

[音声カタログ](../../../public/ipa/full-sounds.json)では 126 個の記号に 125 個のファイルが対応します。英語の ɝ と ɚ は同じ録音を使います。二重母音 5 種と r 音性母音 2 種には英語専用の表示があり、英語を選んだときだけ再生できます。残る 119 項目は一般的な IPA の発音例です。子音に補助母音が伴う場合があります。[ʜ] と [ʢ] の録音では喉頭蓋ふるえ音を使っています。英語の学習項目には 39 種類の例語の録音があります。[追加録音](../../../public/ipa/LANGUAGE_SOURCES.json)は言語、種類、例語または音が一致するものを使います。言語ごとに行があり、録音が異なる場合は再生ボタンも別です。読み上げ用のラベルで一般の発音例と言語固有の発音例を区別できます。録音がない場合はその旨を表示し、別の音声で代用しません。表はローカルのパスを参照します。オフラインで読めるクレジットには、録音名、提供者、ライセンスへのリンク、改訂 ID、原音声の SHA-1、保存ファイルの SHA-256、編集内容を記載しています。ファイルの整合性や再生の確認だけでは、個々の発音やアクセントの正確さまでは判断できません。

## 音声とオフライン利用 {#audio-and-offline-use}

アプリは発音表の 2 つの小さなカタログをあらかじめキャッシュします。サービスワーカーがページを管理し始めると、音声パックを入れなくてもオフラインで表を開けます。すべての録音をオフラインで聴くには IPA パックをインストールします。カタログの読み込みに失敗した場合は、接続が戻ると自動で再試行します。手動で再試行すると古い HTTP キャッシュを使わずに読み込みます。言語を切り替えると再生が止まり、直前の音声ソースが解放されます。スクロールしても詳細パネルは画面下部に残ります。

用例は録音時の速さで再生されます。単語全体のほか、長い発話から語幹や音節、連続する音だけを切り出した例もあります。アラビア語の動詞 عَلَّمَ は فعلّمه から接続詞と目的語代名詞を除いた部分です。خُبْز の音声は [FLEURS のアラビア語テストセット](https://huggingface.co/datasets/google/fleurs/blob/70bb2e84b976b7e960aa89f1c648e09c59f894dd/data/ar_eg/test.tsv)にある الخبز から切り出しています。韓国語の 세 · 새 は表示順に二つの録音が流れ、それぞれに出典があります。

音の見本には、補助母音、隣の母音の一部、長い子音の閉鎖区間が含まれる場合があります。長さを延ばした見本は 114 件です。一部には [Praat のオーバーラップ加算法](https://www.fon.hum.uva.nl/praat/manual/Sound__Lengthen__overlap-add____.html)と、両端でなだらかに変化する[持続時間の曲線](https://www.fon.hum.uva.nl/praat/manual/DurationTier.html)を用いています。ほかの見本では元のピッチ曲線に沿って、有声区間の隣り合う周期の間を補間しています。各録音の出典欄で処理方法と選択区間の最大伸長倍率を確認できます。自然な長さは単語の録音で確かめてください。

中国語（普通話）の [uə] と [iu] は、「婚」と「胸」の語末の鼻音の前にあるわたり音と母音を、それぞれの例と同じ録音から切り出したものです。基本周期に同期した補間で長さを延ばし、175 Hz のハイパスフィルターと 4.8 kHz のローパスフィルターで低い振動音と高い雑音を抑えています。この設定はこの 2 つの有声区間専用です。気息や摩擦の音に同じ処理をすると、聞き分けの手がかりが失われます。

六つの音声例には、元の録音を遅くした別の音源を使います。中国語の 蛙 [ua]、日本語の「いい」/iː/、韓国語の 왜 [we]、예 [je]、와 [wa]、スペイン語の hoy [oi̯] です。韓国語の 위 のみ、`demonstrates` により [wi] と例の録音全体を共有します。

必要に応じてハイパス・ローパスフィルター、適応型のスペクトル雑音低減、静かな区間の減衰、両端の短いフェード処理を使います。処理記録には元の録音の切り出し区間、フェード、ゲイン、再生前後の余白が記載されています。[ブラウザーでのテスト](../../../tests/browser/ipa-languages.spec.ts)では、録音を 10 ms のフレームに分け、最大レベルとの差が 19 dB 以内のフレームだけを数えて可聴時間を求めます。追加した無音は含みません。子音を繰り返す際の間隔も確認し、デコードした [uə] と [iu] に残る低域と高域の成分を測ります。これらの測定は試聴を補うものです。

中国語の声調の見本は、[Wolfdog が *ma* を四つの声調で発音した録音](https://commons.wikimedia.org/wiki/File:FourMandarinTones.ogg)から一音節ずつ抜き出したものです。どちらの表示でも、声調の曲線と対応する例を選ぶと同じ音声が流れます。パックには「马」の別の録音もありますが、第三声の見本にはほかの三つの声調と同じ話者の録音を使います。音節の間の無音部分で区切り、各音声には原音と同じ [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) を適用しています。

ここに示す言語変種は学習用の発音モデルです。話者の地域や方言に関する情報は録音ごとに異なります。出典の確認と音響測定だけでは、一語ごとの地域的なアクセントや文脈に応じた発音までは保証できません。情報が矛盾している録音、不明確な録音、利用許諾のない録音は収録対象外です。

### 録音のある音 {#recording-coverage}

**572 件の学習項目**で 223 種類の IPA 記号を扱い、**言語と例の組み合わせ 542 通り**の音声を再生できます。言語ごとに集計し、同じ言語の複数の項目で使われる例は 1 件と数えます。IPA 一覧表で選べる 113 個の記号にもすべて音声の見本があります。表記例は書き方を示すために掲載しています。

言語別のカタログには例の録音が 500 件、発音の見本が四声の 4 件を含めて 172 件あります。基本の録音 125 件と英語の表の例 39 件を合わせると、MP3 は 836 件です。オフラインパックには保存済みのリスニング練習用に英語の元の録音 39 件も残してあるので、合計は 875 件です。[英語の録音の出典](../../../public/ipa/SOURCES.json)にある `playback` 欄から、表で使う処理済みの音声を確認できます。

| 言語 | 録音のある例の数 / 重複を除いた例の総数 | 発音見本のある項目数 / 全項目数 |
| --- | ---: | ---: |
| 英語 | 41 / 41 | 43 / 43 |
| 中国語 | 53 / 53 | 53 / 53 |
| 日本語 | 37 / 37 | 37 / 37 |
| 韓国語 | 44 / 44 | 48 / 48 |
| フランス語 | 34 / 34 | 35 / 35 |
| スペイン語 | 41 / 41 | 46 / 46 |
| ドイツ語 | 44 / 44 | 46 / 46 |
| ポルトガル語 | 46 / 46 | 49 / 49 |
| イタリア語 | 35 / 35 | 37 / 37 |
| ロシア語 | 43 / 43 | 46 / 46 |
| アラビア語 | 36 / 36 | 38 / 38 |
| ヒンディー語 | 53 / 53 | 58 / 58 |
| インドネシア語 | 35 / 35 | 36 / 36 |

録音の出典情報では、次のように音と例語を対応付けています。

| 言語 | 音 | 録音された例語 |
| --- | --- | --- |
| イタリア語 | /ɲ/ | [gnomi](https://en.wiktionary.org/wiki/gnomi)（*gnomo* の複数形） |
| ヒンディー語 | /ʈ/ | [टोप](https://en.wiktionary.org/wiki/टोप) |
| ヒンディー語 | /ɖʱ/ | [ढाल](https://en.wiktionary.org/wiki/ढाल)（同じ話者の डाल と比較） |
| ヒンディー語 | [kː] | [मक्का](https://en.wiktionary.org/wiki/मक्का) |
| インドネシア語 | /oj/ | [aboi](https://en.wiktionary.org/wiki/aboi) |

## データとクレジット {#data-and-attribution}

録音の出典は[このアプリについて](https://lingfern.com/settings/about)で確認できます。IPA 一覧表の録音は **IPA chart demonstrations**、英語の例語は **English IPA word list**、その他の言語は **Additional IPA recordings** を開いてください。各項目には出典へのリンク、提供者、利用条件、音声の編集内容が記載されています。

- [分類](../../../src/app/fullIpa.ts) · [音の一覧と録音](../../../tests/reference.test.ts) · [言語の比較](../../../tests/browser/ipa-languages.spec.ts) · [再生とレイアウト](../../../tests/browser/ipa-tables.spec.ts)
- 音の分類は、国際音声学会の2026年の表を [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) に基づいて調整したものです。録音とアプリのコードにはそれぞれ別の利用条件が適用されます。公式の表と再利用の条件は[国際音声学会](https://www.internationalphoneticassociation.org/content/ipa-chart)のサイトで確認できます。
- ファイルごとの提供者、出典の改訂情報、ハッシュ値、ライセンスは、[発音の録音一覧](../../../public/ipa/PHONEME_SOURCES.json)と[例語の録音一覧](../../../public/ipa/SOURCES.json)で確認できます。録音は Wikimedia Commons から取得したもので、Dvortygirl の作品も含まれます。外部資料の対話式 IPA 表の音声には、別の利用条件が適用されます。
- [言語別の録音一覧](../../../public/ipa/LANGUAGE_SOURCES.json)には、音声ごとに出典、話者またはプロジェクト名、ライセンス、原音とローカルファイルのハッシュ値、加工内容が記載されています。該当する場合は、アーカイブ内のファイル名、抜粋の開始点と終了点、二つ目の出典も確認できます。出典のハッシュ値はアーカイブ内の元の音声ファイルから計算したものです。アプリが配信するのはローカルの音声だけです。
- 単語リストと発音の見本には、[Wikimedia Commons と Lingua Libre](https://commons.wikimedia.org/wiki/Help:Lingua_Libre/Download_datasets)、[Shtooka などの SWAC コレクション](https://fsi-languages.yojik.eu/audiocollections/audiocollections.html)、[Tofugu と WaniKani](https://github.com/tofugu/japanese-vocabulary-pronunciation-audio) の資料も使われています。
- その他の朗読音声の出典は [MLCommons Multilingual Spoken Words Corpus](https://mlcommons.org/datasets/multilingual-spoken-words/)、[Google FLEURS](https://huggingface.co/datasets/google/fleurs)、[Multilingual LibriSpeech](https://www.openslr.org/94/)、[Digital Green](https://huggingface.co/datasets/DigiGreen/Agri_STT_Benchmarking_Dataset) です。Storybooks Canada の [لِنَعُدَّ الحَيَوَانَاتِ](https://storybookscanada.ca/stories/ar/0327/) と [صغير الحمار](https://storybookscanada.ca/stories/ar/0201/) は Mashael Muhanna が朗読しています。
- 表の配置には [ipachart.com](https://www.ipachart.com/) を、英語の発音と発音記号の表記には [Cambridge](https://dictionary.cambridge.org/us/help/phonetics) と [Oxford](https://www.oxfordlearnersdictionaries.com/about/english/pronunciation_english) を参考にしています。

---
title: "IPA 発音表と音声"
description: "音素一覧の読み方と発音モデルの違いを学び、録音のある例を探します。"
---

**資料室 → 参考資料** で [IPA発音表](https://lingfern.com/library/ipa) を開く。そこには 14 つのインターフェイス言語で 13 の言語インベントリが含まれている。中国語のインターフェイスは、どちらも同じマンドーインベントリを使用している。

## 言語を比較する {#comparing-languages}

両方の言語メニューは、Settingsで使用されている英語アルファベット順に従います。中国語は、両方の文字で中国語の位置に配置されます。言語を選択する順番が、その言語の役割および詳細カラムの順序を決します。

Simple は1つのバリエーションを表示し、各項目の役割ごとにグループ化する。詳細では、同じ項目を音素図上に位置づけている。2つの言語を選択して、それぞれの分析を比較できる。主要をクリアして比較言語を表示する、または両方をクリアしてIPA参照チャートを表示する。参照モードでは、tie-barの例は [t͡s] と [k͡p] です。シンボルを選択すると、そのデモが再生され、詳細パネルは開けません。 Simpleは詳細設定で選択がなされていない場合、主要な言語を記憶する。その言語を変更すると、参照モードに移り、2つ目の選択を保持するが、新しい主要言語が既に存在している場合を除く。

実線の円は主要言語を表し、点線の円は比較を表す。2つの円が重なる場合、両方のリストに**同じ記号**が存在することを意味する。発音の方法や音韻的性質は異なる可能性がある。 **音素のみ**を選ぶと、各言語の分析で母音・子音の音素とされる記号だけに丸が付きます。借用語の音素も含まれます。**すべての記号**を選ぶと、選んだ言語のすべての項目に丸が付きます。**囲まない**では丸を表示しません。チャート、例、および音声はすべて3つのモードで利用可能です。

選択者は現在の選択に合わせて動作します。言語をチェックまたは解除する際、メニューは場所を維持します。3つ目の言語を選択しようとすると、制限が一瞬表示され、その2つの選択はそのまま残ります。[チャート設定](../../../src/app/useIpaPreferences.ts)はIndexedDB内のプロファイルごとに保存されます。マーキングが有効な英語はデフォルトです。インターフェイスの言語を変更しても、選択は保持されます。詳細モードでは、チャートのヘッダー、軸、カテゴリ名および説明ノートは常に英語で表示されます。言語設定、ロール、音の分類、および利用可能メッセージはインターフェイス言語に従います。

## 各言語の音の一覧の読み方 {#reading-the-inventories}

[音の一覧をまとめるアダプター](../../../src/app/ipaInventories.ts)は、検証済みの[英語の一覧](../../../public/ipa/entries.json)を他の言語のデータと統合します。どちらの表示も **音素 / /** と **単音 [ ]** の凡例を使います。簡易版では異音は単音の欄にあります。詳細には、*tap* または *nasal* といった発音的クラスは音素を説明する。対立が音素的かどうかは、言語のバリエーションによって異なる。[言語学の基本、§4.1](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/4-1-phonemes-and-allophones/) を参照。

| 記号 | 何を示しているか | 例 |
| --- | --- | --- |
| / / | 音韻学的形態。音素セクションにおいて、各項目は1つの対比単位であり、文字が複数ある場合でもその点は区別される。 | 中国語 · 鸡 /t͡ɕ/ / 七 /t͡ɕʰ/ |
| [ ] | 音素、音の列、または音高の変化を表す音声記録。 | 中国語 · 诗 [ɻ̩] / 小 [iau] |
| / / → [ ] | 例示される可能性のある実現。ソースはシーケンスまたは抽象単位であることも可能。 | 英語 · *butter* /t/ → [ɾ], ドイツ語 · *besser* /əʁ/ → [ɐ] |
| T3 → [˧˩˧] | トーンカテゴリーとそのカテゴリに該当する引用コンター。トーンは、音節や子音のインベントリに依存せず、単独で語を区別できる。 | 中国語 · 马 *mǎ* |

英語の /t/ を選ぶと、異音の例 *butter* と *button* を聞けます。スペイン語の *pero* の /ɾ/ と *perro* の /r/ も比べてください。英語とスペイン語を比較すると、通常 ɾ に二つの輪が付きますが、**音素のみ**にするとスペイン語の輪だけが残ります。[スペイン語の r 音に関するオープン大学の解説](https://www.open.edu/openlearn/mod/oucontent/view.php?id=106240&section=_unit5.6.1)

詳細欄では、音が一つだけ異なる録音例 *tea* / *key*, 鸡 / 七, [불 / 뿔 / 풀](https://www.korean-linguistics.com/wp-content/uploads/2020/08/0631_AATK_perception-of-three-way-contrast_NaYoung.pdf), *avó* / *avô*, лук / люк, [डाल / ढाल](https://api.pageplace.de/preview/DT0400.9781317306580_A25638504/preview-9781317306580_A25638504.pdf) を聞き比べられます。英語の有声・無声の対照表では、音声の特徴ごとに対を示します。その例示語は最小対立語を形成する必要はない。検索履歴は元の記号だけを保存しているため、言語を推定したり、発音記号の括弧を追加したりしないでその記号を表示する。

テーブルは**教えられる項目**の数を示しています。この数値には、文脈的な音、借用音、および組み合わせが含まれます。対比される音素の数を測っているわけではありません。例は、指定された音を一つの発音様式で示しています。条件付き実現、ジメート、グライドシーケンスおよび稀な借用語のリストは選択的である。対象はセグメンタル要素に加え、マーチャン語の引用トーンを含む。サンディ、連話過程、ピッチアクセントおよびイントネーションはこの比較対象外である。

| 言語とモデル | 簡単 / 詳細 | 分析と出典 |
| --- | ---: | --- |
| 英語、一般アメリカン | 43 / 43 | 母音の後の r を発音し、LOT と THOUGHT を区別します。[イェール大学の表記法](https://documents.law.yale.edu/sites/default/files/pronunciation_notes_charis_sil_0.pdf)に従い、[強勢のある [ɝ] と強勢のない [ɚ]](https://nascl.rc.nau.edu/gramle-transcription/) をともに /əɹ/ と表記します。どちらの表示でも 41 項目に加え、環境によって生じる /t/ の [ɾ] と [ʔ] を示します。 [アメリカ英語の弾き音化](https://sites.class.unt.edu/~leubank/chapter.two.pdf) · [*button* の声門閉鎖音](https://apling.engl.iastate.edu/wp-content/uploads/sites/221/2019/07/10th-Annual-PSLLT-Proceedings-FINAL.pdf#page=429) |
| マンドarin、北京 | 53 / 53 | /i y u a ə/ の[五母音分析](https://researchers.westernsydney.edu.au/files/94853159/uws_71052.pdf#page=119)を採用します。中母音は「鹅」で [ɤ] と発音します。「儿」の [ɚ] には基底形を指定せず、音声例として示します。音節主音となる接近音、わたり音、複合韻母にも音声項目があります。 4つの引用contourは[Lee & Zee](https://doi.org/10.1017/S0025100303001208)を参照して、dipping [˧˩˧]を含む。中性トーンは文脈に依存する。[中間音素分析](https://www.sciencedirect.com/science/article/pii/S0024384117302450) · [マンドarinの音素とトーン](https://www.phonetik.uni-muenchen.de/studium/skripten/languagedemos/Demos/mandarin.html) |
| 日本語、東京 | 37 / 37 | 五つの母音には長短の対立があります。/N/ は撥音、/Q/ は促音（長子音の最初のモーラ）を表します。[ɴ] は /N/ の実現例の一つで、[発話末でも変異が見られます](https://www.cambridge.org/core/journals/journal-of-the-international-phonetic-association/article/production-of-the-utterancefinal-moraic-nasal-in-japanese-a-realtime-mri-study/560B70DE7334F30F54E18D0486785E66)。破擦音の分析は [Okada](https://doi.org/10.1017/S002510030000445X) に従います。 [Ito, Kubozono & Mester による gemination に関する研究](https://people.ucsc.edu/~ito/papers/2017_ito_kubozono_mester_geminate.pdf) |
| コリア、現代のソウル | 48 / 48 | 7つの単音節で、ㅐとㅔが統合され、広義に/e/と表される。10の滑らかな音の連なりは別々である。停止音およびaffricatesは、弱い、発声されたおよび緊張した系列で対比される。終音節ではいくつかの対比が[neutralize](https://linguistics.berkeley.edu/PhonLab/documents/2015/Kang_dissertation_2015.pdf#page=47)される。[t̚]の源は「옷」という語に特有である。 [リー、キム・チュン、§2](https://www.isca-archive.org/interspeech_2022/lee22k_interspeech.pdf) · [ソウルの子音](https://openscholar.uga.edu/record/26936/files/Lee_uga_0077E_16065.pdf) |
| フランス、パリ | 35 / 35 | 3つの対照的なナスラル音素。このモデルでは/œ̃/または/ɑ/の別々な表現は存在しない。最終的な/ŋ/は借用語に属する。[Fougeron & Smith](https://doi.org/10.1017/S0025100300004874) |
| スペイン語、中央スペイン | 46 / 46 | 違いと都市的イーリズモ。/θ/ と /s/ は対立する。パルタルシリーズの統合を /ʝ/ で表す。音節間の [β̞ ð̞ ɣ̞] は停止音の近音化を示す。タップはトリルと対立する。[Martínez-Celdrán, Fernández-Planas & Carrera-Sabaté](https://doi.org/10.1017/S0025100303001373) |
| ドイツ語、北標準 | 46 / 46 | 長さの/ɛː/の対比を維持。長さは明示されている。[ç]および[χ]はこの分析において/x/の文脈的読みとされる。 vocalized [ɐ] は -er の終了を示している。音節は組み合わせで表示される。[Kohler](https://doi.org/10.1017/S0025100300004084) |
| ポルトガル語、ブラジルのサンパウロ地方 | 49 / 49 | 7つの強調された口腔性元音。鼻元音については、元音＋鼻音終音（coda）/N/の分析を採用し、中央元音には[ɐ̃]を使用する。強いルーティック音はこのモデルでは歯車の実現を持つ。[tʃ dʒ]は高前元音の前に出現する。[Barbosa & Albano](https://doi.org/10.1017/S0025100304001756) |
| イタリア語、中央派 | 37 / 37 | 強勢のある母音は七つで、/j w/ は独立しています。子音の長短にも対立があります。母音間の [ɾ] は /r/ の例です。[Rogers & d’Arcangeli](https://doi.org/10.1017/S0025100304001628) |
| ロシア語、現代標準 | 46 / 46 | ペテルスブルクの図解では6つの母音分析を使用している。スイベルント系列については /ʂ ʐ t͡ɕ ɕː/ で表し、パラタル化されたペアを区別し、選択された母音の縮約を実現として示している。[Yanushevskaya & Bunčić](https://doi.org/10.1017/S0025100314000395) |
| アラビア語、現代標準語 | 38 / 38 | affricated ج、interdental ظ、uvular خ and غ。4つの強調音はすべて ˤ を保持する。長音と短音は対立する。連続音および2つの二音節音はそれぞれ独立した項目を持つ。[Aljasser & Vitevitch, tables 1–2](https://sll.ku.edu/sites/sll/files/images/PDFs/AljasserVitevitch.pdf) · [Thelwall & Sa’adeddin](https://doi.org/10.1017/S0025100300004266) |
| ヒンディー語、北部標準 | 58 / 58 | 歯肉音と後ろ向き音の系列、発声と息を吐く音、フロップ、長音とナスアライズ。/æ/は英語の借用語において限界的である。[Ohala](https://sail.usc.edu/~lgoldste/General_Phonetics/Final_Project/Hindi.pdf) · [Pandey, table 6](https://cse.iitk.ac.in/users/cs671/2015/resources/pandey-14_akshara-to-sound-rules-for-hindi.pdf) · [ヒンディー語の例示スペル](https://docs.aws.amazon.com/polly/latest/dg/ph-table-hindi.html) |
| インドネシア語、標準語 | 36 / 36 | 6つの母音、3つの根終了二音節子音、および選択された閉じた音節変形。歯音 /t̪/ はモデル内で歯肉音 /d/ と対比される。[ʔ] は終音 /k/ を示す。借用の摩擦音はラベルが付与される。[Soderberg & Olson](https://doi.org/10.1017/S0025100308003320) |

## 発音表と録音の適用範囲 {#chart-and-recording-boundaries}

このチャートは、[Andika 7.000](https://software.sil.org/downloads/r/andika/Andika-7.000.zip) の2つのローカル WOFF2 サブセットを使用しています。[SIL Open Font License](../../../public/licenses/fern-phonetic/OFL.txt) に従って配布されています。Fern Phonetic を再構築するには、`fonttools[woff]==4.69.1` を孤立した Python 環境にインストールし、`python scripts/subset-ipa-font.py /path/to/Andika-7.000` を実行してください。基本文字と結合記号を同じフォントファーストで保持することで、ブラウザがフォントの配置テーブルを使用できるようにします。

各記号は1つの比較対象を持つ。既存の /tʃ dʒ/ のスペルイングではオプションのティーバーが省略されている。正確なベースセルを持つ音は、母音、プルミック子音、またはトーンに分類される。ディプスとロティック母音は、すべての言語で同じカテゴリ行を使用する。各行は選択されたインベントリの合併を含む。/pʰ/、/ɕː/、/t̪ʰ/ および /ɑ̃/ といった音はその修飾子を維持する。例えば ẽ といったディアクリティック記号は、インベントリにそのシーケンスが含まれている場合でも、記号の例として残る。空白の子音位置は未指定である。色分けされたセルは、発音が不可能と判断されたものを示す。

詳細パネルの上部の記号は静的ヘッダーです。チャート内の記号をクリックすると、その記号の録音を再生できます。言語行のトランスクリプションをクリックすると、その言語のデモを聴くことができます。現在選択されている音を再度選択すると再生は停止します。たとえば中国語と英語には共通の記号 ɚ があり、主言語の音が先に流れます。中国語の行で [ɚ] を、英語の行で /əɹ/ → の後の [ɚ] を選びます。例を選んで「儿」と *father* の強勢のない母音を比べましょう。

[音声カタログ](../../../public/ipa/full-sounds.json) は 126 シンボルを 125 ファイルにマッピングする。7つのマッピングでは、5つのディプスと2つのロティック・ボーカルに対して英語特有のサンプルを使用している。これらは英語の選定されたサンプルでしか動作せず、その旨を明記している。他の 119 つのマッピングはIPAの音を示している。カーナー音は共鳴子音と共に出現する可能性がある。[ʜ] および [ʢ] の記録では、エピグロッタのリールド実現が使用されている。英語の教科書項目は 39 個の記録された例にリンクしている。[追加記録](../../../public/ipa/LANGUAGE_SOURCES.json) は言語、リソースの種類、および正確な例または音に一致している。録音が言語に特化している場合、その言語に対してのみチャートが使用されます。2つの録音が異なる場合、詳細には別々の再生制御が提供されます。言語名は行に表示されます。アクセス可能なボタンのラベルと説明文は、一般的なIPA録音および言語固有のサンプルを識別します。音声が欠落している場合、パネル上ではその状態が保持されます。ビルドは、チャート用のパスのみを抽出します。録音名、作者、ライセンスリンク、リビジョンID、ソースSHA-1, ローカルSHA-256 および編集内容は、オフラインクレジットに残されます。録音が欠落している場合、プレイバックのフォールバックは提供されません。ファイルの整合性およびブラウザでのプレイバックチェックは、聴覚的にすべての録音のアクセントや正確性を保証するものではありません。

## 音声とオフライン利用 {#audio-and-offline-use}

両方の小型チャートカタログはアプリで事前にキャッシュされています。サービスワーカーが制御を取得した後、接続やIPA音声パッケージのインストールなしでチャートを開くことができます。IPAリソースパッケージをインストールすることで、すべての配布された音声をオフラインで再生できます。ブラウザがオンラインになったときにカタログリクエストの再試行が行われる。手動で再試行を行うと、古いHTTPキャッシュエントリが削除される。言語の切り替えは再生を停止し、古いオーディオソースを破棄する。詳細パネルはスクロール時に常に下部に残る。

例は記録された速度で再生されます。単語の読みやフレーズからの抜粋が含まれます。クリップは、語幹、音節、またはその連なりを分離することが可能です。たとえば、アラビア語の動詞「عَلَّمَ」は「فعلمه」として得られ、それに conjunction および目的語の代名詞が削除されています。「خُبْز」という単語の読み方は、[アラビア語のFLEURSテストセット](https://huggingface.co/datasets/google/fleurs/blob/70bb2e84b976b7e960aa89f1c648e09c59f894dd/data/ar_eg/test.tsv)にある「الخبز」という単語から来ています。韓国語の「세 · 새」というペアは、2回にわたって読まれています。

一部の音のデモでは、キャリアボイス、隣接するボイスの一部、または長音の閉鎖が含まれます。カタログには114の延長デモが含まれます。一部は[Praat overlap-add](https://www.fon.hum.uva.nl/praat/manual/Sound__Lengthen__overlap-add____.html)と、尖った[duration tier](https://www.fon.hum.uva.nl/praat/manual/DurationTier.html)を使用しています。他の研究では、元のピッチコントロールを使用して、振動音の間で隣接するサイクル間を補間しています。各クレッドは、その選択された領域における方法および最大持続時間係数を提供します。自然なタイミングを判断するため、具体的な例を用います。

中国語の [uə] と [iu] は「婚」と「胸」の鼻音の前にあるわたり音と母音を、各例と同じ録音から切り出しています。基本周期に同期した補間で引き伸ばし、175 Hz と 4.8 kHz でフィルターをかけ、低い雑音と高い雑音を抑えています。これらの設定は、両方の濁音の抜粋に特化しています。濁音と摩擦音を同じようにフィルタリングすることは、有用な情報を隠してしまう可能性があります。

六つの音声例には、元の録音を遅くした別の音源を使います。中国語の 蛙 [ua]、日本語の「いい」/iː/、韓国語の 왜 [we]、예 [je]、와 [wa]、スペイン語の hoy [oi̯] です。韓国語の 위 のみ、`demonstrates` により [wi] と例の録音全体を共有します。

処理にはハイパスおよびロウパスフィルター、適応的スペクトルノイズ除去、静寂ギャップにおける減衰および短いエッジのフェードが含まれる。処理ノートは、エクストラクト、フェード、ゲインおよびプレイバックマージンの元となる区間を指定する。 [browser regression](../../../tests/browser/ipa-languages.spec.ts) は、聴覚的な持続時間を、各クリップの最も音が大きいフレームの19dB以内の10msフレームの数で測定する。静音パディングは除外される。また、繰り返された子音のデモ間の静かな間隔を確認し、解釈された [uə] および [iu] のデモにおける残余の低周波および高周波を測定します。これらの確認は聴取テストと補完されます。

マンダリン・トーン・サンプルとは、[Wolfdogの*ma*における4つのトーン](https://commons.wikimedia.org/wiki/File:FourMandarinTones.ogg)からの抜粋です。各トーンについて、コントールと対応する例は、両方のビューで同じクリップが表示されます。「马」単独の別録音も含まれますが、第三声の話者はほかの三声と同じです。切り出しは無音区間で行い、出典に示した原音のライセンス [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) をそのまま適用しています。

ドキュメントされたバリエーションは、指導モデルを説明している。話者の位置や方言のメタデータはファイルごとに異なる。ソースおよび音声チェックは、各単語に対して局所的なアクセントや文脈的な実現を独立して認証することはできない。矛盾している、曖昧な、またはライセンスのない記録はカタログから除外する。

### 録音のある音 {#recording-coverage}

**572 件の学習項目**で再生できる音声は、**言語と用例の組み合わせで 542 通り**です。対象となる IPA 記号は 223 種類です。集計は言語ごとに行い、複数の項目で同じ用例を使う場合は 1 回だけ数えます。参照表に記載されているすべての 113 インタラクティブ記号にはデモが付属しています。記号の例は視覚的補助手段に過ぎません。

言語カタログには500件の例音声と172件のデモが含まれ、4つのトーンのクリップも含まれます。125件のベース音声と39件の英語チャート例とともに、合計836件のMP3が含まれます。オフラインパックは、保存された聴取活動用のすべての39オリジナル英語ファイルを保持しており、総計875件のMP3ファイルになります。`playback`フィールドは、[英語のクレジット](../../../public/ipa/SOURCES.json)リンクに処理されたチャートコピーへの参照を提供します。

| 言語 | 録音例 / 代表的な例 | デモ / エントリ |
| --- | ---: | ---: |
| 英語 | 41 / 41 | 43 / 43 |
| マンドarin | 53 / 53 | 53 / 53 |
| 日本語 | 37 / 37 | 37 / 37 |
| コリア | 44 / 44 | 48 / 48 |
| フランス語 | 34 / 34 | 35 / 35 |
| スペイン語 | 41 / 41 | 46 / 46 |
| ドイツ語 | 44 / 44 | 46 / 46 |
| ポルトガル語 | 46 / 46 | 49 / 49 |
| イタリア語 | 35 / 35 | 37 / 37 |
| ロシア語 | 43 / 43 | 46 / 46 |
| アラビア語 | 36 / 36 | 38 / 38 |
| ヒンディー語 | 53 / 53 | 58 / 58 |
| インドネシア | 35 / 35 | 36 / 36 |

録音クレジットにおける音素から語へのマッピングの例は以下の通りです。

| 言語 | 音 | 記録された例 |
| --- | --- | --- |
| イタリア語 | /ɲ/ | [gnomi](https://en.wiktionary.org/wiki/gnomi)（*gnomo* の複数形） |
| ヒンディー語 | /ʈ/ | [टोप](https://en.wiktionary.org/wiki/टोप) |
| ヒンディー語 | /ɖʱ/ | [ढाल](https://en.wiktionary.org/wiki/ढाल) と、同じ話者の ডাল とペアで |
| ヒンディー語 | [kː] | [मक्का](https://en.wiktionary.org/wiki/मक्का) |
| インドネシア | /oj/ | [aboi](https://en.wiktionary.org/wiki/aboi) |

## データとクレジット {#data-and-attribution}

クリップを追跡するには、[このアプリについて](https://lingfern.com/settings/about)を開きます。参考用のチャートとしては、**IPA chart demonstrations**を、英語の例としては**English IPA word list**を、その他のデータとしては**Additional IPA recordings**を選択してください。各項目には、その出典が示されており、また、作成者や編集内容も記載されています。

- [分類](../../../src/app/fullIpa.ts) · [インベントリと録音](../../../tests/reference.test.ts) · [言語比較](../../../tests/browser/ipa-languages.spec.ts) · [再生とレイアウト](../../../tests/browser/ipa-tables.spec.ts)
- 国際音声学会の2026チャートは[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)における改訂された分類を提供する。録音およびアプリケーションコードはそれぞれの用語を維持する。公式チャートおよびその再利用に関する条件は、[国際音声学会](https://www.internationalphoneticassociation.org/content/ipa-chart)から入手可能。
- ファイルごとのクレジット、ソースの修正履歴、ハッシュ値およびライセンスは、[phoneme recording credits](../../../public/ipa/PHONEME_SOURCES.json) および [example credits](../../../public/ipa/SOURCES.json) に記載されています。録音データは、Wikimedia Commonsから取得され、Dvortygirlによるクレジットがある素材も含まれます。IPA インタラクティブチャートは外部参照であり、別途音声用の用語を提供しています。
- [言語録音クレジット](../../../public/ipa/LANGUAGE_SOURCES.json)には、ソース、話者またはプロジェクト、ライセンス、元のハッシュ、ローカルハッシュ、および各クリップの処理が含まれます。適用される場合、アーカイブメンバー、エクストラの境界、および2つ目のソースのクレジットも指定されます。ソースハッシュはアーカイブ内のオリジナルオーディオファイルに適用されます。ビルドはローカルオーディオのみを提供します。
- 語彙リストとデモは、[Wikimedia Commons および Lingua Libre](https://commons.wikimedia.org/wiki/Help:Lingua_Libre/Download_datasets)、[Shtooka およびその他の SWAC コレクション](https://fsi-languages.yojik.eu/audiocollections/audiocollections.html)、[Tofugu および WaniKani](https://github.com/tofugu/japanese-vocabulary-pronunciation-audio) が含まれます。
- その他の読み方は、[MLCommons Multilingual Spoken Words Corpus](https://mlcommons.org/datasets/multilingual-spoken-words/)、[Google FLEURS](https://huggingface.co/datasets/google/fleurs)、[Multilingual LibriSpeech](https://www.openslr.org/94/) および [Digital Green](https://huggingface.co/datasets/DigiGreen/Agri_STT_Benchmarking_Dataset) から来ています。マシャル・ムハンナはStorybooks Canadaのために[لِنَعُدَّ الحَيَوَانَاتِ](https://storybookscanada.ca/stories/ar/0327/)と[صغير الحمار](https://storybookscanada.ca/stories/ar/0201/)を読んだ。
- [ipachart.com](https://www.ipachart.com/)はレイアウトの参照です。[カムブリッジ](https://dictionary.cambridge.org/us/help/phonetics)および[オックスフォード](https://www.oxfordlearnersdictionaries.com/about/english/pronunciation_english)は英語の発音および記録の決定に寄与しました。

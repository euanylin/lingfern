---
title: "Fonem, bunyi, dan variasi pelafalan daerah dalam bagan IPA"
description: "Pelajari inventaris bunyi 13 bahasa, perbedaan fonem dan realisasi fonetisnya, serta ragam pelafalan yang dipakai sebagai acuan perbandingan."
---

Di **Pustaka → Referensi**, buka [Bagan bunyi IPA](https://lingfern.com/library/ipa). Antarmuka tersedia dalam 14 bahasa dan memuat inventaris bunyi untuk 13 bahasa. Antarmuka bahasa Tionghoa dengan aksara sederhana dan tradisional memakai inventaris bunyi Mandarin yang sama.

## Membandingkan bahasa {#comparing-languages}

Seperti di pengaturan, kedua menu mengurutkan bahasa berdasarkan abjad nama bahasa dalam bahasa Inggris. Mandarin hanya muncul sekali di posisi bahasa Tionghoa untuk kedua jenis aksara. Urutan pilihan menentukan bahasa utama, bahasa pembanding, dan urutan kolom rincian.

Tampilan “Sederhana” mengelompokkan entri satu ragam bahasa berdasarkan fungsinya. Tampilan “Terperinci” menempatkan entri yang sama pada bagan fonetik. Pilih bahasa kedua untuk membandingkan analisis. Jika bahasa utama dihapus dari pilihan, bahasa kedua menggantikannya. Jika keduanya dihapus, bagan acuan IPA muncul dengan [t͡s] dan [k͡p] sebagai contoh tanda pengikat. Memilih lambang di bagan ini memutar rekaman tanpa membuka rincian. Tampilan “Sederhana” tetap mengingat bahasa utama saat tidak ada bahasa yang dipilih di “Terperinci”. Mengganti bahasa utama akan keluar dari mode acuan. Bahasa kedua tetap dipilih kecuali jika sama dengan bahasa utama yang baru.

Garis lingkaran utuh menandai bahasa utama dan garis putus-putus menandai bahasa pembanding. Dua lingkaran berarti kedua daftar memuat **simbol yang sama**. Artikulasi dan status fonologisnya bisa berbeda. Pilihan **Hanya fonem** menandai fonem vokal dan konsonan menurut analisis tiap bahasa, termasuk fonem serapan. **Semua simbol** melingkari semua entri bahasa yang dipilih dan **Tidak ada** menyembunyikan lingkaran. Bagan, contoh, dan rekaman tetap tersedia pada ketiga pilihan.

Lebar pemilih bahasa mengikuti pilihan saat ini. Menu tetap di tempat saat bahasa dipilih atau dibatalkan. Jika Anda mencoba menambahkan bahasa ketiga, pemberitahuan singkat tentang batas pilihan muncul tanpa mengubah kedua bahasa yang dipilih. [Pengaturan bagan](../../../src/app/useIpaPreferences.ts) disimpan secara lokal di IndexedDB untuk setiap profil. Pilihan awalnya bahasa Inggris dengan penanda aktif. Mengubah bahasa antarmuka tidak mengubah pilihan. Dalam tampilan “Terperinci”, judul, sumbu, nama kategori, dan catatan penjelas pada bagan selalu berbahasa Inggris. Pemilih bahasa, peran tiap bahasa, klasifikasi bunyi pada rincian, dan pesan ketersediaan mengikuti bahasa antarmuka.

## Membaca daftar bunyi {#reading-the-inventories}

[Adaptor inventaris](../../../src/app/ipaInventories.ts) menggabungkan [katalog bahasa Inggris](../../../public/ipa/entries.json) yang telah diperiksa dengan profil bahasa lain. Kedua tampilan memakai keterangan **Fonem / /** dan **Fon [ ]**. Tampilan “Sederhana” mengelompokkan alofon bersama fon. Dalam tampilan “Terperinci”, kategori artikulasi seperti *tap* (ketuk) dan *nasal* (sengau) menjelaskan bunyi yang diucapkan. Apakah perbedaan bunyi membedakan makna bergantung pada ragam bahasa. Lihat [Essentials of Linguistics, §4.1](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/4-1-phonemes-and-allophones/).

| Notasi | Apa yang ditampilkan | Contoh |
| --- | --- | --- |
| / / | Bentuk fonologis. Pada bagian fonem, setiap entri mewakili satu satuan pembeda makna meskipun ditulis dengan beberapa lambang. | Mandarin · 鸡 /t͡ɕ/ / 七 /t͡ɕʰ/ |
| [ ] | Transkripsi fonetis suatu bunyi, rangkaian bunyi, atau kontur nada. | Mandarin · 诗 [ɻ̩] / 小 [iau] |
| / / → [ ] | Salah satu kemungkinan pelafalan dalam contoh. Bentuk di kiri tanda panah juga dapat berupa urutan satuan atau satuan abstrak. | Inggris · *butter* /t/ → [ɾ], Jerman · *besser* /əʁ/ → [ɐ] |
| T3 → [˧˩˧] | Kategori nada dan konturnya ketika suku kata diucapkan tersendiri. Nada dapat membedakan kata yang memiliki vokal dan konsonan yang sama. | Mandarin · 马 *mǎ* |

Pilih /t/ dalam bahasa Inggris untuk mendengar dua alofonnya dalam *butter* dan *button*. Bandingkan /ɾ/ pada *pero* dengan /r/ pada *perro* dalam bahasa Spanyol. Saat kedua bahasa dibandingkan, mula-mula ada dua lingkaran di sekeliling ɾ. Jika Anda memilih **Hanya fonem**, hanya lingkaran bahasa Spanyol yang tersisa. [Penjelasan Open University tentang bunyi r dalam bahasa Spanyol](https://www.open.edu/openlearn/mod/oucontent/view.php?id=106240&section=_unit5.6.1)

Tautan di panel detail memungkinkan Anda membandingkan rekaman kata yang hanya berbeda satu bunyi, misalnya *tea* / *key*, 鸡 / 七, [불 / 뿔 / 풀](https://www.korean-linguistics.com/wp-content/uploads/2020/08/0631_AATK_perception-of-three-way-contrast_NaYoung.pdf), *avó* / *avô*, лук / люк, [डाल / ढाल](https://api.pageplace.de/preview/DT0400.9781317306580_A25638504/preview-9781317306580_A25638504.pdf). Tabel konsonan bersuara dan tak bersuara dalam bahasa Inggris memasangkan bunyi berdasarkan cirinya. Kata contohnya tidak harus membentuk pasangan minimal. Riwayat pencarian hanya menyimpan dan menampilkan simbol asli tanpa menebak bahasa atau menambahkan tanda kurung transkripsi.

Tabel ini menghitung **entri pembelajaran**, termasuk beberapa bunyi yang dipengaruhi konteks, bunyi dalam kata serapan, dan gabungan bunyi. Jumlahnya tidak menunjukkan banyaknya fonem pembeda makna. Tiap contoh memperlihatkan pelafalan dalam satu ragam bahasa. Daftar realisasi kontekstual, konsonan rangkap, urutan dengan bunyi luncur, dan bunyi serapan yang jarang digunakan hanya memuat sebagian contoh. Perbandingan terbatas pada segmen bunyi dan nada suku kata bahasa Mandarin yang diucapkan tersendiri. Sandhi, perubahan bunyi dalam tuturan bersambung, aksen nada, dan intonasi tidak dibahas.

| Bahasa dan model | Sederhana / Rinci | Analisis dan sumber |
| --- | ---: | --- |
| Inggris Amerika Umum | 43 / 43 | Model rotik ini membedakan LOT dan THOUGHT. Sesuai [konvensi transkripsi Yale](https://documents.law.yale.edu/sites/default/files/pronunciation_notes_charis_sil_0.pdf), /əɹ/ mewakili [bunyi bertekanan [ɝ] dan bunyi tanpa tekanan [ɚ]](https://nascl.rc.nau.edu/gramle-transcription/). Kedua tampilan melengkapi 41 entri dengan realisasi [ɾ] dan [ʔ] untuk /t/ sesuai konteks. [Ketukan dalam bahasa Inggris Amerika](https://sites.class.unt.edu/~leubank/chapter.two.pdf) · [Hambat glotal pada *button*](https://apling.engl.iastate.edu/wp-content/uploads/sites/221/2019/07/10th-Annual-PSLLT-Proceedings-FINAL.pdf#page=429) |
| Mandarin · Beijing | 53 / 53 | [Analisis lima vokal](https://researchers.westernsydney.edu.au/files/94853159/uws_71052.pdf#page=119) menggunakan /i y u a ə/. Vokal tengah direalisasikan sebagai [ɤ] dalam 鹅. Bunyi [ɚ] pada 儿 menjadi contoh fonetis tanpa bentuk dasar yang ditetapkan. Aproksiman silabis, luncuran, dan final kompleks juga memiliki entri fonetis. Pola keempat nada pada suku kata yang diucapkan tersendiri mengikuti uraian [Lee & Zee](https://doi.org/10.1017/S0025100303001208). Nada ketiga turun lalu naik [˧˩˧]. Nada netral bergantung pada konteks. [Analisis vokal madya](https://www.sciencedirect.com/science/article/pii/S0024384117302450) · [Vokal dan nada bahasa Mandarin](https://www.phonetik.uni-muenchen.de/studium/skripten/languagedemos/Demos/mandarin.html) |
| Jepang · Tokyo | 37 / 37 | Lima kualitas vokal dengan perbedaan panjang. /N/ menandai nasal sepanjang satu mora, sedangkan /Q/ menandai mora pertama konsonan rangkap. [ɴ] adalah salah satu realisasi /N/ yang [bervariasi bahkan di akhir ujaran](https://www.cambridge.org/core/journals/journal-of-the-international-phonetic-association/article/production-of-the-utterancefinal-moraic-nasal-in-japanese-a-realtime-mri-study/560B70DE7334F30F54E18D0486785E66). Analisis afrikat mengikuti [Okada](https://doi.org/10.1017/S002510030000445X). [Ito, Kubozono & Mester](https://people.ucsc.edu/~ito/papers/2017_ito_kubozono_mester_geminate.pdf) |
| Korea · Seoul | 48 / 48 | Tujuh monoftong. Bunyi ㅐ dan ㅔ menyatu dan ditulis /e/ dalam transkripsi luas. Sepuluh rangkaian dengan bunyi luncur disajikan terpisah. Konsonan hambat dan afrikat memiliki tiga seri (longgar, beraspirasi dan tegang). Beberapa kontras [menjadi netral di akhir suku kata](https://linguistics.berkeley.edu/PhonLab/documents/2015/Kang_dissertation_2015.pdf#page=47). Bentuk asal [t̚] dalam 옷 hanya berlaku untuk kata itu. [Lee, Kim & Chung, §2](https://www.isca-archive.org/interspeech_2022/lee22k_interspeech.pdf) · [Konsonan di Seoul](https://openscholar.uga.edu/record/26936/files/Lee_uga_0077E_16065.pdf) |
| Prancis · Paris | 35 / 35 | Tiga vokal sengau yang kontras. Model ini tidak membedakan /œ̃/ atau /ɑ/ sebagai fonem tersendiri. Bunyi /ŋ/ di akhir kata terdapat pada kata serapan. [Fougeron & Smith](https://doi.org/10.1017/S0025100300004874) |
| Spanyol · Spanyol tengah | 46 / 46 | Model ini membedakan /θ/ dan /s/ (distinción) serta mengikuti yeísmo perkotaan. Bunyi palatal yang menyatu ditulis /ʝ/. Di antara dua vokal, [β̞ ð̞ ɣ̞] memperlihatkan realisasi hampiran dari konsonan hambat. Bunyi ketuk berbeda dari bunyi getar. [Martínez-Celdrán, Fernández-Planas & Carrera-Sabaté](https://doi.org/10.1017/S0025100303001373) |
| Jerman baku utara | 46 / 46 | Model ini membedakan /ɛː/ panjang dan menandai panjang vokal secara eksplisit. Dalam analisis ini [ç] dan [χ] adalah realisasi /x/ sesuai konteks. Bunyi [ɐ] memperlihatkan vokalisasi pada akhiran -er. Afrikat ditampilkan sebagai gabungan bunyi. [Kohler](https://doi.org/10.1017/S0025100300004084) |
| Portugis · São Paulo | 49 / 49 | Tujuh vokal oral bertekanan. Vokal sengau dianalisis sebagai vokal yang diikuti koda nasal /N/. Vokal tengah ditulis [ɐ̃]. Dalam model ini r kuat memiliki realisasi velar. Bunyi [tʃ dʒ] muncul sebelum vokal depan tinggi. [Barbosa & Albano](https://doi.org/10.1017/S0025100304001756) |
| Italia baku tengah | 37 / 37 | Tujuh vokal bertekanan dan entri terpisah untuk /j w/. Panjang konsonan dapat membedakan makna. Di antara dua vokal, [ɾ] merupakan salah satu realisasi /r/. [Rogers & d’Arcangeli](https://doi.org/10.1017/S0025100304001628) |
| Rusia baku | 46 / 46 | Deskripsi pelafalan Sankt Peterburg menggunakan enam vokal. Deret desis ditulis /ʂ ʐ t͡ɕ ɕː/. Model ini membedakan pasangan konsonan dengan dan tanpa palatalisasi serta menampilkan beberapa reduksi vokal sebagai realisasi fonetis. [Yanushevskaya & Bunčić](https://doi.org/10.1017/S0025100314000395) |
| Arab baku modern | 38 / 38 | Huruf ج dilafalkan sebagai afrikat, ظ sebagai bunyi interdental, serta خ dan غ sebagai bunyi uvular. Keempat konsonan emfatik mempertahankan tanda ˤ. Vokal panjang dan pendek dibedakan. Setiap konsonan rangkap dan kedua diftong ditampilkan sebagai satuan utuh. [Aljasser & Vitevitch, tabel 1–2](https://sll.ku.edu/sites/sll/files/images/PDFs/AljasserVitevitch.pdf) · [Thelwall & Sa’adeddin](https://doi.org/10.1017/S0025100300004266) |
| Hindi baku · India utara | 58 / 58 | Seri dental dan retrofleks, konsonan hambat beraspirasi dan bersuara desah, bunyi kepak, panjang bunyi serta nasalisasi. Bunyi /æ/ jarang muncul dan terdapat pada kata serapan dari bahasa Inggris. [Ohala](https://sail.usc.edu/~lgoldste/General_Phonetics/Final_Project/Hindi.pdf) · [Pandey, tabel 6](https://cse.iitk.ac.in/users/cs671/2015/resources/pandey-14_akshara-to-sound-rules-for-hindi.pdf) · [Ejaan contoh bahasa Hindi](https://docs.aws.amazon.com/polly/latest/dg/ph-table-hindi.html) |
| Indonesia baku | 36 / 36 | Enam vokal, tiga diftong di akhir kata dasar dan beberapa variasi dalam suku kata tertutup. Model ini membedakan /t̪/ dental dan /d/ alveolar. Bunyi [ʔ] merupakan contoh realisasi /k/ pada akhir suku kata. Frikatif serapan diberi penanda. [Soderberg & Olson](https://doi.org/10.1017/S0025100308003320) |

## Batas bagan dan rekaman {#chart-and-recording-boundaries}

Fern Phonetic menggunakan dua subset WOFF2 lokal dari [Andika](https://software.sil.org/downloads/r/andika/Andika-7.000.zip) dengan lisensi [SIL Open Font License](../../../public/licenses/fern-phonetic/OFL.txt). [Skrip penyiapan fon](../../../scripts/subset-ipa-font.py) menyimpan huruf dasar dan tanda gabung dalam fon yang sama agar peramban dapat menempatkan tanda dengan benar.

Setiap lambang memiliki satu posisi pembanding. Penulisan /tʃ dʒ/ tidak memakai tanda pengikat opsional. Bunyi tanpa sel yang sesuai di bagan dasar dikelompokkan menurut kategorinya di bagian vokal, konsonan pulmonik, atau nada. Diftong dan vokal rotik memakai baris kategori yang sama untuk semua bahasa. Setiap baris memuat semua bunyi dalam kategori itu yang muncul di salah satu inventaris pilihan. Tanda tambahan pada /pʰ/, /ɕː/, /t̪ʰ/, dan /ɑ̃/ tetap ditampilkan. Contoh diakritik seperti ẽ tetap berfungsi sebagai contoh notasi meskipun urutan itu ada dalam inventaris. Sel konsonan kosong tidak diberi keterangan khusus. Sel berarsir menandai artikulasi yang dianggap mustahil.

Lambang di bagian atas panel rincian hanya berfungsi sebagai judul. Pilih lambang di bagan untuk memutar rekamannya. Pilih transkripsi di baris suatu bahasa untuk mendengar pelafalannya. Pilih kembali bunyi yang sedang diputar untuk menghentikannya. Misalnya, bahasa Mandarin dan Inggris sama-sama memakai lambang ɚ. Bahasa utama diputar lebih dahulu. Pilih [ɚ] di baris bahasa Mandarin dan [ɚ] setelah /əɹ/ → di baris bahasa Inggris. Dengarkan contoh untuk membandingkan 儿 dengan vokal tanpa tekanan pada *father*.

[Katalog bunyi](../../../public/ipa/full-sounds.json) memetakan 126 simbol ke 125 berkas. Vokal bahasa Inggris ɝ dan ɚ memakai rekaman yang sama. Lima diftong dan dua vokal rotik memiliki contoh berlabel khusus bahasa Inggris yang hanya diputar jika bahasa Inggris dipilih. Sebanyak 119 entri lainnya memperagakan bunyi IPA secara umum. Beberapa konsonan disertai vokal pendamping. Rekaman [ʜ] dan [ʢ] memperdengarkan getaran epiglotis. Daftar bahasa Inggris memuat 39 rekaman kata yang berbeda. [Rekaman tambahan](../../../public/ipa/LANGUAGE_SOURCES.json) dicocokkan berdasarkan bahasa, jenis rekaman, dan kata atau bunyi yang tepat. Tiap bahasa memiliki baris sendiri. Rekaman yang berbeda memiliki tombol tersendiri dengan label pembaca layar yang membedakan contoh umum dari contoh khusus bahasa tertentu. Rekaman yang tidak tersedia ditandai tanpa diganti dengan rekaman lain. Bagan menggunakan jalur lokal. Daftar kredit luring memuat judul, kontributor, tautan lisensi, ID revisi, SHA-1 sumber, SHA-256 berkas lokal, dan rincian penyuntingan. Pengujian berkas dan pemutaran tidak dapat memastikan setiap pelafalan atau aksen.

## Audio dan penggunaan luring {#audio-and-offline-use}

Aplikasi menyimpan kedua katalog bagan bunyi di cache. Setelah service worker menangani halaman, Anda dapat membuka bagan tanpa koneksi ataupun paket audio. Instal paket IPA untuk mendengarkan semua rekaman secara luring. Jika katalog gagal dimuat, aplikasi mencoba lagi saat koneksi kembali. Percobaan ulang secara manual mengabaikan entri cache HTTP yang kedaluwarsa. Saat bahasa diganti, pemutaran berhenti dan sumber audio sebelumnya dilepas. Panel detail tetap terlihat di bawah saat Anda menggulir halaman.

Contoh diputar dengan kecepatan aslinya. Anda dapat mendengar satu kata utuh atau bagian dari frasa yang lebih panjang, seperti bentuk dasar, suku kata, atau rangkaian bunyi. Untuk mengisolasi verba Arab عَلَّمَ dari فعلّمه, bagian yang memuat konjungsi dan pronomina objek dipotong. Pelafalan خُبْز berasal dari kata الخبز dalam [data uji FLEURS bahasa Arab](https://huggingface.co/datasets/google/fleurs/blob/70bb2e84b976b7e960aa89f1c648e09c59f894dd/data/ar_eg/test.tsv). Dua rekaman untuk pasangan Korea 세 · 새 diputar sesuai urutan tersebut dan masing-masing mencantumkan sumbernya.

Sebagian peragaan bunyi menyertakan vokal pendukung, sebagian vokal di sebelahnya atau fase penutupan konsonan panjang. Katalog memuat 114 peragaan yang diperpanjang. Sebagian menggunakan [metode overlap-add di Praat](https://www.fon.hum.uva.nl/praat/manual/Sound__Lengthen__overlap-add____.html) dengan [kurva durasi](https://www.fon.hum.uva.nl/praat/manual/DurationTier.html) yang berubah bertahap di kedua ujungnya. Sisanya menggunakan kontur nada asli untuk menginterpolasi siklus yang berdekatan pada bagian bersuara. Keterangan setiap rekaman mencantumkan metode dan faktor perpanjangan maksimum pada bagian yang dipilih. Dengarkan contoh kata untuk menilai durasi alaminya.

Dalam bahasa Mandarin, [uə] dan [iu] memperdengarkan bunyi luncur dan vokal sebelum konsonan sengau akhir pada 婚 dan 胸. Setiap cuplikan berasal dari rekaman kata contohnya. Keduanya diperpanjang dengan interpolasi yang mengikuti periode suara. Filter lolos tinggi pada 175 Hz dan filter lolos rendah pada 4,8 kHz meredam gemuruh dan desis. Setelan ini khusus untuk kedua cuplikan bersuara tersebut. Penyaringan yang sama pada aspirasi dan frikasi akan menyamarkan ciri penting.

Enam peragaan menggunakan salinan rekaman yang diperlambat, yakni 蛙 [ua] dalam bahasa Mandarin, いい /iː/ dalam bahasa Jepang, 왜 [we], 예 [je], dan 와 [wa] dalam bahasa Korea, serta hoy [oi̯] dalam bahasa Spanyol. Hanya 위 dalam bahasa Korea yang memakai `demonstrates` untuk berbagi rekaman contoh utuh dengan [wi].

Pengolahan dapat meliputi filter lolos tinggi dan rendah, pengurangan derau spektral adaptif, pelemahan suara pada jeda serta perubahan volume bertahap di awal dan akhir. Catatan pengolahan merinci potongan rekaman asal, perubahan volume, penguatan dan jeda sebelum serta sesudah pemutaran. Untuk mengukur durasi yang terdengar, [pengujian di peramban](../../../tests/browser/ipa-languages.spec.ts) menghitung bingkai 10 ms dengan tingkat suara paling jauh 19 dB di bawah bingkai terkeras dalam rekaman. Hening tambahan tidak ikut dihitung. Pengujian juga memeriksa jeda antarpengulangan konsonan dan mengukur sisa frekuensi rendah dan tinggi setelah [uə] dan [iu] didekode. Pengukuran ini melengkapi uji dengar.

Keempat nada bahasa Mandarin diambil secara terpisah dari [rekaman suku kata *ma* oleh Wolfdog](https://commons.wikimedia.org/wiki/File:FourMandarinTones.ogg). Di kedua tampilan, kontur setiap nada dan contoh yang bersangkutan memutar cuplikan yang sama. Penutur nada ketiga sama dengan penutur ketiga nada lainnya, meskipun paket ini juga memuat rekaman 马 yang terpisah. Setiap potongan dibuat pada jeda hening. Semua cuplikan tetap menggunakan lisensi asli [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

Ragam bahasa yang disebutkan di sini menjadi acuan pelafalan untuk pembelajaran. Keterangan lokasi dan dialek penutur berbeda antarberkas. Pemeriksaan sumber dan pengukuran akustik saja tidak dapat memastikan aksen setempat atau pelafalan setiap kata dalam konteks. Rekaman yang tidak jelas, tidak berlisensi atau memiliki keterangan yang bertentangan tidak dimasukkan ke katalog.

### Bunyi yang memiliki rekaman {#recording-coverage}

Ada **572 entri pembelajaran** yang mencakup 223 simbol IPA berbeda. Rekaman dapat diputar untuk **542 pasangan bahasa dan contoh yang berbeda**. Setiap bahasa dihitung tersendiri. Contoh yang dipakai di beberapa entri hanya dihitung sekali per bahasa. Seluruh 113 simbol interaktif pada bagan acuan juga memiliki peragaan bunyi. Contoh notasi hanya berfungsi sebagai panduan visual.

Katalog bahasa memuat 500 rekaman contoh dan 172 peragaan bunyi, termasuk keempat cuplikan nada. Bersama 125 rekaman dasar dan 39 contoh pada bagan bahasa Inggris, jumlahnya 836 MP3. Paket luring juga menyimpan 39 rekaman asli bahasa Inggris untuk latihan menyimak yang sudah tersimpan, sehingga jumlahnya menjadi 875 MP3. Kolom `playback` pada [keterangan rekaman bahasa Inggris](../../../public/ipa/SOURCES.json) menautkan salinan yang diolah untuk bagan.

| Bahasa | Contoh yang direkam / contoh yang berbeda | Demonstrasi / entri |
| --- | ---: | ---: |
| Inggris | 41 / 41 | 43 / 43 |
| Mandarin | 53 / 53 | 53 / 53 |
| Jepang | 37 / 37 | 37 / 37 |
| Korea | 44 / 44 | 48 / 48 |
| Prancis | 34 / 34 | 35 / 35 |
| Spanyol | 41 / 41 | 46 / 46 |
| Jerman | 44 / 44 | 46 / 46 |
| Portugis | 46 / 46 | 49 / 49 |
| Italia | 35 / 35 | 37 / 37 |
| Rusia | 43 / 43 | 46 / 46 |
| Arab | 36 / 36 | 38 / 38 |
| Hindi | 53 / 53 | 58 / 58 |
| Indonesia | 35 / 35 | 36 / 36 |

Tabel berikut menunjukkan beberapa contoh bunyi dan kata yang dipasangkan dalam keterangan rekaman.

| Bahasa | Suara | Contoh yang direkam |
| --- | --- | --- |
| Italia | /ɲ/ | [gnomi](https://en.wiktionary.org/wiki/gnomi), bentuk jamak *gnomo* |
| Hindi | /ʈ/ | [टोप](https://en.wiktionary.org/wiki/टोप) |
| Hindi | /ɖʱ/ | [ढाल](https://en.wiktionary.org/wiki/ढाल) dan डाल, diucapkan oleh penutur yang sama |
| Hindi | [kː] | [मक्का](https://en.wiktionary.org/wiki/मक्का) |
| Indonesia | /oj/ | [aboi](https://en.wiktionary.org/wiki/aboi) |

## Data dan atribusi {#data-and-attribution}

Untuk mencari asal rekaman, buka [Tentang](https://lingfern.com/settings/about). Buka bagian **IPA chart demonstrations** untuk bagan acuan, **English IPA word list** untuk contoh bahasa Inggris, atau **Additional IPA recordings** untuk bahasa lain. Setiap entri memuat tautan ke sumber, nama kontributor, ketentuan penggunaan, dan keterangan tentang penyuntingan audio.

- [Klasifikasi](../../../src/app/fullIpa.ts) · [Inventaris dan rekaman](../../../tests/reference.test.ts) · [Perbandingan bahasa](../../../tests/browser/ipa-languages.spec.ts) · [Pemutaran dan tata letak](../../../tests/browser/ipa-tables.spec.ts)
- Klasifikasi bunyi diadaptasi dari bagan International Phonetic Association tahun 2026 berdasarkan lisensi [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Rekaman dan kode aplikasi masing-masing memiliki ketentuan penggunaan tersendiri. Bagan resmi dan ketentuan penggunaan ulang tersedia di situs [International Phonetic Association](https://www.internationalphoneticassociation.org/content/ipa-chart).
- Daftar [rekaman bunyi](../../../public/ipa/PHONEME_SOURCES.json) dan [contoh kata](../../../public/ipa/SOURCES.json) mencantumkan kontributor, revisi sumber, nilai hash, dan lisensi setiap berkas. Rekaman berasal dari Wikimedia Commons, termasuk karya Dvortygirl. Bagan IPA interaktif merupakan rujukan eksternal dengan ketentuan penggunaan audio tersendiri.
- [Daftar rekaman per bahasa](../../../public/ipa/LANGUAGE_SOURCES.json) mencantumkan sumber, penutur atau proyek, lisensi, hash berkas asli dan lokal, serta pengolahan tiap klip. Jika perlu, daftar ini juga menyebutkan nama berkas di dalam arsip, batas awal dan akhir cuplikan, serta atribusi untuk sumber kedua. Hash sumber dihitung dari berkas audio asli di dalam arsip. Aplikasi hanya menyajikan audio lokal.
- Daftar kata dan demonstrasi mencakup [Wikimedia Commons dan Lingua Libre](https://commons.wikimedia.org/wiki/Help:Lingua_Libre/Download_datasets), [Shtooka dan kumpulan lainnya dari SWAC](https://fsi-languages.yojik.eu/audiocollections/audiocollections.html) serta [Tofugu dan WaniKani](https://github.com/tofugu/japanese-vocabulary-pronunciation-audio).
- Bacaan lainnya berasal dari [MLCommons Multilingual Spoken Words Corpus](https://mlcommons.org/datasets/multilingual-spoken-words/), [Google FLEURS](https://huggingface.co/datasets/google/fleurs), [Multilingual LibriSpeech](https://www.openslr.org/94/) dan [Digital Green](https://huggingface.co/datasets/DigiGreen/Agri_STT_Benchmarking_Dataset). Mashael Muhanna membaca [لِنَعُدَّ الحَيَوَانَاتِ](https://storybookscanada.ca/stories/ar/0327/) dan [صغير الحمار](https://storybookscanada.ca/stories/ar/0201/) untuk Storybooks Canada.
- [ipachart.com](https://www.ipachart.com/) adalah referensi layout. [Cambridge](https://dictionary.cambridge.org/us/help/phonetics) dan [Oxford](https://www.oxfordlearnersdictionaries.com/about/english/pronunciation_english) memberikan keputusan terkait penulisan dan transkripsi bahasa Inggris.

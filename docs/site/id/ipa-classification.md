---
title: "Fonem, bunyi, dan variasi pelafalan daerah dalam bagan IPA"
description: "Pelajari inventaris bunyi 13 bahasa, perbedaan fonem dan realisasi fonetisnya, serta ragam pelafalan yang dipakai sebagai acuan perbandingan."
---

Buka [Bagan bunyi IPA](https://lingfern.com/library/ipa) di **Pustaka → Referensi**. Di sana terdapat 13 inventori bahasa di sepanjang 14 bahasa antarmuka. Kedua antarmuka Cina menggunakan inventori Mandarin yang sama.

## Membandingkan bahasa {#comparing-languages}

Kedua menu bahasa mengikuti urutan abjad Inggris yang digunakan di Pengaturan. Bahasa Mandarin menempati posisi bahasa Cina untuk kedua skrip tersebut. Urutan pilihan bahasa menentukan peran masing-masing bahasa serta urutan kolom detail.

Simple menampilkan satu variasi, dikelompokkan berdasarkan peran setiap entri. Detail menempatkan entri-entri yang sama pada peta fonetik. Pilih bahasa kedua untuk dibandingkan dengan analisis bahasa pertama. Hapuskan yang utama untuk mempromosikan perbandingan bahasa, atau hapuskan keduanya untuk melihat peta referensi IPA. Dalam mode referensi, contoh tie-bar adalah [t͡s] dan [k͡p]. Memilih simbol akan menampilkan demonstrasi tanpa membuka panel detail. Simple mengingat bahasanya yang utama ketika Detailed tidak memiliki pilihan. Perubahan bahasa tersebut meninggalkan mode referensi dan mempertahankan pilihan kedua kecuali akan menggandakan bahasa utama yang baru.

Lingkaran padat menandakan bahasa utama, sedangkan lingkaran berderet menandakan perbandingan. Dua lingkaran menunjukkan bahwa **simbol yang sama** muncul dalam kedua daftar. Perbedaan pada perancangan dan status fonologis bisa terjadi. **Hanya fonem** membatasi lingkaran setiap bahasa hanya pada fonem vokal dan konsonan dari analisis yang dipilih, termasuk fonem pinjaman. Pilih **Semua simbol** untuk mengelilingi setiap entri dalam bahasa-bahasa yang dipilih atau **Tidak ada** untuk menyembunyikan lingkaran. Grafik, contoh, dan audio tetap tersedia dalam ketiga mode.

Pemilih sesuai dengan pilihan saat ini. Menu-nya tetap berada di tempat yang sama saat Anda memeriksa atau menghapus bahasa. Mencoba memilih bahasa ketiga secara singkat menunjukkan batasannya dan mempertahankan kedua pilihan tersebut. Pengaturan [chart setting](../../../src/app/useIpaPreferences.ts) terlokalisasi ke profil dalam IndexedDB. Bahasa Inggris dengan fitur penandai diaktifkan adalah default. Perubahan bahasa antarmuka mempertahankan pilihan yang telah dipilih. Dalam mode Detail, judul grafik, sumbu, nama kategori, dan catatan penjelas selalu ditampilkan dalam bahasa Inggris. Pengaturan bahasa, peran, klasifikasi suara dalam detail, dan pesan ketersediaan mengikuti bahasa antarmuka.

## Membaca daftar bunyi {#reading-the-inventories}

[Adaptor inventaris](../../../src/app/ipaInventories.ts) menggabungkan [katalog Inggris](../../../public/ipa/entries.json) yang telah diperiksa dengan profil lain. Kedua tampilan memakai keterangan **Fonem / /** dan **Fon [ ]**. Dalam tampilan sederhana, alofon berada di bagian Fon. Dalam kelas artikulasi seperti *tap* dan *nasal*, deskripsi diberikan terhadap fonem. Apakah ada kontras fonemik tergantung pada variasi bahasa. Lihat [Essentials of Linguistics, §4.1](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/4-1-phonemes-and-allophones/).

| Notasi | Apa yang ditampilkan | Contoh |
| --- | --- | --- |
| / / | Bentuk fonologis. Dalam bagian fonem, setiap entri merupakan satu unit kontras, bahkan jika ditulis dengan beberapa karakter. | Mandarin · 鸡 /t͡ɕ/ / 七 /t͡ɕʰ/ |
| [ ] | Transkripsi fonetik dari suatu fonem, urutan fonem, atau kontur nada. | Mandarin · 诗 [ɻ̩] / 小 [iau] |
| / / → [ ] | Salah satu realisasi dalam contoh tersebut. Sumber juga bisa berupa sekuen atau unit abstrak. | Inggris · *butter* /t/ → [ɾ], Jerman · *besser* /əʁ/ → [ɐ] |
| T3 → [˧˩˧] | Kategori nada dan kontur kutipan untuk kategori tersebut. Nada dapat membedakan kata secara independen dari inventaris vokal dan konsonan. | Mandarin · 马 *mǎ* |

Pilih bahasa Inggris /t/ untuk mendengarkan contoh *butter* dan *button* untuk dua allophe. Bandingkan bahasa Spanyol /ɾ/ dalam *pero* dengan /r/ dalam *perro*. Dalam perbandingan bahasa Inggris–Spanyol, ɾ memiliki dua lingkaran secara default dan hanya lingkaran Spanyol yang terdapat di bawah **Hanya fonem**. [The Open University on Spanish rhotics](https://www.open.edu/openlearn/mod/oucontent/view.php?id=106240&section=_unit5.6.1)

Tautan di panel perincian menghubungkan rekaman yang berbeda satu segmen, misalnya *tea* / *key*, 鸡 / 七, [불 / 뿔 / 풀](https://www.korean-linguistics.com/wp-content/uploads/2020/08/0631_AATK_perception-of-three-way-contrast_NaYoung.pdf), *avó* / *avô*, лук / люк, [डाल / ढाल](https://api.pageplace.de/preview/DT0400.9781317306580_A25638504/preview-9781317306580_A25638504.pdf). Tabel penyuaraan bahasa Inggris memasangkan bunyi berdasarkan cirinya. Kata-kata contoh tidak perlu membentuk pasangan minimal. Sejarah pencarian menyimpan hanya simbol asli, sehingga menampilkan simbol tersebut tanpa menyimpulkan bahasa atau menambahkan tanda transkripsi.

Tabel ini mencantumkan **entri pengajaran**. Angka-angka ini mencakup fonem-fonem kontekstual, suara pinjaman, dan kombinasi. Angka-angka ini tidak mengukur jumlah fonem yang kontras. Contoh menggambarkan suara yang dimaksud dalam satu variasi. Daftar realisasi terbatas, geminat, urutan glide, dan peminjaman yang kurang umum adalah selektif. Ruang lingkupnya berupa segmen, ditambah nada kutipan Mandarin. Sandhi, proses bicara terhubung, akentuasi nada, dan intonasi tidak termasuk dalam perbandingan ini.

| Bahasa dan model | Sederhana / Rinci | Analisis dan sumber |
| --- | ---: | --- |
| Bahasa Inggris, Umum Amerika Serikat | 43 / 43 | Model rotik ini membedakan LOT dan THOUGHT. Sesuai [konvensi transkripsi Yale](https://documents.law.yale.edu/sites/default/files/pronunciation_notes_charis_sil_0.pdf), /əɹ/ mewakili [bunyi bertekanan [ɝ] dan bunyi tanpa tekanan [ɚ]](https://nascl.rc.nau.edu/gramle-transcription/). Kedua tampilan melengkapi 41 entri dengan realisasi [ɾ] dan [ʔ] untuk /t/ sesuai konteks. [Ketukan dalam bahasa Inggris Amerika](https://sites.class.unt.edu/~leubank/chapter.two.pdf) · [Hambat glotal pada *button*](https://apling.engl.iastate.edu/wp-content/uploads/sites/221/2019/07/10th-Annual-PSLLT-Proceedings-FINAL.pdf#page=429) |
| Mandarin, Beijing | 53 / 53 | [Analisis lima vokal](https://researchers.westernsydney.edu.au/files/94853159/uws_71052.pdf#page=119) menggunakan /i y u a ə/. Vokal tengah direalisasikan sebagai [ɤ] dalam 鹅. Bunyi [ɚ] pada 儿 menjadi contoh fonetis tanpa bentuk dasar yang ditetapkan. Aproksiman silabis, luncuran, dan final kompleks juga memiliki entri fonetis. Empat kontur kutipan mengikuti [Lee & Zee](https://doi.org/10.1017/S0025100303001208), termasuk kontur menurun [˧˩˧]. Nada netral tergantung pada konteks. [Analisis vokal tengah](https://www.sciencedirect.com/science/article/pii/S0024384117302450) · [Vokal dan nada Mandarin](https://www.phonetik.uni-muenchen.de/studium/skripten/languagedemos/Demos/mandarin.html) |
| Jepang, Tokyo | 37 / 37 | Lima kualitas dengan kontras panjang. /N/ dan /Q/ menyatakan nasal moraik dan mora pertama dari geminat. [ɴ] menggambarkan satu realisasi kemungkinan dari /N/, yang [berbeda bahkan pada akhir uttaran](https://www.cambridge.org/core/journals/journal-of-the-international-phonetic-association/article/production-of-the-utterancefinal-moraic-nasal-in-japanese-a-realtime-mri-study/560B70DE7334F30F54E18D0486785E66). Analisis afrikat mengikuti [Okada](https://doi.org/10.1017/S002510030000445X). [Ito, Kubozono & Mester mengenai geminasi](https://people.ucsc.edu/~ito/papers/2017_ito_kubozono_mester_geminate.pdf) |
| Korea, Seoul modern | 48 / 48 | Tujuh monofthong dengan ㅐ dan ㅔ digabungkan, ditulis secara umum /e/. Sepuluh urutan glid adalah terpisah. Hambatan dan afrikat berbeda dalam deret lenis, teraspirasi, dan ketegangan. Dalam akhir kata beberapa kontras [netralisasi](https://linguistics.berkeley.edu/PhonLab/documents/2015/Kang_dissertation_2015.pdf#page=47). Sumber yang ditampilkan untuk [t̚] dalam 옷 spesifik untuk kata tersebut. [Lee, Kim & Chung, §2](https://www.isca-archive.org/interspeech_2022/lee22k_interspeech.pdf) · [Konsonan Seoul](https://openscholar.uga.edu/record/26936/files/Lee_uga_0077E_16065.pdf) |
| Prancis, Paris | 35 / 35 | Tiga vokal nasal yang berbeda. Tidak ada /œ̃/ atau /ɑ/ terpisah dalam model ini. Final /ŋ/ milik kata pinjaman. [Fougeron & Smith](https://doi.org/10.1017/S0025100300004874) |
| Spanyol, Spanyol Tengah | 46 / 46 | Perbedaan dan urban yeísmo. /θ/ dan /s/ saling berbeda. Kita menggunakan /ʝ/ untuk seri palatal yang digabungkan. Realisasi pendekatan [β̞ ð̞ ɣ̞] di antara vokal menunjukkan realisasi pendekatan dari hambatan. Tap berbeda dengan trill. [Martínez-Celdrán, Fernández-Planas & Carrera-Sabaté](https://doi.org/10.1017/S0025100303001373) |
| Jerman, standar utara | 46 / 46 | Mempertahankan kontras panjang /ɛː/. Panjang ini eksplisit. [ç] dan [χ] merupakan interpretasi kontekstual dari /x/ dalam analisis ini. [ɐ] yang vocalized menggambarkan akhiran -er. Afrikat digambarkan sebagai kombinasi. [Kohler](https://doi.org/10.1017/S0025100300004084) |
| Portugis, wilayah São Paulo, Brasil | 49 / 49 | Tujuh vokal oral yang ditekankan. Untuk vokal napas kita gunakan analisis vokal ditambah koda napas /N/, menggunakan [ɐ̃] untuk vokal sentral. Rhotik kuat memiliki realisasi velar dalam model ini. [tʃ dʒ] muncul sebelum vokal depan tinggi. [Barbosa & Albano](https://doi.org/10.1017/S0025100304001756) |
| Italy, tengah utama | 37 / 37 | Tujuh vokal yang ditekankan, /j w/ yang dipisahkan, dan durasi konsonan yang kontras. [ɾ] di antara vokal menunjukkan /r/. [Rogers & d’Arcangeli](https://doi.org/10.1017/S0025100304001628) |
| Rusia, standar modern | 46 / 46 | Ilustrasi St Petersburg menggunakan analisis enam vokal. Kita menggunakan /ʂ ʐ t͡ɕ ɕː/ untuk deret sibilan, membedakan pasangan palatalisasi, dan menunjukkan reduksi vokal tertentu sebagai realisasi. [Yanushevskaya & Bunčić](https://doi.org/10.1017/S0025100314000395) |
| Arab, Standar Modern | 38 / 38 | Affrikat ج, interdental ظ, uvular خ dan غ. Keempat emfatis tetap mempertahankan ˤ. Vokal panjang berbeda dari vokal pendek. Geminat dan dua diphthong memiliki entri yang utuh. [Aljasser & Vitevitch, tabel 1–2](https://sll.ku.edu/sites/sll/files/images/PDFs/AljasserVitevitch.pdf) · [Thelwall & Sa’adeddin](https://doi.org/10.1017/S0025100300004266) |
| Hindi, standar utara | 58 / 58 | Serangkaian dental dan retroflex, hambatan terjadi dan terdengar dengan suara pernapasan, flap, panjang, dan nasalisasi. /æ/ bersifat marginal dalam kata-kata pinjaman dari bahasa Inggris. [Ohala](https://sail.usc.edu/~lgoldste/General_Phonetics/Final_Project/Hindi.pdf) · [Pandey, tabel 6](https://cse.iitk.ac.in/users/cs671/2015/resources/pandey-14_akshara-to-sound-rules-for-hindi.pdf) · [contoh ejaan bahasa Hindi](https://docs.aws.amazon.com/polly/latest/dg/ph-table-hindi.html) |
| Bahasa Indonesia, standar | 36 / 36 | Enam vokal, tiga diphthong akhir akar, dan variasi variasi seluruh suku yang tertutup. /t̪/ berbeda dari /d/ dalam model ini. [ʔ] menggambarkan koda /k/. Frikatif pinjaman diberi label. [Soderberg & Olson](https://doi.org/10.1017/S0025100308003320) |

## Batas bagan dan rekaman {#chart-and-recording-boundaries}

Chart ini menggunakan dua subset WOFF2 lokal dari [Andika 7.000](https://software.sil.org/downloads/r/andika/Andika-7.000.zip) di bawah [SIL Open Font License](../../../public/licenses/fern-phonetic/OFL.txt). Untuk membangun Fern Phonetic, pasang `fonttools[woff]==4.69.1` di lingkungan Python yang terisolasi dan jalankan `python scripts/subset-ipa-font.py /path/to/Andika-7.000`. Tetapkan huruf dasar dan tanda gabungan dalam wajah yang sama agar browser dapat menggunakan tabel posisi font tersebut.

Setiap simbol memiliki satu target perbandingan. Penulisan /tʃ dʒ/ yang ada melewatkan garis kait opsional. Suara yang tidak memiliki sel dasar yang tepat dikelompokkan berdasarkan kategori di bawah vokal, konsonan pulmonik, atau nada. Diphthong dan vokal rhotik menggunakan baris kategori yang sama untuk semua bahasa. Setiap baris mengandung gabungan dari inventori yang dipilih. Suara seperti /pʰ/, /ɕː/, /t̪ʰ/ dan /ɑ̃/ mempertahankan modifier-nya. Contoh diakritik seperti ẽ tetap menjadi contoh notasi meskipun suatu inventori mengandung urutan tersebut. Slot konsonan yang kosong dianggap tidak ditentukan. Slot yang diwarnai menandakan pernapasan yang dianggap mustahil.

Simbol di bagian atas panel detail adalah judul statis. Pilih simbol di dalam chart untuk memutar rekamannya. Pilih transkripsi pada baris bahasa untuk mendengarkan demonstrasi bahasa tersebut. Memilih suara aktif kembali akan menghentikan pemutaran. Bahasa Mandarin dan Inggris sama-sama memakai simbol ɚ. Bunyi bahasa utama diputar lebih dulu. Pilih [ɚ] di baris Mandarin, lalu [ɚ] setelah /əɹ/ → di baris Inggris. Dengarkan contoh untuk membandingkan 儿 dengan vokal tanpa tekanan pada *father*.

[Katalog suara](../../../public/ipa/full-sounds.json) memetakan simbol-simbol 126 ke file-file 125. Tujuh pola pemetaan tersebut menggunakan sample-sample khusus untuk bahasa Inggris untuk lima bunyi diftong dan dua bunyi vokal yang bersifat rhotic. Sample-sample tersebut hanya digunakan untuk bahasa Inggris saja, dan diberi label yang sesuai. Sisanya, 119 pola pemetaan tersebut menunjukkan bunyi-bunyi IPA. Konsonan dapat disertai vokal pendamping. Rekaman [ʜ] dan [ʢ] menggunakan getar epiglotis. Entri pembelajaran bahasa Inggris terhubung ke 39 contoh rekaman yang berbeda. [Rekaman tambahan](../../../public/ipa/LANGUAGE_SOURCES.json) dicocokkan berdasarkan bahasa, jenis sumber daya, dan contoh atau bunyi yang persis sama. Ketika suatu rekaman ditujukan untuk bahasa tertentu, tabel hanya menggunakan bahasa tersebut untuk bahasa tersebut. Ketika dua rekaman berbeda, rincian menyediakan kontrol pemutaran terpisah. Nama bahasa muncul di baris. Label dan deskripsi tombol yang aksesibel mengidentifikasi rekaman umum dalam IPA dan sampel berbahasa khusus. Rekaman audio yang hilang tetap ditandai di panel. Build hanya mengekstrak jalur untuk peta. Nama rekaman, penulis, tautan lisensi, ID perbaikan, SHA sumber-1, SHA lokal-256 dan perubahan tetap ada di kredit offline. Rekaman yang hilang tidak memiliki fallback pemutaran. Kekuatan integritas file dan pemutaran browser tidak menjamin akent atau akurasi setiap rekaman secara telinga.

## Audio dan penggunaan luring {#audio-and-offline-use}

Kedua katalog peta kecil ini diunduh secara pra-kepemilikan oleh aplikasi. Setelah service worker mengambil kendali, peta dapat dibuka tanpa koneksi atau paket audio IPA yang terinstal. Instal paket sumber IPA untuk memutar semua audio yang didistribusikan secara offline. Permintaan katalog yang gagal diulang saat browser kembali terhubung. Pengulangan secara manual menghindari entri cache HTTP yang kadaluwarsa. Mengganti bahasa menghentikan pemutaran dan menghapus sumber audio lama. Panel detail tetap berada di bagian bawah saat dipindahkan.

Contoh-tayang berjalan dengan kecepatan yang direkam. Mereka mencakup pembacaan kata-kata individu dan bagian dari frasa. Sebuah klip dapat mengisolasi bentuk dasar, suku kata, atau urutan. Misalnya, kata kerja bahasa Arab "ʿallemā" berasal dari "fālāmih", dengan konjungsi dan kata benda objek dihilangkan. Kata “خُبْز” dibaca dari kata “الخبز” dalam set tes [Arabic FLEURS](https://huggingface.co/datasets/google/fleurs/blob/70bb2e84b976b7e960aa89f1c648e09c59f894dd/data/ar_eg/test.tsv). Dalam bahasa Korea, kata “세 · 새” merupakan dua kata yang memiliki arti yang berbeda. Kedua kata tersebut digunakan secara berurutan dalam teks tersebut.

Beberapa demonstrasi suara mencakup vokal pembawa, bagian dari vokal tetangga, atau penutup konsonan panjang. Katalog ini mencakup 114 demonstrasi yang diperpanjang. Beberapa menggunakan [Praat overlap-add](https://www.fon.hum.uva.nl/praat/manual/Sound__Lengthen__overlap-add____.html) dengan lapisan [duration tier](https://www.fon.hum.uva.nl/praat/manual/DurationTier.html). Yang lain menggunakan kontur nada asli untuk menginterpolasikan antara siklus yang berdekatan dalam interval yang terdengar. Setiap kredit memberikan metode dan faktor durasi maksimum di wilayah yang dipilih. Gunakan contoh untuk menilai ketepatan waktu yang alami.

Mandarin [uə] dan [iu] memisahkan glid dan vokal sebelum akhir nasal dalam 婚 dan 胸. Kedua kata menggunakan rekaman sumber yang sama sebagai contohnya. Ekskripsi yang diperpanjang menggunakan interpolasi dan filtrasi berdasarkan nada (pitch-synchronous interpolation and filtering) pada 175 Hz dan 4.8 kHz untuk mengurangi rumbun dan desiran. Pengaturan ini bersifat khusus untuk dua ekstrak berbunyi. Pemfilteran aspirasi dan frikasi dengan cara yang sama akan menghilangkan petunjuk yang berguna.

Enam peragaan menggunakan salinan rekaman yang diperlambat, yakni 蛙 [ua] dalam bahasa Mandarin, いい /iː/ dalam bahasa Jepang, 왜 [we], 예 [je], dan 와 [wa] dalam bahasa Korea, serta hoy [oi̯] dalam bahasa Spanyol. Hanya 위 dalam bahasa Korea yang memakai `demonstrates` untuk berbagi rekaman contoh utuh dengan [wi].

Pemrosesan dapat mencakup filter tinggi dan rendah, pengurangan noise spektral adaptif, penurunan amplitudo pada celah tenang, dan perlahan penurunan pada ujung awal dan akhir. Catatan pemrosesan mengidentifikasi interval sumber untuk ekstrak, perlahan, margin peningkatan dan margin pemutaran. [Browser regression](../../../tests/browser/ipa-languages.spec.ts) mengukur durasi yang terdengar dengan menghitung frame 10 ms yang berada dalam rentang 19 dB dari frame paling keras pada setiap klip. Pengukuran ini mengabaikan padding yang diam. Ini juga memeriksa interval yang tenang antara demonstrasi konsonan yang diulang dan mengukur frekuensi rendah serta tinggi yang tersisa dalam demonstrasi [uə] dan [iu]. Pemeriksaan ini melengkapi uji pendengaran.

Contoh nada Mandarin dibagi menjadi potongan dari [empat nada Wolfdog pada *ma*](https://commons.wikimedia.org/wiki/File:FourMandarinTones.ogg). Untuk setiap nada, baik kontur maupun contoh yang sesuai memutar klip yang sama dalam kedua tampilan. Tone ketiga menggunakan speaker yang sama dengan ketiga tone sebelumnya. Meskipun begitu, paket tersebut juga berisi rekaman terpisah dari suara “马”. Setiap potongan rekaman berlangsung dalam keadaan sunyi. Rekaman asli yang digunakan dalam proyek ini disimpan di [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Potongan-potongan rekaman tersebut tetap mematuhi hak cipta yang berlaku.

Versi yang didokumentasikan menggambarkan model-model pengajaran. Lokasi pembicara dan metadata dialek bervariasi per file. Sumber dan pemeriksaan akustik tidak dapat secara independen mengesahkan suatu aksen lokal atau realisasi kontekstual untuk setiap kata. Keluarkan rekaman yang bertentangan, ambigu, atau tidak diberikan izin dari katalog.

### Bunyi yang memiliki rekaman {#recording-coverage}

Audio untuk **572 entri pembelajaran** mencakup **542 kombinasi bahasa dan contoh yang berbeda**. Entri tersebut mencakup 223 simbol IPA. Setiap bahasa dihitung secara terpisah. Contoh yang digunakan di beberapa entri hanya dihitung sekali per bahasa. Semua 113 simbol interaktif dalam tabel acuan juga memiliki contoh bunyi. Contoh notasi tetap berupa panduan visual.

Katalog bahasa ini mengandung 500 rekaman contoh dan 172 demonstrasi, termasuk empat klip nada. Dengan 125 rekaman dasar dan 39 contoh peta bahasa Inggris, jumlah total MP3 yang terlibat adalah 836. Paket offline juga menyimpan semua file bahasa Inggris asli 39 untuk aktivitas mendengarkan yang disimpan, sehingga totalnya menjadi 875 MP3. Field `playback` dalam tautan [Kredit Bahasa Inggris](../../../public/ipa/SOURCES.json) mengarah ke salinan chart yang telah diproses.

| Bahasa | Contoh yang direkam / contoh yang berbeda | Demonstrasi / entri |
| --- | ---: | ---: |
| Bahasa | 41 / 41 | 43 / 43 |
| Mandarin | 53 / 53 | 53 / 53 |
| Bahasa Jepang | 37 / 37 | 37 / 37 |
| Korea | 44 / 44 | 48 / 48 |
| Prancis | 34 / 34 | 35 / 35 |
| Spanyol | 41 / 41 | 46 / 46 |
| Jerman | 44 / 44 | 46 / 46 |
| Portugis | 46 / 46 | 49 / 49 |
| Italya | 35 / 35 | 37 / 37 |
| Rusia | 43 / 43 | 46 / 46 |
| Arab | 36 / 36 | 38 / 38 |
| Hindi | 53 / 53 | 58 / 58 |
| Indonesia | 35 / 35 | 36 / 36 |

Contoh peta suara ke kata dalam catatan rekaman mencakup hal-hal berikut.

| Bahasa | Suara | Contoh yang direkam |
| --- | --- | --- |
| Italya | /ɲ/ | [gnomi](https://en.wiktionary.org/wiki/gnomi), bentuk jamak *gnomo* |
| Hindi | /ʈ/ | [टोप](https://en.wiktionary.org/wiki/टोप) |
| Hindi | /ɖʱ/ | [ढाल](https://en.wiktionary.org/wiki/ढाल), dikombinasikan dengan डाल dari pembicara yang sama |
| Hindi | [kː] | [मक्का](https://en.wiktionary.org/wiki/मक्का) |
| Indonesia | /oj/ | [aboi](https://en.wiktionary.org/wiki/aboi) |

## Data dan atribusi {#data-and-attribution}

Untuk menelusuri sebuah klip, buka [Tentang](https://lingfern.com/settings/about). Perluas **IPA chart demonstrations** untuk peta referensi, **English IPA word list** untuk contoh kata bahasa Inggris, atau **Additional IPA recordings** untuk inventori lainnya. Setiap entri menghubungkan ke sumbernya dan mencantumkan penulis, istilah, serta perubahan.

- [Klasifikasi](../../../src/app/fullIpa.ts) · [Inventaris dan rekaman](../../../tests/reference.test.ts) · [Perbandingan bahasa](../../../tests/browser/ipa-languages.spec.ts) · [Pemutaran dan tata letak](../../../tests/browser/ipa-tables.spec.ts)
- Chart dari International Phonetic Association (2026) menyediakan klasifikasi yang disesuaikan di bawah [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Rekaman dan kode aplikasi tetap menggunakan istilah masing-masing. Chart resmi dan ketentuan penggunaan ulangnya tersedia dari [International Phonetic Association](https://www.internationalphoneticassociation.org/content/ipa-chart).
- Kredit per-file, perbaikan sumber, hash, dan lisensi terdapat di [kredit rekaman fonem](../../../public/ipa/PHONEME_SOURCES.json) dan [kredit contoh](../../../public/ipa/SOURCES.json). Rekaman berasal dari Wikimedia Commons, termasuk materi yang dikreditkan kepada Dvortygirl. Diagram interaktif IPA merupakan referensi eksternal dengan istilah audio yang terpisah.
- [Kredit rekaman bahasa](../../../public/ipa/LANGUAGE_SOURCES.json) mencakup sumber, pembicara atau proyek, lisensi, hash asli, hash lokal, dan pemrosesan untuk setiap klip. Di mana relevan, mereka juga menyebutkan anggota arsip, batas ekskripsi, dan kredit untuk sumber kedua. Hash sumber berlaku untuk file audio asli di dalam arsip. Build hanya menyediakan audio lokal.
- Daftar kata dan demonstrasi mencakup [Wikimedia Commons dan Lingua Libre](https://commons.wikimedia.org/wiki/Help:Lingua_Libre/Download_datasets), [Shtooka dan kumpulan lainnya dari SWAC](https://fsi-languages.yojik.eu/audiocollections/audiocollections.html) serta [Tofugu dan WaniKani](https://github.com/tofugu/japanese-vocabulary-pronunciation-audio).
- Bacaan lainnya berasal dari [MLCommons Multilingual Spoken Words Corpus](https://mlcommons.org/datasets/multilingual-spoken-words/), [Google FLEURS](https://huggingface.co/datasets/google/fleurs), [Multilingual LibriSpeech](https://www.openslr.org/94/) dan [Digital Green](https://huggingface.co/datasets/DigiGreen/Agri_STT_Benchmarking_Dataset). Mashael Muhanna membaca [لِنَعُدَّ الحَيَوَانَاتِ](https://storybookscanada.ca/stories/ar/0327/) dan [صغير الحمار](https://storybookscanada.ca/stories/ar/0201/) untuk Storybooks Canada.
- [ipachart.com](https://www.ipachart.com/) adalah referensi layout. [Cambridge](https://dictionary.cambridge.org/us/help/phonetics) dan [Oxford](https://www.oxfordlearnersdictionaries.com/about/english/pronunciation_english) memberikan keputusan terkait penulisan dan transkripsi bahasa Inggris.

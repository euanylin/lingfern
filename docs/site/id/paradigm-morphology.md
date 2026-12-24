---
title: "Analisis bentuk kata dengan paradigma infleksi"
description: "Temukan tabel infleksi bahasa Jerman, Rusia, Polandia, Hungaria, dan Finlandia serta batas identifikasi pangkal dari bentuk berinfleksi."
---

Kamus adaptasi dalam `content/morphology-{de,ru,pl,hu,fi}.json`, hitungan karakter dalam `content/morphology-paradigm-profiles.json` dan entri pengujian dari sumber dibagikan dengan lisensi [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). [Teks lengkap](../../../public/ipa/CC-BY-SA-3.0.txt) tersedia secara luring. Hargai proyek dan kontributor di bawah ini serta kontributor Lingfern, identifikasi modifikasi dan pertahankan ketentuan share-alike pada adaptasi data ini.

## Sumber {#sources}

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). Lingfern memakai [rilis data ini](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a) untuk derivasi bahasa Jerman, Rusia, Polandia, Hongaria dan Finlandia serta infleksi bahasa Rusia, Hongaria dan Finlandia. Berikan atribusi kepada penyunting Wiktionary yang menyumbang data.
- Khuyagbaatar Batsuren · [tim tugas bersama SIGMORPHON 2022](https://aclanthology.org/2022.sigmorphon-1.11/). [Data latihan tingkat kata bahasa Rusia dan Hongaria](https://github.com/sigmorphon/2022SegmentationST/tree/ac161e1107e423577e922b05f8c43c6ebad6722a/data) menyediakan bukti segmentasi dan pasangan kata majemuk yang tepat. Hanya perintah perbandingan opsional yang menggunakan label pengembangan dan pengujian.
- Proyek [UniMorph](https://unimorph.github.io/) dan kontributor-kontributornya. [Jerman](https://github.com/unimorph/deu/tree/d226d2112d3490d8f04ece10d4538123d4297a39) dan [Hungarian](https://github.com/unimorph/hun/tree/20d5e04211bbab3dd689c99637356a8eab7c5fd7) mengakui sumber daya Wiktionary bahasa Inggris. Konversi bahasa Hungaria oleh Christo Kirov, Ryan Cotterell, dan Khuyagbaatar Batsuren, validasi oleh Judit Ács dan Gábor Bella. Rilis [Rusia](https://github.com/unimorph/rus/tree/50dcabfd0a04bd4d187ffb0d5cdd54af94863dec) dan [Finnish](https://github.com/unimorph/fin/tree/fe0a2707244ed2ce2fe5d92a4a57c92271b32e1f) mengakui kontributor Wikipedia.
- [UniMorph Polish](https://github.com/unimorph/pol/tree/021f30fde6529be8433ec2f0e41b062f1c694c4c) · `pol.xz` · [Słownik gramatyczny języka polskiego (SGJP)](https://sgjp.pl/). Penulis · Marcin Woliński, Zygmunt Saloni, Robert Wołosz, Włodzimierz Gruszczyński, Danuta Skowrońska & Zbigniew Bronk. Konversi ke UniMorph · Witold Kieraś. Saloni et al., *Słownik gramatyczny języka polskiego*, edisi ketiga (2015). Woliński & Kieraś, *The On-Line Version of Grammatical Dictionary of Polish* (LREC 2016). Berkas Wikikamus terpisah `pol` hanya untuk perbandingan.
- Pengelolaan ini mengadaptasi [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs). Notifikasi asli [MIT](../../../public/licenses/english-morphology/Crosstem-MIT.txt) terlampir dalam implementasi ini.

## Perubahan dan batasan {#modifications-and-limits}

Lingfern mengnormalisasi ejaan ke bentuk NFC dan mempertahankan kata-kata tunggal, turunan yang diinput, bundel fitur, serta perubahan khusus untuk lemma yang terbukti. Sistem ini menghilangkan duplikasi baris, mengabaikan paradigma multi-kata dan negatif yang tidak didukung, mengelompokkan perubahan yang sama, dan mengkomprimikan setiap kamus secara terpisah. Jumlah karakter menentukan urutan pencarian yang mungkin dari kata-kata dengan huruf Latin. Mereka tidak menetapkan derivasi. Tebakan terhadap kata majemuk, ekstensi yang produktif, dan pembacaan yang bersaing ditandai sebagai tidak pasti.

- Pencarian bahasa Jerman mengabaikan kas. Komplier memulihkan partikel yang dapat dipisahkan dari bukti infiniv, menghilangkan komponen yang terputus, dan menambahkan bentuk datif modern yang tidak ditandai bersama bentuk-bentuk yang bertahan di -e. Analisis membedakan elemen penghubung dari suku kas dan menangani penanda partisipatif yang terputus.
- Pencarian bahasa Rusia mengakui tanda ё yang hilang sebagai fallback. Komplier memperbarui tanda keras akhir, mengisi celah antar sumber, dan menyaring label tenses yang terputus yang menggantikan bentuk partisipatif. Postfiks reflektif dapat mengikuti bentuk hingga yang tercatat secara terpisah. Kata benda terhubung tetap mempertahankan bentuk lengkapnya dan bentuk permukaan di sekitar о atau е. Bentuk-bentuk pengganti yang telah diperiksa disebutkan secara terpisah.
- Tagihan untuk bentuk kedua pribadi dalam -sz dan -cie diatur sesuai dengan singular dan plural. Bentuk-bentuk sintetik non-akhir dari kata kerja perfektif menerima tata bahasa masa depan. Partisipasi afirmatif dan kata benda kata kerja mempertahankan penurunan mereka. Kompiler juga menghilangkan partisipasi aktif negatif dengan label NEG akhir yang hilang.
- Hungarian menggunakan bentuk kepemilikan yang tercatat dengan penanda kasus luar, termasuk suku kata yang diserap. Finlandia memungkinkan kasus sebelum kepemilikan dan urutan klinket terikat. Komplier menyaring contoh yang menyebutkan kata yang dimiliki atau terkasus sebagai lemma baru. Meningkatkan kelas infleksi yang dipilih untuk käsi, vuosi, kieli, päivä, dan sade. Kata benda agen dalam bahasa Finlandia menggunakan kelas terpisah untuk -aja/-äjä dan -ija/-ijä.
- `scripts/morphology-supplements.mjs` daftar paradigma tambahan, koreksi berdasarkan jenis dan hubungan yang diberikan prioritas lebih rendah. Analisis ini menggambarkan pembacaan terpilih dari kata-kata yang terisolasi. Makna-makna yang terkait secara lexical, dialek, nama, komposisi yang tidak biasa, dan bentuk-bentuk yang sangat produktif dapat memerlukan analisis secara manual.

## Mengulangi proses build {#reproduction}

Gunakan versi Node dan dependensi proyek, serta perintah `xz`. Simpan byte asli di bawah nama file dasar di `scripts/morphology-paradigms-sources.json`. Daftar ini mencantumkan URL yang tidak dapat diubah dan nilai SHA-256. Input pembangunan 16 adalah lima tabel derivasi MorphyNet, tiga tabel infleksinya (tetapkan ZIP Rusia secara utuh), dua file pelatihan SIGMORPHON, dan UniMorph `deu`, `rus`, `pol.xz`, `hun`, `fin.1`, dan `fin.2`. Jangan membuka atau mengubah nama dua input yang dikompres.

```sh
node --max-old-space-size=4500 scripts/morphology-paradigms.mjs /path/to/files --check
node scripts/morphology-paradigms-benchmark.mjs --check
node scripts/morphology-paradigms-benchmark.mjs --review --check
node scripts/morphology-paradigms-benchmark.mjs --evaluation
node scripts/morphology-paradigms-benchmark.mjs --index
node scripts/morphology-paradigms-benchmark.mjs --projections
node scripts/morphology-paradigms-benchmark.mjs ru /path/to/files/rus.word.test.gold.tsv
node scripts/morphology-paradigms-benchmark.mjs hu /path/to/files/hun.word.test.gold.tsv
node scripts/morphology-paradigms-benchmark.mjs de /path/to/files/deu.inflectional.v1.tsv
node scripts/morphology-paradigms-benchmark.mjs pl /path/to/files/pol
```

Hilangkan `--check` pada kompiler untuk me-regenerate semua kamus dan profil pencarian. Pembangunan biasa dan analisis runtime tidak perlu akses ke repositori ini.

Regresi, review, dan sampel sumber tanpa penyaringan menggunakan kamus terannotasi yang terpisah dalam setiap bahasa. Kumpulan review memeriksa contoh sumber setelah penyaringan terhadap kasus-kasus yang bersaing dan komponen-komponen tanpa penanda. Kumpulan tanpa penyaringan mempertahankan konflik-konflik ini untuk diagnosis. Pembandingan SIGMORPHON opsional mengukur urutan daun, yang tidak dapat menentukan hubungan internal, kategori, atau akurasi infleksional. File MorphyNet Jerman dan UniMorph Polandia secara terpisah mengukur ketepatan kamus kata benda berdasarkan lemma, penulisan, kasus, dan jumlah. Sumber upstream saling tumpang tindih.

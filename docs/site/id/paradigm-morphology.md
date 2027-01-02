---
title: "Analisis bentuk kata dengan paradigma infleksi"
description: "Temukan tabel infleksi bahasa Jerman, Rusia, Polandia, Hungaria, dan Finlandia serta batas identifikasi pangkal dari bentuk berinfleksi."
---

Lingfern mendistribusikan kamus yang diadaptasi dalam `content/morphology-{de,ru,pl,hu,fi}.json`, jumlah kemunculan tiap karakter dalam `content/morphology-paradigm-profiles.json`, dan entri uji dari sumber asli dengan lisensi [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). [Teks lengkap lisensi](../../../public/ipa/CC-BY-SA-3.0.txt) tersedia secara luring. Cantumkan proyek dan kontributor di bawah ini serta kontributor Lingfern beserta perubahan yang Anda buat. Pertahankan ketentuan BerbagiSerupa yang berlaku untuk adaptasi data ini.

## Sumber {#sources}

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). Lingfern menggunakan [berkas ini](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a) untuk derivasi bahasa Jerman, Rusia, Polandia, Hungaria, dan Finlandia serta infleksi bahasa Rusia, Hungaria, dan Finlandia. Cantumkan kredit untuk penyunting Wiktionary yang berkontribusi.
- Khuyagbaatar Batsuren · [tim tugas bersama SIGMORPHON 2022](https://aclanthology.org/2022.sigmorphon-1.11/). [Data latihan tingkat kata bahasa Rusia dan Hongaria](https://github.com/sigmorphon/2022SegmentationST/tree/ac161e1107e423577e922b05f8c43c6ebad6722a/data) menyediakan bukti segmentasi dan pasangan kata majemuk yang tepat. Hanya perintah perbandingan opsional yang menggunakan label pengembangan dan pengujian.
- Proyek [UniMorph](https://unimorph.github.io/) dan kontributor-kontributornya. [Jerman](https://github.com/unimorph/deu/tree/d226d2112d3490d8f04ece10d4538123d4297a39) dan [Hungaria](https://github.com/unimorph/hun/tree/20d5e04211bbab3dd689c99637356a8eab7c5fd7) mengakui sumber daya Wiktionary bahasa Inggris. Konversi bahasa Hungaria oleh Christo Kirov, Ryan Cotterell, dan Khuyagbaatar Batsuren, validasi oleh Judit Ács dan Gábor Bella. Rilis [Rusia](https://github.com/unimorph/rus/tree/50dcabfd0a04bd4d187ffb0d5cdd54af94863dec) dan [Finlandia](https://github.com/unimorph/fin/tree/fe0a2707244ed2ce2fe5d92a4a57c92271b32e1f) mengakui kontributor Wikipedia.
- [UniMorph Polish](https://github.com/unimorph/pol/tree/021f30fde6529be8433ec2f0e41b062f1c694c4c) · `pol.xz` · [Słownik gramatyczny języka polskiego (SGJP)](https://sgjp.pl/). Penulis · Marcin Woliński, Zygmunt Saloni, Robert Wołosz, Włodzimierz Gruszczyński, Danuta Skowrońska & Zbigniew Bronk. Konversi ke UniMorph · Witold Kieraś. Saloni et al., *Słownik gramatyczny języka polskiego*, edisi ketiga (2015). Woliński & Kieraś, *The On-Line Version of Grammatical Dictionary of Polish* (LREC 2016). Berkas Wikikamus terpisah `pol` hanya untuk perbandingan.
- Pengelolaan ini mengadaptasi [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs). Notifikasi asli [MIT](../../../public/licenses/english-morphology/Crosstem-MIT.txt) terlampir dalam implementasi ini.

## Perubahan dan batasan {#modifications-and-limits}

Lingfern menormalkan ejaan ke NFC dan menyimpan kata tunggal, derivasi menurut jenis, kumpulan ciri, serta perubahan yang didukung contoh untuk setiap lema. Kompilator membuang baris duplikat dan paradigma multikata atau negatif yang tidak didukung, mengelompokkan perubahan identik, lalu memampatkan tiap kamus secara terpisah. Frekuensi karakter hanya menentukan urutan pencarian untuk aksara Latin. Dugaan kata majemuk, perluasan produktif, dan tafsiran yang bersaing ditandai sebagai belum pasti.

- Pencarian bahasa Jerman mengabaikan perbedaan huruf besar dan kecil. Kompilator memulihkan partikel yang dapat dipisahkan berdasarkan bentuk infinitif, membuang kata majemuk yang terpotong, serta menambahkan bentuk datif modern tanpa penanda di samping bentuk berakhiran -e yang masih dipakai. Penganalisis membedakan unsur penghubung dari sufiks kasus dan mengenali penanda partisip yang terpisah.
- Pencarian bahasa Rusia menerima е sebagai pengganti ё jika dua titiknya hilang. Kompilator menyesuaikan tanda keras di akhir kata dengan ejaan modern, melengkapi data antarsumber, dan membuang label kala terpotong yang menduplikasi partisip lampau. Postfiks refleksif dapat mengikuti bentuk verba finit yang tercatat tersendiri. Nomina dalam kata majemuk mempertahankan bentuk lengkap dan pangkal di kedua sisi о atau е. Bentuk supletif yang telah diperiksa dicatat terpisah.
- Dalam bahasa Polandia, bentuk orang kedua berakhiran -sz diberi label tunggal dan -cie jamak. Bentuk sintetis nonlampau verba perfektif diberi label kala mendatang. Partisip afirmatif dan nomina verbal mempertahankan deklinasi. Partisip aktif negatif tanpa label NEG di akhir dikeluarkan.
- Bahasa Hungaria memakai bentuk posesif yang tercatat dengan penanda kasus di bagian luar, termasuk sufiks yang mengalami asimilasi. Dalam bahasa Finlandia, penanda kasus dapat mendahului penanda posesif dan panjang rangkaian klitik dibatasi. Kompilator membuang contoh yang mencatat bentuk posesif atau hasil deklinasi sebagai lema baru. Kelas infleksi tertentu juga berlaku untuk käsi, vuosi, kieli, päivä, dan sade. Nomina pelaku bahasa Finlandia berakhiran -aja/-äjä dan -ija/-ijä dikelompokkan secara terpisah.
- `scripts/morphology-supplements.mjs` memuat paradigma tambahan, koreksi menurut jenis, dan hubungan dengan prioritas lebih rendah. Analisis mencakup beberapa tafsiran kata tanpa konteks. Makna yang telah terleksikalisasi, dialek, nama, kata majemuk langka, dan bentuk yang sangat produktif mungkin memerlukan analisis manual.

Dalam bahasa Jerman, -en dapat menjadi sufiks derivasi jika kedua nomina dan hubungan derivasinya tercatat. Penanda partisip ge- tidak ditambahkan setelah prefiks tak terpisahkan. Pada adjektiva berakhiran -er atau -em, nomina berhuruf awal kapital yang langsung mengikutinya dapat membantu menentukan bentuk yang sesuai. Editor menampilkan hingga enam penafsiran menurut urutan prioritas. Jika satu penafsiran memiliki beberapa kemungkinan struktur kata, hingga dua pohon tambahan dapat muncul di akhir daftar.

Dalam bahasa Hungaria, batas yang ditandai dengan + membantu mengenali perubahan pangkal dan derivasi dengan -ik yang tercatat. Jika nomina memiliki paradigma sendiri dan unsur pendeknya berganti pangkal dalam bentuk jamak, kata utuh dapat muncul lebih dahulu. Analisis kata majemuk tetap tersedia. Jika ada pula derivasi dari inti verbal, pohon lengkap kata majemuk mendahului analisis berlabel MorphyNet. Keduanya mempertahankan unsur pewatas.

## Mengulangi proses build {#reproduction}

Gunakan lingkungan Node.js dan dependensi proyek serta perintah `xz`. Nama berkas, URL sumber, dan nilai SHA-256 tercantum di `scripts/morphology-paradigms-sources.json`. Kompiler membaca 16 berkas. MorphyNet menyediakan lima tabel derivasi serta tiga tabel infleksi untuk bahasa Rusia, Hungaria, dan Finlandia. Tambahkan dua berkas pelatihan SIGMORPHON dan enam berkas UniMorph (`deu`, `rus`, `pol.xz`, `hun`, `fin.1`, `fin.2`). Pertahankan nama dan format arsip ZIP bahasa Rusia dan XZ bahasa Polandia.

```sh
node --max-old-space-size=4500 scripts/morphology-paradigms.mjs /path/to/files --check
node scripts/morphology-paradigms-benchmark.mjs --check
node scripts/morphology-paradigms-benchmark.mjs --review --check
node scripts/morphology-paradigms-benchmark.mjs --evaluation --check
node scripts/morphology-paradigms-benchmark.mjs --index
node scripts/morphology-paradigms-benchmark.mjs --projections
node scripts/morphology-paradigms-benchmark.mjs ru /path/to/files/rus.word.test.gold.tsv
node scripts/morphology-paradigms-benchmark.mjs hu /path/to/files/hun.word.test.gold.tsv
node scripts/morphology-paradigms-benchmark.mjs de /path/to/files/deu.inflectional.v1.tsv
node scripts/morphology-paradigms-benchmark.mjs pl /path/to/files/pol
```

Hilangkan `--check` untuk membuat ulang kamus dan profil pencarian. Proses build biasa dan analisis lokal tidak memerlukan akses ke repositori sumber.

Dengan `--check`, setiap kelompok uji dalam setiap bahasa memiliki ambang yang sama. Analisis pertama harus cocok pada sedikitnya 170 dari 200 kasus. Paling banyak 3 dari 100 kata kontrol boleh terpecah secara keliru.

Dalam setiap bahasa, kosakata beranotasi untuk regresi, peninjauan, dan diagnosis tidak bertumpang tindih. Sampel tinjauan mengecualikan bentuk dengan kasus gramatikal ambigu dan kata majemuk tanpa penanda batas. Sampel mentah mempertahankannya untuk diagnosis. Perbandingan SIGMORPHON hanya memeriksa urutan simpul daun, tanpa menguji struktur internal, kelas kata, atau infleksi. Berkas MorphyNet bahasa Jerman dan UniMorph bahasa Polandia mengukur kesamaan entri nomina berdasarkan lema, ejaan, kasus, dan jumlah gramatikal. Sumber aslinya bertumpang tindih.

---
title: "Morfologi bahasa Italia, Spanyol, dan Portugis"
description: "Bandingkan data derivasi dan infleksi dalam ketiga bahasa serta penanganan perubahan ejaan, bentuk tak beraturan, dan klitik."
---

Lingfern mendistribusikan kamus adaptasi `content/morphology-{it,es,pt}.json` dan hitungan karakter dalam `content/morphology-profiles.json` dengan lisensi [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). [Teks lengkapnya](../../../public/ipa/CC-BY-SA-3.0.txt) tersedia secara luring. Hargai proyek sumber, kontributor mereka, kontributor Wiktionary dan Wikipedia, serta kontributor Lingfern, identifikasi perubahan, dan pertahankan ketentuan share-alike yang relevan untuk data yang disesuaikan.

## Sumber dan perubahan {#sources-and-changes}

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). File derivasi dan infleksi versi 1 untuk [Italia](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/ita), [Spanyol](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/spa) dan [Portugis](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/por) menyediakan pasangan induk, kategori, afiks dan bentuk infleksi yang diambil dari Wiktionary. [Lisensi sumber](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license).
- [UniMorph](https://unimorph.github.io/) kontributor. Lingfern mengisi sel-sel kata kerja yang hilang dari paradigma untuk [Italia](https://github.com/unimorph/ita/blob/fa2cc6ce173643e748bd8f4162709365bdc98805/README.md), [Spanyol](https://github.com/unimorph/spa/blob/b9655efb0e5ce0f99809badaa7f4e93017ab8430/README.md) dan [Portugis](https://github.com/unimorph/por/blob/fc2778e08e2da476d9d2f27f15f218b1cbb25ad5/README.md). Setiap rilis yang terhubung mencantumkan penghargaan dan ketentuan CC BY-SA 3.0.
- Khuyagbaatar Batsuren · [tim tugas bersama SIGMORPHON 2022](https://aclanthology.org/2022.sigmorphon-1.11/). Data latih tingkat kata untuk bahasa [Italia](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/ita.word.train.tsv) dan [Spanyol](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/spa.word.train.tsv) memberikan bukti tentang kata utuh dan batas morfem, termasuk calon kata majemuk Italia. [Lisensi dan atribusi sumber](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). Bahasa Portugis tidak menggunakan data SIGMORPHON.
- Pencarian orang tua berurutan secara lebar yang berbagi menyesuaikan [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) oleh Avinash Bhojanapalli. Notifikasi [MIT](../../../public/licenses/english-morphology/Crosstem-MIT.txt) menyertai implementasinya.

Lingfern memnormalisasi Unicode, memetakan bundle fitur, menyaring kategori yang saling bertentangan dan pasangan yang tidak transparan, menambahkan alternatif penulisan dan bentuk tidak teratur yang dipilih, serta mengompilasi ulang penulisan yang dapat dibalik, dikelompokkan berdasarkan lemma. Menghasilkan jumlah trigram karakter yang dikuantisasi dari kamus-kamus ini untuk mengatur pencarian lokal. Bacaan yang diinferensikan atau saling bersaing mungkin perlu dikoreksi. Urutan bacaan merupakan pendekatan heuristik.

Referensi sintaks berikut mengacu pada aturan individu. Tidak ada tabel atau rekaman tambahan yang terikat.

- Partisipasi bahasa Italia mengikuti [deskripsi Treccani mengenai kesesuaian](https://www.treccani.it/enciclopedia/participio_%28La-grammatica-italiana%29/). Bentuk bantuan dan pronoun gabungan mengikuti [Zanichelli](https://staticmy.zanichelli.it/catalogo/assets/a03.9788808128300.pdf#page=24), [Collins](https://www.collinsdictionary.com/it/coniugazione/italiano/avere) dan [Treccani](https://www.treccani.it/enciclopedia/pronomi-personali_%28La-grammatica-italiana%29/).
- Tanda tekanan dalam bahasa Spanyol mengikuti pedoman ejaan yang ditetapkan oleh [RAE](https://www.rae.es/diccionario-estudiante/docs/ortografia.pdf#page=16).
- Bentuk tidak teratur bahasa Portugis diperbandingkan dengan [Infopédia untuk morrer](https://www.infopedia.pt/dicionarios/verbos-portugueses/morrer) dan Priberam untuk [repor](https://dicionario.priberam.org/conjugar/reposto) dan [eleger](https://www.dicionario.priberam.org/conjugar/eleger).
- Eja dan enclitik Portugis didasarkan pada diskusi Ciberdúvidas mengenai [akhir kata -ámos](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-norma-e-as-terminacoes--amos-e--amos/27730), [pembentukan pronomina](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/pronomes-pessoais/6149) dan [bentuk -lo dan -no](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-origem-de--lo-e--no-pronome-pessoal--o/34400).

## Mengulangi proses build {#reproduction}

Gunakan URL yang di-pin dan nilai SHA-256 di `scripts/morphology-romance-sources.json`. Letakkan dua belas input build di bawah nama manifestnya dalam satu direktori lokal. Sertakan kedua bagian infleksi bahasa Spanyol, file Portugis bernama `pt.inflectional.v1.tsv` dan file UniMorph tanpa ekstensi `ita`, `spa`, dan `por`. Empat file pengembangan dan pengujian ini opsional dan tidak termasuk dalam kompilasi.

Dari akar repositori dengan Node 24, jalankan perintah berikut. Hilangkan `--check` dari perintah kompilator untuk me-regenerasi indeks. Validasi membaca data publik dan kasus regresi sintetik secara lokal.

```sh
node scripts/morphology-romance.mjs /path/to/files --check
node scripts/morphology-romance-benchmark.mjs --check
node scripts/morphology-romance-benchmark.mjs --evaluation --check
node scripts/morphology-romance-benchmark.mjs --index
node scripts/morphology-romance-benchmark.mjs it /path/to/files/ita.word.test.gold.tsv
node scripts/morphology-romance-benchmark.mjs es /path/to/files/spa.word.test.gold.tsv
```

Pemeriksaan SIGMORPHON opsional mengukur urutan daun secara eksak untuk alfabet huruf kecil yang didukung. Data sumber memiliki perpotongan dengan kamus-kamus lain. Perbandingan ini tidak dapat memverifikasi urutan induk, kategori, atau fitur gramatikal.

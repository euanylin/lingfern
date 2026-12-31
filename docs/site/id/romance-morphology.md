---
title: "Morfologi bahasa Italia, Spanyol, dan Portugis"
description: "Bandingkan data derivasi dan infleksi dalam ketiga bahasa serta penanganan perubahan ejaan, bentuk tak beraturan, dan klitik."
---

Lingfern mendistribusikan kamus yang diadaptasi dalam `content/morphology-{it,es,pt}.json` dan jumlah kemunculan tiap karakter dalam `content/morphology-profiles.json` dengan lisensi [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). [Teks lengkap lisensi](../../../public/ipa/CC-BY-SA-3.0.txt) tersedia secara luring. Cantumkan proyek sumber, kontributornya, serta kontributor Wiktionary, Wikipedia, dan Lingfern beserta perubahan yang Anda buat. Pertahankan ketentuan BerbagiSerupa yang berlaku untuk adaptasi data ini.

## Sumber dan perubahan {#sources-and-changes}

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). Berkas derivasi dan infleksi untuk [bahasa Italia](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/ita), [Spanyol](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/spa), dan [Portugis](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/por) menyediakan pasangan kata dasar dan turunannya, kategori, imbuhan, serta bentuk infleksi dari Wiktionary. [Lisensi sumber](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license).
- [UniMorph](https://unimorph.github.io/) kontributor. Lingfern mengisi sel-sel kata kerja yang hilang dari paradigma untuk [Italia](https://github.com/unimorph/ita/blob/fa2cc6ce173643e748bd8f4162709365bdc98805/README.md), [Spanyol](https://github.com/unimorph/spa/blob/b9655efb0e5ce0f99809badaa7f4e93017ab8430/README.md) dan [Portugis](https://github.com/unimorph/por/blob/fc2778e08e2da476d9d2f27f15f218b1cbb25ad5/README.md). Setiap rilis yang terhubung mencantumkan penghargaan dan ketentuan CC BY-SA 3.0.
- Khuyagbaatar Batsuren · [tim tugas bersama SIGMORPHON 2022](https://aclanthology.org/2022.sigmorphon-1.11/). Data latih tingkat kata untuk bahasa [Italia](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/ita.word.train.tsv) dan [Spanyol](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/spa.word.train.tsv) memberikan bukti tentang kata utuh dan batas morfem, termasuk calon kata majemuk Italia. [Lisensi dan atribusi sumber](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). Bahasa Portugis tidak menggunakan data SIGMORPHON.
- Pencarian orang tua berurutan secara lebar yang berbagi menyesuaikan [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) oleh Avinash Bhojanapalli. Notifikasi [MIT](../../../public/licenses/english-morphology/Crosstem-MIT.txt) menyertai implementasinya.

Lingfern menormalkan Unicode, memetakan kumpulan ciri, menyaring kategori yang bertentangan dan pasangan yang tidak jelas, lalu menambahkan beberapa variasi ejaan serta bentuk tak beraturan. Aturan yang dapat dibalik dikelompokkan menurut lema. Frekuensi rangkaian tiga karakter dari kamus dikuantisasi untuk menentukan urutan pencarian lokal. Peringkat hanya perkiraan. Tafsiran hasil inferensi atau yang saling bersaing mungkin perlu dikoreksi.

Referensi sintaks berikut mengacu pada aturan individu. Tidak ada tabel atau rekaman tambahan yang terikat.

- Persesuaian partisip bahasa Italia mengikuti [penjelasan Treccani](https://www.treccani.it/enciclopedia/participio_%28La-grammatica-italiana%29/). Bentuk verba bantu dan gabungan pronomina mengacu pada [Zanichelli](https://staticmy.zanichelli.it/catalogo/assets/a03.9788808128300.pdf#page=24), [Collins](https://www.collinsdictionary.com/it/coniugazione/italiano/avere), dan [Treccani](https://www.treccani.it/enciclopedia/pronomi-personali_%28La-grammatica-italiana%29/).
- Penandaan tekanan pada verba bahasa Spanyol dengan pronomina enklitik mengikuti [pedoman ejaan RAE](https://www.rae.es/diccionario-estudiante/docs/ortografia.pdf#page=16).
- Bentuk tak beraturan bahasa Portugis dicocokkan dengan [entri morrer di Infopédia](https://www.infopedia.pt/dicionarios/verbos-portugueses/morrer) serta entri [repor](https://dicionario.priberam.org/conjugar/reposto) dan [eleger](https://www.dicionario.priberam.org/conjugar/eleger) di Priberam.
- Ejaan dan enklitik bahasa Portugis mengacu pada penjelasan Ciberdúvidas tentang [akhiran kala lampau -ámos](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-norma-e-as-terminacoes--amos-e--amos/27730), [pelekatan pronomina](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/pronomes-pessoais/6149), serta [bentuk -lo dan -no](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-origem-de--lo-e--no-pronome-pessoal--o/34400).

## Mengulangi proses build {#reproduction}

Gunakan URL dan nilai SHA-256 yang ditetapkan dalam `scripts/morphology-romance-sources.json`. Tempatkan 12 berkas masukan untuk kompilasi dalam satu direktori lokal dengan nama persis seperti di manifes. Sertakan kedua bagian data infleksi bahasa Spanyol, berkas bahasa Portugis `pt.inflectional.v1.tsv`, serta berkas UniMorph tanpa ekstensi `ita`, `spa`, dan `por`. Empat berkas pengembangan dan pengujian bersifat opsional dan tidak dipakai dalam kompilasi.

Jalankan perintah berikut dari direktori utama repositori dengan lingkungan Node.js proyek. Hapus `--check` dari perintah kompilasi untuk membuat ulang indeks. Verifikasi menggunakan data publik dan contoh uji regresi sintetis di perangkat.

```sh
node scripts/morphology-romance.mjs /path/to/files --check
node scripts/morphology-romance-benchmark.mjs --check
node scripts/morphology-romance-benchmark.mjs --evaluation --check
node scripts/morphology-romance-benchmark.mjs --index
node scripts/morphology-romance-benchmark.mjs it /path/to/files/ita.word.test.gold.tsv
node scripts/morphology-romance-benchmark.mjs es /path/to/files/spa.word.test.gold.tsv
```

Pemeriksaan SIGMORPHON opsional menguji apakah urutan simpul daun sama persis dengan acuan untuk kata yang ditulis dengan huruf kecil yang didukung. Sebagian data sumber juga digunakan dalam kamus lain. Perbandingan ini tidak memverifikasi urutan simpul induk, kategori, atau ciri gramatikal.

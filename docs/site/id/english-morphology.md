---
title: "Akar kata, afiks, dan infleksi bahasa Inggris"
description: "Pelajari cara penelusuran keluarga kata dan pemeringkatan kemungkinan struktur berdasarkan kelas kata serta perubahan ejaan."
---

Penganalisis bahasa [Prancis](../../../public/licenses/french-morphology/README.md), [Italia, Spanyol, dan Portugis](../../../public/licenses/romance-morphology/README.md), serta [Jerman, Rusia, Polandia, Hungaria, dan Finlandia](../../../public/licenses/paradigm-morphology/README.md) memakai cara yang sama untuk menelusuri graf. Setiap tautan menjelaskan sumber data, penyaringan, lisensi, dan cara menyusun ulang kamus.

## Algoritma {#algorithm}

Lingfern mengadaptasi [penelusuran graf Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) karya Avinash Bhojanapalli dan menyertakan [pemberitahuan lisensi MIT asli](../../../public/licenses/english-morphology/Crosstem-MIT.txt). Pencarian melebar mengikuti tautan ke simpul induk. Ukuran keluarga kata bahasa Inggris memengaruhi peringkat. Setiap jalur mencatat kelas kata dan urutan penggabungan. Beberapa jalur dapat mencapai bentuk dasar yang sama. Kode TypeScript menyusun kembali konstituen antara, kata majemuk, dan bentuk infleksi. Peramban dapat berjalan tanpa layanan Python atau Rust.

## Data {#data}

Indeks morfologi bahasa Inggris yang diadaptasi dalam `content/morphology-en.json` dan tabel pencarian kamus yang diturunkan darinya dalam `src/shared/dictionary-inflections.json` didistribusikan dengan lisensi [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). [Teks lengkap lisensi](../../../public/ipa/CC-BY-SA-3.0.txt) tersedia secara luring. Setiap bahan sumber tetap tunduk pada ketentuannya sendiri.

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia (2021), [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). [Data bahasa Inggris](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/eng) dari MorphyNet dan kontributor Wiktionary berlisensi [CC BY-SA 3.0](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license). Lingfern menyaring perubahan ejaan, memeriksa peralihan kelas kata, mengelompokkan bentuk dasar yang sesuai menurut imbuhan, dan mempertahankan pengecualian infleksi.
- Khuyagbaatar Batsuren · [tugas SIGMORPHON 2022](https://aclanthology.org/2022.sigmorphon-1.11/), [data pelatihan tingkat kata bahasa Inggris](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv), [CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). Tugas ini mengintegrasikan karya kontributor Wiktionary, UniMorph, MorphyNet, dan Universal Dependencies. Lingfern mengekstrak batas-batas komponen dan memverifikasi anggota-anggota tersebut terhadap lexikon. Bentuk-bentuk yang digabungkan menggunakan komponen yang muncul berulang dan bukti dari kamus. Struktur pohon dan peringkat kandidat merupakan adaptasi Lingfern.
- [Open English WordNet](https://github.com/globalwordnet/english-wordnet/releases/tag/2025-edition) dan Princeton WordNet. Lingfern mengambil kelas kata, bentuk infleksi, dan relasi leksikal untuk memeriksa dan melengkapi indeks. Lihat [sumber kamus](../../../public/dictionary/oewn-2025/README.md), [CC BY 4.0](../../../public/dictionary/oewn-2025/LICENSE.md), dan [lisensi Princeton WordNet](../../../public/dictionary/oewn-2025/WNDB_License.txt).

## Mengulangi proses build {#reproduction}

Letakkan empat file publik berikut ini bersama dalam direktori lokal di luar struktur sumber. Komplier memeriksa digest SHA-256 dari file-file tersebut sebelum digunakan.

- [eng.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.derivational.v1.tsv)
- [eng.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.inflectional.v1.tsv)
- [eng.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv)
- [english-wordnet-2025-json.zip](https://en-word.net/static/english-wordnet-2025-json.zip)

Dari akar proyek, jalankan `node scripts/morphology-lexicon.mjs /path/to/files --check` untuk membandingkan indeks hasil kompilasi per bita. Hilangkan `--check` untuk membuat ulang indeks. Aplikasi dan proses build biasa menggunakan indeks yang tersimpan di repositori tanpa mengunduh kembali berkas sumber ini.

## Evaluasi {#evaluation}

Jalankan `node_modules/.bin/vitest run tests/morphology.test.ts tests/structure-tree.test.ts` untuk memeriksa struktur konstituen, hubungan antarmorfem, ejaan, kelas kata, dan fungsi editor. Jalankan `node scripts/morphology-benchmark.mjs --index` untuk memeriksa rekonstruksi ejaan dan hubungan pelekatan pada kata turunan, kata majemuk, dan bentuk tak beraturan dalam indeks bawaan. Pemeriksaan ini mencakup hasil dengan satu simpul dan tidak mengukur akurasi linguistik.

Untuk memeriksa segmentasi secara terpisah, simpan [label uji bahasa Inggris SIGMORPHON](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.test.gold.tsv) di luar direktori sumber lalu jalankan `node scripts/morphology-benchmark.mjs /path/to/eng.word.test.gold.tsv`. Kompiler tidak membaca berkas ini. Pemeriksaan membandingkan urutan persis label simpul daun untuk kata yang terdiri dari huruf kecil ASCII. Kecocokan pilihan pertama dan kecocokan dengan salah satu kandidat dilaporkan terpisah. Sebagian sumber juga digunakan oleh MorphyNet. Label tidak menilai urutan penggabungan, kelas kata, atau penafsiran alternatif. Bentuk tidak beraturan dapat terdiri dari satu segmen di permukaan meskipun lemanya berbeda.

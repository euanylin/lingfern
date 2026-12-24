---
title: "Akar kata, afiks, dan infleksi bahasa Inggris"
description: "Pelajari cara penelusuran keluarga kata dan pemeringkatan kemungkinan struktur berdasarkan kelas kata serta perubahan ejaan."
---

Analisis [Prancis](../../../public/licenses/french-morphology/README.md), [Bahasa Italia, Spanyol dan Portugis](../../../public/licenses/romance-morphology/README.md) dan [Jerman, Rusia, Polandia, Magyar dan Finlandia](../../../public/licenses/paradigm-morphology/README.md) menggunakan perjalanan graf yang sama. Setiap catatan terkait menjelaskan data, penyaringan, lisensi dan langkah pembangunan ulang.

## Algoritma {#algorithm}

Lingfern mengadaptasi [traversal Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) oleh Avinash Bhojanapalli. [Pernyataan MIT asli](../../../public/licenses/english-morphology/Crosstem-MIT.txt) menyertai implementasinya. Lingfern mempertahankan pencarian lebar berdasarkan hubungan orang tua dan menggunakan ukuran keluarga bahasa Inggris sebagai sinyal peringkat. Mengikuti sejarah kategori dan pengikatan setiap jalur, memungkinkan beberapa jalur bersaing untuk mencapai dasar yang sama, dan membangun kembali komponen tengah, kata majemuk, serta infleksi dalam TypeScript. Browser berjalan tanpa layanan Python atau Rust.

## Data {#data}

Indeks morfologi bahasa Inggris yang diadaptasi di `content/morphology-en.json` didistribusikan di bawah [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). [Lisensi lengkap](../../../public/ipa/CC-BY-SA-3.0.txt) tersedia secara offline. Bahan sumber tetap mempertahankan ketentuan masing-masing.

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia (2021), [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). Lingfern menggunakan [English v1](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/eng) dari MorphyNet dan kontributor Wiktionary, [CC BY-SA 3.0](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license). Lingfern menyaring perubahan ejaan, memeriksa transisi kategori, mengelompokkan dasar-dasar yang diizinkan berdasarkan afiks, dan mempertahankan pengecualian infleksional.
- Khuyagbaatar Batsuren · [tugas SIGMORPHON 2022](https://aclanthology.org/2022.sigmorphon-1.11/), [data pelatihan tingkat kata bahasa Inggris](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv), [CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). Tugas ini mengintegrasikan karya kontributor Wiktionary, UniMorph, MorphyNet, dan Universal Dependencies. Lingfern mengekstrak batas-batas komponen dan memverifikasi anggota-anggota tersebut terhadap lexikon. Bentuk-bentuk yang digabungkan menggunakan komponen yang muncul berulang dan bukti dari kamus. Struktur pohon dan peringkat kandidat merupakan adaptasi Lingfern.
- [Buka English WordNet 2025](https://github.com/globalwordnet/english-wordnet/releases/tag/2025-edition) dan Princeton WordNet. Lingfern mengekstrak kelas kata, infleksi, dan hubungan leksikal untuk memverifikasi dan melengkapi indeks. Lihat [kredit kamus](../../../public/dictionary/oewn-2025/README.md), [CC BY 4.0](../../../public/dictionary/oewn-2025/LICENSE.md) dan [lisensi Princeton WordNet](../../../public/dictionary/oewn-2025/WNDB_License.txt).

## Mengulangi proses build {#reproduction}

Letakkan empat file publik berikut ini bersama dalam direktori lokal di luar struktur sumber. Komplier memeriksa digest SHA-256 dari file-file tersebut sebelum digunakan.

- [eng.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.derivational.v1.tsv)
- [eng.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.inflectional.v1.tsv)
- [eng.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv)
- [english-wordnet-2025-json.zip](https://en-word.net/static/english-wordnet-2025-json.zip)

Dari akar proyek, jalankan `node scripts/morphology-lexicon.mjs /path/to/files --check` untuk membandingkan indeks yang di-kompilasi secara byte per byte. Omit `--check` untuk menggantinya kembali. Build normal dan aplikasi menggunakan indeks yang sudah di-commit. Kedua opsi bekerja tanpa kebutuhan unduhan ini.

## Evaluasi {#evaluation}

Jalankan `node_modules/.bin/vitest run tests/morphology.test.ts tests/structure-tree.test.ts` untuk pemeriksaan struktur konstituen, pengikatan, ejaan, kategori, dan editor. Jalankan `node scripts/morphology-benchmark.mjs --index` untuk memeriksa pemulihan ejaan dan koneksi pengikatan di sepanjang derivasi, komposisi, dan bentuk tidak teratur yang terkumpul. Ini mencakup hasil satu-node dan tidak mengevaluasi akurasi linguistik.

Untuk diagnosis segmentasi terpisah, simpan [SIGMORPHON English test labels](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.test.gold.tsv) di luar struktur sumber dan jalankan `node scripts/morphology-benchmark.mjs /path/to/eng.word.test.gold.tsv`. Kompilator tidak membaca file ini. Diagnostik ini memeriksa urutan eksak dari label daun untuk kata-kata ASCII huruf kecil. Ini melaporkan pasangan pilihan pertama dan pasangan kandidat apa saja secara terpisah. Sumber-sumber ini beririsan dengan MorphyNet. Label-labelnya tidak mengevaluasi urutan penambahan, kelas kata, atau interpretasi alternatif. Khususnya, bentuk yang tidak teratur dapat memiliki satu segmen permukaan dan lemma bawah yang berbeda.

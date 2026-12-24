---
title: "Penyusunan dan evaluasi indeks morfologi bahasa Prancis"
description: "Tinjau sumber MorphyNet untuk bahasa Prancis, penyaringan dan konversi entri, serta langkah untuk menyusun ulang dan mengevaluasi indeks lokal."
---

## Sumber dan ketentuan penggunaan {#sources-and-terms}

Lingfern mendistribusikan indeks bahasa Prancis yang diadaptasi dalam `content/morphology-fr.json` dengan lisensi [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). [Teks lisensi](../../../public/ipa/CC-BY-SA-3.0.txt) tersedia secara luring. Cantumkan proyek sumber, kontributor Wiktionary dan Lingfern, serta perubahan yang dibuat. Pertahankan syarat berbagi serupa yang berlaku.

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/), [data bahasa Prancis](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/fra). [Lisensi sumber](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license) mencakup pasangan, kategori, infleksi dan segmentasi yang berasal dari Wiktionary.
- Khuyagbaatar Batsuren · [tugas SIGMORPHON 2022](https://aclanthology.org/2022.sigmorphon-1.11/), [pembagian pelatihan kata bahasa Prancis](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv), [CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). Tugas ini memanfaatkan Wiktionary, MorphyNet, UniMorph, dan Universal Dependencies. Lingfern menggunakan pembagian ini untuk batas kata majemuk, kata utuh, dan bukti adanya bentuk yang muncul berulang.
- [Kontributor UniMorph, paradigma Prancis](https://github.com/unimorph/fra/tree/f672f8cceb2d5f5a1e2241b5622c8845f8274635), [CC BY-SA 3.0](https://github.com/unimorph/fra/blob/f672f8cceb2d5f5a1e2241b5622c8845f8274635/README.md). Lingfern mempertahankan sel-sel yang hilang untuk kata kerja yang tercatat dalam lexikon infleksi.
- Lingfern memiliki pendekatan yang sama dengan [English analyzer](../../../public/licenses/english-morphology/README.md) dalam hal traversal tautan-tautan induk. Pendekatan ini diadaptasi dari [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) oleh Avinash Bhojanapalli. [MIT Notice](../../../public/licenses/english-morphology/Crosstem-MIT.txt) juga berlaku untuk adaptasi tersebut.

Lingfern memnormalisasi Unicode, memetakan fitur-gramatikal, menyaring entri yang saling bertentangan dan analisis yang tidak jelas, melengkapi bentuk-bentuk tidak teratur, mencatat perubahan ejaan permukaan, dan mengelompokkan ulang bentuk yang diizinkan berdasarkan paradigma. Analis membangun kembali pohon-pohon dan menempatkan alternatif berdasarkan perangkat. Hubungan yang diinferensikan dan pembacaan yang tidak jelas memerlukan pemeriksaan. Cakupannya bervariasi tergantung pada lemma, penulisan, gaya bahasa, dan analisis.

## Mengulangi proses build {#reproduction}

Letakkan keempat file ini bersama di luar repositori. Komplier memverifikasi setiap SHA-256 sebelum digunakan.

- [fra.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.derivational.v1.tsv)
- [fra.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.inflectional.v1.tsv)
- [fra.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv)
- [fra](https://raw.githubusercontent.com/unimorph/fra/f672f8cceb2d5f5a1e2241b5622c8845f8274635/fra)

Dari akar proyek jalankan `node scripts/morphology-french.mjs /path/to/files --check` untuk membandingkan indeks byte per byte. Omit `--check` untuk me-rekreskannya. Aplikasi dan build biasa menggunakan data yang sudah dikompilasi tanpa menghubungi sumber.

## Evaluasi {#evaluation}

Jalankan `node scripts/morphology-french-benchmark.mjs` untuk himpunan regresi lokal, atau tambahkan `--index` untuk pemeriksaan struktur dan ejaan di seluruh indeks yang dibundel. Untuk diagnosis pemisahan terpisah, berikan path ke [label uji bahasa Prancis](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.test.gold.tsv). Komplier tidak membaca file tersebut. Label segmen hanya mencakup urutan daun. Mereka berbagi sumber dasar dengan indeks dan tidak mengevaluasi urutan penambahan atau pilihan pembacaan.

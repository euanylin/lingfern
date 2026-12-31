---
title: "Penyusunan dan evaluasi indeks morfologi bahasa Prancis"
description: "Tinjau sumber MorphyNet untuk bahasa Prancis, penyaringan dan konversi entri, serta langkah untuk menyusun ulang dan mengevaluasi indeks lokal."
---

## Sumber dan ketentuan penggunaan {#sources-and-terms}

Lingfern mendistribusikan indeks bahasa Prancis yang diadaptasi dalam `content/morphology-fr.json` dengan lisensi [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). [Teks lengkap lisensi](../../../public/ipa/CC-BY-SA-3.0.txt) tersedia secara luring. Cantumkan proyek sumber serta kontributor Wiktionary dan Lingfern beserta perubahan yang Anda buat. Pertahankan ketentuan BerbagiSerupa yang berlaku untuk adaptasi data ini.

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/), [data bahasa Prancis](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/fra). [Lisensi sumber](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license) mencakup pasangan kata, kategori, infleksi, dan segmentasi yang berasal dari Wiktionary.
- Khuyagbaatar Batsuren, [tim tugas bersama SIGMORPHON 2022](https://aclanthology.org/2022.sigmorphon-1.11/), [data latih segmentasi kata bahasa Prancis](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv), [CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). Tugas ini menggunakan data Wiktionary, MorphyNet, UniMorph, dan Universal Dependencies. Lingfern memanfaatkan data latih untuk mengenali batas antarunsur kata majemuk, kata utuh, dan pangkal kata yang berulang.
- [Paradigma bahasa Prancis dari kontributor UniMorph](https://github.com/unimorph/fra/tree/f672f8cceb2d5f5a1e2241b5622c8845f8274635), [CC BY-SA 3.0](https://github.com/unimorph/fra/blob/f672f8cceb2d5f5a1e2241b5622c8845f8274635/README.md). Lingfern hanya melengkapi bentuk yang belum tersedia untuk verba yang sudah tercatat dalam leksikon infleksi.
- Penganalisis bahasa Prancis dan [penganalisis bahasa Inggris](../../../public/licenses/english-morphology/README.md) sama-sama memakai pencarian melebar melalui tautan ke simpul induk. Adaptasi [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) karya Avinash Bhojanapalli ini tunduk pada [lisensi MIT](../../../public/licenses/english-morphology/Crosstem-MIT.txt).

Lingfern menormalkan Unicode, memetakan ciri gramatikal, menyaring entri yang bertentangan dan analisis yang tidak jelas, melengkapi bentuk tak beraturan, serta mencatat perubahan ejaan. Aturan penulisan ulang dikelompokkan menurut paradigma. Penganalisis menyusun kembali pohon dan mengurutkan pilihan di perangkat. Hubungan hasil inferensi dan tafsiran ambigu perlu diperiksa. Cakupan bergantung pada lema, ejaan, ragam bahasa, dan analisis.

## Mengulangi proses build {#reproduction}

Letakkan keempat file ini bersama di luar repositori. Komplier memverifikasi setiap SHA-256 sebelum digunakan.

- [fra.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.derivational.v1.tsv)
- [fra.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.inflectional.v1.tsv)
- [fra.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv)
- [fra](https://raw.githubusercontent.com/unimorph/fra/f672f8cceb2d5f5a1e2241b5622c8845f8274635/fra)

Dari akar proyek jalankan `node scripts/morphology-french.mjs /path/to/files --check` untuk membandingkan indeks per bita. Hilangkan `--check` untuk membuat ulang indeks. Aplikasi dan proses build biasa menggunakan data hasil kompilasi tanpa mengakses sumbernya.

## Evaluasi {#evaluation}

Jalankan `node scripts/morphology-french-benchmark.mjs` untuk himpunan regresi lokal, atau tambahkan `--index` untuk pemeriksaan struktur dan ejaan di seluruh indeks yang dibundel. Untuk diagnosis pemisahan terpisah, berikan path ke [label uji bahasa Prancis](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.test.gold.tsv). Kompiler tidak membaca berkas tersebut. Label segmen hanya mencakup urutan daun. Mereka berbagi sumber dasar dengan indeks dan tidak mengevaluasi urutan penambahan atau pilihan pembacaan.

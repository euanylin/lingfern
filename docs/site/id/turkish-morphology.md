---
title: "Pangkal kata dan akhiran bahasa Turki"
description: "Ketahui kelas pangkal, akar, dan perubahan bunyi dari TRmorph dan Turkish Morphology Lexicon serta cara menyusun ulang indeks lokal."
---

Lingfern menyusun indeks lokal bahasa Turki dari dua sumber leksikal.

- [TRmorph](https://github.com/coltekin/TRmorph/tree/fbceb1133fbdc51bd63693d448b7cb75672e2256) karya Çağrı Çöltekin menyediakan kelas pangkal dan verba, pergantian bunyi khusus, ungkapan waktu, pronomina, dan nama. [Pemberitahuan lisensi MIT asli](../../../public/licenses/turkish-morphology/TRmorph-LICENSE.txt)
- [Turkish Morphology Lexicon](https://github.com/turkish-nlp-suite/turkish-morph-lexicon/tree/680cbe5b56ba98c875408d8af4214c056b567297) dari turkish-nlp-suite menyediakan akar nomina, verba, adjektiva, dan pronomina, entri adverbia satu kata, kata majemuk posesif, serta nama diri. [Pemberitahuan lisensi MIT asli](../../../public/licenses/turkish-morphology/TMorph-LICENSE.txt)

Kompilator memilih entri satu kata dari kelas yang didukung, menyeragamkan huruf besar dan kecil sesuai ejaan Turki, mempertahankan tanda sirkumfleks, dan menandai pergantian pangkal yang dianotasi. Pasangan lema dan kategori yang identik digabungkan tanpa kehilangan sumber. Indeks nama mengenali pangkal nama diri sebelum apostrof dan dapat menguatkan nomina utuh yang tercatat tersendiri. Lingfern menghasilkan dan mengurutkan rangkaian sufiks secara lokal. Entri kamus mendukung analisis leksikal tanpa menjamin setiap bentuk antara dan tafsiran yang dihasilkan.

## Membangun ulang secara luring {#rebuilding-offline}

Simpan berkas asli di luar aplikasi dengan nama persis seperti dalam `scripts/morphology-tr-sources.json`. Dari direktori utama repositori, jalankan `node scripts/morphology-tr.mjs /path/to/files` di lingkungan Node.js proyek untuk menyusun ulang paket. Tambahkan `--check` untuk memeriksa hash sumber, kedua pemberitahuan lisensi, dan paket yang disertakan. Kompilasi biasa memakai paket bawaan. Korpus evaluasi dan penganalisis eksternal terpisah dari aplikasi.

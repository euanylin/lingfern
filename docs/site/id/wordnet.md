---
title: "Data Open English WordNet dalam kamus bahasa Inggris"
description: "Temukan sumber definisi dan contoh, periksa arsip asli, dan lihat data yang tersedia untuk pencarian luring."
---

Arsip asli `english-wordnet-2025-json.zip` tersedia di bagian `2025-edition` pada <https://en-word.net/downloads>.
Nilai SHA-256 arsip asli adalah `7d749f6e2c39e6970e4997839dcf6e42fd281f3c2fae0171d2192bae8cfa4b51`.

Entri JSON dikelompokkan berdasarkan lema yang dinormalisasi dan karakter pertamanya. Setiap makna mempertahankan ID, definisi, dan contoh pertama dalam teks biasa jika ada. Contoh berupa kutipan dan relasi leksikal tidak disertakan. Lihat `manifest.json` untuk jumlah entri. Teks kamus berlisensi CC BY 4.0. Sebelum menggunakannya kembali, baca `LICENSE.md` dan `WNDB_License.txt` yang disertakan bersama data asli. Cantumkan [Open English WordNet](https://en-word.net/), [Princeton WordNet](https://wordnet.princeton.edu/), dan [Lingfern](https://lingfern.com/) sebagai sumber. Definisi singkat untuk pelajaran dalam `content/dictionary-course.json` ditulis oleh Lingfern dan terpisah dari Open English WordNet (OEWN).

Paket kamus luring berisi berkas kata, bentuk kata, dan indeks saran `headwords.json`. Indeks ini memuat lema OEWN, bentuk kata yang dapat dicari, dan kosakata pelajaran tanpa duplikasi atau definisi. Aplikasi menyertakan indeks tambahan untuk ejaan seperti `24/7` dan `km/h`. Setelah kamus dipasang, pencarian dan saran dapat digunakan secara luring.

---
title: "Pangkal kata dan akhiran bahasa Turki"
description: "Ketahui kelas pangkal, akar, dan perubahan bunyi dari TRmorph dan Turkish Morphology Lexicon serta cara menyusun ulang indeks lokal."
---

Lingfern membangun indeks bahasa Turki lokal dari dua sumber kata.

- [TRmorph di fbceb11](https://github.com/coltekin/TRmorph/tree/fbceb1133fbdc51bd63693d448b7cb75672e2256) oleh Çağrı Çöltekin menyediakan kelas akar, perubahan suara istimewa, kelas kata kerja, ekspresi waktu, pronomina dan nama. [Pemberitahuan MIT asli](../../../public/licenses/turkish-morphology/TRmorph-LICENSE.txt)
- [Kesinatan morfologi Bahasa Turki di 680cbe5](https://github.com/turkish-nlp-suite/turkish-morph-lexicon/tree/680cbe5b56ba98c875408d8af4214c056b567297) oleh turkish-nlp-suite menyediakan akar kata benda, kata kerja, kata sifat, dan kata ganti, entri kata sifat satu kata, komposisi kepemilikan, dan nama khusus. [Pemberitahuan asli MIT](../../../public/licenses/turkish-morphology/TMorph-LICENSE.txt)

Kompiler memilih entri berbentuk kata tunggal dari kelas leksikal yang didukung, menggabungkan huruf besar kecil menggunakan ejaan Turki, mempertahankan cirrus dan mengubah alternasi akar yang dianotasi menjadi flag. Kompilernya menggabungkan pasangan lemma dan kategori yang sama serta mempertahankan sumber setiap entri. Nama indeks mewakili akar nama yang benar sebelum tanda apostrof. Ini juga dapat memverifikasi kata benda utuh yang terdaftar secara terpisah. Lingfern menghasilkan dan menarik rantai akhir secara lokal. Entri kamus mendukung analisis leksikal dan tidak menyatakan setiap interpretasi atau hasil tengah yang dihasilkan.

## Membangun ulang secara luring {#rebuilding-offline}

Ambil file-file yang terdaftar di `scripts/morphology-tr-sources.json` menggunakan nama file yang tepat. Simpan file aslinya di luar aplikasi. Dari akar repositori dengan Node 24, jalankan `node scripts/morphology-tr.mjs /path/to/files` untuk membangun kembali atau menambahkan `--check` untuk memverifikasi hash sumber, baik peringatan maupun paket yang diangkut. Pembangunan biasa menggunakan paket yang disimpan. Korespondensi evaluasi dan analisis eksternal terpisah dari aplikasi.

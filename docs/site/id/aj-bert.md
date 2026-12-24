---
title: "AJ-BERT untuk analisis konstituen bahasa Inggris"
description: "Ketahui kapan peramban mengutamakan AJ-BERT, asal model dan cara konversinya, serta prosedur verifikasi dan batas penggunaan pada perangkat."
---

Model ini berjalan di Worker CPU lokal. Dengan pilihan otomatis, editor akan mencoba terlebih dahulu parser untuk pohon konstituen bahasa Inggris pada perangkat yang didukung ketika AJ-BERT dan UDPipe sudah siap. Pemilihan parser lainnya mempertahankan sumber daya yang sudah terinstal dan diagram yang ada sebelumnya. [Pemilihan parser](../../../public/tree-parser/README.md#aj-bert)

## Sumber dan perubahan {#sources-and-changes}

- Kaiyu Yang & Jia Deng, [Strongly Incremental Constituency Parsing with Graph Neural Networks](https://github.com/princeton-vl/attach-juxtapose-parser). [PTB BERT · checkpoint](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) · BSD-2-Clause. [Kode sumber](https://github.com/princeton-vl/attach-juxtapose-parser/blob/main/LICENSE) · lisensi yang sama. Simpan [copyright, syarat dan pernyataan batasan](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) dan [peringatan](../../../public/resources/tree-aj-bert-v1/NOTICE.txt) bersama paket ini.
- Kata-kata [vokabulari BERT-large-uncased](https://huggingface.co/google-bert/bert-large-uncased) tidak diubah. Model kontekstual terintegrasi dalam checkpoint yang telah dituning. Lihat [Lisensi Apache 2.0](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt).
- Lingfern mengonversi semua lapisan kontekstual 24 dan tabel embedding kata menjadi indeks 3-bit dengan skala baris. Matriks tugas dan embedding posisi menggunakan indeks 4-bit. Bias dan normalisasi lapisan tetap menggunakan nilai floating-point. Pengubahan ini mengabaikan pooler yang tidak digunakan dan keadaan pelatihan. Kalibrasi offline hanya menggunakan kalimat yang dihasilkan. Pendekatan kuantisasi mengacu pada [GPTQ](https://arxiv.org/abs/2210.17323).
- Implementasi browser menggunakan [pemisahan Treebank](../../../public/tree-parser/hol-ccg-tokenizer-v1.js) sesuai dengan NLTK, encoder WordPiece lokal, WebAssembly SIMD, keputusan pengikatan/gabungan secara greedy, dan proyeksi graf yang di-cache. Ini menggunakan [model dan runtime UDPipe yang diinstal secara terpisah](../../../public/resources/tree-parser-v1/README.md) untuk label POS yang ditampilkan. Paket [Charniak](../../../public/resources/tree-constituency-v1/README.md) bersifat opsional untuk fallback. Paket-paket ini memiliki istilah-istilah mereka sendiri.

## Integritas dan batasan {#integrity-and-limitations}

Tanda cekpoint sumber SHA-256 adalah `c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016`. Tanda kosakata SHA-256 adalah `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3`. Parameter yang dipakai berisi 148,788,404 byte dengan SHA-256 `82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84`. Katalog runtime memverifikasi file secara individual. Pengambil data versi memakai sembilan shard dari cache yang terinstal. Ketika validasi gagal, platform yang tidak sesuai, atau kesalahan sumber daya, akan terjadi fallback lokal. Pemasangan yang berhasil saja tidak menjamin adanya memori yang cukup untuk inferensi.

Tidak ada data Penn Treebank atau kalimat evaluasi yang disediakan bersama model ini. Ketentuan untuk [corpora LDC](https://www.ldc.upenn.edu/data-management/using/licensing) berlaku secara independen dari lisensi checkpoint. Kartu model tidak dapat menetapkan sejarah semua perjanjian data pelatihan.

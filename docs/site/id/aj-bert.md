---
title: "AJ-BERT untuk analisis konstituen bahasa Inggris"
description: "Periksa kebutuhan AJ-BERT dan pilihan yang tersedia saat memori perangkat tidak cukup."
---

Jika AJ-BERT dan [UDPipe](../../../public/resources/tree-parser-v1/README.md) terpasang di ponsel, tablet, atau komputer yang kompatibel, pemilihan otomatis mencoba AJ-BERT terlebih dahulu untuk pohon konstituen bahasa Inggris. UDPipe menyediakan label kelas kata yang ditampilkan. [Charniak](../../../public/resources/tree-constituency-v1/README.md) dapat digunakan sebagai cadangan. Mengganti pengurai tidak mengubah pohon saat ini. [Memilih pengurai](../../../public/tree-parser/README.md#aj-bert)

## Model dan sumber {#sources-and-changes}

Proses lokal di CPU menggunakan tokenisasi Treebank dan WordPiece, WebAssembly SIMD, serta algoritme pelekatan dan penjajaran. Sebanyak 24 lapisan kontekstual dan vektor kata memakai indeks 3 bit. Matriks tugas dan vektor posisi memakai indeks 4 bit. Bias dan normalisasi lapisan tetap menggunakan nilai titik mengambang.

- Kaiyu Yang & Jia Deng · [Strongly Incremental Constituency Parsing with Graph Neural Networks](https://github.com/princeton-vl/attach-juxtapose-parser)
- [PTB BERT](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) · [Kode sumber](https://github.com/princeton-vl/attach-juxtapose-parser/blob/main/LICENSE) · [BSD-2-Clause](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) · [Pemberitahuan](../../../public/resources/tree-aj-bert-v1/NOTICE.txt)
- [BERT-large-uncased](https://huggingface.co/google-bert/bert-large-uncased) · [Apache-2.0](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt) · [GPTQ](https://arxiv.org/abs/2210.17323) · [Treebank](../../../public/tree-parser/hol-ccg-tokenizer-v1.js)

## Pemeriksaan berkas dan batasan {#integrity-and-limitations}

Peramban memeriksa sembilan berkas parameter satu per satu. Berkas ini memakan ruang penyimpanan 148.788.404 bita. Inferensi dapat membutuhkan memori lebih besar. Jika pemeriksaan gagal atau perangkat tidak dapat menjalankan model, editor dapat memakai pengurai lokal lain.

- Checkpoint asli · SHA-256 `c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016`
- Kosakata · SHA-256 `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3`
- Parameter paket · SHA-256 `82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84`

Sertakan pemberitahuan hak cipta, persyaratan, dan penafian bersama paket. Paket tidak berisi data Penn Treebank atau kalimat evaluasi. Korpus [LDC](https://www.ldc.upenn.edu/data-management/using/licensing) memiliki ketentuan tersendiri.

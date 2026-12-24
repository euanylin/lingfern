---
title: "Sumber daya Stanza untuk dependensi bahasa Inggris"
description: "Temukan sumber penanda EWT, pengurai, dan vektor kata bersama. Pelajari peran UDPipe dan lisensi setiap komponen."
---

Paket opsional ini menggunakan [model bahasa Inggris dari Stanford NLP](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models) yang disertakan dalam sumber daya Stanza v1.15.0. [Repositori model](https://huggingface.co/stanfordnlp/stanza-en) mencantumkan lisensi Apache-2.0. Lihat juga [pemberitahuan Stanza](../../../public/licenses/stanza/LICENSE), [lisensi Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0), dan [ONNX Runtime Web 1.31.1](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE).

Lingfern mengonversi penanda kelas kata dan pengurai dependensi berbasis graf dari EWT ke format ONNX, lalu menguantisasi sebagian parameter. Kedua model ini tidak menggunakan model bahasa tingkat karakter. Keduanya berbagi tabel vektor kata bahasa Inggris CoNLL 2017 yang dikuantisasi per baris. [Paket UDPipe](../../../public/resources/tree-parser-v1/README.md) yang dipasang terpisah menyediakan batas token dan lema. Di peramban, Web Worker menilai kemungkinan hubungan dependensi secara lokal dan memilih pohon dengan satu akar. Editor lalu mencocokkannya dengan kalimat asli. Proses inferensi tidak memerlukan server jarak jauh.

## Vektor kata dan penggunaan nonkomersial {#word-vectors-and-noncommercial-use}

Filip Ginter, Jan Hajič, Juhani Luotolahti, Milan Straka, Daniel Zeman (2017). [CoNLL 2017 Shared Task – Automatically Annotated Raw Texts and Word Embeddings](https://hdl.handle.net/11234/1-1989). LINDAT/CLARIN. [Catatan asli](https://lindat.mff.cuni.cz/repository/xmlui/handle/11234/1-1989) menyatakan bahwa vektor ini menggunakan lisensi [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).

Vektor kata bahasa Inggris berasal dari [sumber daya prapelatihan Stanza](https://stanfordnlp.github.io/stanza/word_vectors.html). Lingfern menyimpan kosakata sebagai metadata dan setiap vektor berdimensi 100 sebagai bilangan bulat 8 bit bertanda dengan faktor skala tersendiri untuk setiap baris. Vektor hasil adaptasi tetap menggunakan lisensi CC BY-NC-SA 4.0. Cantumkan nama pembuat dan perubahan yang dilakukan, gunakan hanya untuk tujuan nonkomersial, dan bagikan hasil adaptasi dengan ketentuan yang sama. Paket opsional Stanza untuk analisis konstituen juga menggunakan vektor kata bahasa Inggris CoNLL 2017.

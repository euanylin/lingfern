---
title: "Sumber daya Stanza untuk dependensi bahasa Inggris"
description: "Lihat cara Stanza memilih induk tiap kata dan ketentuan penggunaan vektor kata."
---

Pemilihan otomatis mencoba Stanza terlebih dahulu untuk pohon dependensi bahasa Inggris. [UDPipe](../../../public/resources/tree-parser-v1/README.md) menyediakan batas kata dan lema. Penanda EWT dan pengurai graf menilai kemungkinan hubungan di perangkat. Editor mencocokkan pohon berakar tunggal dengan kalimat asli.

- [Stanford NLP](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models) · [Stanza](https://huggingface.co/stanfordnlp/stanza-en) · [Pemberitahuan](../../../public/licenses/stanza/LICENSE) · [Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0) · [ONNX Runtime Web](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE)

## Vektor kata dan penggunaan nonkomersial {#word-vectors-and-noncommercial-use}

Kedua pengurai Stanza menggunakan vektor bahasa Inggris CoNLL. Setiap baris berdimensi 100 memiliki nilai bertanda 8 bit dan skala tersendiri. Vektor yang diadaptasi tetap berlisensi [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Cantumkan sumber dan perubahan, gunakan hanya untuk tujuan nonkomersial, lalu bagikan adaptasi dengan ketentuan yang sama.

Filip Ginter, Jan Hajič, Juhani Luotolahti, Milan Straka & Daniel Zeman (2017). [CoNLL 2017 Shared Task – Automatically Annotated Raw Texts and Word Embeddings](https://hdl.handle.net/11234/1-1989). [LINDAT/CLARIN](https://lindat.mff.cuni.cz/repository/xmlui/handle/11234/1-1989) · [Stanza](https://stanfordnlp.github.io/stanza/word_vectors.html)

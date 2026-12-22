---
title: "Analisis dependensi bahasa Inggris dengan Stanza"
description: "Periksa sumber dan lisensi model dependensi bahasa Inggris beserta data pelatihannya."
---

Paket opsional ini menggunakan [Stanford NLP’s English checkpoints](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models) yang berasal dari sumber Stanza v1.15.0. [Model repository](https://huggingface.co/stanfordnlp/stanza-en) menyatakan bahwa model tersebut menggunakan Apache-2.0 sebagai alat untuk proses pemeriksaan teks. [Pemberitahuan Stanza](../../../public/licenses/stanza/LICENSE) · [Lisensi Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0) · [ONNX Runtime Web 1.31.1](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE)

Lingfern mengonversi tagger dan parser graf EWT tanpa karakter-LM ke ONNX, melakukan kuantisasi parameter terpilih, dan berbagi tabel vektor bahasa Inggris berbentuk baris-kuantisasi (row-quantized) CoNLL 2017 antara dua sesi. Paket [UDPipe](../../../public/resources/tree-parser-v1/README.md) yang terpisah menyediakan batas token dan lema. Sebuah pekerja lokal menilai pengikatan dan memilih pohon ketergantungan dengan satu akar sebelum editor memverifikasi kembali terhadap kalimat asli. Tidak diperlukan inferensi jarak jauh.

## Vektor kata dan penggunaan nonkomersial {#word-vectors-and-noncommercial-use}

Filip Ginter, Jan Hajič, Juhani Luotolahti, Milan Straka dan Daniel Zeman (2017), [CoNLL 2017 Shared Task – Automatically Annotated Raw Texts and Word Embeddings](https://hdl.handle.net/11234/1-1989), LINDAT/CLARIN. [Catatan asli](https://lindat.mff.cuni.cz/repository/xmlui/handle/11234/1-1989) menetapkan lisensi [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) untuk vektor kata.

Subset bahasa Inggris berasal dari [sumber pra-pelatihan Stanza](https://stanfordnlp.github.io/stanza/word_vectors.html). Lingfern menyimpan kamus dan baris 100-dimensi sebagai metadata serta vektor bit tanda 8-bit dengan skala per-baris. Embedding yang diadaptasi tetap mempertahankan lisensi CC BY-NC-SA 4.0. Hindari penggunaan atribusi, indikasikan perubahan, gunakan hanya untuk keperluan nonkomersial, dan bagikan adaptasi dengan syarat yang sama. Paket konstituen Stanza juga menggunakan vektor bahasa Inggris CoNLL 2017.

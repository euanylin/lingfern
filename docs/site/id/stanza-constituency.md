---
title: "Model Stanza untuk pohon konstituen bahasa Inggris"
description: "Pelajari cara Stanza mengelompokkan kata menjadi frasa dan model yang menyediakan label kelas kata."
---

Pasang juga [UDPipe](../../../public/resources/tree-parser-v1/README.md) untuk menentukan batas kata dan menyediakan label kelas kata Penn Treebank. Stanza mengelompokkan kata menjadi frasa tanpa menambahkan tautan atau jejak perpindahan. Editor mencocokkan kata dengan kalimat asli dan menandai perpindahan yang terdeteksi pada pohon hasil model. Jika analisis gagal dalam pemeriksaan, editor mencoba Charniak jika terpasang, lalu memakai aturan bawaan jika perlu.

CPU perangkat menjalankan checkpoint PTB3-revised, dua model karakter 1billion, dan 250.000 entri vektor bahasa Inggris CoNLL. Beberapa bobot ONNX memakai bilangan bulat bertanda 8 bit. Penguraian mengikuti batasan transisi in-order Stanza.

- [Stanford NLP](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models) · [Apache-2.0](../../../public/licenses/stanza/LICENSE)
- [Vektor kata CoNLL](../../../public/resources/tree-dependency-v1/README.md#word-vectors-and-noncommercial-use) · CC BY-NC-SA 4.0
- [ONNX Runtime Web](https://registry.npmjs.org/onnxruntime-web/1.31.1) · [MIT](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE) · [Pemberitahuan](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt)

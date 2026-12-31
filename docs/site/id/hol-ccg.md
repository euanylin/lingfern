---
title: "Derivasi CCG bahasa Inggris dengan Hol-CCG"
description: "Tinjau kategori dan penggabungan dalam derivasi CCG bahasa Inggris serta sumber modelnya."
---

Hol-CCG mengusulkan kategori dan derivasi untuk kalimat bahasa Inggris di perangkat. Periksa kategori setiap kata dan cara kelompok yang bersebelahan digabungkan sebelum menggunakan hasilnya.

Pengurai ini menggunakan RoBERTa, pengklasifikasi rentang dan kategori, korelasi sirkular, serta pencarian CKY. Matriks besar pada enkoder menggunakan nilai bertanda 8 bit dengan skala per kanal. Paket tidak menyertakan kalimat CCGbank, kode Boxer, mesin C&C, atau sumber daya nonkomersial C&C.

- Ryosuke Yamaki, Tadahiro Taniguchi & Daichi Mochihashi · [Hol-CCG RoBERTa-base](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4) · [Kode sumber](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26) · [MIT](../../../public/licenses/hol-ccg/LICENSE)
- © 2001–2026 NLTK Project, Edward Loper, Michael Heilman & Tom Aarsen · [NLTK Treebank (Apache-2.0)](../../../public/licenses/nltk-treebank/LICENSE.txt)
- [Hugging Face Tokenizers.js](https://github.com/huggingface/tokenizers.js) · [Apache-2.0](../../../public/licenses/tokenizers@0.2.0/LICENSE)
- [ONNX Runtime Web](https://registry.npmjs.org/onnxruntime-web/1.31.1) · [MIT](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE) · [Pemberitahuan](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt)

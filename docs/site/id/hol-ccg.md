---
title: "Derivasi CCG bahasa Inggris dengan Hol-CCG"
description: "Telusuri asal enkoder RoBERTa dan pengklasifikasi kategori untuk derivasi CCG, penerapannya di peramban, serta kontributor tiap komponen."
---

Checkpoint mesin peramban opsional · [Hol-CCG RoBERTa-base](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4) · Ryosuke Yamaki, Tadahiro Taniguchi & Daichi Mochihashi · MIT. [Kode sumber · MIT NOTICE](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26) · [Lisensi](../../../public/licenses/hol-ccg/LICENSE).

Lingfern mengonversi encoder dan klasifikasi span/kategori ke ONNX dan menggunakan penyimpanan bit berbasis saluran dengan 8 bit tanda untuk matriks encoder besar. Port browser menerapkan korelasi lingkaran dan CKY dengan statistik kategori dan tata bahasa yang diekstraksi dari checkpoint. Paket ini tidak mengandung kalimat CCGbank, kode Boxer, mesin gramatika C&C, atau sumber daya C&C yang bukan komersial. Semua kategori dan derivasi yang dihasilkan merupakan usulan untuk ditinjau.

Pembagian kata menggunakan tokenizer Treebank dari NLTK (Hak cipta 2001–2026 NLTK Project, Edward Loper, Michael Heilman dan Tom Aarsen). [Lisensi Apache-2.0 NLTK](../../../public/licenses/nltk-treebank/LICENSE.txt). Tokenisasi subword RoBERTa menggunakan [Tokenizers.js 0.2.0](https://github.com/huggingface/tokenizers.js), [Lisensi Apache-2.0](../../../public/licenses/tokenizers@0.2.0/LICENSE). Inferensi CPU berbasis WebAssembly menggunakan [ONNX Runtime Web 1.31.1](https://registry.npmjs.org/onnxruntime-web/1.31.1), [lisensi MIT](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE) dan [peringatan pihak ketiga](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt).

---
title: "Model Stanza untuk pohon konstituen bahasa Inggris"
description: "Periksa model PTB3, model bahasa berbasis karakter, vektor kata, proses konversi ke ONNX, dan kebutuhan untuk memasang UDPipe secara terpisah."
---

Mesin browser yang disertakan bersifat opsional ini menggunakan checkpoint character-LM yang disusun oleh Stanford NLP, versi yang telah direvisi. Selain itu, mesin ini juga menggunakan model yang berisi 1 miliar karakter. Vector kata yang digunakan juga merupakan vector ConLL17, yang dibatasi hanya pada 250,000 entri yang telah dikonfigurasi. [Repositori model Stanford](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models) menyatakan bahwa mesin ini menggunakan Apache-2.0 sebagai frameworknya. Lisensi yang digunakan adalah [Stanza License](../../../public/licenses/stanza/LICENSE).

Port Lingfern mengonversi operasi neural ke ONNX dan melakukan kuantisasi bobot-bobot yang dipilih ke penyimpanan berbit 8. Browser mempertahankan kendala transisi greedy berurutan dari Stanza. Paket UDPipe yang diinstal secara terpisah menyediakan kata-kata dan label POS berdasarkan Penn Treebank. Parser tidak mengeluarkan ikatan perpindahan atau jejak. Editor memverifikasi keabsahan kata dan mempertahankan pohon aturan yang ada ketika mengandung perpindahan.

Model berjalan secara lokal dengan build CPU WebAssembly dari [ONNX Runtime Web 1.31.1](https://registry.npmjs.org/onnxruntime-web/1.31.1). [Lisensi MIT](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE) dan [peringatan pihak ketiga](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt).

---
title: "Pengurai Charniak dan model WSJ bahasa Inggris"
description: "Kapan pengurai ringan dapat digunakan dan bagaimana editor memeriksa pohon yang dihasilkan."
---

Charniak berjalan di perangkat tanpa UDPipe. Pengurai ini memakai tahap pertama BLLIP dan model WSJ bahasa Inggris. Paket tidak menyertakan modul pemeringkatan ulang atau model lain.

Editor mencocokkan kata dengan teks asli dan memetakan label verba bantu yang dikenali ke label Penn Treebank. Jika ada indikasi perpindahan, editor menandainya pada pohon hasil model. Editor memakai aturan bawaan jika kata tidak cocok, struktur pohon tidak valid, atau label verba bantu tidak dapat ditentukan.

- [BLLIP](https://github.com/BLLIP/bllip-parser/tree/0eb1ed848a7be0f222e23d451d786a6a0ac24e08) · [Kevin Kwok](https://github.com/antimatter15/charniak-emscripten/tree/786e47c7ffdffd67ddaaea43d698f535f39c245c) · [C++](../../../public/tree-parser/charniak-binding.cpp) · [Apache-2.0](../../../public/resources/tree-constituency-v1/LICENSE.txt) · [NOTICE](../../../public/resources/tree-constituency-v1/NOTICE.txt)
- [Emscripten](../../../public/resources/tree-constituency-v1/LICENSE-emscripten.txt) · [musl](../../../public/resources/tree-constituency-v1/LICENSE-musl.txt) · [libc++](../../../public/resources/tree-constituency-v1/LICENSE-libcxx.txt) · [libc++abi](../../../public/resources/tree-constituency-v1/LICENSE-libcxxabi.txt)

`model.bin` · SHA-256 `f4e5a31887832b735dde42c927f0c2163a3cb5f4bcbcacba715c7847e91b739e`

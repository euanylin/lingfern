---
title: "Penandaan kelas kata dan analisis dependensi dengan UDPipe"
description: "Periksa versi model UD bahasa Inggris, data pelatihan, verifikasi berkas, serta lisensi model dan lingkungan eksekusi WebAssembly."
---

`english.udpipe` adalah model bahasa Inggris BNOSAC UD 2.1 dengan nama `english-ud-2.1-20180111.udpipe` dari [bnosac/udpipe.models.ud](https://github.com/bnosac/udpipe.models.ud/tree/1fe8235746b37af642c906c2fb6080cf65013306) tanpa perubahan. Lisensi khusus model ini adalah [CC BY-SA 4.0](../../../public/resources/tree-parser-v1/LICENSE-model.txt). SHA-256: `20432a6f87b1f258927207b8fbd2dc21ebff9722b381b7a36cef34c8c9a380dc`

Pengujian menggunakan annotasi [Universal Dependencies English](https://github.com/UniversalDependencies/UD_English-EWT) (CC BY-SA 4.0) dan [fastText Wikipedia word vectors](https://fasttext.cc/docs/en/pretrained-vectors.html) (CC BY-SA 3.0). Lihat [resep pelatihan asli](https://github.com/bnosac/udpipe.models.ud/blob/1fe8235746b37af642c906c2fb6080cf65013306/src/english/train.R).

Eksekutif WebAssembly yang terlampir adalah [UDPipe v1.3.1](https://github.com/ufal/udpipe/tree/v1.3.1), [MPL-2.0](../../../public/resources/tree-parser-v1/LICENSE-engine.txt). [Sumber dan pembangunan yang sesuai](../../../public/tree-parser/README.md).

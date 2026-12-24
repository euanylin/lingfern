---
title: "Pengurai sintaksis bahasa Inggris di perangkat"
description: "Bandingkan pengurai konstituen, dependensi, dan derivasi CCG. Periksa sumber daya yang dibutuhkan dan urutan pemilihan model secara otomatis."
---

Editor ketergantungan bahasa Inggris dapat menggunakan UDPipe secara mandiri atau dengan [paket ketergantungan Stanza](../../../public/resources/tree-dependency-v1/README.md). [Paket konsistensi Stanza](../../../public/resources/tree-stanza-v1/README.md) serta parser AJ-BERT juga menggunakan UDPipe. Jaga paket bersama terinstal saat beralih antara keduanya. Aturan bawaan tetap tersedia tanpa perlu unduhan model.

## AJ-BERT {#aj-bert}

Pada perangkat yang didukung, pilihan otomatis memberikan prioritas pertama untuk instalasi AJ-BERT yang lengkap terhadap pohon konstituen bahasa Inggris. Untuk menggunakan parser lain, pilih parser tersebut di editor. Perubahan pengaturan ini akan mempertahankan pohon yang sudah ada. Pembuatan instruksi instalasi sebelumnya di [catatan paket asli](../../../public/resources/tree-aj-bert-v1/README.md) menjelaskan pilihan manual yang digunakan saat paket tersebut dibuat.

Pengurai mengadaptasi [model attach-juxtapose buatan Kaiyu Yang dan Jia Deng](https://github.com/princeton-vl/attach-juxtapose-parser) serta [enkoder BERT dari Google](https://huggingface.co/google-bert/bert-large-uncased) untuk inferensi lokal pada CPU. [Catatan konversi](../../../public/resources/tree-aj-bert-v1/NOTICE.txt) · [Lisensi pengurai](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) · [Lisensi BERT](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt)

## Tata letak dan penyuntingan pohon {#tree-layout-and-editing}

Editor mengikuti [Hierplane](https://github.com/allenai/hierplane) (Apache-2.0) untuk mengurutkan ulang simpul saudara dan mengganti induk simpul. Tata letaknya mengadaptasi [port JavaScript](https://github.com/stetrevor/non-layered-tidy-tree-layout) oleh Michael Wong dari [algoritma Java domain publik](https://github.com/cwi-swat/non-layered-tidy-trees/blob/e84be1bb8cc825fbe16ff000443cb8cf25ce8dd8/treelayout/algorithm/Paper.java#L3-L8) karya A.J. van der Ploeg. [Lisensi port](../../../public/licenses/non-layered-tidy-tree-layout@2.0.2/LICENSE)

## Membangun UDPipe {#building-udpipe}

UDPipe 1.3.1 dan bridge Embind didistribusikan di bawah [Mozilla Public License 2.0](../../../public/tree-parser/LICENSE-engine.txt). Dapatkan sumber kode engine lengkap dari [UFAL UDPipe v1.3.1](https://github.com/ufal/udpipe/tree/v1.3.1). Pengikat yang termasuk tidak berubah dari [udpipe-wasm](https://github.com/exp-ouroborous/udpipe-wasm/tree/d4cc8b12b2f591c860e74b2e925ebd82dca872b6). Lingfern mengompilasi modul ES untuk Worker khusus dan menonaktifkan evaluasi JavaScript dinamis.

Menggunakan Emscripten 6.0.1, dalam direktori yang mengandung sumber `udpipe-1.3.1` yang diekstraksi dan [binding.cpp](../../../public/tree-parser/binding.cpp):

```sh
make -C udpipe-1.3.1/src_lib_only udpipe.cpp
em++ -Oz -std=c++17 udpipe-1.3.1/src_lib_only/udpipe.cpp binding.cpp -Iudpipe-1.3.1/src_lib_only --bind \
  -s MODULARIZE=1 -s EXPORT_ES6=1 -s EXPORT_NAME=createUDPipe -s ENVIRONMENT=worker \
  -s ALLOW_MEMORY_GROWTH=1 -s MAXIMUM_MEMORY=268435456 -s FORCE_FILESYSTEM=1 -s INVOKE_RUN=0 \
  -s DYNAMIC_EXECUTION=0 -s 'EXPORTED_RUNTIME_METHODS=["FS"]' -o udpipe.js
```

Instal kedua output tersebut sebagai `tree-parser/udpipe-v1.js` dan `resources/tree-parser-v1/udpipe.wasm`. [Model dan atributnya](../../../public/resources/tree-parser-v1/README.md) dibagikan secara terpisah.

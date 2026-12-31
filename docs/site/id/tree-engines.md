---
title: "Pengurai sintaksis bahasa Inggris di perangkat"
description: "Bandingkan pengurai konstituen, dependensi, dan derivasi CCG. Periksa sumber daya yang dibutuhkan dan urutan pemilihan model secara otomatis."
---

Untuk pohon dependensi bahasa Inggris, editor mencoba [model dependensi Stanza](../../../public/resources/tree-dependency-v1/README.md) terlebih dahulu, lalu UDPipe. Biarkan UDPipe tetap terpasang karena kedua model Stanza dan AJ-BERT memerlukannya. Derivasi CCG menggunakan [Hol-CCG](../../../public/resources/tree-hol-ccg-v1/README.md). Aturan bawaan berfungsi tanpa mengunduh model.

## AJ-BERT {#aj-bert}

Untuk pohon konstituen bahasa Inggris, editor secara otomatis memilih model pertama yang kompatibel dan siap digunakan dalam urutan [AJ-BERT](../../../public/resources/tree-aj-bert-v1/README.md), [model konstituen Stanza](../../../public/resources/tree-stanza-v1/README.md), lalu [Charniak](../../../public/resources/tree-constituency-v1/README.md). Jika AJ-BERT terpilih tetapi tidak menghasilkan analisis yang valid, editor melewati Stanza untuk kalimat itu dan mencoba Charniak jika terpasang. Jika perlu, editor memakai aturan bawaan. Mengganti pengurai tidak mengubah pohon saat ini.

Pengurai mengadaptasi [model attach-juxtapose buatan Kaiyu Yang dan Jia Deng](https://github.com/princeton-vl/attach-juxtapose-parser) serta [enkoder BERT dari Google](https://huggingface.co/google-bert/bert-large-uncased) untuk inferensi lokal pada CPU. [Catatan konversi](../../../public/resources/tree-aj-bert-v1/NOTICE.txt) · [Lisensi pengurai](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) · [Lisensi BERT](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt)

## Tata letak dan penyuntingan pohon {#tree-layout-and-editing}

Pengurutan ulang simpul bersaudara dan penggantian simpul induk mengacu pada [Hierplane](https://github.com/allenai/hierplane) (Apache-2.0). Tata letak pohon mengadaptasi [implementasi JavaScript](https://github.com/stetrevor/non-layered-tidy-tree-layout) oleh Michael Wong berdasarkan [algoritma Java domain publik](https://github.com/cwi-swat/non-layered-tidy-trees/blob/e84be1bb8cc825fbe16ff000443cb8cf25ce8dd8/treelayout/algorithm/Paper.java#L3-L8) karya A.J. van der Ploeg. [Lisensi implementasi](../../../public/licenses/non-layered-tidy-tree-layout@2.0.2/LICENSE)

## Membangun UDPipe {#building-udpipe}

[Mesin UDPipe](https://github.com/ufal/udpipe/tree/v1.3.1) dan [penghubung Embind](../../../public/tree-parser/binding.cpp) dari [udpipe-wasm](https://github.com/exp-ouroborous/udpipe-wasm/tree/d4cc8b12b2f591c860e74b2e925ebd82dca872b6) tersedia berdasarkan [Mozilla Public License](../../../public/tree-parser/LICENSE-engine.txt). Worker memuat modul ES dengan evaluasi kode dinamis yang dinonaktifkan.

Jalankan [skrip kompilasi](../../../scripts/build-udpipe.mjs) dari direktori utama proyek dengan menyertakan jalur ke kode sumber yang telah diekstrak. Skrip menampilkan jalur direktori sementara yang berisi kedua berkas. [Model beserta atribusinya](../../../public/resources/tree-parser-v1/README.md) tersedia secara terpisah.

```sh
node scripts/build-udpipe.mjs /path/to/udpipe
```

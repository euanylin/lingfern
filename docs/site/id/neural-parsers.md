---
title: "Membangun ulang paket pengurai berbasis jaringan saraf"
description: "Bandingkan dependensi Stanza dan Hol-CCG, tentukan berkas masukan, dan periksa apakah paket untuk peramban dapat dihasilkan kembali secara konsisten."
---

[Editor](../../../docs/structure-tree.md#选择英语离线分析器) memilih pengurai bahasa Inggris yang terpasang menurut jenis pohon. Dua paket Stanza memiliki tugas berbeda. Keduanya memerlukan UDPipe, demikian pula AJ-BERT. Hol-CCG memakai tokenizer sendiri. [Kamus morfologi lokal](../../../docs/tree-analyzers.md) didistribusikan terpisah dari model sintaksis ini.

Pada perangkat yang didukung, pilihan otomatis memilih parser [AJ-BERT parser](../../../scripts/tree-neural/aj-bert/README.md) yang lengkap terinstal untuk pohon konstituen bahasa Inggris. Model berlapis-24 ini menggunakan kernel WebAssembly langsung, sembilan bagian yang dikemas, dan instalasi UDPipe terpisah. Langkah-langkah ONNX di bawah ini mencakup model lainnya.

## Masukan untuk mereproduksi build secara persis {#inputs-for-an-exact-rebuild}

- Hol-CCG menggunakan [versi sumber 0213ca8](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26) serta [titik kontrol RoBERTa-base yang berada di 5d8a7ea](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4). Aturan-aturan yang terdapat dalam model sumber tersebut juga digunakan.
- Stanza constituency menggunakan file model bahasa Inggris [pinned](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models). Direktori checkpoint adalah direktori model lokal `en` yang mengandung `constituency/ptb3-revised_charlm.pt`, `pretrain/conll17.pt`, serta `forward_charlm/1billion.pt` dan `backward_charlm/1billion.pt`.
- Stanza dependency menggunakan versi perbaikan model bahasa Inggris yang [terpisah](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models). Let `pos/ewt_nocharlm.pt`, `depparse/ewt_nocharlm.pt`, dan `pretrain/conll17.pt` di bawah direktori `en` yang terpisah. [Ekspor](../../../scripts/tree-neural/export_dependency.py) memeriksa SHA-256 dari semua tiga file sebelum memuatnya.
- Letakan dependensi Stanza dan Hol-CCG dalam Python di lingkungan lokal masing-masing. Gunakan hanya checkpoint yang sudah divalidasi dan diatur kunci saat memuat file model native.
- Periksa [kata-kata vektor CoNLL 2017](../../../public/resources/tree-dependency-v1/README.md#word-vectors-and-noncommercial-use) secara independen dari pernyataan Apache-2.0 di repositori model. Kedua paket Stanza menggunakan embeddings ini. Periksa penggunaan dan distribusi terhadap [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) sebelum diluncurkan.
- Browser menggunakan versi ONNX Runtime Web yang di-pin untuk CPU WASM dan tokenizers dari Hugging Face. Modul yang di-embed adalah `dist/ort.wasm.bundle.min.mjs` dan `dist/tokenizers.min.mjs`, dengan referensi source-map-nya dihilangkan. Gunakan berkas `dist/ort-wasm-simd-threaded.wasm` asli dari build npm ONNX Runtime yang sama. Saat membuat paket, Node menjalankan `scripts/portable-wasm.mjs` untuk memeriksa hash masukan dan mengganti jalur build dalam pesan diagnostik dengan jalur relatif yang sama panjang. Kode yang dijalankan dan bobot model tetap sama.

## Persiapan dan verifikasi {#stage-and-verify}

Buat lingkungan Python terpisah dengan keterbatasan masing-masing.

```sh
# Hol-CCG
python -m pip install 'torch==2.13.0' 'transformers==5.14.1' 'onnx==1.23.2' 'numpy==2.5.5'
# Stanza constituency
python -m pip install 'stanza==1.15.1' 'torch==2.15.0' 'onnx==1.23.2' 'numpy==2.5.5'
# Stanza dependency (Python 3.13)
python -m pip install 'stanza==1.15.1' 'torch==2.15.0' 'onnx==1.23.0' 'numpy==2.5.5'
```

Gunakan file WASM, bundle, dan tokenizer yang sesuai dari paket browser yang di-pegang.

```sh
npm pack onnxruntime-web@1.31.1 @huggingface/tokenizers@0.2.0
```

Jalankan setiap exporter di lingkungan Python yang terpisah. Dari akar repositori, arahkan contoh ke input lokal yang telah diverifikasi dan direktori ekspor serta penyimpanan sementara yang baru di luar aplikasi. `$ort_wasm` adalah file WASM ONNX Runtime asli. Untuk Hol-CCG, `$checkpoint` juga harus mengandung file tokenizer.

```sh
python scripts/tree-neural/export_hol_ccg.py "$checkpoint" "$exported"
python scripts/tree-neural/package_models.py hol-ccg "$exported" "$ort_wasm" "$staged" --checkpoint "$checkpoint"

python scripts/tree-neural/export_stanza.py "$stanza_en" "$stanza_exported"
python scripts/tree-neural/package_models.py stanza "$stanza_exported" "$ort_wasm" "$stanza_staged"

python scripts/tree-neural/export_dependency.py "$dependency_en" "$dependency_exported"
python scripts/tree-neural/package_models.py dependency "$dependency_exported" "$ort_wasm" "$dependency_staged"
```

Worker ketergantungan dalam bahasa Inggris menggunakan batas kata, lemma, dan fallback dari output UDPipe asli. Dua sesi ONNX berbagi satu tabel vektor yang dikuantisasi berdasarkan baris. Worker hanya memperluas baris-baris untuk kalimat ini, memetakan indeks XPOS dari tagger ke kosakata parser, dan mendekode pohon penyebaran maksimum dengan satu akar. Lihat [peringatan paket](../../../public/resources/tree-dependency-v1/README.md) dan [cek decoder](../../../tests/tree-dependency-decoder.test.mjs). Jaga graf, metadata, chunk vektor, dan runtime tetap bersama. Untuk memulihkan secara lokal, hapus hanya paket ketergantungan Stanza di Konten Offline. Paket UDPipe yang independen tetap berfungsi.

Ketika mengintegrasikan paket yang telah diverifikasi, pertahankan deskripsi penghargaan dan lisensi di README-nya. Regenerasi manifest offline dan katalog runtime dengan `npm run offline:manifest` dan `npm run resources:catalogue`, kemudian jalankan kembali periksa kalimat murni dan editor offline. Stanza dan Hol-CCG menggunakan unduhan Library yang telah diverifikasi secara individual. Lihat [paket sumber](../../../community-content.md#reference-resources) dan regresi [sembilan pandangan](../../../tests/tree-nine-form-audit.test.ts).

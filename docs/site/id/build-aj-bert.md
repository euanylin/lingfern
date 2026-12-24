---
title: "Pembuatan AJ-BERT dan verifikasi inferensi luring"
description: "Buat ulang berkas model terkompresi, bandingkan hasil numerik, lalu uji analisis konstituen bahasa Inggris tanpa jaringan pada perangkat yang sesuai."
---

Pada perangkat yang didukung, [pemilihan otomatis](../../../public/tree-parser/README.md#aj-bert) menggunakan AJ-BERT ketika model dan UDPipe sudah siap. Untuk perbandingan terpisah, pilih parser secara eksplisit di editor dan konfirmasi mesin aktif pada pohon hasil.

Dua kernel WebAssembly khusus, potongan parameter berjumlah sembilan, kamus, dan deskripsi tensor membentuk satu model yang di-version. Simpan file [peringatan dan lisensi model](../../../public/resources/tree-aj-bert-v1/README.md) bersamanya. Hanya [paket UDPipe](../../../public/resources/tree-parser-v1/README.md) yang dibutuhkan untuk penandaan POS. [Charniak](../../../public/resources/tree-constituency-v1/README.md) menyediakan fallback opsional. Jalur AJ tidak menggunakan Stanza, vektor eksternal, atau server.

## Mereproduksi paket {#reproduce-the-pack}

Gunakan input lokal yang telah diverifikasi di luar pohon publik dan pohon rilis. Tetapkan `inputs` ke direktori yang mengandung dua file ini. Tidak ada langkah build atau test yang mengunduh checkpoint.

| File | Sumber | SHA-256 |
| --- | --- | --- |
| `ptb_bert_graph.pth` | [Periksa penulis di 2a1f6bc](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) | `c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016` |
| `vocab.txt` | [BERT besar tanpa pengaturan huruf](https://huggingface.co/google-bert/bert-large-uncased) | `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3` |

Host referensi tersebut adalah macOS arm64 dengan Python 3.13.14, torch 2.13.0, numpy 2.5.1, tokenizers 0.21.4, Apple clang 21.0.0 (clang-2100.5.3.3), Zig 0.14.1 dan Node 24.24.0. Gunakan tergantung pada ketergantungan JS yang terinstal. Ekspor memeriksa digest input sebelum memuat di CPU dengan mode hanya bobot PyTorch. Ini hanya menyimpan parameter inferensi dan kamus label.

Dijalankan dari akar repositori. Gunakan direktori privat `stage` yang baru. Titik `python`, `clang` dan `zig` pada alat yang dipinjam atau berikan jalur kompiler menggunakan `--cc` dan `--zig`.

```sh
set -eu
tools=scripts/tree-neural/aj-bert
pack=public/resources/tree-aj-bert-v1
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 PYTHONDONTWRITEBYTECODE=1
for run in 1 2; do
  python "$tools/export.py" "$inputs" "$stage/model$run" --work "$stage/build$run"
done
for first in "$stage/model1/"*; do
  file=$(basename "$first")
  cmp "$first" "$stage/model2/$file"
  cmp "$first" "$pack/$file"
done
node "$tools/verify.mjs" "$stage/model1"
```

Pembangunan menghasilkan 320 kalimat kalibrasi sintetik dengan seed 1220 dalam batch-batch sebanyak 16. Menghemat lapisan 0 hingga 23 dan menggunakan momen kedua, urutan aktivasi turun, 1.5% penurunan, blok-blok 128 kolom dan tiga perbaikan skala baris. Embedding dan enam matriks utama per lapisan BERT menggunakan kode 3-bit. Tabel posisi, proyeksi tugas, dan lapisan grafik menggunakan kode 4-bit. Skala, bias, dan normalisasi tetap menggunakan bilangan berpembulatan. Pencarian skala native menggunakan urutan reduksi cepat matematika aslinya. Implementasi perhatian browser menonaktifkan kontraksi dan matematika cepat.

Ukuran parameter yang diharapkan adalah 148,788,404 byte dan SHA-256 adalah `82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84`. Perbedaan kompilasi atau numerik memerlukan evaluasi ulang. Jangan overwrite versi yang telah dirilis. Bersama, [worker](../../../public/tree-parser/aj-bert-v1.js), [decoder](../../../public/tree-parser/aj-bert-model-v1.js) dan manifest menentukan struktur model, kernel, kamus, dan input POS. Format baru membutuhkan skrip yang kompatibel dan di-versi secara terpisah, aturan header, serta jalur aset.

## Pemeriksaan numerik dan uji penerimaan luring {#numerical-checks-and-offline-acceptance}

Perintah di atas memeriksa aritmatika kernel, pengekstrakan bit, dan perhatian, lalu membandingkan penggunaan graf dengan perhitungan ulang penuh, serta menguji kedua jalur SIMD pada teks sintetik. Gunakan `--kernels` sebagai argumen kedua setelah direktori pack untuk pemeriksaan kernel cepat. Untuk perbandingan float opsional, gunakan array JSON privat berisi `id` dan `text`. Simpan semua input pada tingkat kalimat dan hasil sementara di direktori penyimpanan privat.

```sh
node --input-type=module - "$stage" <<'JS'
import { readFileSync, writeFileSync } from 'node:fs'
import { treebankTokens } from './public/tree-parser/hol-ccg-tokenizer-v1.js'
const dir = process.argv[2]
const data = JSON.parse(readFileSync(dir + '/speed.json', 'utf8'))
const tokens = data.map(({id, text}) => ({ id, leaves: treebankTokens(text) }))
writeFileSync(dir + '/leaves.json', JSON.stringify(tokens), { flag: 'wx' })
JS
python "$tools/reference.py" "$inputs" "$stage/leaves.json" "$stage/float.jsonl"
node "$tools/verify.mjs" "$pack" "$stage/leaves.json" "$stage/float.jsonl"
npm run build
npm run check:dist
for mode in aj standard light solo; do
  node "$tools/benchmark.mjs" "$mode" "$stage/speed.json"
done
```

Pemeriksaan float membandingkan ID WordPiece dan akhir kata. Perbedaan dalam tindakan grafik antara float dan bobot kuantisasi dihitung secara terpisah. Grafik lengkap kuantisasi, grafik yang disimpan, dan pelaksanaan SIMD yang ketat harus konsisten. Untuk penerimaan kasus 754, kirim array terurut dengan `id`, `text` (atau `source`) dan opsional `gold` dalam format Penn yang digunakan oleh [project scorer](../../../scripts/tree-constituency-evaluation.mjs). Skrip ini memulai server loopback, menginstal paket nyata, menutup halaman instalasi, dan menjalankan parser serta worker editor yang dibangun dalam halaman Chrome offline. Skrip hanya mencetak hasil agregat dan ringkasan. Atur `AJ_BENCH_PYTHON` ke interpreter Python dengan psutil untuk mengambil sampel RSS renderer terbesar setiap 25 ms.

Pengujian waktu menggunakan posisi berbasis satu 1–124, 430 dan 452 dalam urutan kasus 754. Permintaan pertama mencakup membaca model yang sudah disimpan. Hitung median dan nilai P95 terdekat berdasarkan peringkat pada sisa 125. Putar mode AJ, standar, dan ringan di tiga proses browser yang baru per mode. Laporkan median dan run terburuk secara terpisah. Pemasangan, pengeditan halaman penuh, dan pembatalan ditangani oleh [uji coba browser](../../../tests/browser/tree-aj-bert.spec.ts).

## Pengemasan dan pemulihan versi sebelumnya {#packaging-and-rollback}

Simpan empat file atribusi dari direktori versi bersama dengan file 13 yang dihasilkan. Daftarkan pengganti apa pun di [sumber daya offline](../../../scripts/offline-resources.mjs), keluarkan dari [penghasilan ZIP](../../../scripts/resource-packs.mjs) dan jalankan `npm run offline:manifest`, `npm run resources:catalogue`, `npm run offline:check`, `npm run packs:check`, dan `npm run resources:check`. Periksa [kredit komponen](../../../content/about-credits.json), CSP dan [buku panduan rilis](../../../docs/release-runbook.md) sebelum distribusi. Paket ini tidak mencakup checkpoint asli, state optimizer, teks Penn Treebank atau bahan evaluasi.

Untuk menghentikan penggunaan AJ-BERT secara lokal, pilih parser konstituen lain yang telah diinstal atau aturan bawaan. Fitur ini bekerja secara offline dan menyimpan pohon yang telah diedit serta ketergantungan yang telah diinstal. Kembali ke pilihan otomatis untuk memulihkan urutan biasa. Dalam pengembalian versi, hentikan penawaran versi yang terpengaruh, tetapkan versi cache yang kompatibel, dan restore skrip serta katalog terakhir yang telah divalidasi. Jika paket hilang atau tidak kompatibel, akan fallback ke pemrosesan lokal tanpa perbaikan jaringan.

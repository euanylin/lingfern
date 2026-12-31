---
title: "Pembuatan AJ-BERT dan verifikasi inferensi luring"
description: "Buat ulang berkas model terkompresi, bandingkan hasil numerik, lalu uji analisis konstituen bahasa Inggris tanpa jaringan pada perangkat yang sesuai."
---

Pada perangkat yang didukung, [pemilihan otomatis](../../../public/tree-parser/README.md#aj-bert) menggunakan AJ-BERT ketika model dan UDPipe sudah siap. Untuk perbandingan terpisah, pilih parser secara eksplisit di editor dan konfirmasi mesin aktif pada pohon hasil.

Dua kernel WebAssembly khusus, sembilan bagian parameter, kosakata, dan deskripsi tensor membentuk satu model. Sertakan [pemberitahuan dan lisensi model](../../../public/resources/tree-aj-bert-v1/README.md) dalam paket. Penandaan kelas kata hanya memerlukan [paket UDPipe](../../../public/resources/tree-parser-v1/README.md) yang terpisah. [Charniak](../../../public/resources/tree-constituency-v1/README.md) dapat digunakan sebagai pengurai cadangan. AJ tidak menggunakan Stanza, vektor eksternal, atau server.

## Mereproduksi paket {#reproduce-the-pack}

Simpan berkas masukan lokal yang telah diverifikasi di luar direktori publik dan direktori rilis. Atur `inputs` ke direktori yang berisi kedua berkas berikut. Proses kompilasi dan pengujian tidak mengunduh checkpoint.

| File | Sumber | SHA-256 |
| --- | --- | --- |
| `ptb_bert_graph.pth` | [Checkpoint penulis pada commit 2a1f6bc](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) | `c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016` |
| `vocab.txt` | [BERT large uncased](https://huggingface.co/google-bert/bert-large-uncased) | `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3` |

Gunakan [konfigurasi alat acuan](../../../scripts/tree-neural/aj-bert/toolchain.json) dan dependensi JavaScript yang terpasang dalam proyek. Pengekspor memeriksa hash berkas masukan, memuat bobot di CPU dengan mode khusus bobot PyTorch, lalu hanya menyimpan parameter inferensi dan label.

Jalankan perintah dari direktori utama repositori dan gunakan direktori privat baru untuk `stage`. Pastikan `python`, `clang`, dan `zig` mengarah ke alat yang ditentukan. Jalur kompiler juga dapat diberikan melalui `--cc` dan `--zig`.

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

Proses build menghasilkan 320 kalimat sintetis untuk kalibrasi dengan seed 1220, dalam kelompok berisi 16 kalimat. Lapisan 0 hingga 23 dipertahankan. Proses ini menggunakan momen kedua, urutan aktivasi menurun, redaman 1.5%, blok berisi 128 kolom, dan tiga tahap penyempurnaan skala tiap baris. Embedding dan enam matriks utama setiap lapisan BERT menggunakan kode 3-bit. Tabel posisi, proyeksi tugas, dan lapisan graf menggunakan kode 4-bit. Skala, bias, dan parameter normalisasi tetap dalam format titik mengambang. Pencarian skala pada kode native mempertahankan urutan reduksi asli dalam mode fast-math. Implementasi atensi di peramban menonaktifkan penggabungan operasi aritmetika dan fast-math.

Ukuran parameter yang diharapkan adalah 148.788.404 byte dan SHA-256 adalah `82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84`. Perbedaan kompilasi atau numerik memerlukan evaluasi ulang. Jangan overwrite versi yang telah dirilis. Bersama, [Web Worker](../../../public/tree-parser/aj-bert-v1.js), [dekoder](../../../public/tree-parser/aj-bert-model-v1.js) dan manifest menentukan struktur model, kernel, kamus, dan input POS. Format baru membutuhkan skrip yang kompatibel dan di-versi secara terpisah, aturan header, serta jalur aset.

## Pemeriksaan numerik dan uji penerimaan luring {#numerical-checks-and-offline-acceptance}

Perintah terakhir dalam blok di atas menjalankan `verify.mjs` untuk memeriksa aritmetika kernel, pembacaan bit, dan mekanisme atensi. Skrip membandingkan penggunaan ulang graf dengan penghitungan ulang seluruh graf, lalu menguji kedua jalur SIMD pada teks sintetis. Untuk memeriksa kernel saja, berikan `--kernels` sebagai argumen kedua setelah direktori paket. Untuk perbandingan opsional dengan bobot titik mengambang, simpan larik JSON privat berisi rekaman dengan `id` dan `text` di `$stage/speed.json`. Simpan masukan dan hasil sementara tiap kalimat di direktori kerja privat.

```sh
node --input-type=module - "$stage" <<'JS'
import { readFileSync, writeFileSync } from 'node:fs'
import { treebankTokens } from './public/tree-parser/hol-ccg-tokenizer-v1.js'
const dir = process.argv[2]
const data = JSON.parse(readFileSync(dir + '/speed.json', 'utf8'))
const tokens = data.map(({id, text, source}) => ({ id, leaves: treebankTokens(text ?? source) }))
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

Skrip `verify.mjs` membandingkan ID WordPiece dan posisi akhir kata. Nilai `matchingFloatActions` menunjukkan jumlah contoh dengan urutan tindakan pembentukan pohon yang sepenuhnya sama saat menggunakan bobot titik mengambang dan bobot terkuantisasi. Dengan bobot terkuantisasi, penghitungan ulang graf lengkap, penggunaan ulang graf dalam tembolok, dan eksekusi SIMD ketat harus menghasilkan pohon yang sama.

Untuk menguji 754 contoh, berikan larik terurut ke `benchmark.mjs`. Tiap rekaman memuat `id` dan `text` (atau `source`). Untuk menghitung F1, sertakan `gold` pada setiap rekaman dalam format Penn bertingkat yang digunakan [alat penilaian proyek](../../../scripts/tree-constituency-evaluation.mjs). Skrip menjalankan server lokal pada alamat loopback, memasang paket asli, menutup halaman pemasangan, lalu menjalankan pengurai dan Worker editor hasil kompilasi di halaman Chrome luring. Keluaran hanya memuat hasil agregat dan nilai hash. Atur `AJ_BENCH_PYTHON` ke jalur interpreter Python yang memiliki psutil untuk mengambil sampel RSS tertinggi dari satu proses perender setiap 25 milidetik.

Untuk mengukur waktu, gunakan sampel terpisah dari keseluruhan 754 contoh.

```sh
node --input-type=module - "$stage" <<'JS'
import { readFileSync, writeFileSync } from 'node:fs'
const dir = process.argv[2]
const data = JSON.parse(readFileSync(dir + '/speed.json', 'utf8'))
if (!Array.isArray(data) || data.length !== 754) throw Error('Expected 754 cases')
const sample = [...data.slice(0, 124), data[429], data[451]]
writeFileSync(dir + '/timing.json', JSON.stringify(sample), { flag: 'wx' })
JS
for mode in aj standard light  standard light aj  light aj standard; do
  node "$tools/benchmark.mjs" "$mode" "$stage/timing.json"
done
```

Pertahankan urutan kalimat dalam setiap perbandingan. Dengan penomoran mulai dari 1, pilih contoh 1–124, 430, dan 452 dari 754 contoh. Waktu permintaan pertama mencakup pembacaan model dari tembolok. Hitung median dan P95 dengan metode peringkat terdekat untuk 125 permintaan berikutnya. Rotasikan urutan mode AJ, standar, dan ringan sesuai perulangan di atas. Jalankan setiap mode tiga kali dengan proses peramban baru setiap kali. Laporkan median dan hasil terburuk secara terpisah. [Pengujian peramban](../../../tests/browser/tree-aj-bert.spec.ts) mencakup pemasangan, penyuntingan satu halaman penuh, dan pembatalan.

## Pengemasan dan pemulihan versi sebelumnya {#packaging-and-rollback}

Simpan empat berkas atribusi dari direktori paket bersama 13 berkas yang dihasilkan. Daftarkan paket pengganti di [sumber daya luring](../../../scripts/offline-resources.mjs), kecualikan paket itu dari [pembuatan ZIP](../../../scripts/resource-packs.mjs), lalu jalankan `npm run offline:manifest`, `npm run resources:catalogue`, `npm run offline:check`, `npm run packs:check`, dan `npm run resources:check`. Periksa [atribusi komponen](../../../content/about-credits.json), CSP, dan [panduan rilis](../../../docs/release-runbook.md) sebelum distribusi. Paket ini tidak mencakup checkpoint asli, status pengoptimal, teks Penn Treebank, atau bahan evaluasi.

Untuk berhenti menggunakan AJ-BERT di perangkat ini, pilih pengurai konstituen lain yang terpasang atau aturan bawaan. Pilihan ini tersedia secara luring dan mempertahankan pohon yang telah disunting serta dependensi yang terpasang. Kembali ke pemilihan otomatis untuk memulihkan urutan biasa. Saat membatalkan rilis, hentikan distribusi paket yang bermasalah, pertahankan salinan yang kompatibel dalam tembolok, lalu pulihkan skrip dan katalog terakhir yang sudah diverifikasi secara bersamaan. Jika paket hilang atau tidak kompatibel, editor menggunakan pengurai lokal cadangan tanpa mencoba memperbaiki paket melalui jaringan.

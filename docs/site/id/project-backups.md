---
title: "Pencadangan dan pemulihan kode sumber proyek"
description: "Buat dan verifikasi salinan kode sumber, pulihkan ke direktori baru, lalu periksa rantai cadangan, batas penyimpanan, dan kapasitas tersisa."
---

`npm run backup` mengembalikan titik pemulihan. Periksa kapasitas dengan `npm run backup -- --status`. Jaga rantai induk tetap utuh. [Profil browser](../../../README.md#readme-backup), rahasia, bukti pribadi, dan data produksi membutuhkan rencana pemulihan yang terpisah.

Jalankan perintah sebelum mengedit dan kembali sebelum pengiriman. Catat nama snapshot yang dikembalikan. Pohon kerja yang tidak berubah dapat mengembalikan nama yang sama dua kali. Bangun kembali situs dari sumber yang dikembalikan setelah menginstal kembali dependensinya. Untuk memindahkan data pelajar, gunakan [profil ZIP](../../../README.md#readme-backup), [eksportasi menulis](../../../docs/writing.md#storage-and-exchange) dan semua sumber daya yang disimpan secara terpisah atau file kunci terenkripsi.

## Pemulihan {#restore}

```sh
node scripts/backup.mjs --restore <UTC-snapshot-name> <new-destination>
```

Verifikasi file yang dipulihkan terhadap hash independen sebelum menghentikan sumber apa pun. Reinstall tergantungnya dan konfigurasikan kredensial secara terpisah.

## Retensi cadangan {#retention}

`npm run backup` menyimpan snapshot lengkap 30 terbaru. Proyek yang tidak berubah memperbarui snapshot terbaru. Pada kapasitas maksimum, backup yang diubah memverifikasi file-file yang diperlukan untuk mengubah snapshot kedua menjadi basis lengkap. Setelah snapshot baru disimpan, ia menerbitkan baseline tersebut dengan nama aslinya dan mengundurkan hanya snapshot terlama. Biarkan ruang untuk baseline lengkap. Jangan hapus direktori induk secara manual.

Backup, restore, dan penggabungan berbagi satu lock. Verifikasi kepemilikan sebelum menghapus lock yang sudah usang. Jalankan kembali proses backup setelah rotasi terputus. Sejarah yang terputus membutuhkan pemeriksaan. Snapshot yang tidak lengkap dan folder backup dengan nama terpisah berada di luar rotasi otomatis.

## Penggabungan cadangan {#consolidation}

Dapatkan persetujuan eksplisit sebelum `node scripts/backup.mjs --compact`. Tindakan ini secara permanen membuang semua titik pemulihan yang lebih tua. Pemulihan terpisah membutuhkan persetujuan terpisah. Tangkap perubahan yang menunggu dengan `npm run backup` setelahnya.

[uji pemulihan](../../../tests/backup.test.mjs)

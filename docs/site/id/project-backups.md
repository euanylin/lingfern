---
title: "Pencadangan dan pemulihan kode sumber proyek"
description: "Buat dan verifikasi salinan kode sumber, pulihkan ke direktori baru, lalu periksa rantai cadangan, batas penyimpanan, dan kapasitas tersisa."
---

`npm run backup` mencadangkan proyek lokal. Periksa jumlah slot yang tersisa dengan `npm run backup -- --status` dan simpan seluruh rantai cadangan induk. [Profil peramban](../../../README.md#readme-backup), rahasia, bukti pribadi, dan data produksi memerlukan cadangan terpisah.

Buat cadangan sebelum menyunting dan sebelum menyerahkan hasil. Catat nama snapshot yang dikembalikan setiap kali. Untuk memindahkan data belajar, gunakan [ZIP profil](../../../README.md#readme-backup), [hasil ekspor dari Menulis](../../../docs/writing.md#storage-and-exchange), serta sumber daya atau berkas kunci terenkripsi yang disimpan terpisah.

## Pemulihan {#restore}

Di shell, isi `SNAPSHOT` hanya dengan nama direktori bertanda waktu UTC di akhir jalur yang ditampilkan oleh perintah pencadangan. Isi `DESTINATION` dengan jalur direktori baru di dalam direktori yang sudah ada.

```sh
node scripts/backup.mjs --restore "$SNAPSHOT" "$DESTINATION"
```

Pilih direktori tujuan yang belum ada. Perintah pemulihan memeriksa hash berkas sumber terhadap manifes sebelum membuat direktori, lalu memeriksa hasil salinan. Bandingkan berkas yang dipulihkan dengan hash yang disimpan terpisah sebelum membuang data asli. Pasang ulang dependensi, atur kredensial secara terpisah, lalu bangun ulang situs.

## Retensi cadangan {#retention}

`npm run backup` menyimpan hingga 30 snapshot lengkap. Berkas yang tidak berubah hanya digunakan kembali setelah diverifikasi. Jika salinan dari snapshot induk hilang atau rusak, snapshot baru mengambil berkas dari direktori kerja tanpa mengubah salinan lama. Saat kapasitas penuh, rotasi memeriksa berkas untuk snapshot tertua kedua terlebih dahulu. Setelah snapshot baru tersimpan, snapshot tertua kedua menjadi dasar lengkap dengan nama yang sama dan hanya yang tertua yang dihapus. Sisakan ruang untuk satu salinan lengkap. Jangan hapus direktori induk secara manual.

Pencadangan, pemulihan, dan penggabungan memakai satu penguncian. Periksa pemilik kunci yang tertinggal sebelum menghapusnya. Jalankan kembali pencadangan jika rotasi terputus. Periksa setiap rantai yang terpisah. Rotasi otomatis melewati snapshot yang belum lengkap dan folder dengan nama lain.

## Penggabungan cadangan {#consolidation}

Dapatkan persetujuan tegas sebelum menjalankan `node scripts/backup.mjs --compact`. Jika rantai lain masih bergantung pada salah satu snapshot tersebut, proses dihentikan sebelum ada perubahan. Perintah ini memeriksa snapshot lengkap terbaru, menyimpan salinan mandiri, lalu menghapus secara permanen semua snapshot lama dalam rantai itu. Rantai lain dan direktori yang belum lengkap tetap disimpan. Penghapusan tambahan memerlukan persetujuan terpisah. Setelah itu, jalankan `npm run backup` untuk mencadangkan perubahan yang belum tersimpan.

[uji pemulihan](../../../tests/backup.test.mjs)

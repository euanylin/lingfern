---
title: "Penyuntingan, penyimpanan, dan ekspor diagram pohon"
description: "Pindahkan simpul dan simpan salinan JSON yang dapat disunting. Ekspor diagram ke SVG, PNG, atau PDF, atau sisipkan kode LaTeX ke dalam makalah."
---

1. Buka pohon di [Pohon struktur](https://lingfern.com/library/trees) dan simpan salinan analisis asli. Klik kanan atau tekan lama simpul untuk mengubah label, menambah atau menghapus simpul.
2. Pilih **Pemindahan**, seret konstituen ke simpul induk baru dan tekan `Esc` untuk keluar. Periksa posisi dan urutan kata. Gunakan **Urungkan** jika salah.
3. Tekan **Simpan** dan beri nama yang mudah dikenali. Cari pohon dalam riwayat di bagian atas [Pustaka](https://lingfern.com/library).
4. Tekan **Ekspor**. Pilih JSON untuk melanjutkan penyuntingan, SVG, PNG atau PDF untuk salindia dan LaTeX untuk makalah. Nama berkas ekspor yang panjang akan dipersingkat dan diberi kode singkat. Anda dapat mengganti namanya sebelum menyimpan tanpa mengubah pohon.

Di **Ekspor**, klik ekstensi di samping nama berkas dan pilih **LaTeX**.

- **Menyisipkan pohon ke dalam makalah** — Pilih **Salin preambel** dan tempelkan isinya sebelum `\begin{document}`. Lalu pilih **Salin kode pohon** dan tempelkan kode di tempat pohon akan ditampilkan.
- **Mengompilasi pohon secara terpisah** — Pilih **Salin dokumen lengkap** dan tempelkan isinya ke berkas `.tex` kosong, atau pilih **Unduh** untuk menyimpan kode sumber yang sama. Kompilasi berkas dengan XeLaTeX.

## Memeriksa perpindahan dan dependensi {#check}

Pada pohon konstituen, aktifkan **Panah pemindahan** dalam **Gaya** untuk memeriksa jejak dan tujuan. Pada pohon dependensi, perpindahan mengubah induk tanpa mengubah urutan kata.

Sebelum mengubah struktur, lihat [aturan penyuntingan tiap jenis pohon](doc:structure-tree).

> [!TIP]
> Draf tanpa nama hanya tersimpan di perangkat ini. Beri nama atau ekspor dan periksa JSON sebelum berpindah perangkat. Gambar tidak menyimpan seluruh informasi penyuntingan.

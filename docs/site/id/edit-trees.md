---
title: "Penyuntingan, penyimpanan, dan ekspor diagram pohon"
description: "Pindahkan simpul dan simpan salinan JSON yang dapat disunting. Ekspor diagram ke SVG, PNG, atau PDF, atau sisipkan kode LaTeX ke dalam makalah."
---

1. Buka pohon di [Pohon struktur](https://lingfern.com/library/trees) dan simpan salinan analisis asli. Klik dua kali pada simpul untuk mengubah label. Untuk menambah atau menghapus simpul, buka menunya dengan klik kanan, tekan lama, atau `Shift+F10`.
2. Jika opsi **Pemindahan** tersedia, aktifkan, lalu seret konstituen ke simpul induk baru dan tekan `Esc` untuk keluar. Periksa posisi dan urutan kata. Gunakan **Urungkan** jika salah.
3. Tekan **Simpan** dan beri nama yang mudah dikenali. Buka **Riwayat** di bagian atas [Pustaka](https://lingfern.com/library). Jika beberapa perangkat menyimpan pohon yang berbeda dengan nama yang sama, buka **Pohon bernama sama yang disimpan di perangkat lain** dan unduh salinan yang ingin Anda simpan dalam format JSON.
4. Tekan **Ekspor**. Pilih JSON untuk melanjutkan penyuntingan, SVG, PNG atau PDF untuk salindia dan LaTeX untuk makalah. Jika nama berkas bawaan terlalu panjang, editor otomatis menyingkatnya dan menambahkan kode pendek. Anda dapat mengganti namanya sebelum menyimpan tanpa mengubah pohon.

Di **Ekspor**, klik ekstensi di samping nama berkas dan pilih **LaTeX**.

- **Menyisipkan pohon ke dalam makalah** — Pilih **Salin preambel** dan tempelkan isinya sebelum `\begin{document}`. Lalu pilih **Salin kode pohon** dan tempelkan kode di tempat pohon akan ditampilkan.
- **Mengompilasi pohon secara terpisah** — Pilih **Salin dokumen lengkap** dan tempelkan isinya ke berkas `.tex` kosong, atau pilih **Unduh** untuk menyimpan kode sumber yang sama. Kompilasi berkas dengan XeLaTeX.

## Memeriksa perpindahan dan dependensi {#check}

Pada pohon konstituen, opsi **Panah pemindahan** dalam **Gaya** hanya muncul jika ada relasi perpindahan atau garis penghubung antardaun yang dapat ditampilkan. Aktifkan opsi ini untuk memeriksa jejak dan posisi tujuan. Pada pohon dependensi, memindahkan simpul mengubah kata inti tanpa mengubah urutan kata.

Sebelum mengubah struktur, lihat [aturan penyuntingan tiap jenis pohon](doc:structure-tree).

> [!TIP]
> Draf tanpa nama hanya tersimpan di perangkat ini. Beri nama atau ekspor dan periksa JSON sebelum berpindah perangkat. Gambar tidak menyimpan seluruh informasi penyuntingan.

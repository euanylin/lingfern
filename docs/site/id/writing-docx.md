---
title: "Kompatibilitas Word saat impor dan ekspor"
description: "Periksa unsur DOCX yang tetap dapat disunting, format yang dipertahankan saat ekspor, dan bagian yang perlu dibandingkan dengan dokumen asli."
---

Gunakan **Berkas → Buka** atau tarik dokumen Word ke [Menulis](../../../docs/writing.md). Editor berhalaman membaca paket Word secara langsung. Salinan Markdown terpisah menyediakan fitur pencarian, ekspor teks, dan konteks Assistant. Membuka file tidak mengubah isi dokumen.

## Penyuntingan dan ekspor {#editing-and-export}

Gunakan **Insert → Image**, tarik gambar ke halaman atau tempelkan di kursor. Fitur Menulis menyisipkan file PNG, JPEG, GIF, WebP, BMP, dan SVG statis dalam format aslinya. Untuk struktur pohon, pilih **SVG** di kotak dialog ekspor pohon. File SVG harus bersifat mandiri dan ukurannya tidak lebih besar dari 2 MiB. Skrip, animasi, dan sumber daya eksternal tidak didukung.

Pilih **DOCX** untuk mempertahankan media asli. Gunakan pembaca yang mendukung format terenkripsi secara native. Pembaca yang lebih tua mungkin tidak menampilkan SVG atau WebP. Fitur **Cetak atau simpan sebagai PDF** menggunakan renderer pencetakan browser.

| Isi | Perilaku |
| --- | --- |
| DOCX yang tidak diubah | Ditambahkan sebagai Word mengunduh byte asli. |
| Kerja Sama Open XML | Peta Menulis mendukung ruang nama ketat ke Open XML Transisi di salinan kerja. Perubahan pertama mempertahankan paket asli untuk pemulihan. |
| Kata 97–2003 DOC | Browser mengonversi file biner yang didukung menjadi DOCX. File ini dapat membawa teks terformat, tabel, bagian, header, footer, dan gambar inline. Simpan DOC asli secara terpisah. Field kompleks, objek gambar, riwayat perbaikan, dan tata letak halaman dapat berubah. File yang dienkripsi atau dilindungi untuk ditulis mungkin gagal diimpor. |
| DOCX yang dapat diedit | Editor berbentuk halaman menyimpan paket Word saat ini. Mendukung format paragraf dan karakter, pengaturan halaman, tabel, gambar, dan tautan. |
| Gambar | Gambar besar dapat diabaikan dari salinan Markdown. Gambar yang disisipkan tetap ada dalam DOCX. Membuka file tidak akan mengunduh gambar yang terhubung. |
| Ekstraksi teks | Jika konversi ke HTML gagal tetapi mesin Word dapat membaca dokumen, Menulis menggunakan teks body yang diterima untuk pencarian dan ekspor Markdown. Fallback ini mengabaikan format, header, footer, dan catatan. Apa pun kerusakan pada sumber, seperti bagian kaki halaman yang hilang, tetap bisa mencegah aplikasi lain membuka ekspor. Gunakan **Edit salinan teks** untuk membuat DOCX baru dari teks yang dipulihkan. |
| Perubahan teks asisten | Menulis dapat mengisi halaman kosong, mengoreksi teks, membagi atau menggabungkan paragraf biasa, serta menyisipkan judul, daftar, tautan, dan tabel sederhana. Fitur ini menyimpan paket asli untuk pemulihan. Bagian yang tidak diubah, header, footer, dan media tetap ada dalam file. |
| Pengaturan asisten | Assistant dapat menerapkan pengaturan berbeda untuk judul, paragraf isi, dan frasa pendek. Ini dapat mengubah font, ukuran, penekanan, warna, penekanan, subskrip atau super skrip, penyesuaian, arah, jarak, indentasi, dan pengaturan halaman. Pengaturan halaman memerlukan satu bagian dan tidak perlu pemilihan. |
| Teks kata di luar bagian tubuh | Tanyakan secara eksplisit tentang header, footer, catatan kaki, catatan akhir, atau komentar untuk mencantumkan teks biasa yang dirujuk. Asisten dapat mengganti sebuah frasa unik dalam satu paragraf ketika format sumbernya tidak ambigu. Bagian dan sejarah perubahan dikecualikan dari perbaikan ini. |
| Batasan asisten | Dokumen, field, revisi, batas format yang tidak jelas, dan perubahan di dalam objek kompleks dapat menghambat penulisan aman. Fitur Menulis memeriksa paket sebelum menyimpan perubahan asisten. Jika penulisan aman gagal, dokumen asli tetap dipertahankan. Periksa teks yang diusulkan atau unduh sebagai Markdown. |
| Grafik | Menulis menciptakan tipe diagram umum dengan lembar kerja terintegrasi. Buka kembali panel diagram untuk mengedit seri, judul, legenda, atau warna. Buku kerja eksternal dan diagram yang diimpor secara kompleks memiliki dukungan editing terbatas. |
| Ulasan dan tata letak | File DOCX yang dilindungi dan dokumen dengan fitur Track Changes diaktifkan dapat dibuka untuk dibaca dengan pemagaran dan perbesaran ketika renderer mendukungnya. Untuk mengedit, ubah batasan pada aplikasi penulis jika Anda memiliki izin. |
| Pemulihan | Jika editor tidak dapat membuka paket yang disimpan secara aman, coba ulang atau unduh DOCX dan Markdown secara terpisah. Ketika **Edit salinan teks** tersedia, akan menciptakan dokumen terpisah dari teks yang diekstraksi. Data tata letak dan review tetap berada di dokumen asli. JSON portabel mencakup paket Word yang disimpan. |
| Format lainnya | HTML, RTF, ODT, DOC dan print/PDF mendukung pilihan font dan ukuran. Font yang tersedia serta glyph memengaruhi tampilan. Markdown dan teks biasa mengandung teks tanpa font atau tata letak halaman. Gunakan DOCX untuk mempertahankan diagram yang dapat diedit, review tanda baca, dan tata letak kompleks. |

Pilih **Simpan sebagai → Word (.docx) → Simpan** dan pertahankan file sumber. Buka kembali ekspor di aplikasi penerima. Bandingkan pembagian halaman, header dan footer, orientasi bagian, field, perubahan yang tercatat, dan label grafik dengan sumber. Verifikasi tampilan cetak dengan font yang diinginkan telah terinstal.

## Penyimpanan lokal dan validasi {#local-storage-and-validation}

**Simpan** menyimpan draft saat ini di browser ini. **Simpan sebagai** menciptakan file terpisah. Untuk memindahkan dokumen Word yang dapat diedit, ekspor sebagai DOCX. Untuk mempertahankan dokumen yang disimpan bersama paket aslinya jika tersedia, gunakan JSON berkas tunggal. Untuk mempertahankan titik-titik perbandingan lokal, gunakan [Backup Menulis atau profil](../../../docs/writing.md#storage-and-exchange).

[Batasan sinkronisasi](../../../docs/writing.md#github-sync) berlaku terhadap revisi yang dienkripsi, termasuk paket Word dan gambar yang disisipkan. Sebuah dokumen dapat dibuka dan disimpan secara lokal meskipun revisi tersebut melebihi 220,000 byte UTF-8. Simpan salinan yang diekspor ketika editor mengindikasikan revisi yang hanya tersedia secara lokal.

File Word harus berukuran tidak lebih dari 24,000,000 byte. Paket DOCX dapat berisi hingga 350 entri dan dapat tumbuh hingga 32,000,000 byte. Checkpoint dan file backup Menulis atau profil dapat mencakup baik paket asli maupun paket yang telah diedit. Gunakan ekspor JSON atau DOCX berkas tunggal saat workspace besar mencapai batas backup.

Menulis membandingkan [pohon OOXML EigenPal](https://github.com/eigenpal/docx-editor) sebelum diedit. Daftar namespace yang setara dan urutan sifat run dapat berbeda antar aplikasi. Editor memeriksa teks, format, dan struktur, lalu menyalin bagian paket yang tidak diubah dari sumber. Impor biner DOC menggunakan [documents.js](https://github.com/ExaDev/documents.js).

Membuka dan mengedit file berfungsi secara lokal. Dengan sinkronisasi otomatis diaktifkan, perubahan yang memenuhi syarat dapat diunggah setelah disimpan. Periksa teks yang dipilih, lampiran, dan tujuan sebelum mengirimkan permintaan ke asisten atau alat eksternal.

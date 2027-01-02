---
title: "Kompatibilitas Word saat impor dan ekspor"
description: "Periksa unsur DOCX yang tetap dapat disunting, format yang dipertahankan saat ekspor, dan bagian yang perlu dibandingkan dengan dokumen asli."
---

Pilih **Berkas → Buka** atau seret dokumen Word ke [Menulis](../../../docs/writing.md). Editor berhalaman membaca paket Word secara langsung. Pencarian dan ekspor teks menggunakan salinan Markdown lokal yang dapat memuat catatan kaki dan catatan akhir. Penyaringan untuk asisten tidak mengubah berkas asli ataupun salinannya. Jika pilihan mencakup teks tersembunyi atau tidak dapat dicocokkan dengan teks utama, bagian yang dipilih tidak dikirim.

## Penyuntingan dan ekspor {#editing-and-export}

Pilih **Sisipkan → Gambar**, seret gambar ke halaman, atau tempelkan di posisi kursor. Menulis menyematkan berkas PNG, JPEG, GIF, WebP, BMP, dan SVG statis dalam format aslinya. Untuk menyisipkan pohon struktur, pilih **SVG** di kotak dialog ekspor pohon. Berkas SVG harus memuat semua data yang diperlukan dan berukuran paling besar 2 MiB. Skrip, animasi, dan sumber daya eksternal tidak didukung.

Pilih **DOCX** untuk mempertahankan media asli. Buka berkas dengan aplikasi yang mendukung langsung format media yang disematkan. Aplikasi lama mungkin tidak dapat menampilkan SVG atau WebP. **Cetak atau simpan sebagai PDF** menggunakan fungsi cetak peramban.

Saat diekspor ke HTML, RTF, atau ODT, gambar BMP dan SVG statis diubah menjadi PNG. Ukuran gambar besar dapat diperkecil.

| Isi | Cara kerja |
| --- | --- |
| DOCX yang tidak diubah | Jika Anda menyimpan dokumen dalam format Word, berkas yang diunduh sama persis dengan aslinya. |
| Strict Open XML | Pada salinan kerja, Menulis memetakan ruang nama Strict yang didukung ke ruang nama yang sesuai dalam Transitional Open XML. Saat dokumen pertama kali diedit, paket asli tetap disimpan untuk pemulihan. |
| Word (.doc) | Peramban mengonversi berkas biner yang didukung ke DOCX. Teks berformat, tabel, bagian, header, footer, dan gambar yang sejajar dengan teks dapat dipertahankan. Simpan DOC asli secara terpisah. Bidang yang rumit, objek gambar, riwayat revisi, dan tata letak halaman dapat berubah. Impor dapat gagal jika berkas dienkripsi atau dilindungi dari penulisan. |
| DOCX yang dapat diedit | Editor berhalaman menyimpan paket Word saat ini dan mendukung pemformatan paragraf dan karakter, pengaturan halaman, tabel, gambar, serta tautan. |
| Gambar | Gambar besar mungkin tidak disertakan dalam salinan Markdown. Gambar yang disematkan tetap tersimpan dalam DOCX. Saat berkas dibuka, gambar yang dirujuk melalui tautan tidak diunduh. |
| Ekstraksi teks | Jika konversi ke HTML gagal tetapi mesin Word dapat membaca dokumen, Menulis menggunakan teks utama seolah-olah semua revisi sudah diterima untuk pencarian dan ekspor Markdown. Hasilnya tidak memuat pemformatan, header, footer, catatan kaki, atau catatan akhir. Kerusakan pada berkas sumber, seperti hilangnya komponen catatan kaki, tetap dapat membuat aplikasi lain gagal membuka hasil ekspor. Pilih **Edit salinan teks** untuk membuat DOCX baru dari teks yang dipulihkan. |
| Penyuntingan teks oleh asisten | Asisten dapat mengisi halaman kosong, menyunting teks, membagi atau menggabungkan paragraf biasa, serta menyisipkan judul, daftar, tautan, dan tabel sederhana. Menulis menyimpan paket asli untuk pemulihan. Bagian, header, footer, dan media yang tidak diubah tetap ada dalam berkas. |
| Teks yang dipilih | Jika letak pilihan dapat dipastikan, asisten dapat menyunting teks tautan, teks di samping gambar, atau bagian teks dengan beberapa gaya. Teks tetap utuh jika pilihan mencakup gambar atau teks alternatifnya, atau jika jenis atau ukuran huruf yang harus dipertahankan tidak jelas. |
| Pemformatan oleh asisten | Asisten dapat memformat judul, paragraf, dan frasa pendek secara terpisah. Asisten dapat mengubah jenis dan ukuran huruf, penekanan, warna, sorotan, subskrip atau superskrip, perataan, arah teks, spasi, inden, dan pemenggalan halaman. Pengaturan halaman hanya dapat diubah jika dokumen memiliki satu bagian dan tidak ada teks yang dipilih. |
| Teks di luar isi utama | Buka berkas di Menulis, batalkan pilihan, lalu sebutkan header, footer, catatan kaki, catatan akhir, atau komentar dalam permintaan. Bedakan header dokumen dari header tabel dalam permintaan Anda. Asisten dapat menerima teks biasa yang lokasinya dapat dipastikan dan mengganti frasa yang muncul sekali dalam satu paragraf jika formatnya jelas. Teks tersembunyi, bidang, dan riwayat revisi dikecualikan. |
| Batasan asisten | Perlindungan dokumen, bidang, revisi, batas format yang tidak jelas, atau perubahan di dalam objek rumit dapat menghambat penerapan perubahan secara aman. Menulis memeriksa paket sebelum menyimpan suntingan asisten. Jika perubahan tidak dapat diterapkan dengan aman, dokumen asli tidak berubah. Anda dapat meninjau teks usulan atau mengunduhnya sebagai Markdown. |
| Bagan | Menulis dapat membuat berbagai jenis bagan umum dengan lembar kerja yang disematkan. Buka kembali panel bagan untuk mengedit seri data, judul, legenda, atau warna. Dukungan untuk mengedit buku kerja eksternal dan bagan rumit yang diimpor terbatas. |
| Peninjauan dan tata letak | Berkas DOCX yang dilindungi serta dokumen dengan fitur Track Changes aktif dibuka dalam mode baca saja. Anda dapat melihat tampilan per halaman dan menggunakan zoom jika penampil mendukungnya. Untuk mengedit dokumen, ubah pembatasan di aplikasi tempat dokumen dibuat jika Anda memiliki izin. |
| Pemulihan | Jika editor gagal dimuat, coba lagi. Simpan teks yang belum dikirim sebelum memilih **Muat ulang halaman**. Di pratinjau hanya baca, Anda dapat mengunduh DOCX dan teks Markdown yang tersimpan secara terpisah. Jika tersedia, **Edit salinan teks** membuat dokumen terpisah dari teks yang diekstrak. Tata letak dan data peninjauan tetap ada di dokumen asli. |
| Format lain | HTML, RTF, ODT, DOC, serta hasil cetak atau PDF menggunakan jenis dan ukuran huruf yang didukung. Tampilan bergantung pada jenis huruf dan glif yang tersedia. Markdown dan teks biasa tidak menyimpan pengaturan huruf atau tata letak halaman. Gunakan DOCX untuk mempertahankan bagan yang dapat diedit, tanda revisi, dan tata letak yang rumit. |

Pilih **Simpan sebagai → Word (.docx) → Simpan** dan simpan juga berkas asli. Buka kembali hasil ekspor di aplikasi tujuan. Bandingkan pemisah halaman, header dan footer, orientasi halaman tiap bagian, bidang, perubahan yang dilacak, dan label bagan dengan berkas asli. Periksa tata letak cetak setelah memasang jenis huruf yang akan digunakan.

## Penyimpanan lokal dan validasi {#local-storage-and-validation}

**Simpan** menyimpan draf saat ini di peramban ini. **Simpan sebagai** membuat berkas terpisah. Untuk memindahkan dokumen Word yang tetap dapat diedit, ekspor sebagai DOCX. Untuk menyimpan dokumen beserta paket aslinya jika tersedia, ekspor satu dokumen sebagai JSON. Gunakan [cadangan Menulis atau profil](../../../docs/writing.md#storage-and-exchange) untuk menyertakan titik pemulihan lokal.

[Batas sinkronisasi](../../../docs/writing.md#github-sync) berlaku untuk ukuran revisi setelah dikodekan, termasuk paket Word dan gambar yang disematkan. Dokumen masih dapat dibuka dan disimpan secara lokal meskipun ukuran revisinya melebihi 220.000 byte dalam UTF-8. Jika editor menyatakan revisi hanya tersimpan di perangkat ini, ekspor dan simpan salinannya.

Ukuran berkas Word tidak boleh melebihi 24.000.000 byte. Paket DOCX boleh memuat hingga 350 entri dengan ukuran total paling besar 32.000.000 byte setelah diekstrak. Titik pemulihan serta cadangan Menulis atau profil dapat menyertakan paket asli dan paket hasil suntingan. Jika ruang kerja mencapai batas ukuran cadangan, ekspor setiap dokumen sebagai JSON atau DOCX.

Sebelum penyuntingan, Menulis membandingkan [pohon OOXML yang dihasilkan EigenPal](https://github.com/eigenpal/docx-editor). Untuk isi yang sama, daftar ruang nama dan urutan properti tiap segmen teks (run) dapat berbeda antaraplikasi. Editor memeriksa teks, format, dan struktur, lalu menyalin komponen paket yang tidak berubah dari berkas sumber. Menulis menggunakan [documents.js](https://github.com/ExaDev/documents.js) untuk mengimpor DOC biner.

Berkas dibuka dan diedit di perangkat ini. Jika sinkronisasi otomatis aktif, revisi yang memenuhi syarat dapat diunggah setelah disimpan. Periksa teks yang dipilih, lampiran, dan tujuan sebelum mengirim permintaan ke asisten atau alat eksternal.

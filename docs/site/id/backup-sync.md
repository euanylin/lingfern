---
title: "Cadangan profil dan sinkronisasi GitHub"
description: "Ekspor profil ke ZIP dan periksa data yang disinkronkan. Siapkan pohon tanpa nama, versi dokumen, dan sumber daya luring secara terpisah."
---

1. Di perangkat lama buka [Pengaturan](https://lingfern.com/settings) → **Cadangan**. Periksa profil aktif dan pilih **Unduh cadangan**. Untuk memulihkan jawaban lain secara offline, centang **Simpan jawaban lain dan petunjuk per soal (aplikasi lama tidak bisa mengimpor ZIP ini)**. Beri nama yang jelas dan simpan ZIP dengan aman karena tidak terenkripsi.
2. Ekspor pohon tanpa nama dan pohon penting ke JSON serta dokumen Word besar ke DOCX. Gunakan **Cadangan kunci terenkripsi** untuk kunci. Pasang lagi paket dan audio di perangkat baru.
3. Impor ZIP di bagian cadangan perangkat baru. Periksa nama profil dan jumlah catatan. Pratinjau hanya menghitung setiap jawaban yang tersedia, materi yang pernah Anda gunakan, dan markah satu kali, meskipun ZIP memuat salinan lokal dan salinan yang sudah disinkronkan. Pulihkan data ke profil terpisah, lalu periksa riwayat, markah, dokumen, dan revisi.
4. Di Pengaturan, pilih **Hubungkan GitHub**. Jika diminta memilih profil, pilih **Salin profil saat ini untuk akun** untuk menyinkronkan salinan data saat ini atau data yang baru dipulihkan. **Beralih ke profil akun** membuka profil akun tanpa menggabungkan data lokal.
5. Jika repositori sudah ditautkan, periksa nama repositori dan status sinkronisasi. Untuk penautan pertama, buat repositori **privat** khusus dengan berkas README. Izinkan GitHub App mengakses repositori itu saja. Kembali ke Pengaturan, pilih **Cari repositori yang diotorisasi**, pilih repositori, lalu tekan **Periksa repositori**. Periksa detailnya sebelum menekan **Konfirmasi tautan**. Sinkronisasi otomatis dapat dimulai segera setelah Anda memilih profil atau mengonfirmasi tautan.
6. Jika repositori milik profil lain, beralihlah ke profil tersebut atau pilih repositori lain. Saat terhubung ke internet dan sinkronisasi otomatis aktif, pilih **Sinkronkan sekarang** dan periksa waktu pada **Sinkronisasi terakhir berhasil**.

![Tombol mengunduh dan memulihkan cadangan di bawah profil aktif](/docs-media/id/backup-sync.webp)

## Memeriksa data setelah dipindahkan {#check}

Bandingkan satu jawaban yang sudah dikirim, satu markah dan satu dokumen pada kedua perangkat. ZIP profil tidak memuat percakapan asisten atau draf pohon tanpa nama. Sinkronisasi otomatis juga melewatkan sebagian riwayat tulisan.

Untuk memulihkan perubahan tertentu, [buka riwayat versi dokumen](doc:restore) di perangkat lama.

Selesaikan sinkronisasi di perangkat pertama sebelum beralih. Perubahan pada isian, sel tabel, pasangan, atau bagian jawaban tertulis yang berbeda dapat digabungkan secara terpisah. Untuk soal mengurutkan, seluruh urutan disinkronkan sebagai satu jawaban.

Jika dua perangkat mengubah kolom yang sama, garis bawah pada nomor di **Lembar jawaban** menandakan adanya jawaban lain. Sebelum mengirim latihan, buka **Jawaban lain yang disinkronkan** pada soal tersebut dan pilih **Gunakan jawaban ini** untuk mengganti isi kolom itu saja.

- Kotak pada langkah 1 awalnya tidak dicentang. ZIP biasa menyimpan draf terkini. Jika ruang mencukupi, ZIP juga menyimpan petunjuk yang dibuka per soal dan pilihan untuk menggunakan bahasa peramban. Setelah pemulihan, sinkronkan kembali untuk mengambil jawaban lain. Jika riwayat tidak lengkap atau aplikasi belum diperbarui, beberapa pilihan mungkin tidak muncul.
- Jika dicentang, ZIP juga menyimpan pilihan jawaban lain yang masih terlihat dan petunjuk yang sudah dibuka per soal dalam latihan yang belum selesai. Keduanya tetap tersimpan saat berkas dikompresi ulang. Setelah pemulihan, jawaban lain bisa dipilih secara offline tanpa sinkronisasi ulang. Opsi ini tidak mengubah data yang diunggah.

Mengompresi ulang ZIP biasa dapat menghapus informasi yang menghubungkan draf dengan versi yang disinkronkan sebelumnya. Jika kotak pada langkah 1 dicentang, ZIP yang lebih lengkap tetap menyimpan informasi itu setelah dikompresi ulang. Simpan berkas asli jika nanti mengekspor ZIP biasa. Jika draf yang dipulihkan tidak dapat digabungkan dengan aman, draf tetap di perangkat ini dan salinan yang disinkronkan tidak berubah. Bandingkan keduanya sebelum mengirim jawaban.

Jika latihan yang sama dikumpulkan dari dua perangkat, Lingfern mengecualikan soal yang jawabannya terbukti berbeda dari statistik. Beberapa perbedaan mungkin tidak terdeteksi jika salah satu jawaban asli tidak tersedia.

Jika soal yang sama tercatat sudah dijawab sekaligus dilewati dan ringkasan soal yang dilewati valid, soal itu tidak dihitung dalam statistik sampai konflik selesai. Dalam ZIP biasa, ringkasan opsional disimpan dalam komentar entri `syncEvents.json` dan bisa hilang saat berkas dikompresi ulang. Jika tersedia, ringkasan disimpan dalam `recovery.json` pada ZIP yang lebih lengkap dan tetap ada setelah kompresi ulang.

Jika sebagian catatan dihapus dan latihan tidak bisa lagi dikirim, pilih judul latihan di [Riwayat](doc:resume) untuk mengunduh jawaban yang tersisa.

Jika Anda menghapus latihan atau tes di perangkat lain atau memilih **Mulai ulang** di sana, sinkronisasi juga menghapus catatan lama di perangkat ini. Hanya tab yang masih terbuka yang menyimpan sementara jawaban yang Anda edit di tab itu dan belum Anda kirim. Sebelum meninggalkan halaman, pilih **Unduh jawaban saat ini**. Unduhan tidak memulihkan atau menyinkronkan kembali catatan itu. Tes yang terikat pada perangkat tidak menyediakan opsi ini.

Setelah tes khusus perangkat selesai, ringkasan hasil, teks soal, dan jawaban yang dikirim dapat disinkronkan. Tes lengkap dan audio yang terpasang tetap di perangkat asal.

> [!TIP]
> ZIP profil berisi desain dan gambar Teman hari ini. Sinkronisasi juga dapat mengunggahnya ke repositori privat. Teks lengkap latihan, soal, kunci jawaban, draf dan jawaban yang Anda kirim, dokumen yang didukung, serta obrolan tersimpan dapat diunggah ke repositori privat. Pelajaran impor berukuran besar mungkin tidak dapat ditransfer sepenuhnya. Simpan data lama dan cadangan hingga selesai memeriksa.

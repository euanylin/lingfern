---
title: "Tujuan belajar membaca dan menyimak"
description: "Periksa tujuan belajar, bukti pendukung jawaban, dan kriteria penilaian untuk membaca dan menyimak. Pahami batas informasi yang bisa diperoleh dari angka cakupan."
---

Jalankan `node scripts/teaching-coverage.mjs` untuk melihat 36 kelompok tujuan membaca dan menyimak menurut tingkat. Di [bukti setiap sel](../../../docs/teaching-coverage-matrix.json), cari nomor unit dengan akhiran `-R` atau `-L` untuk memeriksa sumber, syarat penilaian dan bukti penerapan pada karya lain. Bahan dan jumlah mengikuti masukan dalam catatan tersebut.

Bahan bahasa Inggris dipertahankan dalam bentuk aslinya. A1–A2 mengarahkan pengguna mengikuti bahasa antarmuka saat ada terjemahan, B1–C2 mengarahkan pengguna menggunakan bahasa Inggris. Tombol navigasi dan operasi mengikuti bahasa antarmuka, dan latihan yang telah disimpan juga ditampilkan sesuai aturan ini.

Pembelajaran dasar seharusnya dapat dipahami oleh peserta didik tanpa bergantung pada bahasa ibu. Tugas tingkat lanjut membutuhkan pemisahan antara penentuan, kepemilikan, posisi, dan perbedaan yang belum terselesaikan. Ketika ada beberapa interpretasi yang masuk akal, harus ditentukan dasar penilaian atau diperbolehkan jawaban terbuka.

## Dari unit pembelajaran ke latihan {#从单元到练习}

Di [Hari Ini](https://lingfern.com/today) atur pembacaan dan pendengaran. Topik dan jenis soal dapat dipilih lebih dari satu. Saat memilih materi secara manual, jika hanya dipilih satu, ikuti petunjuk untuk memilih satu lagi yang berasal dari karya berbeda, atau kembali memilih materi secara otomatis. Dua bagian yang diambil dari bagian yang sama dalam karya yang sama tidak dapat digunakan sebagai bukti berasal dari karya berbeda.

Saat memeriksa soal, bandingkan terlebih dahulu dengan tujuan unit dan kriteria penilaian, kemudian bedakan [Latihan dan Ujian](../../../docs/README.zh-CN.md#readme-practice). Latihan menyediakan petunjuk, setelah dikirim dapat meminta perbaikan dari AI. Selama ujian, tidak diberikan petunjuk atau bantuan dari AI. Jumlah materi yang tercakup dalam unit mencerminkan kombinasi tugas dan bahan yang telah diverifikasi, sehingga tidak dapat digunakan untuk menentukan tingkat atau kemajuan belajar peserta didik.

## Materi dan batas bukti {#材料与证据边界}

Kursus ini ditujukan untuk peserta usia 16 tahun ke atas, tersedia secara gratis, dan donasi tidak memengaruhi penggunaan. Peserta dapat memilih tingkat kesulitan berdasarkan tujuan belajar. Catatan aktivitas tidak mengalami penurunan, tidak ada keharusan untuk berlatih secara beruntun, peringkat, atau mekanisme pengeksploitasi level. Kepemilikan jawaban, kemampuan mengulang secara offline, dan kemampuan keluar dari aplikasi lebih utama daripada efek animasi atau elemen dekoratif.

Sumber bahan terbatas dan ada perpotongan lintas tujuan. Bagian, keterampilan, dan jendela yang berbeda masih bisa berasal dari karya asli yang sama. Saat memeriksa aplikasi konteks baru, gunakan identifikasi karya asli dan catatan interaksi lintas tujuan sebagai acuan. Jika bahan tidak cukup, hentikan penghasilan dan simpan penangguhan sumber serta pembatasan hak. Perangkat lunak pemutaran, dekoding lengkap, dan konsistensi ASR secara terpisah menjelaskan cakupan pemeriksaan masing-masing.

## Kriteria penerimaan materi panjang {#长材料准入边界}

Tabel berikut ini dapat digunakan sebagai acuan dalam memilih materi. Panjang tidak dapat menentukan kesulitan secara sendiri, dan tidak terlibat dalam penilaian. Artikel pendek dapat digunakan untuk latihan tujuan tingkat lanjut, sedangkan kemampuan lintas bagian perlu didukung oleh bukti yang sesuai.

| Tujuan | Jumlah kata dalam teks | detik pendengaran |
| --- | --- | --- |
| A1 | 10–80 | 5–35 |
| A2 | 50–180 | 20–75 |
| B1 | 150–400 | 45–150 |
| B2 | 300–750 | 90–240 |
| C1 | 500–1,200 | 120–360 |
| C2 | 700–1,800 atau beberapa artikel | 180–480 atau beberapa bagian |

[Daftar Persyaratan Akses Pendengaran](../../../content/corpus/long-listening-admission.json) – Syarat-syarat yang berlaku untuk rekaman berdasarkan bagian-bagian tertentu. Versi yang berbeda dari sebuah karya asli hanya dapat dianggap sebagai sumber yang sama. Rekaman yang diterbitkan harus mempertahankan informasi tentang penulis, penjelasan perubahan yang dilakukan, syarat-syarat berbagi yang berlaku, serta batasan-batasan geografis.

[Tes Akses Pendengaran Panjang](../../../tests/spokenLongAdmission.test.ts) mencakup teks asli, rekaman, dan pemetaan bagian. Akses ke teks asli panjang tidak dapat menggantikan bukti dari jenis soal tertentu.

## Verifikasi lokal {#本地核验}

Instalasi ketergantungan menurut [Petunjuk Pengembangan](../../../docs/development.md), di direktori akar proyek. Verifikasi materi dan paket sumber yang ada di repositori, catat sumber dan nilai hash dari generator input. Skrip akan menciptakan `private/corpus`, mempertahankan laporan yang sudah ada. Saat dijalankan ulang, gunakan nama file baru, bagian nama boleh berisi huruf kecil Inggris, angka, dan tanda hubung.

| Lingkup verifikasi | Perintah |
| --- | --- |
| Mengambil sampel berdasarkan tingkat dan keterampilan, memeriksa panjang materi, durasi, jenis soal, dan skor | `node scripts/check-starting-points.mjs` |
| Pemeriksaan tambahan apakah bisa menggunakan latihan dari perangkat lain setelah semua paket sumber terinstal? | `node scripts/check-starting-points.mjs --installed --output=private/corpus/starting-point-installed.json` |
| Menghitung cakupan berdasarkan kondisi catatan pembelajaran | `node scripts/check-starting-points.mjs --coverage --coverage-output=private/corpus/teaching-sample.json` |

Laporan sampel default adalah `private/corpus/starting-point-verification.json`, dapat disimpan sebagai `--output=private/corpus/starting-point-<name>.json`. Statistik penutupan dijalankan secara terpisah dan harus menggunakan `--coverage-output` untuk menentukan file baru.

Tanpa tema, minat, atau tujuan pengulangan yang ditentukan, B1–C2 memprioritaskan pendengaran dengan menggunakan paket rekaman lokal yang belum pernah diakses sebelumnya. Pembacaan dibagi berdasarkan tema yang sesuai dengan hash sumber, sedangkan bahan yang tidak diberi label dibagi berdasarkan seri sumber. Untuk pendengaran, topik diidentifikasi berdasarkan hash paket instalasi, dan paket di luar direktori ikut terlibat dalam pengambilan sampel. Meskipun jumlah bahan yang tersedia kurang, pengguna tetap dapat memanfaatkan potongan dari karya asli yang pernah dikenal namun belum pernah diolah.

Saat mengekstrak bahan pertama, tema-tema perjalanan, kehidupan sehari-hari, bahasa, makanan, lingkungan, dan olahraga masing-masing mendapatkan satu kesempatan tambahan ketika dikombinasikan dengan kategori lain. Ketika jumlah kategori lain mencapai dua kali jumlah kategori yang dapat dipilih dari keenam tema tersebut, masing-masing akan mendapatkan tambahan satu kesempatan. Untuk bahan kedua, dipilih dari karya asli lain yang mendukung tujuan latihan yang sama, tanpa penekanan berdasarkan tema. Unduh secara otomatis hanya diaktifkan ketika sumber daya lokal masih kurang, dan ketika tidak ada preferensi minat, setiap topik yang memenuhi syarat memiliki peluang yang sama. Label sumber hanya digunakan untuk pengambilan sampel, dan tidak dapat digunakan untuk menentukan secara langsung topik aktual dari setiap artikel yang dipilih.

Latihan pendengaran otomatis dan latihan membaca berdasarkan topik dapat dikembalikan ke bentuk isian pasangan jika karya asli kedua tidak tersedia. Untuk bacaan pendek, soal tabel dan soal matching tetap dipertahankan secara prioritas dalam batas materi dan titik jawaban per latihan. Setelah materi tambahan diinstal, hanya jika kedua karya asli, jenis soal, rekaman, serta hasil generasi jenis soal tersebut telah diverifikasi, maka latihan yang dikembalikan dapat dihitung sebagai bagian dari aplikasi lintas paket. Mengatur jenis soal tidak secara otomatis berubah menjadi isian.

## Batas penarikan kesimpulan {#证据与结论限制}

Penghitungan, penentuan kandidat posisi, dan penundaan ASR tidak dapat menggantikan transkripsi/teks asli yang akurat, kualitas teknis, penilaian pendidikan, serta pemeriksaan pemulihan offline.

Bukti tugas aturan hanya mendukung penampilan tujuan pembelajaran dalam kondisi kondisi kolom tabel. Estimasi kemampuan CEFR, skor ujian, θ, kesalahan baku, dan efek pembelajaran memerlukan bukti pengukuran secara terpisah. Inferensi kemampuan juga membutuhkan bukti kalibrasi kumpulan soal, data jawaban representatif, perbandingan algoritma, dan kevalidan penjelasan. Silakan lihat deskripsi tingkat yang terdapat dalam [Deskripsi Tingkat](https://www.coe.int/en/web/common-european-framework-reference-languages/level-descriptions), [Deskripsi Lainnya](https://www.coe.int/en/web/common-european-framework-reference-languages/cefr-descriptors), dan [Bukti Kaitan Dengan Ujian](https://www.coe.int/en/web/common-european-framework-reference-languages/relating-examinations-to-the-cefr) dari Komite Eropa. Ruang dan kondisi untuk pemeriksaan produk dapat dilihat dalam [Batas Pemeriksaan Rilis](../../../docs/release-runbook.md#acceptance-boundaries).

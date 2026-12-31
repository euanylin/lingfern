---
title: "Tujuan dan kriteria penilaian membaca dan menyimak"
description: "Hubungkan setiap unit dengan sasaran kemampuan, syarat bahan, bukti jawaban, dan penilaian. Kenali batas kesimpulan dari data cakupan materi."
---

Jalankan `node scripts/teaching-coverage.mjs` untuk melihat 36 kelompok tujuan membaca dan menyimak menurut tingkat. Di [bukti setiap sel](../../../docs/teaching-coverage-matrix.json), cari nomor unit dengan akhiran `-R` atau `-L` untuk memeriksa sumber, syarat penilaian dan bukti penerapan pada karya lain. Bahan dan jumlah mengikuti masukan dalam catatan tersebut.

Teks bacaan dan rekaman tetap dalam bahasa Inggris. Pada tingkat A1–A2, petunjuk mengikuti bahasa antarmuka jika terjemahan tersedia. Pada tingkat B1–C2, petunjuk menggunakan bahasa Inggris. Navigasi dan tombol mengikuti bahasa antarmuka di semua tingkat. Aturan yang sama berlaku saat latihan tersimpan dibuka kembali.

Petunjuk untuk pemula harus dapat dipahami tanpa bergantung pada bahasa ibu. Pada tingkat lanjut, peserta perlu mengenali batasan suatu pernyataan, siapa yang menyampaikannya, sudut pandang yang diambil, dan perbedaan pendapat yang belum terselesaikan. Jika ada beberapa penafsiran yang masuk akal, jelaskan dasar penilaian atau izinkan jawaban terbuka.

## Dari unit pembelajaran ke latihan {#从单元到练习}

Atur latihan membaca dan menyimak secara terpisah di [Hari Ini](https://lingfern.com/today). Anda dapat memilih beberapa topik dan jenis soal. Jika Anda hanya memilih satu bahan secara manual, ikuti petunjuk untuk memilih satu lagi dari karya lain atau kembali ke pemilihan otomatis. Dua kutipan dari karya yang sama tidak membuktikan bahwa keterampilan dapat diterapkan pada karya lain.

Saat memeriksa soal, cocokkan dengan tujuan unit dan kriteria penilaian, lalu perhatikan perbedaan antara [Latihan dan Tes](../../../docs/README.zh-CN.md#readme-practice). Latihan menyediakan petunjuk. Setelah mengirim jawaban latihan, Anda dapat meminta penilaian AI. Tes tidak menyediakan petunjuk atau bantuan AI. Angka cakupan unit menunjukkan kombinasi tugas dan bahan yang telah diverifikasi. Angka ini tidak cukup untuk menyimpulkan tingkat kemampuan atau hasil belajar peserta.

## Materi dan batas bukti {#材料与证据边界}

Kursus ini gratis dan ditujukan bagi peserta berusia 16 tahun ke atas. Donasi tidak memengaruhi akses. Peserta dapat memilih tingkat kesulitan sesuai tujuan belajar. Bobot catatan aktivitas tidak berkurang seiring waktu. Tidak ada kewajiban berlatih berturut-turut, papan peringkat, atau tingkat yang harus dibuka dengan poin. Menyimpan jawaban, mencoba lagi secara luring, dan keluar dari latihan lebih diutamakan daripada animasi dan hiasan.

Jumlah sumber terbatas dan satu sumber dapat digunakan untuk beberapa tujuan. Potongan teks atau rekaman yang berbeda, termasuk yang melatih keterampilan berbeda, dapat berasal dari karya yang sama. Untuk memeriksa apakah konteksnya baru, bandingkan ID karya asli dengan riwayat penggunaannya untuk berbagai tujuan. Jika bahan tidak cukup, hentikan pembuatan latihan. Pertahankan status penangguhan sumber dan pembatasan hak penggunaan. Jelaskan secara terpisah cakupan pemeriksaan pemutaran, dekode lengkap, dan kesesuaian dengan pengenalan ucapan otomatis (ASR).

## Kriteria penerimaan materi panjang {#长材料准入边界}

Tabel berikut ini dapat digunakan sebagai acuan dalam memilih materi. Panjang tidak dapat menentukan kesulitan secara sendiri, dan tidak terlibat dalam penilaian. Artikel pendek dapat digunakan untuk latihan tujuan tingkat lanjut, sedangkan kemampuan lintas bagian perlu didukung oleh bukti yang sesuai.

| Tingkat | Jumlah kata dalam bacaan | Durasi rekaman (detik) |
| --- | --- | --- |
| A1 | 10–80 | 5–35 |
| A2 | 50–180 | 20–75 |
| B1 | 150–400 | 45–150 |
| B2 | 300–750 | 90–240 |
| C1 | 500–1.200 | 120–360 |
| C2 | 700–1.800 atau beberapa artikel | 180–480 atau beberapa bagian |

[Daftar kriteria penerimaan rekaman panjang](../../../content/corpus/long-listening-admission.json) mencatat ketentuan untuk setiap cuplikan. Beberapa cuplikan dari karya yang sama dihitung sebagai satu sumber. Saat menerbitkan cuplikan, pertahankan atribusi, keterangan perubahan, ketentuan BerbagiSerupa jika berlaku, dan batasan wilayah.

[Uji penerimaan rekaman panjang](../../../tests/spokenLongAdmission.test.ts) memeriksa kecocokan antara karya asli, rekaman, dan cuplikan. Lolosnya sumber panjang dalam pemeriksaan ini belum membuktikan bahwa sumber tersebut sesuai untuk jenis soal tertentu.

## Verifikasi lokal {#本地核验}

Pasang dependensi sesuai [panduan pengembangan](../../../docs/development.md), lalu jalankan perintah dari direktori utama proyek. Pemeriksaan menggunakan bahan dan paket sumber daya dalam repositori. Laporan mencatat hash sumber dan masukan generator. Skrip membuat direktori `private/corpus` dan mempertahankan laporan yang sudah ada. Gunakan nama berkas baru setiap kali menjalankan pemeriksaan. Bagian nama sebelum ekstensi hanya boleh memuat huruf Latin kecil, angka, dan tanda hubung.

| Lingkup verifikasi | Perintah |
| --- | --- |
| Mengambil sampel berdasarkan tingkat dan keterampilan, memeriksa panjang materi, durasi, jenis soal, dan skor | `node scripts/check-starting-points.mjs` |
| Setelah semua paket sumber daya terpasang, periksa juga apakah tujuan yang sama dapat dilatih dengan karya lain | `node scripts/check-starting-points.mjs --installed --output=private/corpus/starting-point-installed.json` |
| Menghitung cakupan berdasarkan kondisi catatan pembelajaran | `node scripts/check-starting-points.mjs --coverage --coverage-output=private/corpus/teaching-sample.json` |

Secara bawaan, laporan sampel disimpan di `private/corpus/starting-point-verification.json`. Untuk menyimpannya di berkas lain, gunakan `--output=private/corpus/starting-point-<name>.json`. Jalankan penghitungan cakupan secara terpisah dan tentukan berkas baru dengan `--coverage-output`.

Dalam laporan cakupan, `rows` merangkum hasil pada kondisi biasa dan `verifiedPairs` hanya memuat pasangan latihan yang dibuat dari dua karya berbeda untuk tujuan yang sama dan telah diperiksa ketepatan penilaiannya.

Jika topik, minat, dan tujuan pengulangan belum ditentukan, latihan membaca B1–C2 dan latihan menyimak dengan paket rekaman lokal memprioritaskan dua karya yang belum pernah ditemui peserta. Bacaan dikelompokkan menurut topik yang cocok dengan hash sumber, atau menurut seri sumber jika tidak berlabel. Untuk rekaman, aplikasi mencari topik dalam katalog berdasarkan hash paket yang terpasang. Setiap paket di luar katalog ikut dalam pemilihan secara terpisah. Jika bahan terbatas, aplikasi dapat memilih cuplikan yang belum dikerjakan dari karya yang sudah dikenal.

Saat memilih bahan pertama dari campuran topik, perjalanan, kehidupan sehari-hari, bahasa, makanan, lingkungan, dan olahraga masing-masing mendapat satu peluang tambahan. Jika jumlah topik lain setidaknya dua kali jumlah topik yang tersedia dari keenam kategori ini, masing-masing mendapat satu peluang lagi. Bahan kedua dipilih dari karya lain yang mendukung tujuan latihan yang sama, tanpa pembobotan topik. Pengunduhan otomatis hanya dimulai jika bahan lokal tidak cukup. Jika peserta belum menentukan minat, setiap topik yang memenuhi syarat memiliki peluang yang sama untuk diunduh. Label sumber dipakai untuk pemilihan dan tidak memastikan topik sebenarnya dari setiap cuplikan.

Jika tidak ada karya kedua yang sesuai, beberapa jenis soal dalam latihan menyimak otomatis dan latihan membaca otomatis berdasarkan topik dapat diganti dengan sepasang soal isian. Untuk bacaan pendek, generator mengutamakan soal tabel dan penjodohan yang lengkap selama jumlah isian masih dalam batas per bahan dan per latihan. Setelah bahan tambahan terpasang, latihan yang kembali tersedia hanya dihitung sebagai penerapan lintas paket jika kedua karya, jenis soal, sumber rekaman, dan hasil pembuatan jenis soal yang diminta telah diverifikasi. Jenis soal yang dipilih secara manual tidak otomatis diubah menjadi soal isian.

## Batas penarikan kesimpulan {#证据与结论限制}

Penghitungan, penentuan lokasi cuplikan kandidat, dan hasil penyelarasan ASR yang tersimpan dalam tembolok tidak menggantikan pemeriksaan ketepatan teks sumber atau transkrip, mutu teknis, penilaian pembelajaran, dan pemulihan luring jika berlaku.

Bukti dari tugas berbasis aturan hanya menunjukkan kinerja untuk tujuan pembelajaran dalam kondisi yang tercantum di tabel. Estimasi tingkat CEFR, nilai ujian, θ, galat baku, dan hasil belajar memerlukan bukti pengukuran tersendiri. Penarikan kesimpulan tentang kemahiran juga memerlukan bank soal terkalibrasi, data jawaban yang representatif, perbandingan algoritma, dan bukti validitas penafsiran. Lihat [deskripsi tingkat](https://www.coe.int/en/web/common-european-framework-reference-languages/level-descriptions), [deskriptor](https://www.coe.int/en/web/common-european-framework-reference-languages/cefr-descriptors), dan [bukti keterkaitan ujian dengan CEFR](https://www.coe.int/en/web/common-european-framework-reference-languages/relating-examinations-to-the-cefr) dari Dewan Eropa. [Kriteria penerimaan rilis](../../../docs/release-runbook.md#acceptance-boundaries) menjelaskan cakupan dan syarat pengujian produk.

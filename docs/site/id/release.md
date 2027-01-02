---
title: "Verifikasi rilis dan pemulihan Lingfern"
description: "Panduan bagi pengelola untuk memeriksa otorisasi dan kandidat rilis, mencatat penerapan dan sinkronisasi kode, serta menentukan cakupan pemulihan."
---

Gunakan prosedur ini untuk publikasi yang diizinkan atau pemulihan produksi. Verifikasi sumber live dan keadaan penerapan. [Pengaturan lokal dan pemeriksaan](../../../docs/development.md)

## Cakupan uji penerimaan {#acceptance-boundaries}

Gunakan kembali bukti yang telah diterima hanya jika kode sumber, konfigurasi, dan perilaku yang diuji masih sama. Uji penerimaan rutin situs mencakup pengujian regresi aksesibilitas dan tata letak responsif di lingkungan lokal. Matriks pengujian terpisah untuk perangkat fisik, operator seluler, atau pemeriksaan teks hanya diperlukan jika pengelola menetapkannya dalam lingkup pekerjaan.

Uji proses masuk yang sebenarnya dan sinkronisasi antarperangkat dengan akun dan repositori uji yang diizinkan. Periksa isolasi akun, perubahan serentak saat luring, percobaan ulang, dan penghapusan. Bagikan data uji untuk waktu singkat guna memeriksa penemuan melalui MCP, kedaluwarsa dan pencabutan akses, serta penolakan token Bearer yang tidak valid. Pengamatan jangka panjang hingga akses berakhir secara alami, pemulihan setelah kehilangan kunci, dan kinerja jaringan nasional memerlukan bukti terpisah.

Audit materi pembelajaran dan sumber hanya memastikan dukungan untuk kombinasi tugas dan sumber yang diperiksa. Laporkan hasil pengamatan selama latihan secara terpisah dari penilaian kemahiran atau hasil belajar. [Matriks cakupan pembelajaran](../../../docs/teaching-coverage-matrix.md)

Pilih [pemeriksaan lokal](../../../docs/development.md#checks) sesuai dengan fungsi yang terdampak. Jika relevan, uji kegagalan transaksi dan impor, konflik, penghapusan dan pemrosesan ulang peristiwa, pemisahan akun, kedaluwarsa dan pencabutan izin, serta pemulihan setelah pembaruan luring. Catat hasil simulasi dan hasil pengujian dengan penyedia layanan sebenarnya secara terpisah.

## Otorisasi dan urutan langkah {#authorization-and-order}

Permintaan publikasi situs mengizinkan urutan berikut. Jalankan pemeriksaan lokal yang relevan, lakukan deployment langsung ke Cloudflare dan verifikasi hasilnya, lalu sinkronkan kode sumber yang sama ke GitHub tanpa menjalankan GitHub CI. Gunakan pengecualian terbatas untuk pemeriksaan main hanya jika perlu. Gunakan pratinjau lokal untuk persiapan dan pengujian lokal.

Untuk pekerjaan dokumentasi saja di luar pembangunan dan aset yang disajikan di situs web, gunakan [uji coba repositori](../../../tests/repository.test.mjs). Publikasi kode sumber secara terpisah memerlukan izin tersendiri. Pengecualian pemeriksaan cabang main di bawah ini hanya berlaku untuk proses rilis situs yang sudah diverifikasi.

Pengaturan membuat [petunjuk koneksi](../../../src/app/api/agentPrompt.ts) sesuai metode yang tersedia. Proses build mengambil konektor HTTP untuk klien yang dihosting dari [panduan agen](../../../docs/lingfern-agent.en.md). [Informasi tentang aplikasi, kredit, dan deskripsi halaman terjemahan](../../../docs/development.md#guides-and-about) juga disediakan bersama situs, seperti peringatan di bawah `public/`.

Biarkan alur kerja Checks dan Deploy di GitHub tetap nonaktif. Pertahankan [mekanisme verifikasi](../../../tests/ci-verification.test.mjs) dan berikan izin minimum pada kredensial. Pengaktifan, pemicuan, atau pengulangan alur kerja memerlukan persetujuan tegas dari pengelola proyek. Tambahkan `[skip ci]` pada pesan commit sebagai perlindungan tambahan.

Perubahan pada sumber daya/akun/domain, migrasi yang tidak kompatibel baru, rotasi rahasia, pemulihan data produksi, tindakan yang merusak, atau pengecualian terhadap perlindungan yang lebih luas memerlukan persetujuan tegas secara terpisah. Penerbitan rutin mempertahankan akun, Worker, domain, pengikatan, dan rahasia stabil yang ada. Jangan pernah meminta nilai rahasia dalam percakapan.

## 1. Siapkan kode sumber yang tepat {#1-prepare-the-exact-source}

1. Periksa salinan kerja, posisi terkini cabang jarak jauh, perlindungan cabang, dan status Cloudflare. Pertahankan pekerjaan yang belum di-commit dan riwayat Git. Jangan gunakan reset, clean, atau force-push. Ikuti [prosedur pencadangan proyek](../../../docs/project-backups.md) sebelum menyunting dan sebelum menyerahkan hasil kecuali pengelola secara tegas mengecualikan pencadangan.
2. Selesaikan proses [pemeriksaan lokal](../../../docs/development.md#checks) yang relevan pada sumber yang stabil.
3. Periksa kembali batas ekspor saat ini di `scripts/release-files.mjs`. `npm run release:files -- --check` memeriksa sumber yang diizinkan tanpa membuat salinan. Jika publikasi membutuhkan ekspor, berikan tujuan absolut baru. Gunakan inventaris yang diresolusi oleh skrip dari sumber yang telah dipertimbangkan.
4. Catat hash kode sumber, konfigurasi, dan migrasi, versi Node dan berkas kunci dependensi, katalog sumber daya, opsi build, serta ukuran dan SHA setiap berkas yang dirilis. Kecualikan materi asli dan bukti yang bersifat pribadi, kredensial, profil asli pengguna, data peramban, cadangan, dependensi, dan hasil diagnostik. Pertahankan pemberitahuan pihak ketiga dan patuhi pembatasan publikasi yang berlaku untuk setiap sumber. Sumber yang tidak berubah tidak memerlukan audit ulang menyeluruh atas hak penggunaan.
5. Untuk merilis situs, lakukan build satu kali dari kode sumber yang telah ditinjau. Jalankan `npm run check:dist`, `npm run deploy:check`, dan `npm run test:worker -- --isolated` pada hasil build tersebut. Gunakan kembali hasil [pemeriksaan lokal](../../../docs/development.md#checks) jika masukan dan hasil build tidak berubah. Simulasi memeriksa proses pengemasan. Langkah uji penerimaan di lingkungan staging dan produksi dijelaskan di bawah ini.

## 2. Pertahankan konfigurasi produksi {#2-preserve-production-configuration}

Bandingkan [konfigurasi Worker](../../../wrangler.jsonc) dengan [pemeriksaan prasyarat rilis](../../../scripts/release-config.mjs) dan [pengujian isolasi lokal](../../../tests/repository.test.mjs). [Pengaturan identitas](../../../worker/identity-setup.md) mencakup URL panggilan balik, izin, dan pengelolaan kunci.

Untuk rilis biasa, jangan jalankan kembali migrasi yang sudah diterapkan dan jangan ekspor data privat dari lingkungan produksi. Periksa kebutuhan migrasi dan pemulihan bila komponen terkait berubah. Mengembalikan kode ke keadaan semula tidak membatalkan perubahan pada D1 atau kunci.

## 3. Terapkan dan verifikasi {#3-deploy-and-verify}

Untuk deployment dari komputer lokal, gunakan sesi Cloudflare yang sudah ada dan jalankan [fungsi rilis terlindungi](../../../scripts/deploy-verified.mjs) dengan operasi Wrangler terautentikasi. Titik masuk CLI dan `npm run deploy` memerlukan lingkungan GitHub Actions yang terlindungi. [Pengujian staging, peralihan ke produksi, dan rollback](../../../tests/deployment.test.mjs)

1. Catat deployment dan konfigurasi saat ini. Berikan ID versi Worker yang aktif ke `capturePublicEntry`. Untuk `/today`, nilai `X-Lingfern-Version` harus sesuai dengan ID itu. Isi respons `/today` dan `/sw.js` tidak boleh kosong. Simpan ukuran dalam bita dan hash kedua respons untuk diperiksa saat pemulihan.
2. Bandingkan kandidat di staging dan situs setelah pengalihan lalu lintas dengan hasil build yang sama dan sudah dikunci. Periksa lagi apakah ada perubahan bersamaan sebelum menerima hasilnya.
3. Verifikasi kontrol produksi yang terdampak dengan profil terisolasi dan data sintetis. Bila relevan, uji pembaruan aplikasi yang terpasang, penggunaan luring, dan penyimpanan data. Pertahankan sumber daya tetap yang dibutuhkan snapshot terpasang yang didukung. Jangan melihat atau menimpa catatan pelajar sungguhan.

Cloudflare memilih Worker dan himpunan aset per permintaan. Verifikasi biasa yang berhasil mencakup lokasi yang menangani probe. Permintaan terkait mungkin secara singkat menggunakan versi yang berbeda selama perubahan arus lalu lintas. [Perbedaan versi Cloudflare dan aset statis](https://developers.cloudflare.com/workers/versions-and-deployments/version-skew/)

Jika gagal, proses bersama hanya boleh membatalkan deployment staging atau produksi miliknya sendiri yang memiliki penanda unik. Periksa ID Worker asli di `/today` dan bandingkan ukuran dalam bita serta hash kedua respons dengan nilai yang disimpan. Jangan timpa deployment operator lain. Jika waktu habis atau hasilnya belum jelas, periksa operasi yang sedang berlangsung sebelum mengulangi unggahan, pengalihan lalu lintas, atau push. Hentikan perubahan jika layanan ditangguhkan, kredensial tidak valid, atau akses ditolak. Ikuti petunjuk penyedia tentang percobaan ulang atau pengaturan ulang tanpa mengganti akun atau token.

## 4. Sinkronkan GitHub tanpa menjalankan CI {#4-synchronize-github-without-ci}

Setelah produksi lolos verifikasi, sinkronkan kode sumber yang sama dan telah diperiksa dalam satu commit baru bertanda `[skip ci]`. Lakukan satu transfer batch dan satu perbandingan lengkap terhadap struktur berkas jarak jauh. Selidiki perubahan status alur kerja yang tidak terduga sebelum melanjutkan.

Jika pemeriksaan wajib `checks` memblokir pembaruan main, persetujuan yang berlaku hanya mencakup pengecualian berikut.

1. Simpan SHA lengkap dari commit terakhir di main dan tanggapan lengkap mengenai perlindungan cabang.
2. Catat perubahan dan longgarkan sementara hanya persyaratan `checks` untuk fast-forward yang sudah diverifikasi ini. Tetap terapkan aturan kepada administrator dan pertahankan semua perlindungan lainnya, termasuk larangan force-push, penghapusan cabang, dan pengabaian aturan oleh administrator.
3. Lakukan fast-forward saja tanpa memaksa push. Hentikan jika commit terakhir atau aturan perlindungan berubah atau terjadi konflik.
4. Apa pun hasilnya, segera pulihkan persyaratan semula dalam `finally` dan bandingkan seluruh tanggapan perlindungan sebelum dan sesudah operasi. Jika pemulihan gagal, pekerjaan belum selesai dan masalah harus segera ditangani.

Jangan buat PR yang tidak perlu atau status berhasil palsu. Pastikan lewat satu kueri terbatas bahwa Actions tidak dijalankan untuk SHA kode sumber itu. Hapus hanya cabang tugas ini yang sudah selesai dan mendapat izin penghapusan tegas setelah memeriksa SHA yang diharapkan. Jika sinkronisasi GitHub gagal setelah verifikasi Cloudflare berhasil, perbaiki sinkronisasi sumber tanpa mengulang deployment atau melakukan rollback situs.

Catat bukti sumber dan hasil build yang tepat, versi dan penerapan Cloudflare, hasil verifikasi aset dan rute, commit GitHub, jumlah eksekusi alur kerja, pemulihan perlindungan cabang, serta tindakan pemulihan lain. Ikuti [aturan penyerahan pratinjau lokal](../../../AGENTS.md) dalam jawaban akhir.

## Batas pemulihan {#recovery-boundaries}

| Gagal | Lingkup pemulihan | Bukti yang diperlukan |
|---|---|---|
| Gangguan antarmuka atau Worker | Proses terlindungi membatalkan deployment miliknya sendiri yang gagal. Rollback manual terpisah memerlukan persetujuan lingkup yang tegas | Deployment sebelumnya yang benar, berkas awal, Service Worker, dan sumber daya sudah diverifikasi. Pencabutan izin tetap berlaku |
| Skema tidak kompatibel | Hentikan penulisan yang terdampak. Terapkan perbaikan yang telah ditinjau atau lakukan pemulihan terisolasi dengan persetujuan tersendiri | Catatan sesi dan pencabutan izin resmi tetap ada. Rollback kode tidak membatalkan perubahan D1 |
| Sumber daya tetap hilang | Pulihkan byte asli dan katalog yang disetujui | Hash sama persis dan snapshot terpasang yang didukung dapat dibuka kembali dengan aman |
| Kunci hilang atau diganti | Terapkan rencana terpisah untuk kunci token dan kunci berbagi | Izin kedaluwarsa atau dicabut tidak diaktifkan kembali. Snapshot proyek tidak memuat kunci |
| Masalah peramban atau profil | Ekspor data yang tersisa, verifikasi, lalu impor ke profil baru | Profil asli tidak berubah. Jawaban, snapshot, dan pembatasan perangkat yang ketat dipertahankan |
| Gangguan layanan jarak jauh atau kuota habis | Pertahankan ID batch tertunda dan status percobaan ulang yang dibatasi | Belajar dengan materi terpasang, penyimpanan lokal, dan ekspor tetap berfungsi |

Lihat [panduan pencadangan proyek](../../../docs/project-backups.md) untuk memulihkan kode sumber lokal, memeriksa apa saja yang dikecualikan dari cadangan, dan memahami aturan penyimpanan cadangan.

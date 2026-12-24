---
title: "Verifikasi rilis dan pemulihan Lingfern"
description: "Panduan bagi pengelola untuk memeriksa otorisasi dan kandidat rilis, mencatat penerapan dan sinkronisasi kode, serta menentukan cakupan pemulihan."
---

Gunakan prosedur ini untuk publikasi yang diizinkan atau pemulihan produksi. Verifikasi sumber live dan keadaan penerapan. [Pengaturan lokal dan pemeriksaan](../../../docs/development.md)

## Cakupan uji penerimaan {#acceptance-boundaries}

Gunakan bukti yang diterima kembali hanya ketika sumber, konfigurasi, dan perilaku yang dimaksud tetap sesuai. Penerimaan situs web rutin mencakup aksesibilitas lokal dan regresi responsif. Matriks perangkat fisik, penyedia layanan, atau pemeriksaan khusus diperlukan hanya jika pengelola menetapkan cakupan tersebut.

Validasi identitas nyata dan sinkronisasi lintas perangkat dengan akun sintetik yang diizinkan dan repositori. Sertakan isolasi akun, perubahan secara offline secara bersamaan, retry, dan penghapusan. Gunakan saham sintetik sementara untuk memverifikasi kedaluwarsa MCP, penemuan, pemberian kembali, dan penolakan pembawa. Pengamatan jangka panjang dengan kedaluwarsa alami, pemulihan kunci, dan kinerja jaringan nasional membutuhkan bukti yang berbeda.

Pembelajaran dan audit sumber membentuk dasar dukungan terhadap kombinasi tugas dan sumber yang diuji. Laporan perilaku praktik yang diukur secara independen dari kemampuan atau hasil pembelajaran. [Matriks cakupan pembelajaran](../../../docs/teaching-coverage-matrix.md)

Pilih [cek lokal](../../../docs/development.md#checks) untuk perilaku yang terpengaruh. Sertakan kegagalan transaksi dan impor, konflik, penghapusan dan pengulangan, isolasi akun, kedaluwarsa dan pemberhentian, serta pemulihan update offline jika relevan. Catat hasil sintetik dan hasil dari penyedia nyata secara terpisah.

## Otorisasi dan urutan langkah {#authorization-and-order}

Permintaan publikasi situs web mengizinkan urutan ini. Jalankan periksa lokal yang relevan, verifikasi penyebaran langsung melalui Cloudflare, kemudian sinkronkan sumber yang sama ke GitHub tanpa CI dari GitHub. Gunakan pengecualian periksa utama terbatas hanya saat diperlukan. Persiapan dan verifikasi lokal menggunakan tampilan pra-ujicoba lokal.

Untuk pekerjaan dokumentasi saja di luar pembangunan dan aset yang disajikan di situs web, gunakan [uji coba repositori](../../../tests/repository.test.mjs). Publikasi sumber yang independen membutuhkan cakupan yang diizinkan secara khusus. Kecuali utama di bawah ini dibatasi pada urutan rilis situs web yang telah diverifikasi.

Pengaturan membuat [petunjuk koneksi](../../../src/app/api/agentPrompt.ts) sesuai metode yang tersedia. Proses build mengambil konektor HTTP untuk klien yang dihosting dari [panduan agen](../../../docs/lingfern-agent.en.md). [Informasi tentang aplikasi, kredit, dan deskripsi halaman terjemahan](../../../docs/development.md#guides-and-about) juga disediakan bersama situs, seperti peringatan di bawah `public/`.

Jaga Checks dan Deploy dinonaktifkan di GitHub. Simpan [pengawasan verifikasi](../../../tests/ci-verification.test.mjs) dan gunakan rahasia dengan prinsip minimum hak akses. Pemenuhan, pengiriman, atau pengulangan workflow memerlukan otorisasi eksplisit dari pengelola. Gunakan `[skip ci]` sebagai pengawasan komit di tambahan.

Perubahan pada sumber daya/akun/domain, migrasi yang tidak kompatibel baru, rotasi rahasia, pemulihan data produksi, tindakan yang merusak, atau pengecualian terhadap perlindungan yang lebih luas membutuhkan cakupan eksplisit. Penerbitan rutin mempertahankan akun, Worker, domain, pengikatan, dan rahasia stabil yang ada. Tidak pernah meminta nilai rahasia dalam percakapan.

## 1. Siapkan kode sumber yang tepat {#1-prepare-the-exact-source}

1. Periksa salinan kerja, posisi terkini cabang jarak jauh, perlindungan cabang, dan status Cloudflare. Pertahankan pekerjaan yang belum di-commit dan riwayat Git. Jangan gunakan reset, clean, atau force-push. Ikuti [prosedur pencadangan proyek](../../../docs/project-backups.md) sebelum menyunting dan sebelum menyerahkan hasil kecuali pengelola secara tegas mengecualikan pencadangan.
2. Selesaikan proses [pemeriksaan lokal](../../../docs/development.md#checks) yang relevan pada sumber yang stabil.
3. Periksa kembali batas ekspor saat ini di `scripts/release-files.mjs`. `npm run release:files -- --check` memeriksa sumber yang diizinkan tanpa membuat salinan. Jika publikasi membutuhkan ekspor, berikan tujuan absolut baru. Gunakan inventaris yang diresolusi oleh skrip dari sumber yang telah dipertimbangkan.
4. Catat hash sumber, versi Node/lockfile, konfigurasi dan hash migrasi, katalog sumber daya, flag build, serta ukuran dan SHA setiap file yang dilepaskan. Keluarkan file pribadi seperti asli, bukti, kredensial, profil nyata, data browser, backup, ketergantungan, dan output diagnosis. Hindari peringatan pihak ketiga dan pertahankan sumber asli; sumber yang tidak diubah tidak perlu audit hak baru secara umum.
5. Untuk rilis situs web, buat sekali dari sumber yang telah divalidasi. Jalankan `npm run check:dist`, `npm run deploy:check` dan `npm run test:worker -- --isolated` pada output tersebut. Gunakan hasil-hasil tersebut dari [cek lokal](../../../docs/development.md#checks) ketika input dan output tidak berubah. Cek uji coba memverifikasi penggabungan. Penerimaan tahap staging dan produksi mengikuti bagian berikut.

## 2. Pertahankan konfigurasi produksi {#2-preserve-production-configuration}

Periksa [konfigurasi Worker](../../../wrangler.jsonc) terhadap [release guard](../../../scripts/release-config.mjs) dan [uji isolasi lokal](../../../tests/repository.test.mjs). [Pengaturan identitas](../../../worker/identity-setup.md) mencakup callback, izin, dan pengelolaan kunci.

Jangan menjalankan ulang migrasi yang sudah ada atau mengeksport data produksi pribadi untuk rilis biasa. Periksa kebutuhan migrasi dan pemulihan ketika jalur-jalur tersebut benar-benar berubah; rollback kode tidak memulihkan perubahan D1 atau perubahan kunci.

## 3. Terapkan dan verifikasi {#3-deploy-and-verify}

Gunakan login Cloudflare lokal yang sudah ada dengan [fungsi rilis terlindungi](../../../scripts/deploy-verified.mjs). Entry CLI dan `npm run deploy` memerlukan konteks GitHub Actions yang dilindungi. Untuk rilis lokal, gunakan fungsi bersama dengan operasi Wrangler yang telah autentikasi. [Uji staging, promosi, dan rollback](../../../tests/deployment.test.mjs)

1. Catat penyebaran saat ini, konfigurasi, dan hash masuk serta Service Worker.
2. Verifikasi kandidat yang sudah ditetapkan dan situs yang dipromosikan terhadap build yang ditutup secara bersamaan. Periksa kembali perubahan yang bersamaan sebelum menerima hasilnya.
3. Verifikasi kontrol produksi yang terpengaruh dan perangkat update/Offline/pemeliharaan data yang relevan dalam profil sintetik terisolasi. Simpan sumber daya yang tidak dapat diubah yang diperlukan oleh snapshot instalasi yang didukung. Jangan inspeksi atau overwrite catatan peserta didik nyata.

Cloudflare memilih Worker dan himpunan aset per permintaan. Verifikasi biasa yang berhasil mencakup lokasi yang menangani probe. Permintaan terkait mungkin secara singkat menggunakan versi yang berbeda selama perubahan arus lalu lintas. [Perbedaan versi Cloudflare dan aset statis](https://developers.cloudflare.com/workers/versions-and-deployments/version-skew/)

Pada kegagalan, pipeline berbagi mungkin hanya memulihkan penyebaran tahap/promosi yang ditandai secara unik dan harus memverifikasi entri/SW asli. Jangan overwrite operasi lain. Setelah timeout atau hasil tidak diketahui, periksa operasi yang sudah ada sebelum mencoba mengunggah kembali, perubahan lalu lintas, atau push. Hentikan mutasi saat suspensi, kredensial tidak valid, atau penolakan akses; patuhi panduan retry/reset dari penyedia tanpa beralih akun atau token.

## 4. Sinkronkan GitHub tanpa menjalankan CI {#4-synchronize-github-without-ci}

Setelah penerimaan produksi, sinkronkan sumber yang telah diverifikasi secara identik dalam satu komitmen maju yang ditandai `[skip ci]`. Gunakan satu transfer batch dan satu perbandingan pohon jarak jauh yang lengkap. Periksa perubahan keadaan alur kerja yang tidak terduga sebelum melanjutkan.

Jika blok konteks yang diperlukan `checks` tetap di dalam main, persetujuan yang berlaku hanya mencakup pengecualian terbatas ini:

1. Ambil respons kepala utama dan perlindungan cabang yang tepat saat ini.
2. Catat perubahan dan atur agar hanya konteks `checks` saja yang diremajakan untuk forward cepat yang telah diverifikasi. Tetapkan pengawasan administrator dan semua pengaturan perlindungan lainnya, termasuk larangan force-push, penghapusan, dan pembatasan akses administrator.
3. Fast-forward tanpa kekuatan; hentikan jika ada head yang berbeda/berkonflik atau aturan perlindungan.
4. Restore permintaan asli secara langsung di `finally` pada setiap hasil dan bandingkan respons perlindungan sebelum dan sesudah. Gagal restorasi merupakan pekerjaan yang belum selesai dan membutuhkan penyelesaian segera.

Jangan buat PR yang berlebihan atau status keberhasilan sintetis. Konfirmasi nol eksekusi Action untuk SHA sumber dengan satu pembaca terbatas. Bersihkan hanya cabang yang selesai dan dimiliki oleh tugas, dengan pemeriksaan SHA yang diharapkan. Gagal sinkronisasi GitHub setelah penerimaan Cloudflare yang sehat merupakan tugas sumber data, bukan alasan untuk meredeploy atau memulai kembali situs.

Catat secara rinci sumber dan informasi mengenai cara pembuatan/penyebaran aplikasi tersebut, versi Cloudflare yang digunakan, proses penyebaran aplikasi ke berbagai tempat, informasi mengenai aset yang digunakan dan rute yang digunakan untuk penyebaran aplikasi tersebut. Catat juga informasi mengenai commit di GitHub, jumlah kali eksekusi proses kerja, proses pemulihan sistem, serta segala hal yang berkaitan dengan pemulihan sistem tersebut. Gunakan aturan penyebaran versi preview lokal ([local preview delivery rule](../../../AGENTS.md)) untuk pertimbangan akhir.

## Batas pemulihan {#recovery-boundaries}

| Gagal | Lingkup pemulihan | Bukti yang diperlukan |
|---|---|---|
| Frontend/Worker yang buruk | Pipeline dengan perlindungan dapat memulihkan upaya gagalnya sendiri; rolback manual membutuhkan cakupan eksplisit | Koreksi versi sebelumnya, entri/SW/resources dan pertahankan revokasi |
| Skema tidak kompatibel | Hentikan penulisan yang terpengaruh; periksa perbaikan maju atau disetujui secara terpisah untuk pemulihan terisolasi | Sesi dan revokasi yang otoritatif dipertahankan; rollback kode tidak membatalkan D1 |
| Sumber daya tidak dapat diubah hilang | Pulihkan byte/daftar yang disetujui dan tidak dapat diubah | Hash eksak dan snapshot yang terinstal mendukung dibuka secara aman |
| Kunci hilang/rotasi | Rencana token/kunci share | Tidak ada pemberian ulang untuk pengalokasian yang telah kedaluwarsa/dibatalkan; snapshot proyek tidak mengandung kunci |
| Gagal browser/profil | Ekspor data yang disimpan; validasi dan impor ke profil baru | Profile asli tidak diubah; jawaban/snapshot dan batasan perangkat ketat dipertahankan |
| Kerusakan jarak jauh/kuota | Hindari ID batch yang belum selesai dan status ulang terbatas | Ditambahkan pembelajaran, penyimpanan lokal dan ekspor tetap berjalan |

Gunakan [buku panduan pembuatan salinan proyek](../../../docs/project-backups.md) untuk proses pemulihan sumber daya lokal, pengecualian, dan pengekstrakan data yang tidak diperlukan.

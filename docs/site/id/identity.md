---
title: "Autentikasi, sinkronisasi repositori, dan konfigurasi MCP"
description: "Uji proses masuk GitHub, sinkronisasi repositori privat, dan koneksi MCP di lingkungan terpisah. Periksa pengaturan khusus lingkungan produksi."
---

Untuk `https://lingfern.com`, gunakan GitHub App dan binding Worker yang sudah ada di lingkungan produksi. [`wrangler.jsonc`](../../../wrangler.jsonc) mencantumkan binding dan pengenal publik aplikasi. Panduan [rilis dan pemulihan](../../../docs/release-runbook.md) menjelaskan otorisasi dan [pengujian dengan penyedia sebenarnya](../../../docs/release-runbook.md#acceptance-boundaries). Catat hasil setiap penerapan secara terpisah.

## Pengembangan lokal {#local-development}

Belajar di perangkat ini tidak memerlukan kredensial layanan eksternal.

Jika pratinjau memakai data autentikasi lokal, terapkan migrasi yang berlaku pada basis data yang diemulasikan secara lokal oleh Wrangler.

```sh
npx wrangler d1 migrations apply lingfern-identity-local --env local --local
```

Jalankan [pratinjau lokal atau server pengembangan](../../../docs/development.md#local-preview). Gunakan profil peramban sementara untuk menguji API. Saat memeriksa data tersimpan, gunakan protokol, host, dan port antarmuka yang sama.

Untuk masuk melalui GitHub secara lokal, gunakan GitHub App khusus pengembangan yang disetujui terpisah. Tetapkan `http://127.0.0.1:8787/api/auth/callback` sebagai URL callback dan `/api/auth/setup` sebagai jalur kembali setelah instalasi. Untuk pengujian layanan nyata yang disetujui, gunakan repositori privat khusus. Berikan akses baca untuk Metadata serta baca dan tulis untuk Contents. Aktifkan masa kedaluwarsa token. Jangan berikan izin email, administrasi, alur kerja, pembuatan atau penghapusan repositori.

Simpan nilai pengembangan yang disetujui di `.dev.vars.local`, yang diabaikan Git. Jangan masukkan kredensial server ke Git, percakapan, variabel `VITE_*`, tangkapan layar, atau cadangan.

| Variabel atau binding | Tujuan |
|---|---|
| `GITHUB_CLIENT_ID` | ID klien publik GitHub App |
| `GITHUB_CLIENT_SECRET` | Penukaran kode otorisasi dan pengelolaan token di server |
| `GITHUB_WEBHOOK_SECRET` | Verifikasi tanda tangan webhook berdasarkan isi permintaan asli |
| `TOKEN_ENCRYPTION_KEY` | Kunci tetap untuk token GitHub. Enkode 32 bita acak dalam Base64 standar |
| `SHARE_ENCRYPTION_KEY` | Kunci tetap yang berbeda untuk berbagi sementara, permintaan agen, dan balasannya. Enkode 32 bita acak lain dalam Base64 standar |
| `GITHUB_APP_SLUG` | Slug publik aplikasi yang terverifikasi, opsional. Jika kosong, gunakan pengaturan instalasi |
| `SYNC_ENABLED` | Sinkronisasi memerlukan `true` beserta semua binding dan rahasia autentikasi yang diperlukan |

## Pemeliharaan lingkungan produksi {#production-maintenance}

Dapatkan persetujuan khusus sebelum mengubah sumber daya, domain, kredensial, atau migrasi basis data. Periksa konfigurasi terkait dan pertahankan ID produksi. Simpan nilai rahasia di Worker dan jangan sertakan dalam ekspor kode sumber atau aset antarmuka. Perintah pengaturan rahasia dapat mengunggah atau menerapkan Worker. Ikuti prosedur produksi yang disetujui.

Pertahankan dua kunci yang berbeda dan tetap. Hilangnya kunci token membuat token GitHub tersimpan tidak dapat dibaca. Mengganti kunci berbagi membuat cuplikan yang ada dan data tugas agen tertunda tidak dapat dibaca. Cabut izin terkait atau biarkan kedaluwarsa sesuai rencana pemulihan yang ditinjau. Server mengelola enkripsi dan dapat membaca data. Mengembalikan kode tidak memulihkan kunci atau data D1.

| Endpoint | Tujuan |
|---|---|
| `/api/auth/callback` | Pengalihan callback otorisasi GitHub |
| `GET /api/auth/setup` | Periksa akun dan izin GitHub App yang terpasang, lalu kembali ke pengaturan |
| `POST /api/sync/inspect` | Pastikan repositori yang dipilih bersifat pribadi dan periksa izin akses, isi repositori, serta penanda profil jika ada |
| `POST /api/sync/bind` | Setelah dikonfirmasi, periksa kembali repositori, buat `profile.json` jika belum ada, lalu simpan tautan |
| `/api/auth/webhook` | Webhook bertanda tangan dari GitHub |
| `/mcp` | MCP melalui Streamable HTTP untuk cuplikan bersama, alat katalog, dan tugas agen |
| `GET /api/ai/agents?discover=1` | Periksa ketersediaan pemasangan dan klien aktif untuk peramban serta grup tab ini. Pengguna yang masuk juga dapat melihat klien OAuth yang diotorisasi |
| `POST /api/ai/agents/pair` | Terbitkan tiket sekali pakai, tukarkan dari klien tujuan, atau putuskan koneksi klien yang dipasangkan |
| `POST /api/ai/agents/pair/{connectionId}` | Kirim, periksa, konfirmasi penerimaan, atau batalkan tugas berpasangan menggunakan cookie peramban dan grup tab |
| `POST /api/ai/agents/{connectionId}` | Kelola tugas klien OAuth dengan sesi situs dan token CSRF |
| `/oauth/authorize`, `/oauth/resume`, `/oauth/token`, `/oauth/register` | Otorisasi penyedia, kelanjutan proses otorisasi, penerbitan token, dan pendaftaran klien |
| `/.well-known/oauth-authorization-server`, `/.well-known/oauth-protected-resource`, `/.well-known/oauth-protected-resource/mcp` | Penemuan metadata OAuth |

Gunakan alamat HTTPS yang disetujui dan dapat dijangkau GitHub. Biarkan verifikasi SSL aktif. Pilih peristiwa `repository`. GitHub juga mengirim `github_app_authorization`, `installation`, dan `installation_repositories`. GitHub tidak dapat mengirim webhook langsung ke localhost. Jangan tambahkan terowongan akses.

## Koneksi MCP di editor tulisan {#writing-mcp-connections}

Satu koneksi dapat digunakan untuk menulis, menyusun pohon struktur, membuat pendamping, dan menilai latihan membaca atau menyimak. Pemasangan dengan situs, akses OAuth ke latihan yang dibagikan, dan pemanggilan alat eksternal memiliki izin terpisah. Lihat [panduan klien](../../../docs/mcp-clients.md) untuk pengaturannya.

Sebelum mengaktifkan [model agen eksternal](../../../docs/mcp-clients.md#answer-website-tasks), terapkan migrasi [agen OAuth](../../../worker/migrations/0009_mcp_agents.sql) dan [pemasangan situs](../../../worker/migrations/0010_agent_pairs.sql) yang telah disetujui ke basis data `AUTH_DB` yang dikonfigurasi. Tetapkan kunci tetap `SHARE_ENCRYPTION_KEY` di atas. Arahkan `/api/*` dan `/mcp` melalui Worker tanpa cache. Pertahankan cookie dan header dengan origin yang sama. Situs dan agen terhubung ke origin yang telah diterapkan. Pelajar tidak memerlukan relai lokal. Hosting statis saja tidak dapat menjalankan endpoint ini.

Situs menerbitkan undangan sekali pakai melalui `/api/ai/agents/pair`. Klien terhubung ke `/mcp`. Token pemasangan hanya mengizinkan `agent_next` dan `agent_reply`. Worker memeriksa awalan khusus, nilai hash tersimpan, dan masa berlaku tanpa menggunakan izin akun sebagai cadangan. OAuth memakai sumber daya terlindungi dan cakupan `mcp:read` serta `contexts:read`. Kedua cara ini tidak memerlukan entri dalam daftar izin alat eksternal. Pratinjau lokal dapat membuat tabel pemasangan terisolasi dan kunci sementara. Mulai sesi baru setelah memulai ulang pratinjau. Jangan pernah mengaktifkan `LOCAL_AUTH` pada situs publik.

Isi `WRITING_MCP_ENDPOINTS` dengan URL HTTPS tepercaya untuk penulisan, pohon struktur, karya pertumbuhan, dan penilaian latihan. Pisahkan dengan koma. URL lengkap beserta jalurnya harus sama persis dengan yang dimasukkan di **Server MCP → Alat eksternal** atau ekstensi penulisan. Jangan sertakan parameter kueri, fragmen, kredensial, atau nomor port. Daftar kosong menonaktifkan koneksi ke alat eksternal. Jika perlu, pengguna memasukkan token Bearer di pengaturan koneksinya sendiri. [Pengaturan pengguna](../../../docs/writing.md#imported-extensions)

Untuk pengujian lokal, ganti URL contoh di `npm run preview -- --var WRITING_MCP_ENDPOINTS:https://tools.example/mcp` dengan URL publik layanan tepercaya. Jangan pernah memasukkan kredensial di baris perintah. Proksi memeriksa kecocokan URL secara persis dan menolak pengalihan. Batasi permintaan ke tujuan publik dan pertahankan CSP dengan origin yang sama. Proksi tidak bisa mengakses alamat loopback perangkat pelajar atau menjalankan program lokal. Layanan stdio memerlukan jembatan Streamable HTTP yang diautentikasi dan dikelola secara terpisah. Jangan membuka akses ke shell umum, sistem berkas, atau proksi terbuka.

Permintaan model dan alat memakai rute terpisah pada origin yang sama. Worker memakai kunci penyedia yang dipilih untuk mengautentikasi permintaan model. Kirim token alat yang berumur pendek hanya ke servernya yang disetujui. Jangan simpan isi permintaan dan header otorisasi dalam log, cache, atau analitik. Tugas yang dipasangkan memakai cookie peramban dan grup tab. Tugas OAuth memerlukan sesi masuk di situs, perlindungan CSRF, dan izin klien tersendiri. Kredensial kedua jalur tetap terpisah. Data tugas tetap terenkripsi sampai tugas dibatalkan, penerimaan dikonfirmasi, atau data kedaluwarsa dibersihkan.

## Verifikasi setelah jalur berubah {#verification-when-these-paths-change}

Jalankan `npm run test:sync` dan `npm run test:mcp` dengan identitas uji terisolasi. Catat secara terpisah hasil pengujian layanan nyata yang disetujui. Lihat [batas verifikasi](../../../docs/release-runbook.md#acceptance-boundaries).

Pengujian opsional `npm run test:mcp -- --check-share-expiry` mempersingkat masa berlaku satu cuplikan uji yang dibagikan menjadi lima menit. Sediakan waktu tambahan untuk persiapan dan [pemeriksaan MCP serta siklus berbagi lainnya](../../../tests/mcp-worker.mjs).

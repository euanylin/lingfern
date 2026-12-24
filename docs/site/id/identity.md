---
title: "Autentikasi, sinkronisasi repositori, dan konfigurasi MCP"
description: "Uji proses masuk GitHub, sinkronisasi repositori privat, dan koneksi MCP di lingkungan terpisah. Periksa pengaturan khusus lingkungan produksi."
---

Gunakan pengikatan GitHub App dan Worker yang sudah ada untuk produksi `https://lingfern.com`. [`wrangler.jsonc`](../../../wrangler.jsonc) mencantumkan daftar pengikatan dan identifikasi App publik. [Pembaruan dan pemulihan](../../../docs/release-runbook.md) mendefinisikan otorisasi dan [pemeriksaan provider nyata](../../../docs/release-runbook.md#acceptance-boundaries). Catat hasil secara terpisah untuk setiap penyebaran.

## Pengembangan lokal {#local-development}

Belajar lokal tidak membutuhkan kredensial jarak jauh.

Untuk tampilan pra-ujicoba yang menggunakan keadaan identitas lokal, terapkan migrasi terbaru ke database simulasi:

```sh
npx wrangler d1 migrations apply lingfern-identity-local --env local --local
```

Mulai [pembaruan lokal atau server pengembangan](../../../docs/development.md#local-preview). Gunakan profil browser sementara untuk pengujian API dan pertahankan asal frontend saat memeriksa data yang disimpan.

Authentikasi sign-in lokal memerlukan aplikasi GitHub khusus yang telah diizinkan. Callback-nya adalah `http://127.0.0.1:8787/api/auth/callback`, dengan pengembalian instalasi `/api/auth/setup`. Untuk verifikasi penyedia real yang telah diizinkan, pilih repositori pribadi khusus dengan metadata yang dapat dibaca, isi yang dapat dibaca/tulis, dan eksipirasi token. Hindari email, administrasi, workflow, pembuatan dan penghapusan repositori dari aplikasi ini.

Simpan nilai variabel pengembangan yang diizinkan di abaikan `.dev.vars.local`. Jaga nilai server agar tidak muncul di Git, percakapan, `VITE_*`, layar tangkapan, dan backup.

| Variabel/penambahan | Tujuan |
|---|---|
| `GITHUB_CLIENT_ID` | Identifier klien aplikasi publik |
| `GITHUB_CLIENT_SECRET` | Operasi kode sisi server/token |
| `GITHUB_WEBHOOK_SECRET` | Verifikasi webhook body mentah dengan tanda tangan |
| `TOKEN_ENCRYPTION_KEY` | Stable 32 byte acak dalam format Base64 standar untuk token GitHub |
| `SHARE_ENCRYPTION_KEY` | Kunci Base64 berbeda berukuran 32 byte untuk pembagian sementara, permintaan agent dan respons |
| `GITHUB_APP_SLUG` | Slug aplikasi umum yang telah diverifikasi; jika tidak, gunakan pengaturan instalasi |
| `SYNC_ENABLED` | Harus `true` bersama pengikatan identitas yang diperlukan/kunci untuk ketersediaan sinkronisasi |

## Pemeliharaan lingkungan produksi {#production-maintenance}

Perubahan sumber, domain, kredensial, dan migrasi memerlukan persetujuan yang konkret. Periksa konfigurasi yang terpengaruh dan simpan ID produksi. Simpan rahasia di Worker di luar ekspor sumber dan aset frontend. Perintah masuk rahasia dapat mengunggah atau mendeploy versi Worker, sehingga ikuti prosedur produksi yang disetujui.

Kunci token dan kunci share harus tetap terpisah dan stabil. Kehilangan kunci token membuat token dari sumber atas tidak dapat dibaca; rotasi kunci share membuat snapshot yang ada dan payload agent yang belum diproses tidak dapat dibaca. Revoke/berlaku ulang hak yang terpengaruh berdasarkan rencana rotasi/pemulihan yang telah ditinjau. Enkripsi yang dikelola oleh server bukan enkripsi ujung-ke-ujung; rollback kode tidak mengembalikan kunci atau data D1.

| Endpoint | Tujuan |
|---|---|
| `/api/auth/callback` | Pengalihan callback otorisasi GitHub |
| `/api/auth/setup` | Akun terverifikasi/pemasangan/pengaturan repositori |
| `/api/auth/webhook` | Webhook GitHub yang ditandatangani |
| `/mcp` | Streamable HTTP MCP untuk snapshot berbagi, alat katalog dan tugas agen |
| `GET /api/ai/agents?discover=1` | Ketersediaan pairing dan klien aktif untuk peramban dan tab ini. Session login juga dapat menemukan klien OAuth yang diizinkan. |
| `POST /api/ai/agents/pair` | Keluarkan tiket satu kali pakai, tukarkan dari klien yang dimaksud atau putuskan koneksi dari klien yang terpasang |
| `POST /api/ai/agents/pair/{connectionId}` | Kirim, polling, konfirmasi atau batalkan pekerjaan berpasangan dengan cookie browser dan kelompok tab |
| `POST /api/ai/agents/{connectionId}` | Kelola pekerjaan klien OAuth dengan sesi situs dan token CSRF |
| `/oauth/authorize`, `/oauth/resume`, `/oauth/token`, `/oauth/register` | Pengaturan otorisasi provider, pemulihan, token, dan pendaftaran klien |
| `/.well-known/oauth-authorization-server`, `/.well-known/oauth-protected-resource`, `/.well-known/oauth-protected-resource/mcp` | Pengembalian OAuth |

Webhook membutuhkan HTTPS dan verifikasi SSL yang dapat dijangkau. Pilih peristiwa `repository`; GitHub juga menyediakan `github_app_authorization`, `installation`, dan `installation_repositories`. Lokal host tanpa pengaturan tidak dapat menerima pengiriman; jangan tambahkan tunnel akses.

## Koneksi MCP di editor tulisan {#writing-mcp-connections}

Koneksi yang sama dapat digunakan untuk menulis, membangun pohon struktur, pembuatan kompani, serta penilaian membaca atau mendengarkan. Pengaturan pasangan situs, akses OAuth ke latihan bersama, dan akses ke alat eksternal memiliki izin yang terpisah. Lihat panduan [pelanggan](../../../docs/mcp-clients.md) untuk jalur setup yang sesuai.

Untuk [model agen eksternal](../../../docs/mcp-clients.md#answer-website-tasks), terapkan migrasi [agen OAuth](../../../worker/migrations/0009_mcp_agents.sql) dan [pembuatan pasangan situs](../../../worker/migrations/0010_agent_pairs.sql) ke `AUTH_DB` yang dikonfigurasi sebelum mengaktifkan situs. Tetapkan `SHARE_ENCRYPTION_KEY` stabil di atas. Jaga `/api/*` dan `/mcp` ditransmisikan melalui Worker, pertahankan cookie dan header berdasarkan asal domain, dan lewati cache. Website dan agen terhubung ke sumber yang di-deploy. Peserta belajar tidak perlu relay lokal. Host statis tidak dapat menjalankan endpoint.

Situs mengeluarkan undangan satu kali melalui `/api/ai/agents/pair`. Ada satu URL MCP, `/mcp`. Sebuah bearer pasangan dapat menggunakan hanya `agent_next` dan `agent_reply`. Worker membandingkan prafiks yang disimpan dan memverifikasi digest serta sewa yang disimpan, tanpa fallback ke izin akun. Klien OAuth menggunakan sumber daya terlindungi dan cakupan yang sudah ada, termasuk `mcp:read` dan `contexts:read`. Tidak perlu entri daftar izin keluar untuk kedua rute tersebut. Pratinjau lokal saja dapat membuat tabel pasangan yang terisolasi dan kunci enkripsi sementara. Mulai kembali sesi setelah memulai tampilan ulang. Jangan aktifkan `LOCAL_AUTH` pada penyebaran umum.

Tetapkan `WRITING_MCP_ENDPOINTS` ke daftar URL HTTPS yang dipercaya, dipisahkan dengan koma, untuk koneksi keluar dari Writing, struktur pohon, karya pertumbuhan, dan penilaian latihan. Gunakan URL lengkap termasuk path, tepat seperti yang dimasukkan di **MCP server → Tools Eksternal** atau ekstensi Writing. Hapus parameter query, fragment, kredensial, dan port eksplisit. Daftar izin yang kosong menonaktifkan adapter keluar. Pengguna memasukkan token bearer apa pun di kontrol koneksi mereka sendiri. [Pengaturan pengguna akhir](../../../docs/writing.md#imported-extensions)

Untuk pengujian lokal, gunakan `npm run preview -- --var WRITING_MCP_ENDPOINTS:https://tools.example/mcp` dengan URL layanan publik yang dipercaya digantikan. Jangan kirim kredensial melalui baris perintah. Proxy memeriksa URL secara eksak dan menolak redirect. Tetapkan routing pengunduhan hanya untuk publik dan aturan CSP berdasarkan asal situs yang sama. Tidak dapat mencapai loopback pengguna atau memulai eksekutable lokal. Layanan stdio memerlukan jembatan HTTP Streamable yang diatur secara terpisah dan diotentikasi. Jangan ekspresikan shell umum, sistem file, atau proxy forwarding terbuka.

Permintaan model dan alat menggunakan rute yang sama asal. Hanya permintaan alat yang disetujui dapat membawa token bearer sementara dari server mereka. Worker harus melihat kunci penyedia yang dipilih untuk membangun autentikasi ke arah atas. Hindari mencatat badan permintaan, header otorisasi di log, cache, dan analitik. Jalur agen menggunakan sesi situs web yang telah divalidasi, perlindungan CSRF, dan penyerahan OAuth yang terpisah. Menyimpan payload pekerjaan yang dienkripsi hingga penghapusan, pengakuan, atau pemrosesan keberakhirannya. Dua jalur ini tidak bertukar kredensial.

## Verifikasi setelah jalur berubah {#verification-when-these-paths-change}

Gunakan `npm run test:sync` dan `npm run test:mcp` dengan identitas sintetis terpisah. Catat bukti dari penyedia nyata yang diizinkan secara terpisah. [Batasan penerimaan](../../../docs/release-runbook.md#acceptance-boundaries)

Izinkan lima menit untuk uji kedaluwarsa cepat opsional dengan `npm run test:mcp -- --check-share-expiry`. [Pemeriksaan siklus MCP dan sharing](../../../tests/mcp-worker.mjs)

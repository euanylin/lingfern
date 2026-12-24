---
title: "Pengembangan lokal dan pemeriksaan hasil build Lingfern"
description: "Jalankan pratinjau lokal, verifikasi situs hasil build, dan telusuri masalah pemuatan halaman atau konversi dokumen di lingkungan pengembangan."
---

## Pratinjau lokal {#local-preview}

Ikuti perintah [setup commands](../../../README.md#readme-development) untuk versi yang dibangun [Hari Ini](http://127.0.0.1:8787/today). Gunakan Node.js dari [`.nvmrc`](../../../.nvmrc) dan jalankan perintah di akar repositori. Gunakan profil sintetik.

Untuk editing live, jalankan `npm run dev` di terminal kedua. Vite meneruskan permintaan API, MCP, dan OAuth ke Worker di `127.0.0.1:8787`. Setiap port memiliki penyimpanan browser yang terpisah. Untuk mengedit bersamaan dengan Playwright, gunakan `npm run dev -- --port 5197 --strictPort` agar server fixture dapat menggunakan 5173.

Dalam tampilan lokal default, permintaan ke `/api/session` mengembalikan HTTP 503 dengan `AUTH_NOT_CONFIGURED`. [Pemeriksaan Worker](../../../scripts/check-worker.mjs) memverifikasi respons ini. Profil lokal, Hari Ini, dan Tentang tetap berfungsi. Gunakan `npm run test:mcp` untuk alur klien terpisah dan pasangan.

## Pemeriksaan {#checks}

```sh
npm run check -- --plan
npm run check
npm run check -- --full --browser
```

[Selection](../../../scripts/local-check.mjs) menggunakan jalur yang belum dikomit. Gunakan `--full` untuk mencakup perubahan yang sudah dikomit, `--browser` untuk mencakup interaksi, dan `--serial` untuk membatasi Vitest dan Playwright ke satu worker masing-masing. Penjalan uji bawaan Node mempertahankan pengaturan konsekuensi sendiri. Pemeriksaan lokal lengkap berjalan dengan lint, pengujian portabel, validasi ekspor sumber, pembangunan, pemeriksaan aset, uji coba deploy, dan Worker terisolasi. Proses ini tidak menerbitkan build.

| Pemeriksaan terpisah | Kapan harus menggunakan |
| --- | --- |
| `npm run check:repo` · `npm run check:workflow` | Dokumentasi sebelum instalasi ketergantungan atau perubahan terhadap alur kerja itu sendiri |
| `npm run test:source-evidence` | Persiapan sumber dengan versi asli yang dipertahankan di luar peminjaman publik |
| `npm run test:worker -- --isolated` | Mulai penggunaan Worker lokal sementara menggunakan situs yang dibangun, periksa rute publik dan privat, serta verifikasi ZIP sumber daya tanpa menggunakan port preview. |
| `npm run test:worker` · `npm run test:first-screen` | Periksa tampilan pra-ujicoba di 8787 terhadap `dist` dan ukur Today di konteks Chrome yang baru untuk semua 14 lokasi. |
| `npm run test:sync` · `npm run test:mcp` | Latih Worker lokal, database D1 sementara, dan penyedia simulasi. Tambahkan `-- --check-share-expiry` ke uji coba MCP untuk memeriksa kedaluwarsa. |
| `npm run worker:types -- --check` | Setelah konfigurasi Worker atau perubahan pada Wrangler |
| `npm run test:e2e -- tests/browser/writing` | Menghasilkan berlawanan dengan build saat ini. Biarkan 5173 gratis untuk fixture pengujian |
| `npm run test:offline` · `npm run test:update` | Fixture offline dan pemulihan perbaruan. Untuk membandingkan build sebelumnya gunakan `node tests/sw-update.mjs --previous-dist=/path/to/previous/dist` |

Suite browser lokal lengkap membutuhkan Chrome dan engine WebKit dari Playwright. Instal yang terakhir dengan `npx playwright install webkit`. Bangun sebelum dijalankan `npm run test:e2e`. Suite ini dapat memanfaatkan preview yang sedang berjalan di 8787 serta server **test-fixtures** di 5173. Server Vite biasa di 5173 menyediakan data yang berbeda. Jaga stabilitas build selama pengujian. Jalankan `npm run test:offline` secara terpisah dengan port 8788 yang kosong.

Gunakan `node tests/sw-update.mjs --assistant-recovery --previous-dist=/path/to/previous/dist` dengan build yang berbeda sebelumnya yang mencakup pengaturan model bersama dan MCP. Ini akan mengaktifkan pembaruan service worker nyata dalam profil browser sementara, memeriksa kunci enkripsi, pilihan model global dan pembacaan, serta titik akhir MCP secara offline, lalu menguji kunci yang dipulihkan terhadap respons sintetik.

### Bundel produksi {#production-bundles}

Jalankan `npm run build` diikuti oleh `npm run check:dist`. Periksa [asets](../../../scripts/check-dist.mjs) memverifikasi service worker dan file publik. Batas JavaScript default adalah 500,000 byte per file di `dist/assets`, termasuk module workers. Tata letak diagram, parser dan bagian Graphviz memiliki batas masing-masing sebesar 600,000, 680,000 dan 850,000 byte. [Kelompok chunk](../../../scripts/build-chunks.ts) menyimpan data fitur dan kode editor di balik impor yang dilatih. [Pemisahan engine](../../../scripts/bundle-modules.ts) menangani ketergantungan ESM yang sudah dibundel sebelumnya. Setelah mengubah ketergantungan ini, uji pengeditan kata, impor PDF, dan pemulihan offline terhadap tampilan pratinjau yang dibangun.

### Panduan dan halaman About {#guides-and-about}

Panduan [Bahasa Inggris](../../../README.md) dan panduan yang diterjemahkan 13 di bawah `docs/README.*.md` memiliki anchor dan tujuan umum. Panduan bahasa Cina Sederhana menggunakan `zh-CN` dalam nama file dan `zh-Hans` dalam [string antarmuka](../../../src/locales/zh-Hans/messages.json). Sesuaikan nama kontrol dengan setiap bahasa. Jalankan `npm run check:repo` untuk memeriksa tautan, perintah, dan label.

[Tentang](../../../src/app/About.tsx) menampilkan [salinan bahasa Inggris](../../../src/app/aboutCopy.ts) yang sama di setiap lokasi. Tautan kembali dan [metadata](../../../src/shared/seo.ts) mengikuti bahasa antarmuka. Periksa katalog [penghargaan](../../../content/about-credits.json) dan peringatan sumber secara bersamaan. Perubahan pada Bagian Tentang, kreditnya, pemberitahuan yang diterima, atau lokalisasi `seo.json` memengaruhi situs yang dibangun. Setelah pembangunan, jalankan `npx vitest run tests/aboutCredits.test.ts tests/seo.test.ts` dan `npm run test:e2e -- tests/browser/about`. Sertakan [cek offline](../../../tests/offline/about.spec.ts) untuk tautan lisensi lokal.

Indeks paket [indirect package index](../../../content/about-packages.json) berasal dari source map dari build browser dan input modul yang menyumbang kode ke service worker dan server. Jalankan `node scripts/about-packages.mjs` setelah build untuk membandingkan indeks tersebut. Ketika terjadi perubahan pada dependensi, jalankan `node scripts/about-packages.mjs --write`, periksa perbedaannya, lalu rebuild. Skrip [audit](../../../scripts/about-packages.mjs) mempertahankan peringatan terpisah untuk salinan yang dibundel dari paket yang sama. Periksa komponen WebAssembly, font, data, dan ikon secara terpisah menggunakan peringatan komponen.

### Pemeliharaan situs dokumentasi {#documentation-site}

Daftar artikel publik ada di `docs/site/catalogue.json`. Tambahkan tutorial Markdown ke setiap direktori bahasa `docs/site/<locale>`. Isi `title` dan `description` pada metadata di awal berkas. Gunakan slug dan ID bagian seperti `{#check}` yang sama dan tetap untuk semua bahasa. Gunakan data rekaan untuk tangkapan layar di `public/docs-media`. Jangan masukkan catatan pribadi, arsip kerja, atau sumber yang dibatasi.

Perbarui acuan asli dan terjemahannya bersama-sama. Periksa tautan, kode, dan contoh sebelum memperbarui nilai SHA-256 `digest` berkas sumber dan tanggal `updated`. Jalankan `npm run build` dan `npm run test:worker -- --isolated`. Di `/docs`, uji opsi mengikuti bahasa peramban dan pemilihan manual. Pastikan artikel dapat dibuka tanpa JavaScript dan tautan bagian tetap bekerja setelah halaman dimuat ulang.

### Permintaan asisten {#assistant-requests}

Menulis, struktur pohon, pembuatan kompani, dan penilaian latihan menggunakan [pemilih model](../../../src/app/api/AssistantModels.tsx). Untuk model API, empat rute asisten memberikan batas output opsional kepada penyedia. Anthropic Messages membutuhkan `max_tokens`. Worker menggunakan nilai dari katalog model, mencari model saat diperlukan, dan hanya berpindah ke 8192 jika neither menyediakan nilai. Klien menghentikan permintaan setelah lima menit tanpa data. Aliran aktif tidak memiliki batas waktu secara keseluruhan. Respons berbentuk individu, peristiwa, dan argumen alat masih memiliki pengawas memori. Pemberhentian panjang penyedia memerlukan ulang manual.

Jalankan `node tests/assistant-worker.mjs` dari akar proyek. [uji Worker lokal](../../../tests/assistant-worker.mjs) menangkap setiap permintaan upstream. Mengcover empat jalur AI, termasuk respons, ditambah server alat SDK, pengaturan akses eksak, JSON dan respons berstream, pemisahan Unicode, kesalahan penyedia, fallback alat, dan permintaan bersama. Tidak memerlukan kunci atau preview berjalan. Gunakan suite browser untuk dokumen, pohon, teman, dan perilaku penilaian.

[Website pairing](../../../worker/agentPairs.ts) dan [OAuth clients](../../../docs/mcp-clients.md#use-a-native-mcp-connector) berbagi [implementasi task queue](../../../worker/agents.ts) dengan tabel terpisah dan otorisasi. Kode satu kali digunakan hanya untuk menentukan penerima tugas. Akses dari browser memerlukan cookie HttpOnly yang sama asal dan grup per-tab, per-profile. Worker menghash undangan, bearer klien, dan bukti browser sebelum disimpan. Isi tugas yang menunggu dan respons menggunakan AES-GCM dengan penerima, pekerjaan, dan arah sebagai data tambahan. Setiap antrian menerima satu pekerjaan yang belum kadaluwarsa. Perubahan klaim mengubah statusnya secara atomik. Sebuah [batch D1](https://developers.cloudflare.com/d1/worker-api/d1-database/#batch) mengonfirmasi keadaan antrian dan bagian-bagian terenkripsi secara bersamaan. Pengakuan membersihkan bagian-bagian terenkripsi tersebut. [Prasyarat penyebaran](../../../worker/identity-setup.md#writing-mcp-connections)

Jalankan `npm run test:mcp` dengan situs yang sudah dibangun untuk menguji OAuth, pasangan situs, validasi opsi, pengiriman respons, dan pembatalan. [uji browser terisolasi](../../../tests/agent-pairs.mjs) menangkap semua permintaan ke origin publik dan menjalankan kode [setup](../../../docs/lingfern-agent.en.md) yang dapat dipercaya dengan agen simulasi. Uji adaptasi [CLI](../../../tests/browser/agent-pairing.spec.ts) menggunakan Python 3 dengan eksekutabel sintetik pada PATH pribadi. Tidak ada bukti akses ke model eksternal. Server aplikasi [Codex](https://developers.openai.com/codex/app-server) menyediakan metadata. Penghasilan menggunakan [Codex exec](https://developers.openai.com/codex/cli/reference) atau [Claude Code print mode](https://code.claude.com/docs/en/cli-reference) hanya saat agent yang sesuai menjalankan bantuan opsional. Jaga data tugas dan gambar agar tidak masuk dalam argumen proses.

[Permintaan kepemilikan](../../../src/app/api/request.ts) dan [validasi](../../../src/app/api/turn.ts) mengikuti pola pembatalan dan perbaikan dalam [chat](https://github.com/vercel/ai/blob/main/packages/ai/src/ui/chat.ts) dan [parser alat](https://github.com/vercel/ai/blob/main/packages/ai/src/generate-text/parse-tool-call.ts) dari Vercel. Permintaan yang dibatalkan atau digantikan tidak dapat menyelesaikan putaran berikutnya. Gagal validasi dapat memicu satu perbaikan. Kegagalan transportasi menghentikan putaran.

[decoder berbagi](../../../src/shared/providerStream.ts) memeriksa keberesahan sebelum mengembalikan tindakan. Untuk perubahan protokol dari sisi atas, bandingkan [pemrosesan pilihan OpenAI](https://github.com/openai/openai-node/blob/main/src/lib/ChatCompletionStream.ts), [blok content Anthropic](https://github.com/anthropics/anthropic-sdk-typescript/blob/main/src/lib/MessageStream.ts) dan [pemrosesan baris eventsource-parser](https://github.com/rexxars/eventsource-parser/blob/main/src/parse.ts). Editor tetap memeriksa tujuan dan revisi sebelum menyimpan.

Pencarian katalog mengikuti [pagination Claude](https://platform.claude.com/docs/en/api/models/list) dan [page tokens Gemini](https://github.com/googleapis/googleapis/blob/master/google/ai/generativelanguage/v1beta/model_service.proto) pada URL penyedia asli. Gateway khusus dapat menyediakan daftar, `data` atau `models`. Pencarian tidak mengikuti URL yang disediakan oleh server.

[proxy keluar](../../../worker/externalMcp.ts) menerapkan subset terbatas dari [Streamable HTTP](https://modelcontextprotocol.io/specification/latest/basic/transports/streamable-http). Ini menguji penemuan modern secara terpisah dari [inisialisasi dan manajemen sesi berbasis lama](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports). Browser tidak menggunakan token pihak server yang berkelanjutan. [SDK resmi](https://github.com/modelcontextprotocol/typescript-sdk) bertugas menangani lalu lintas MCP yang masuk, serta menyediakan layanan untuk server uji coba. [Browser validator](https://github.com/cfworker/cfworker/tree/main/packages/json-schema) digunakan untuk memeriksa input dan output yang disusun dengan baik, dalam waktu yang terbatas. Dialek-dialek yang tidak diketahui serta referensi yang belum terpecahkan dapat menghambat proses eksekusi atau pengiriman hasil pengujian. `tests/mcp-transport.test.ts` mencakup adapter dan `tests/browser/assistant-runtime.spec.ts` menguji antarmuka pengguna dengan server SDK lokal dan model sintetik.

[planner](../../../src/app/api/toolLoop.ts) memiliki register per giliran. Chat Completions, Pesan, Respons, dan hasil alat asli yang dapat direplay Gemini menggunakan ID panggilan. Rencana teks dan ID penyedia yang diabaikan menggunakan jalur terpisah dengan bukti yang disetujui. Untuk protokol penalaran yang membutuhkan state privat, adapter melakukan ulang dengan bukti yang telah direview. Adapter Respons tidak memerlukan penyimpanan dan membaca snapshot output yang telah selesai. Uji coba [planner tests](../../../tests/provider-runtime.test.ts) mencakup pembagian argumen, penerima yang tidak valid, panggilan duplikat, pembatalan, dan baca yang terganggu. Aksi halaman tetap terpisah dari perencanaan dan melewati validasi serta pemeriksaan perbaikan sendiri.

### Teman belajar di halaman Hari ini {#todays-companion}

Gunakan `node scripts/growth-resources.mjs --check` untuk membandingkan [format dan contoh](../../../docs/growth.md) dengan skema runtime dan gambar bawaan. Untuk memperbarui mereka, jalankan `node scripts/growth-resources.mjs --overview`. Ini juga menghasilkan desain 40 di empat titik pertumbuhan ke `output/playwright/growth/overview.html` dan tiga lembar PNG, dengan dua contoh ZIP yang dapat diimpor serta prompt produksi sampel. Menggunakan Chrome yang terisolasi dan data sintetik.

Untuk pemeriksaan berbasis target, jalankan `npx vitest run tests/growth*.test.ts` dan `npm run test:e2e -- tests/browser/growth`. Kit offline menguji pemulihan karya dan gambar. Gunakan stub model lokal untuk pengujian pembuatan, pembatalan, dan pengulangan. Periksa arsip profil dan pengiriman sinkron secara terpisah dari format kerja portabel.

### Pengujian pembaruan yang dapat diulang {#repeatable-update-matrix}

Catat input nyata dari kedua build, masing-masing berasal dari checkout terpisah dengan lockfile masing-masing. Gunakan [matrix runner](../../../tests/sw-update-matrix.mjs) dari kandidat jika checkout yang lebih tua tidak memiliki fitur tersebut.

```bash
node tests/sw-update-matrix.mjs --record /absolute/dist COMMIT_SHA NODE_VERSION LOCKFILE_SHA256 'npm run build'
LINGFERN_SW_TEST_DIST=/absolute/candidate/dist node tests/sw-update-matrix.mjs /absolute/previous/dist /absolute/previous-retained/dist
```

Sediakan pewarisan tab terpisah hanya ketika build sebelumnya berbagi keempat chunk lambat (Dictionary, TreeDiagram, IpaChart, dan GrammarLookup) dengan kandidat. Worker yang menunggu dengan build yang sama saja tidak dapat membuktikan pemulihan lintas versi.

## Konversi dokumen Word di perangkat {#local-word-conversion}

Adapter opsional untuk macOS berjalan dengan konverter yang akses jaringan di nonaktifkan oleh `sandbox-exec`. Letakkan `pandoc` pada `PATH`, tambahkan `soffice` untuk input DOC atau output DOC/PDF, dan `pdftotext` untuk input PDF. PDF yang sudah dikembalikan perlu lapisan teks. Gunakan format yang berbeda dan tujuan yang baru. Input dan output masing-masing harus sesuai dengan 24 MiB. [Dukungan format browser](../../../docs/writing.md#storage-and-exchange)

```sh
node scripts/writing-convert.mjs source.doc converted.html
node scripts/writing-convert.mjs draft.docx exported.doc
node scripts/writing-convert.mjs draft.md exported.docx
node scripts/writing-convert.mjs source.pdf extracted.md
```

Untuk ekspor dokumen melalui browser dengan LibreOffice, letakkan `soffice` pada `PATH` dan hentikan tampilan pra-visualisasi. Jalankan perintah-perintah ini di terminal terpisah. Gunakan profil sintetik saat memverifikasi adapter.

```sh
npx wrangler dev --env local --local --ip 127.0.0.1 --port 8789
node scripts/writing-doc-preview.mjs
```

## Pemeliharaan {#maintenance}

Untuk ketergantungan baru, perbarui [Tentang kredit](../../../content/about-credits.json), jalankan `npm run notices` dan periksa `npx vitest run tests/aboutCredits.test.ts`. Verifikasi tautan sumber dan salinan lisensi secara offline di situs yang dibangun. Dokumentasikan aset yang diadaptasi serta paket yang terinstal.

[Pendeteksi bahasa pohon](../../../src/shared/tree-language.ts) menggunakan model ELD ukuran ekstra kecil secara lokal. Periksa `npx vitest run tests/tree-language.test.ts tests/tree-analyzers.test.ts` saat mengganti deteksi atau pilihan [analisis](../../../docs/tree-analyzers.md).

Regenerate tree lexicon dengan `npm run tree:lexicon`. Periksa ekstraksi yang berubah dengan `scripts/build-dictionary.py --clause-frames <source-zip> --check`. Pengikatan yang ambigu dan kategori yang belum teresolusi perlu dikaji secara kontekstual. [Pembangunan ulang model](../../../scripts/tree-neural/README.md) · [Paket sumber](../../../community-content.md#reference-resources)

[Pemulihan sumber](../../../docs/project-backups.md) · [Backup profil](../../../README.md#readme-backup) · [Pengaturan identitas](../../../worker/identity-setup.md) · [Pembaruan dan pemulihan](../../../docs/release-runbook.md)

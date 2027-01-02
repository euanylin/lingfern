---
title: "Pengembangan lokal dan pemeriksaan hasil build Lingfern"
description: "Jalankan pratinjau lokal, verifikasi situs hasil build, dan telusuri masalah pemuatan halaman atau konversi dokumen di lingkungan pengembangan."
---

## Pratinjau lokal {#local-preview}

Ikuti [perintah penyiapan](../../../README.md#readme-development) untuk membuka halaman [Hari Ini](http://127.0.0.1:8787/today) dari hasil build. Gunakan Node.js sesuai [`.nvmrc`](../../../.nvmrc) dan jalankan perintah dari direktori utama repositori. Gunakan profil uji dengan data sintetis.

Untuk langsung melihat perubahan, jalankan `npm run dev` di terminal kedua. Vite meneruskan permintaan API, MCP, dan OAuth ke Worker di `127.0.0.1:8787`. Setiap port memiliki profil lokal tersendiri. Jika login melalui GitHub sudah dikonfigurasi, Anda akan kembali ke port 8787 setelah login.

Untuk mengirim permintaan AI atau memasangkan agen, buka aplikasi di `127.0.0.1` pada port 8787 atau 5173. Saat menjalankan Playwright, sisakan port 5173 untuk server pengujian dan gunakan `npm run dev -- --port 5197 --strictPort` hanya untuk melihat pratinjau antarmuka.

Dalam tampilan lokal default, permintaan ke `/api/session` mengembalikan HTTP 503 dengan `AUTH_NOT_CONFIGURED`. [Pemeriksaan Worker](../../../scripts/check-worker.mjs) memverifikasi respons ini. Profil lokal, Hari Ini, dan Tentang tetap berfungsi. Gunakan `npm run test:mcp` untuk alur klien terpisah dan pasangan.

## Pemeriksaan {#checks}

```sh
npm run check -- --plan
npm run check
npm run check -- --full --browser
```

[Pemilihan pengujian](../../../scripts/local-check.mjs) menggunakan jalur berkas yang perubahannya belum masuk commit. Gunakan `--full` untuk menyertakan perubahan yang sudah masuk commit, `--browser` untuk menguji interaksi di peramban, dan `--serial` untuk membatasi Vitest dan Playwright masing-masing ke satu worker. Pelaksana pengujian bawaan Node tetap memakai pengaturan paralelnya sendiri. Pemeriksaan lokal lengkap mencakup lint, pengujian portabel, validasi ekspor kode sumber, build, pemeriksaan aset, simulasi penerapan, dan Worker terisolasi. Perintah ini tidak menerbitkan hasil build.

Pengujian persiapan materi menggunakan pustaka standar Python. Jika `python3` tidak tersedia, pemeriksaan yang memerlukan Python akan dilewati. Jalankan skrip verifikasi dengan `python3 -E` tanpa `-O` atau `-OO` agar asersi tetap aktif meskipun `PYTHONOPTIMIZE` disetel.

| Pemeriksaan terpisah | Kapan harus menggunakan |
| --- | --- |
| `npm run check:repo` | Periksa tautan, perintah, dan label antarmuka dalam dokumentasi. Pemeriksaan ini bisa dijalankan sebelum `npm ci`. |
| `npm run check:workflow` | Instal dependensi dengan `npm ci`, lalu uji perubahan pada alur pencadangan, pemeriksaan, dan penerbitan. |
| `npm run test:source-evidence` | Periksa hasil pengolahan materi dengan berkas asli yang disimpan di luar repositori publik. |
| `npm run test:worker -- --isolated` | Mulai penggunaan Worker lokal sementara menggunakan situs yang dibangun, periksa rute publik dan privat, serta verifikasi ZIP sumber daya tanpa menggunakan port preview. |
| `npm run test:worker` · `npm run test:first-screen` | Bandingkan pratinjau di port 8787 dengan `dist` dan ukur ukuran berkas JavaScript dan CSS terkompresi untuk tampilan awal Hari Ini menggunakan konteks Chrome baru untuk masing-masing dari 14 bahasa. |
| `npm run test:sync` · `npm run test:mcp` | Uji sinkronisasi dan MCP dengan Worker lokal, basis data D1 sementara, dan simulasi penyedia layanan. Tambahkan `-- --check-share-expiry` pada pengujian MCP untuk memeriksa masa berlaku konten yang dibagikan. |
| `npm run worker:types -- --check` | Setelah konfigurasi Worker atau perubahan pada Wrangler |
| `npm run test:e2e -- tests/browser/writing` | Uji fitur menulis dengan pratinjau hasil build di port 8787 dan server data uji di port 5173. |
| `npm run test:offline` · `npm run test:update` | Uji data luring dan pemulihan setelah pembaruan. Untuk membandingkan build sebelumnya gunakan `node tests/sw-update.mjs --previous-dist=/path/to/previous/dist` |

Suite browser lokal lengkap membutuhkan Chrome dan engine WebKit dari Playwright. Instal yang terakhir dengan `npx playwright install webkit`. Bangun sebelum dijalankan `npm run test:e2e`. Suite ini dapat memanfaatkan preview yang sedang berjalan di 8787 serta server **test-fixtures** di 5173. Server Vite biasa di 5173 menyediakan data yang berbeda. Jaga stabilitas build selama pengujian. Jalankan `npm run test:offline` secara terpisah dengan port 8788 yang kosong. Setiap salinan lokal proyek menyimpan data pengujian peramban dan pengujian luring di direktori `output/test-fixtures` masing-masing.

Gunakan `node tests/sw-update.mjs --assistant-recovery --previous-dist=/path/to/previous/dist` dengan build yang berbeda sebelumnya yang mencakup pengaturan model bersama dan MCP. Ini akan mengaktifkan pembaruan service worker nyata dalam profil browser sementara, memeriksa kunci yang dienkripsi, pilihan model global dan pembacaan, serta titik akhir MCP secara offline, lalu menguji kunci yang dipulihkan terhadap respons sintetik.

### Bundel produksi {#production-bundles}

Jalankan `npm run build` diikuti oleh `npm run check:dist`. [Pemeriksaan aset](../../../scripts/check-dist.mjs) memverifikasi service worker dan file publik. Setiap file JavaScript di `dist/assets` dibatasi hingga 500.000 byte, termasuk worker modul dan file untuk diagram. [Kelompok chunk](../../../scripts/build-chunks.ts) memuat data fitur dan kode editor hanya saat diperlukan. [Pemisahan engine](../../../scripts/bundle-modules.ts) menangani dependensi ESM yang sudah dibundel. Setelah mengubah dependensi tersebut, uji penyuntingan dokumen Word, impor PDF, dan pemulihan luring di pratinjau hasil build.

Jika pembaruan paket unduhan terhenti, simpan `content/resource-packs.json.retiring.tmp` lalu jalankan kembali `npm run packs:build` dengan berkas masukan yang sama. Jika berkas ZIP yang tidak terdaftar menghalangi pembaruan, periksa asalnya sebelum memindahkannya.

### Panduan dan halaman About {#guides-and-about}

Panduan [Bahasa Inggris](../../../README.md) dan panduan yang diterjemahkan 13 di bawah `docs/README.*.md` memiliki anchor dan tujuan umum. Panduan bahasa Cina Sederhana menggunakan `zh-CN` dalam nama file dan `zh-Hans` dalam [string antarmuka](../../../src/locales/zh-Hans/messages.json). Sesuaikan nama kontrol dengan setiap bahasa. Jalankan `npm run check:repo` untuk memeriksa tautan, perintah, dan label.

Halaman [Tentang](../../../src/app/About.tsx) menampilkan [teks bahasa Inggris](../../../src/app/aboutCopy.ts) yang sama untuk semua bahasa. Tautan kembali dan [metadata halaman](../../../src/shared/seo.ts) mengikuti bahasa antarmuka. Periksa [daftar kredit](../../../content/about-credits.json) bersama keterangan sumbernya. Perubahan pada halaman ini, kredit, pemberitahuan yang disajikan, atau `seo.json` bahasa mana pun memengaruhi hasil build situs. Setelah build, jalankan `npx vitest run tests/aboutCredits.test.ts tests/seo.test.ts` dan `npm run test:e2e -- tests/browser/about`. Sertakan [pemeriksaan luring](../../../tests/offline/about.spec.ts) untuk tautan lisensi lokal.

[Indeks paket tidak langsung](../../../content/about-packages.json) berasal dari peta sumber build peramban dan modul yang menyumbangkan kode ke service worker dan server. Setelah build, jalankan `node scripts/about-packages.mjs` untuk membandingkan indeks. Jika dependensi berubah, jalankan `node scripts/about-packages.mjs --write`, periksa perbedaannya, lalu bangun ulang. [Skrip audit](../../../scripts/about-packages.mjs) menyimpan pemberitahuan terpisah untuk setiap salinan paket yang sama dalam bundel. Tinjau WebAssembly, fon, data, dan ikon yang disertakan secara terpisah berdasarkan pemberitahuan komponen.

### Pemeliharaan situs dokumentasi {#documentation-site}

Daftar artikel publik ada di `docs/site/catalogue.json`. Tambahkan tutorial Markdown ke setiap direktori bahasa `docs/site/<locale>`. Isi `title` dan `description` pada metadata di awal berkas. Gunakan slug dan ID bagian seperti `{#check}` yang sama dan tetap untuk semua bahasa. Gunakan data rekaan untuk tangkapan layar di `public/docs-media`. Jangan masukkan catatan pribadi, arsip kerja, atau sumber yang dibatasi.

Perbarui acuan asli dan terjemahannya bersama-sama. Periksa tautan, kode, dan contoh sebelum memperbarui nilai SHA-256 `digest` berkas sumber dan tanggal `updated`. Jalankan `npm run build` dan `npm run test:worker -- --isolated`. Di `/docs`, uji opsi mengikuti bahasa peramban dan pemilihan manual. Pastikan artikel dapat dibuka tanpa JavaScript dan tautan bagian tetap bekerja setelah halaman dimuat ulang.

Untuk paket model, gunakan pemberitahuan bawaan sebagai `source` dan abaikan `original`. Setiap bahasa, termasuk bahasa Inggris, memiliki edisi bacaan tersendiri. Menyunting pemberitahuan bawaan akan mengubah nilai hash paket.

### Permintaan asisten {#assistant-requests}

Menulis, struktur pohon, pembuatan pendamping, dan penilaian latihan menggunakan [pemilih model](../../../src/app/api/AssistantModels.tsx). Untuk model API, empat rute asisten menyerahkan penentuan batas keluaran opsional kepada penyedia. Anthropic Messages membutuhkan `max_tokens`. Worker menggunakan nilai dari katalog model, mencari model saat diperlukan, dan hanya berpindah ke 8192 jika kedua sumber tersebut tidak menyediakan nilai. Klien menghentikan permintaan setelah lima menit tanpa data. Aliran aktif tidak memiliki batas waktu secara keseluruhan. Batas memori tetap berlaku untuk setiap respons yang ditampung, peristiwa, dan argumen alat. Jika penyedia menghentikan keluaran karena batas panjang, ulangi permintaan secara manual.

Jalankan `node tests/assistant-worker.mjs` dari akar proyek. [Uji Worker lokal](../../../tests/assistant-worker.mjs) menangkap setiap permintaan upstream. Pengujian mencakup empat rute AI, termasuk Responses, ditambah server alat SDK, pencocokan persis dengan daftar alamat yang diizinkan, JSON dan respons berstream, pemisahan Unicode, kesalahan penyedia, fallback alat, dan permintaan bersama. Tidak memerlukan kunci atau preview berjalan. Gunakan suite browser untuk dokumen, pohon, teman, dan perilaku penilaian.

[Pemasangan melalui situs](../../../worker/agentPairs.ts) dan [klien OAuth](../../../docs/mcp-clients.md#use-a-native-mcp-connector) menggunakan [implementasi antrean tugas](../../../worker/agents.ts) yang sama dengan tabel dan otorisasi terpisah. Kode sekali pakai hanya menetapkan penerima tugas. Akses peramban memerlukan cookie HttpOnly dari origin yang sama serta grup khusus tab dan profil. Worker menyimpan hash undangan, token bearer klien, dan bukti peramban. Isi tugas dan balasan yang menunggu dienkripsi dengan AES-GCM, dengan penerima, tugas, dan arah sebagai data tambahan. Tiap antrean menampung satu tugas yang belum kedaluwarsa. Saat tugas diambil, statusnya berubah secara atomik. [Operasi batch D1](https://developers.cloudflare.com/d1/worker-api/d1-database/#batch) menyimpan status antrean dan bagian terenkripsi secara bersamaan. Konfirmasi penerimaan menghapus bagian terenkripsi tersebut. [Prasyarat penerapan](../../../worker/identity-setup.md#writing-mcp-connections)

Jalankan `npm run test:mcp` setelah situs dibangun untuk menguji OAuth, pemasangan lewat situs, validasi opsi, pengiriman balasan, dan pembatalan. [Pengujian peramban terisolasi](../../../tests/agent-pairs.mjs) mencegat semua permintaan ke origin publik dan menjalankan [kode penyiapan](../../../docs/lingfern-agent.en.md) tepercaya dengan agen simulasi. [Pengujian adaptor CLI](../../../tests/browser/agent-pairing.spec.ts) memakai `python3` dengan program uji di PATH tersendiri. Kedua pengujian ini tidak membuktikan akses ke model eksternal. [Server aplikasi Codex](https://developers.openai.com/codex/app-server) menyediakan metadata. Pembuatan respons hanya menggunakan [Codex exec](https://developers.openai.com/codex/cli/reference) atau [mode cetak Claude Code](https://code.claude.com/docs/en/cli-reference) jika agen terkait menjalankan alat bantu opsional. Jangan masukkan data tugas atau gambar ke argumen proses.

[Pengelolaan permintaan](../../../src/app/api/request.ts) dan [validasi](../../../src/app/api/turn.ts) mengikuti pola pembatalan dan perbaikan dalam [modul percakapan Vercel](https://github.com/vercel/ai/blob/main/packages/ai/src/ui/chat.ts) dan [pengurai panggilan alat](https://github.com/vercel/ai/blob/main/packages/ai/src/generate-text/parse-tool-call.ts). Permintaan yang dibatalkan atau diganti tidak dapat menyelesaikan giliran berikutnya. Kegagalan validasi dapat memicu satu koreksi. Gangguan pada koneksi mengakhiri giliran.

[Dekoder bersama](../../../src/shared/providerStream.ts) memeriksa apakah respons sudah lengkap sebelum mengembalikan tindakan. Jika protokol penyedia berubah, bandingkan [penanganan pilihan respons OpenAI](https://github.com/openai/openai-node/blob/main/src/lib/ChatCompletionStream.ts), [blok konten Anthropic](https://github.com/anthropics/anthropic-sdk-typescript/blob/main/src/lib/MessageStream.ts), dan [pemrosesan baris oleh eventsource-parser](https://github.com/rexxars/eventsource-parser/blob/main/src/parse.ts). Editor juga memeriksa sasaran dan nomor revisinya sebelum menyimpan.

Pencarian katalog mengikuti [pagination Claude](https://platform.claude.com/docs/en/api/models/list) dan [page tokens Gemini](https://github.com/googleapis/googleapis/blob/master/google/ai/generativelanguage/v1beta/model_service.proto) pada URL penyedia asli. Gateway khusus dapat menyediakan daftar, `data` atau `models`. Pencarian tidak mengikuti URL yang disediakan oleh server.

[Proksi keluar](../../../worker/externalMcp.ts) mendukung sebagian fitur [Streamable HTTP](https://modelcontextprotocol.io/specification/latest/basic/transports/streamable-http). Proksi menguji mekanisme penemuan server yang baru secara terpisah dari [inisialisasi dan pengelolaan sesi lama](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports). Peramban tidak menggunakan token server permanen. [SDK resmi](https://github.com/modelcontextprotocol/typescript-sdk) menangani permintaan MCP yang masuk dan menyediakan server pengujian. [Validator peramban](https://github.com/cfworker/cfworker/tree/main/packages/json-schema) memeriksa masukan dan keluaran terstruktur di dalam Web Worker dengan batas waktu. Dialek JSON Schema yang tidak dikenal atau referensi yang tidak dapat diuraikan akan memblokir eksekusi atau pembagian hasil. `tests/mcp-transport.test.ts` menguji adaptor. `tests/browser/assistant-runtime.spec.ts` menguji antarmuka hasil build dengan server SDK lokal dan model simulasi.

[Perencana](../../../src/app/api/toolLoop.ts) menyimpan daftar panggilan untuk setiap giliran. Chat Completions, Messages, Responses, dan Gemini mengirim kembali hasil alat bawaan yang memenuhi syarat beserta ID panggilannya. Rencana dalam bentuk teks atau panggilan tanpa ID dari penyedia menggunakan permintaan terpisah dengan bukti yang disetujui. Jika protokol penalaran memerlukan status privat, adaptor membuat permintaan baru dengan bukti yang sudah ditinjau. Adaptor Responses meminta agar data tidak disimpan dan membaca keluaran akhir yang lengkap. [Pengujian perencana](../../../tests/provider-runtime.test.ts) mencakup argumen yang terpecah, penerima yang tidak sah, panggilan ganda, pembatalan, dan pembacaan yang terputus. Tindakan di halaman terpisah dari perencanaan dan melalui validasi serta pemeriksaan revisinya sendiri.

### Teman belajar di halaman Hari ini {#todays-companion}

Jalankan `node scripts/growth-resources.mjs --check` untuk membandingkan [format dan contoh](../../../docs/growth.md) dengan skema yang digunakan aplikasi dan gambar bawaan. Untuk memperbarui berkas, jalankan `node scripts/growth-resources.mjs --overview`. Perintah ini menampilkan 40 desain pada empat tahap pertumbuhan dalam `output/playwright/growth/overview.html` dan tiga lembar PNG. Skrip juga membuat dua contoh ZIP yang dapat diimpor dan contoh perintah untuk membuat desain. Skrip memakai sesi Chrome terisolasi dan data sintetis.

Untuk pemeriksaan berbasis target, jalankan `npx vitest run tests/growth*.test.ts` dan `npm run test:e2e -- tests/browser/growth`. Kit offline menguji pemulihan karya dan gambar. Gunakan stub model lokal untuk pengujian pembuatan, pembatalan, dan pengulangan. Periksa arsip profil dan pengiriman sinkron secara terpisah dari format kerja portabel.

### Pengujian pembaruan yang dapat diulang {#repeatable-update-matrix}

Catat masukan yang benar-benar digunakan untuk kedua build. Gunakan salinan kerja terpisah dengan berkas pengunci masing-masing. Jika salinan lama tidak memiliki [skrip pengujian matriks](../../../tests/sw-update-matrix.mjs), gunakan skrip dari build kandidat.

```bash
node tests/sw-update-matrix.mjs --record /absolute/dist COMMIT_SHA NODE_VERSION LOCKFILE_SHA256 'npm run build'
LINGFERN_SW_TEST_DIST=/absolute/candidate/dist node tests/sw-update-matrix.mjs /absolute/previous/dist /absolute/previous-retained/dist
```

Jika hash keempat modul yang dimuat sesuai kebutuhan (Dictionary, TreeDiagram, IpaChart, dan GrammarLookup) sama pada build sebelumnya dan build kandidat, catat satu build lama lain dengan setidaknya satu hash berbeda. Berikan jalurnya sebagai argumen kedua untuk menguji tab yang tetap terbuka. Jika tidak, cukup berikan jalur pertama. Service worker yang menunggu pada build yang sama tidak membuktikan pemulihan antarbuild.

## Konversi dokumen Word di perangkat {#local-word-conversion}

Adapter opsional untuk macOS berjalan dengan konverter yang akses jaringan di nonaktifkan oleh `sandbox-exec`. Letakkan `pandoc` pada `PATH`, tambahkan `soffice` untuk input DOC atau output DOC/PDF, dan `pdftotext` untuk input PDF. PDF hasil pemindaian perlu lapisan teks. Gunakan format yang berbeda dan tujuan yang baru. Ukuran berkas masukan dan keluaran masing-masing tidak boleh melebihi 24 MiB. [Dukungan format browser](../../../docs/writing.md#storage-and-exchange)

```sh
node scripts/writing-convert.mjs source.doc converted.html
node scripts/writing-convert.mjs draft.docx exported.doc
node scripts/writing-convert.mjs draft.md exported.docx
node scripts/writing-convert.mjs source.pdf extracted.md
```

Untuk mengekspor DOC dari peramban dengan LibreOffice, letakkan `soffice` pada `PATH` dan hentikan server pratinjau biasa. Jalankan perintah-perintah ini di terminal terpisah. Gunakan profil sintetik saat memverifikasi adapter.

```sh
npx wrangler dev --env local --local --ip 127.0.0.1 --port 8789
node scripts/writing-doc-preview.mjs
```

Buka `http://127.0.0.1:8787` untuk menguji ekspor DOC. Jika ukuran berkas DOCX yang dihasilkan melebihi 4.000.000 byte, Lingfern menggunakan konverter bawaan.

## Pemeliharaan {#maintenance}

Untuk ketergantungan baru, perbarui [Tentang kredit](../../../content/about-credits.json), jalankan `npm run notices` dan periksa `npx vitest run tests/aboutCredits.test.ts`. Verifikasi tautan sumber dan salinan lisensi secara offline di situs yang dibangun. Dokumentasikan aset yang diadaptasi serta paket yang terinstal.

[Pendeteksi bahasa pohon](../../../src/shared/tree-language.ts) menggunakan model ELD ukuran ekstra kecil secara lokal. Periksa `npx vitest run tests/tree-language.test.ts tests/tree-analyzers.test.ts` saat mengganti deteksi atau pilihan [analisis](../../../docs/tree-analyzers.md).

`npm run dictionary:index` menghasilkan saran pencarian kamus, tabel bentuk infleksi, dan indeks kelas kata. `npm run dictionary:check` memeriksanya tanpa menulis berkas.

Buat ulang leksikon pohon dengan `npm run tree:lexicon`. Jika hasil ekstraksi berubah, periksa dengan `python3 scripts/build-dictionary.py --clause-frames release.zip --check`. Tinjau hubungan sintaksis yang ambigu dan kategori yang belum ditentukan berdasarkan konteks. [Pembuatan ulang model](../../../scripts/tree-neural/README.md) · [Paket sumber daya](../../../community-content.md#reference-resources)

[Pemulihan sumber](../../../docs/project-backups.md) · [Backup profil](../../../README.md#readme-backup) · [Pengaturan identitas](../../../worker/identity-setup.md) · [Pembaruan dan pemulihan](../../../docs/release-runbook.md)

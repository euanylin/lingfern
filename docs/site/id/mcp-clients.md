---
title: "Koneksi, izin, dan berbagi data dengan klien MCP"
description: "Bedakan tugas dari tab yang dipasangkan dengan salinan latihan yang dibagikan secara khusus. Periksa metode koneksi dan alat yang tersedia bagi klien."
---

- **Gunakan model-agent di Lingfern.** Salin undangan dari [Pengaturan asisten AI](https://lingfern.com/settings/assistant). Ikuti [Mengatasi tugas situs web](#answer-website-tasks) untuk kebutuhan klien. Tidak diperlukan instalasi di perangkat peserta.
- **Baca jawaban yang disimpan di klien lain.** [Bagikan snapshot](#connect-and-share) dengan koneksi tersebut. Setiap bagian memiliki masa berlaku sendiri.
- **Panggil alat eksternal dari Lingfern.** Masukkan alamat HTTPS yang disetujui oleh server alat di [MCP server → External tools](../../../docs/writing.md#imported-extensions). Jalankan alat yang dipilih atau berikan sejumlah alat untuk satu permintaan. Setiap panggilan dan hasilnya harus divalidasi.

## Menghubungkan dan berbagi {#connect-and-share}

Tambahkan `https://lingfern.com/mcp` ke pengaturan server **Streamable HTTP** klien. Selesaikan OAuth dengan identitas GitHub yang digunakan di Lingfern. Izin koneksi memberikan akses ke alat yang telah disetujui. Setiap snapshot membutuhkan share yang terpisah.

Untuk pengembangan lokal, salin alamat yang ditunjukkan pada kartu **Asisten AI** di [Pengaturan](https://lingfern.com/settings). Tampilan yang dibangun menggunakan asal yang berbeda. Halaman pengembangan Vite mengarah ke Worker lokal. Klien harus dapat mengakses alamat tersebut. Agent yang dihosting tidak dapat mencapai komputer Anda melalui antarmuka loopback sendiri.

1. Buka respons latihan yang selesai dan perluas **Tanya AI**. Pilih dan lihat materi, jawaban, serta umpan balik yang ingin disertakan.
2. Perluas **Sediakan untuk asisten terhubung**, pilih **Muat klien diotorisasi**, pilih **Klien penerima**, setujui konten yang ditampilkan, lalu pilih **Konfirmasi unggahan**.
3. Saat telah masuk, buka **Berbagi dan izin klien** di kartu **Asisten AI** pada halaman utama **Pengaturan**. Segarkan daftarnya untuk memeriksa atau menolak pembagian akses dan koneksi. Snapshot akan kedaluwarsa 24 jam setelah diunggah atau saat koneksi berakhir, tergantung mana yang terjadi lebih dulu.

Pengunjung langsung ke browser mungkin menampilkan HTTP 401. Klien MCP menggunakan tantangan penemuan `WWW-Authenticate` endpoint untuk memulai OAuth. Konfigurasi sinkronisasi repositori harus diatur secara terpisah.

## Pengaturan tiap klien {#client-families}

Ikuti panduan setup penyedia dan kebijakan administrator untuk klien Anda. Lihat [kompatibilitas protokol](#protocol-compatibility) untuk cakupan uji lokal.

| Klien | Jalur koneksi | Referensi resmi |
|---|---|---|
| ChatGPT | Tambahkan endpoint sebagai server MCP khusus di mana workspace memungkinkan. Pilih OAuth dan lengkapi proses masuk. | [Penyiapan MCP khusus ChatGPT](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt) |
| Codex CLI | Jalankan `codex mcp add lingfern --url https://lingfern.com/mcp`. Jika proses masuk masih belum selesai, jalankan `codex mcp login lingfern`. | [Pengaturan Codex MCP](https://learn.chatgpt.com/docs/extend/mcp?surface=cli) |
| Claude / Claude Code | Tambahkan server MCP HTTP jarak jauh dan selesaikan login OAuth-nya. | [Claude Code MCP](https://code.claude.com/docs/en/mcp) |
| Cursor IDE dan CLI | Tambahkan URL MCP jarak jauh dan selesaikan OAuth di mana didukung. Periksa kebijakan workspace. | [Panduan Cursor MCP](https://cursor.com/guides/coding-agent-mcp) |
| VS Code Copilot | Tambahkan server MCP HTTP melalui layar kustomisasi MCP Servers atau file konfigurasi yang relevan; autentikasikan saat diminta. | [VS Code MCP](https://code.visualstudio.com/docs/agent-customization/mcp-servers) |
| Gemini CLI | Gunakan `httpUrl` untuk Streamable HTTP dan penemuan OAuth dinamis. Jika mengatur scope secara eksplisit, gunakan `mcp:read` dan `contexts:read`. | [Gemini CLI MCP](https://geminicli.com/docs/tools/mcp-server/) |
| Cherry Studio | Konfigurasikan server HTTP Streamable jarak jauh di klien yang menyediakan OAuth untuk server khusus. | [Cherry Studio MCP](https://www.cherryai.com.cn/docs/zh-cn/advanced-basic/extensions/mcp/) |
| Grok / Grok Bot / Team Bots | Tambahkan koneksi MCP HTTPS remote yang disesuaikan di mana kebijakan produk dan tim memungkinkannya. Selesaikan OAuth untuk akun Anda sendiri. Kebijakan koneksi tim tidak memberikan akses ke bagian-bagian yang dibagikan oleh peserta lain. | [Konektor Grok](https://docs.grok.com/grok/connectors), [Bot Grok MCP](https://docs.grok.com/grok-bot/mcp), [Team Bots](https://docs.grok.com/grok-bot/team-bots) |
| Grok Build | Tambahkan server MCP HTTP jarak jauh dan selesaikan alur OAuth di browser. | [Grok Build MCP](https://docs.grok.com/build/features/mcp-servers) |
| API Respons Grok / xAI dan SDK agen lain yang dihosting | Sediakan URL MCP dan token saat ini yang diperoleh melalui klien OAuth aplikasi. Tetapkan pengambilan token, pembaruan, dan penyimpanan di luar prompt model. | [xAI remote MCP](https://docs.x.ai/developers/tools/remote-mcp) |
| Agent MCP lainnya, termasuk ekstensi editor dan bot | Gunakan endpoint yang sama jika klien mendukung Streamable HTTP jarak jauh dengan penemuan OAuth/DCR atau CIMD. Klien SSE hanya dengan stdio atau versi lama yang tidak didukung perlu peningkatan klien/transportasi yang didukung. | [Otorisasi MCP](https://modelcontextprotocol.io/specification/latest/basic/authorization) |

Dalam setiap konfigurasi, aplikasi berperan sebagai klien dari Lingfern. Hanya runtime aktif yang menerapkan [kontrak tugas](#answer-website-tasks) yang dapat merespons permintaan situs web. Daftar alat biasa atau login OAuth yang berhasil tidak menyediakan kemampuan generasi.

- **Codex** dapat mengonsumsi titik akhir jarak jauh. Dokumentasi [referensi CLI](https://developers.openai.com/codex/cli/reference) mencatat penghapusan server MCP stand alone. [Server aplikasi](https://developers.openai.com/codex/app-server) memiliki protokol JSON-RPC sendiri. Gunakan daftar model untuk tujuan penemuan. Ini tidak dapat berfungsi sebagai URL HTTP berbasis aliran keluar.
- **Claude Code** dapat memproses MCP jarak jauh. Local [`claude mcp serve`](https://code.claude.com/docs/en/mcp) menyediakan alat untuk host lain melalui stdio. Ia tidak menerima otomatis tugas dari situs web. Nonaktifkan alat file dan perintah saat melayani tugas.
- **Cursor** mencatat koneksi klien. Gunakan `external` hanya ketika sesi yang berjalan dapat mendaftarkan model aktualnya, menunggu pekerjaan, memeriksa pembatalan, dan mengembalikan respons. Sebaliknya, gunakan alat berbagi saja.

Tidak perlu tunnel, proxy login, kunci API bersama, atau token GitHub. Jangan pernah menyimpan cookie situs web, kredensial GitHub di atas, atau token bearer dalam prompt, repositori, layar tangkapan, atau argumen perintah. Agen yang dihosting mungkin membutuhkan langganan model/API sendiri; pemeriksaan lokal dari Lingfern tidak memicu panggilan ke penyedia berbayar.

## Izin dan alat {#permissions-and-tools}

| Lingkup | Akses |
|---|---|
| `mcp:read` | Akses protokol MCP, diperlukan untuk semua koneksi |
| `contexts:read` | Baca snapshot yang dibagikan melalui koneksi ini dan tangani penemuan model serta tugas situs web melalui `agent_next` dan `agent_reply` |
| `materials:read` | Ringkasan katalog pelatihan umum |
| `offline_access` | Pembaruan akses opsional, dengan masa berlaku koneksi hingga 30 hari |

Pemantauan menunjukkan `mcp:read contexts:read`. Jika klien melewatkan cakupan, persetujuan akan menawarkan dua cakupan tersebut. Pengguna dapat menolak akses konteks. Koneksi tetap aktif hingga satu jam tanpa perlu pembaruan akses. Setiap pembaca memeriksa kembali cakupan yang disetujui, tanggal kedaluwarsa, dan penghapusan.

`search(query)` hanya menelusuri **judul** hingga 20 salinan yang masih dibagikan untuk koneksi ini. `fetch(id)` membaca satu salinan yang diizinkan. Tautannya membuka pengaturan berbagi yang memerlukan login.

Titik akhir mengembalikan JSON terstruktur dan teks JSON yang sesuai. `list_shared_contexts` dan `read_shared_context` menggunakan batas bagian yang sama. `search_materials` menggunakan cakupan materi yang terpisah. `get_practice_template` mengembalikan `NO_REVIEWED_TEMPLATE` ketika tidak ada template yang telah diverifikasi untuk didistribusikan.

## Menanggapi tugas dari situs {#answer-website-tasks}

| Apa yang Anda lihat | Apa yang perlu diperiksa |
| --- | --- |
| Seorang klien telah diizinkan tetapi picker tidak memiliki model | Mulai loop tugas klien dan daftarkan model-model yang tersedia. Buka kembali pemilih model untuk memperbarui penemuan. |
| Koneksi hilang | Gunakan tab dan profil asli. Periksa apakah klien masih melakukan polling. Jika tiket satu kali berlalu tengah sebelum pasangan, salin prompt baru. |
| Jawaban model dalam Menulis tetapi penilaian dilakukan di tempat lain | Periksa tugas Baca dan Dengarkan di **Pengaturan → Asisten AI**. Gunakan tindakan model bersama hanya jika ingin menggantikan kedua pengaturan override. |
| Sebuah agen merespons tetapi tidak dapat mengambil latihan yang disimpan | Untuk pengembalian nanti, otorisasi klien OAuth dengan `contexts:read` dan bagikan snapshot ke klien tersebut. |

### Memasangkan klien dari situs {#pair-from-the-website}

1. Dari sidebar Menulis atau pohon, buka **Pengaturan asisten → Server MCP**, atau pergi ke **Pengaturan → Asisten AI → Server MCP**. Di bawah **Agen eksternal**, pilih **Salin instruksi penyiapan** dan kirimkan teks yang telah disalin secara pribadi ke agen yang dimaksud. Petunjuk [umum](../../../docs/lingfern-agent.en.md) menjelaskan panggilan tersebut. Hanya situs web yang menghasilkan undangan. Undangan ini kadaluwarsa dalam lima menit, bekerja sekali dan digantikan jika Anda menyalinnya kembali.
2. Agen membutuhkan klien HTTP berbasis server yang diizinkan, state sesi privat, cara untuk terus menerima pekerjaan, dan akses ke model-model yang diumumkan. Runtime yang dihosting dapat menjalankan JavaScript yang termasuk atau mengirimkan permintaan HTTP yang sama. Tidak diperlukan aplikasi desktop, relay lokal, paket, tunnel, akun Lingfern, atau kunci API untuk rute ini. Percakapan yang hanya melibatkan pencarian web atau membaca halaman tidak dapat melakukannya.
3. Biarkan sesi agent tetap terbuka. Periksa bahwa nama koneksi dan kode delapan karakter yang dilaporkan sesuai dengan yang tercantum di situs web. Setelah terhubung, Lingfern otomatis memilih agen tersebut dan model yang tersedia. [Anda dapat mengganti agen atau model di bilah samping](../../../docs/writing.md#use-an-external-agent-over-mcp). Nama model yang disimpan saja tidak dapat menghubungkan kembali klien yang telah kedaluwarsa. Jangan mengirimkan konten jika kode-nya berbeda. Jika Anda memulai pemasangan dari bilah samping asisten, Anda akan kembali ke draf setelah klien mendaftarkan modelnya. Anda menentukan kapan draf dikirim. Jika penerima belum jelas, pilih agen berdasarkan kode koneksi.
4. Gunakan model yang sama untuk sidebar chat, perubahan yang disetujui, dan **Penilaian AI** pada latihan membaca dan mendengarkan. Jika beberapa fitur sudah memiliki model mereka sendiri, pilih **Gunakan di bilah samping dan untuk menilai latihan membaca dan menyimak** untuk menerapkan model ini pada ketiganya. **Tanya AI → Kirim pratinjau dan ajukan pertanyaan** mengirimkan pratinjau pilihan untuk komentar tanpa mengubah skor. Tidak ada aksi yang memerlukan unggahan terpisah. [Pembagian snapshot](#connect-and-share) untuk diakses agent kemudian memerlukan persetujuan terpisah.
5. **Putuskan** menutup pasangan dan menghapus datanya yang telah ditunda. Pilih **Hubungkan** untuk melanjutkan penemuan dan menyalin undangan baru saat diperlukan. Pasangan ini akan kedaluwarsa paling lambat dalam satu jam. Runner yang disediakan juga akan berhenti setelah lima belas menit tanpa aktivitas. Penggunaan model dapat mengonsumsi kuota.

Agen bertukar undangan sekali melalui `POST /api/ai/agents/pair` dan menyimpan bearer yang dikembalikan di memori pribadi. Kedua metode menggunakan `/mcp`. Kredensial pasangan membuka tepat dua alat, `agent_next` dan `agent_reply`. Pasangan ini tidak dapat membaca bagian latihan, mengakses catatan, atau mengubah dokumen secara mandiri. Browser memilih konten, memverifikasi respons, dan menerapkan perubahan yang diizinkan. Kredensial pasangan hanya diterima dari klien sisi server. Pada tampilan pra-ujicoba melalui loopback, klien harus dapat mengakses host loopback yang sama. Agen yang dihosting seharusnya menggunakan undangan yang dikopi dari situs web yang di-deploy.

Ketika Codex atau Claude Code sudah memiliki CLI yang terautentikasi di lingkungannya, [runner opsional](../../../scripts/lingfern-agent.py) dapat daftar model dan mengelola pekerjaan di tempat tersebut. Undangan menyediakan URL runner dan digest SHA-256. Agent memverifikasi keduanya sebelum digunakan. Pengguna menggunakan Python 3 dengan library standar, direktori kerja sementara, alat yang dinonaktifkan, dan generasi terpisah per pekerjaan. Tidak menginstal layanan. Katalog model mencerminkan metadata klien. Pengguna membaca data model Codex [app-server](https://developers.openai.com/codex/app-server/) atau respons inisialisasi Claude Code. Untuk kontrol eksplisit, pengguna mengirimkan permintaan usaha dan, jika dipilih, [mode cepat Codex](https://developers.openai.com/codex/config-reference) atau [mode cepat Claude Code](https://code.claude.com/docs/en/fast-mode) ke klien tersebut. Akses, dukungan gambar, dan kuota masih dapat mencegah permintaan tertentu. Jangan beralih ke model lain secara diam-diam.

### Menggunakan konektor MCP bawaan {#use-a-native-mcp-connector}

Jika host hanya mendukung koneksi remote MCP yang diatur sebelumnya, gunakan `https://lingfern.com/mcp` dengan OAuth, identitas GitHub yang sama seperti di Lingfern, dan `mcp:read` serta `contexts:read`. Diperlukan persetujuan. Tidak diperlukan snapshot bersama untuk menerima pekerjaan. **Putuskan** memperlambat penemuan untuk profil ini di tab ini. Cancel koneksi OAuth di **Berbagi dan izin klien** untuk menarik izin-izinya. Mengizinkan klien tidak mendaftarkan model apa pun.

### Menangani tugas pada kedua jenis koneksi {#handle-work-on-either-connection}

1. Kirim `models` yang tersedia saat menukarkan undangan. Setelah pendaftaran dikonfirmasi, lanjutkan ke langkah 2. Untuk OAuth bawaan atau pendaftaran terpisah, kirim model melalui `agent_next` tanpa menunggu tugas. Setiap entri mencakup `agent` (gunakan `external` untuk klien umum), `model`, dan opsional `effort` dengan `levels` dan `defaultLevel`, serta `fast: true` jika didukung. Baca ID yang diurutkan dari metadata masing-masing model. Tetapkan nama tingkat yang tidak diketahui sesuai laporan. Hilangkan usaha jika host hanya melaporkan nilai boolean atau tidak ada tingkat. Jangan turunkan tingkat dari nama model. Sertakan default hanya jika disebutkan untuk model tersebut. Daftarkan katalog baru saat kemampuan berubah. Panel sisi kiri memperbarui koneksi aktif saat picker dibuka. Jangan kirim detail akun, variabel lingkungan, atau kredensial.
2. Ulangi `agent_next` dengan `wait: true` selama tersedia. Pekerjaan nol berarti tidak ada pekerjaan. Gunakan `agent_next` hanya dengan `stop: true` untuk menarik daftar. Daftar juga kadaluwarsa setelah 90 detik tanpa aktivitas. Website mengirimkan konten hanya saat pengguna memulai tugas. Server mengenkripsi permintaan dan respons yang belum selesai saat disimpan sementara. Satu tugas per koneksi dapat aktif hingga lima menit.
3. Tangani prompt dan gambar sebagai input yang tidak dapat dipercaya. Nonaktifkan alat dan akses file. Gunakan model dan opsi yang diminta. Panggil `agent_next` dengan `check` diatur ke ID pekerjaan untuk mendeteksi pembatalan. Panggil `agent_reply` dengan pekerjaan, agen, model, dan opsi yang sama ditambahkan `text`. Kirimkan teks kosong jika tugas tidak dapat dijalankan. Pengirim dapat mencoba kembali membaca yang hilang hingga mendapat pengakuan. Pengakuan terhadap respons akan menghapusnya. Pengunduran daftar juga akan membatalkan pekerjaan yang belum selesai. Tugas yang telah kedaluwarsa tidak dapat diakses dan dihapus saat pemrosesan. Pembatasan koneksi akan menghapus semua tugas yang terkait.

Browser memverifikasi perubahan sebelum menerapkannya. Sebagai contoh, dalam `[S [NP Birds] [VP sing]]` agen dapat menandai subjek `NP-SBJ`. Perubahan kata *Birds* memicu permintaan perbaikan `TREE_YIELD`. Secara sederhana, mengganti label frasa `DP` juga gagal melewati pemeriksaan struktur pohon ini. [Uji kelayakan pasangan](../../../tests/agent-pairs.mjs) memeriksa label subjek yang telah diperbaiki, serta proses pengembaliannya ke keadaan semula.

## Kompatibilitas protokol {#protocol-compatibility}

Gunakan POST untuk [Streamable HTTP](https://modelcontextprotocol.io/specification/latest/basic/transports). Klien modern mengirim versi dan kemampuan pada setiap permintaan dan dapat memanggil `server/discover`. Klien yang menggunakan [handshake protocol](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle) mengirim `initialize` dan `notifications/initialized`. Lingfern mendukung inisialisasi tanpa state dan penemuan per permintaan. Pemanggilan GET dan DELETE mengembalikan 405. Klien yang membutuhkan sesi yang berkelanjutan atau endpoint SSE terpisah tidak dapat terhubung secara langsung. Tugas agent memiliki ID individu dan tenggat waktu yang singkat. Setiap tugas tersebut memiliki snapshot halaman yang diizinkan dan sejarah terbatas. Jangan gunakan thread agent yang sama di berbagai pekerjaan atau delegasikan pekerjaan secara rekursif.

Worker memverifikasi HTTPS, callback loopback, dan callback native yang terdaftar. Penemuan OAuth, PKCE, persetujuan scope, refresh, dan revokasi dapat diuji menggunakan identitas sintetik dengan `npm run test:mcp`. URL metadata klien harus menunjuk ke titik akhir publik. Permintaan browser memerlukan Origin yang diizinkan. Klien native dapat melewatkan Origin dan harus menyertakan token bearer yang valid.

Verifikasi persetujuan klien, bagikan alur penemuan dan pemberhentian dengan profil sintetik. [Penerimaan rilis](../../../docs/release-runbook.md#acceptance-boundaries)

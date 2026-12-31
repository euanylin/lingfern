---
title: "Koneksi, izin, dan berbagi data dengan klien MCP"
description: "Bedakan tugas dari tab yang dipasangkan dengan salinan latihan yang dibagikan secara khusus. Periksa metode koneksi dan alat yang tersedia bagi klien."
---

- **Gunakan model agen di Lingfern.** Salin undangan di [pengaturan Asisten AI](https://lingfern.com/settings/assistant). Lihat [Menanggapi tugas dari situs](#answer-website-tasks) untuk mengetahui persyaratan klien. Pelajar tidak perlu memasang perangkat lunak di perangkatnya.
- **Baca jawaban yang tersimpan dari klien lain.** [Bagikan salinan jawaban](#connect-and-share) dengan koneksi tersebut. Setiap salinan yang dibagikan memiliki masa berlaku sendiri.
- **Panggil alat eksternal dari Lingfern.** Masukkan alamat HTTPS server alat yang disetujui di [Server MCP → Alat eksternal](../../../docs/writing.md#imported-extensions). Jalankan alat pilihan atau tawarkan beberapa alat untuk satu permintaan. Tinjau setiap panggilan dan hasilnya.

## Menghubungkan dan berbagi {#connect-and-share}

Tambahkan `https://lingfern.com/mcp` ke pengaturan server **Streamable HTTP** di klien. Selesaikan otorisasi OAuth dengan akun GitHub yang digunakan di Lingfern. Koneksi ini hanya memberi akses ke alat yang disetujui. Setiap salinan jawaban harus dibagikan secara terpisah.

Untuk pengembangan lokal, salin alamat pada kartu **Asisten AI** di [Pengaturan](https://lingfern.com/settings). Pratinjau hasil build menggunakan alamat asalnya sendiri. Halaman pengembangan Vite mengarah ke Worker lokal. Klien harus dapat menjangkau alamat tersebut. Agen yang berjalan di server lain tidak dapat mengakses komputer Anda melalui alamat loopback milik agen itu sendiri.

1. Buka jawaban latihan yang sudah dikirim, lalu perluas **Tanya AI**. Pilih materi, jawaban, dan umpan balik yang ingin disertakan, lalu periksa pratinjaunya.
2. Perluas **Sediakan untuk asisten terhubung**, pilih **Muat klien diotorisasi**, pilih **Klien penerima**, setujui konten yang ditampilkan, lalu pilih **Konfirmasi unggahan**.
3. Setelah masuk, buka **Berbagi dan izin klien** di kartu **Asisten AI** pada halaman utama **Pengaturan**. Segarkan daftar untuk memeriksa atau mencabut akses dan koneksi. Salinan kedaluwarsa 24 jam setelah diunggah atau saat koneksi berakhir, mana yang lebih dulu.

Jika dibuka langsung di peramban, alamat ini mungkin menampilkan HTTP 401. Klien MCP menggunakan informasi dalam header `WWW-Authenticate` yang dikirim endpoint untuk memulai OAuth. Atur sinkronisasi repositori secara terpisah.

## Pengaturan tiap klien {#client-families}

Ikuti panduan penyiapan dari penyedia dan kebijakan administrator klien Anda. Lihat [kompatibilitas protokol](#protocol-compatibility) untuk mengetahui cakupan pengujian lokal.

| Klien | Jalur koneksi | Referensi resmi |
|---|---|---|
| ChatGPT | Jika kebijakan ruang kerja mengizinkan, tambahkan endpoint sebagai server MCP khusus. Pilih OAuth dan selesaikan proses masuk. | [Penyiapan MCP khusus ChatGPT](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt) |
| Codex CLI | Jalankan `codex mcp add lingfern --url https://lingfern.com/mcp`. Jika proses masuk masih belum selesai, jalankan `codex mcp login lingfern`. | [Pengaturan Codex MCP](https://learn.chatgpt.com/docs/extend/mcp?surface=cli) |
| Claude / Claude Code | Tambahkan server MCP HTTP jarak jauh dan selesaikan login OAuth-nya. | [Claude Code MCP](https://code.claude.com/docs/en/mcp) |
| Cursor IDE dan CLI | Tambahkan URL MCP jarak jauh dan selesaikan OAuth jika didukung. Periksa kebijakan ruang kerja. | [Panduan MCP Cursor](https://cursor.com/guides/coding-agent-mcp) |
| VS Code Copilot | Tambahkan server MCP HTTP melalui layar penyesuaian MCP Servers atau berkas konfigurasi yang sesuai. Lakukan autentikasi saat diminta. | [VS Code MCP](https://code.visualstudio.com/docs/agent-customization/mcp-servers) |
| Gemini CLI | Gunakan `httpUrl` untuk Streamable HTTP dan penemuan OAuth dinamis. Jika mengatur scope secara eksplisit, gunakan `mcp:read` dan `contexts:read`. | [Gemini CLI MCP](https://geminicli.com/docs/tools/mcp-server/) |
| Cherry Studio | Siapkan server Streamable HTTP jarak jauh di klien yang mendukung OAuth untuk server kustom. | [Cherry Studio MCP](https://www.cherryai.com.cn/docs/zh-cn/advanced-basic/extensions/mcp/) |
| Grok / Grok Bot / Team Bots | Jika produk dan kebijakan tim mengizinkan, tambahkan konektor khusus untuk server MCP HTTPS jarak jauh. Selesaikan otorisasi OAuth untuk akun Anda sendiri. Izin untuk memakai konektor tim tidak memberi akses ke salinan yang dibagikan pelajar lain. | [Konektor Grok](https://docs.grok.com/grok/connectors), [Grok Bot MCP](https://docs.grok.com/grok-bot/mcp), [Team Bots](https://docs.grok.com/grok-bot/team-bots) |
| Grok Build | Tambahkan server MCP HTTP jarak jauh dan selesaikan alur OAuth di browser. | [Grok Build MCP](https://docs.grok.com/build/features/mcp-servers) |
| Grok / xAI Responses API dan SDK agen lain yang dihosting | Berikan URL MCP dan token yang masih berlaku dari klien OAuth aplikasi itu sendiri. Ambil, perbarui, dan simpan token di dalam aplikasi. Jangan menyertakan token dalam prompt model. | [MCP jarak jauh xAI](https://docs.x.ai/developers/tools/remote-mcp) |
| Agen MCP lain, termasuk ekstensi editor dan bot | Gunakan endpoint yang sama jika klien mendukung Streamable HTTP jarak jauh, penemuan konfigurasi OAuth, serta DCR atau CIMD. Jika klien hanya mendukung stdio atau bergantung pada SSE lama dengan dua endpoint, perbarui klien atau metode pengiriman datanya. | [Otorisasi MCP](https://modelcontextprotocol.io/specification/latest/basic/authorization) |

Dalam semua konfigurasi ini, aplikasi bertindak sebagai klien Lingfern. Hanya lingkungan aktif yang menerapkan [protokol tugas](#answer-website-tasks) yang dapat menjawab permintaan dari situs. Berhasil menampilkan daftar alat atau masuk melalui OAuth saja belum cukup untuk menghasilkan jawaban.

- **Codex** terhubung ke Lingfern sebagai klien MCP. Lihat [referensi CLI](https://developers.openai.com/codex/cli/reference) untuk pengaturannya. [Server aplikasi](https://developers.openai.com/codex/app-server) menggunakan JSON-RPC. Daftar modelnya hanya untuk mencari model yang tersedia. Alamat server ini tidak bisa digunakan sebagai tujuan koneksi keluar melalui Streamable HTTP.
- **Claude Code** dapat terhubung ke MCP jarak jauh. Perintah lokal [`claude mcp serve`](https://code.claude.com/docs/en/mcp) menyediakan alat untuk host lain melalui stdio, tetapi tidak otomatis menerima tugas dari situs. Nonaktifkan alat untuk mengakses berkas dan menjalankan perintah selama memproses tugas.
- Dokumentasi **Cursor** menjelaskan cara terhubung sebagai klien. Gunakan `external` hanya jika sesi aktif dapat mendaftarkan model yang benar-benar tersedia, menunggu tugas, memeriksa pembatalan, dan mengirim jawaban. Jika tidak, gunakan alat berbagi saja.

Anda tidak memerlukan tunnel, proksi masuk, kunci API bersama, atau token GitHub. Jangan pernah menyertakan cookie situs, kredensial GitHub, atau token Bearer dalam perintah untuk agen, repositori, tangkapan layar, atau argumen perintah. Agen yang dihosting mungkin memerlukan langganan model atau API sendiri. Pengujian lokal Lingfern tidak mengirim permintaan berbayar kepada penyedia.

## Izin dan alat {#permissions-and-tools}

| Lingkup | Akses |
|---|---|
| `mcp:read` | Akses protokol MCP, diperlukan untuk semua koneksi |
| `contexts:read` | Membaca cuplikan yang dibagikan melalui koneksi ini. Klien memakai `agent_next` untuk mendaftarkan model yang tersedia dan menerima permintaan dari situs, lalu mengirim jawaban melalui `agent_reply`. |
| `materials:read` | Ringkasan dari katalog materi ajar yang terbuka untuk umum |
| `offline_access` | Izin opsional untuk memperbarui token akses. Koneksi berlaku paling lama 30 hari. |

Server menyarankan cakupan `mcp:read contexts:read`. Jika klien tidak menentukan cakupan, layar persetujuan menawarkan kedua izin tersebut. Pengguna dapat menolak akses ke konteks. Tanpa izin untuk memperbarui token, koneksi berlaku paling lama satu jam. Setiap permintaan baca diperiksa berdasarkan cakupan yang disetujui, masa berlaku, dan status pencabutan izin.

`search(query)` hanya menelusuri **judul** hingga 20 salinan yang masih dibagikan untuk koneksi ini. `fetch(id)` membaca satu salinan yang diizinkan. Tautannya membuka pengaturan berbagi yang memerlukan login.

Endpoint mengembalikan JSON terstruktur dan teks JSON dengan isi yang sama. Batas akses ke salinan yang dibagikan juga berlaku untuk `list_shared_contexts` dan `read_shared_context`. Alat `search_materials` memerlukan izin terpisah untuk mengakses materi. Jika tidak tersedia templat yang telah ditinjau, `get_practice_template` mengembalikan `NO_REVIEWED_TEMPLATE`.

## Menanggapi tugas dari situs {#answer-website-tasks}

| Apa yang Anda lihat | Apa yang perlu diperiksa |
| --- | --- |
| Klien sudah diizinkan, tetapi daftar model kosong | Mulai proses penerimaan tugas di klien dan daftarkan model yang tersedia. Buka kembali pemilih model untuk menyegarkan daftar. |
| Koneksi hilang | Gunakan tab dan profil semula. Periksa apakah klien masih memeriksa tugas secara berkala. Jika undangan sekali pakai kedaluwarsa sebelum agen terhubung, salin instruksi penyiapan yang baru. |
| Model menjawab di Menulis tetapi model lain yang menilai latihan | Periksa model yang ditetapkan untuk Membaca dan Menyimak di **Pengaturan → Asisten AI**. Gunakan opsi untuk menyamakan model hanya jika Anda ingin mengganti kedua pengaturan tersebut. |
| Agen menjawab tetapi tidak dapat mengambil latihan yang tersimpan | Agar latihan dapat diambil nanti, berikan izin `contexts:read` kepada klien OAuth dan bagikan salinan latihan khusus kepada klien tersebut. |

### Memasangkan klien dari situs {#pair-from-the-website}

1. Di **Menulis** atau **Pohon struktur**, buka **Pengaturan asisten → Server MCP** pada bilah sisi asisten. Anda juga bisa membuka **Pengaturan → Asisten AI → Server MCP**. Di bagian **Agen eksternal**, pilih **Salin instruksi penyiapan** lalu kirim teksnya secara pribadi kepada agen yang ingin Anda hubungkan. [Petunjuk publik](../../../docs/lingfern-agent.en.md) menjelaskan cara melakukan panggilan. Hanya situs yang dapat menerbitkan undangan. Undangan berlaku selama lima menit dan hanya bisa digunakan sekali. Undangan baru hanya menggantikan undangan yang belum digunakan pada profil dan tab yang sama.
2. Agen memerlukan klien HTTP di sisi server yang diizinkan, tempat menyimpan status sesi secara privat, cara untuk terus menerima tugas, dan akses ke model yang didaftarkan. Lingkungan yang dihosting dapat menjalankan JavaScript yang disertakan atau mengirim permintaan HTTP yang sama. Cara ini tidak memerlukan aplikasi desktop, perantara lokal, paket, tunnel, akun Lingfern, atau kunci API. Layanan obrolan yang hanya dapat menelusuri web atau membaca halaman tidak bisa menangani tugas ini.
3. Biarkan sesi agen tetap terbuka. Pastikan nama koneksi dan kode delapan karakter yang dilaporkan agen cocok dengan yang ditampilkan di situs. Jangan kirim konten jika kodenya berbeda. Setelah tersambung, Lingfern otomatis memilih agen tersebut dan salah satu model yang tersedia. [Anda dapat mengganti agen atau model di bilah samping](../../../docs/writing.md#use-an-external-agent-over-mcp). Nama model yang tersimpan saja tidak dapat memulihkan koneksi yang kedaluwarsa. Jika Anda mulai menghubungkan agen dari bilah samping asisten, Anda akan kembali ke draf setelah klien mendaftarkan modelnya. Anda menentukan kapan draf dikirim. Jika penerima belum jelas, pilih agen berdasarkan kode koneksi.
4. Model yang sama dapat digunakan untuk obrolan di bilah samping, suntingan yang disetujui, dan **Penilaian AI** untuk latihan Membaca dan Menyimak yang telah dikirim. Jika beberapa fitur sudah memiliki model tersendiri, pilih **Gunakan di bilah samping dan untuk menilai latihan membaca dan menyimak** agar ketiganya menggunakan model ini. **Tanya AI → Kirim pratinjau dan ajukan pertanyaan** mengirim pratinjau yang dipilih untuk meminta tanggapan tanpa mengubah skor. Penilaian dan pertanyaan tidak memerlukan unggahan terpisah. Untuk [membagikan salinan latihan](#connect-and-share) agar agen dapat mengambilnya nanti, Anda perlu memberikan persetujuan tersendiri.
5. **Putuskan** mengakhiri koneksi hasil pemasangan dan menghapus data dalam antreannya. Pilih **Hubungkan** untuk melanjutkan pencarian agen dan salin undangan baru bila perlu. Koneksi hasil pemasangan berlaku paling lama satu jam. Skrip yang disediakan juga berhenti setelah 15 menit tanpa aktivitas. Penggunaan model dapat mengurangi kuota.

Agen menukarkan undangan satu kali melalui `POST /api/ai/agents/pair` dan menyimpan token Bearer dalam memori privat. Kedua metode koneksi memakai `/mcp`. Hanya klien yang berjalan di server yang bisa menggunakan token pemasangan. Token ini hanya mengizinkan `agent_next` dan `agent_reply`. Agen tidak dapat memakai token itu untuk membaca latihan yang dibagikan, menelusuri catatan, atau mengubah dokumen sendiri. Peramban memilih konten, memeriksa jawaban, dan menerapkan perubahan yang disetujui. Untuk pratinjau lokal, klien harus bisa menjangkau alamat loopback yang sama. Untuk agen yang dihosting, salin undangan dari situs yang sudah diterbitkan.

Jika lingkungan Codex atau Claude Code sudah memiliki CLI yang terautentikasi, [skrip opsional](../../../scripts/lingfern-agent.py) dapat menampilkan daftar model dan menangani tugas di sana. Agen memeriksa URL skrip dan nilai SHA-256 dalam undangan sebelum menggunakan skrip. Skrip ini menggunakan pustaka standar Python 3 dan direktori kerja sementara, menonaktifkan alat, serta menghasilkan jawaban secara terpisah untuk setiap tugas. Skrip tidak memasang layanan. Daftar model berasal dari metadata klien. Skrip membaca data model [app-server](https://developers.openai.com/codex/app-server/) Codex atau respons inisialisasi Claude Code. Jika pengguna menentukan tingkat penalaran, skrip meneruskannya ke klien, beserta pilihan [mode cepat Codex](https://developers.openai.com/codex/config-reference) atau [mode cepat Claude Code](https://code.claude.com/docs/en/fast-mode) jika diaktifkan. Hak akses, dukungan gambar, dan kuota dapat menghalangi permintaan tertentu. Jangan beralih ke model lain tanpa memberi tahu pengguna.

### Menggunakan konektor MCP bawaan {#use-a-native-mcp-connector}

Jika host hanya mendukung konektor MCP jarak jauh yang sudah diatur, gunakan `https://lingfern.com/mcp`. Berikan izin `mcp:read` dan `contexts:read` melalui OAuth dengan akun GitHub yang Anda gunakan di Lingfern. Anda tidak perlu membagikan salinan latihan untuk menerima tugas. **Putuskan** menjeda pencarian agen untuk profil ini di tab ini. Untuk mencabut izin, batalkan koneksi OAuth di **Berbagi dan izin klien**. Pemberian izin kepada klien tidak mendaftarkan model. Dengan OAuth, agen tidak menerima kode pemasangan. Periksa klien yang diizinkan dan model di Lingfern sebelum mengirim permintaan.

### Menangani tugas pada kedua jenis koneksi {#handle-work-on-either-connection}

1. Kirim daftar `models` yang benar-benar tersedia saat menukarkan undangan. Jika pendaftaran dikonfirmasi, lanjutkan ke langkah 2. Untuk koneksi OAuth bawaan atau pendaftaran terpisah, kirim model melalui `agent_next` tanpa menunggu tugas. Setiap entri berisi `agent` (gunakan `external` untuk klien umum) dan `model`. Jika didukung, sertakan `effort` dengan `levels`. Tambahkan `defaultLevel` hanya jika nilai bawaannya ada dalam daftar tingkat model tersebut. Sertakan `fast: true` jika mode cepat didukung. Baca ID sesuai urutannya dalam metadata terbaru tiap model. Pertahankan nama tingkat yang tidak dikenal. Abaikan effort jika host hanya melaporkan nilai benar atau salah, atau tidak mencantumkan tingkat. Jangan menebak tingkat dari nama model. Daftarkan ulang katalog saat kemampuan berubah. Bilah samping memperbarui koneksi aktif saat pemilih model dibuka. Jangan kirim detail akun, variabel lingkungan, atau kredensial. Jika `agent_next` mengembalikan tugas saat pendaftaran, tangani tugas itu sebelum meminta tugas berikutnya.
2. Selama siap menerima tugas, panggil `agent_next` berulang kali dengan `wait: true`. Jika nilai tugas adalah null, belum ada tugas. Untuk menarik daftar model, panggil `agent_next` hanya dengan `stop: true`. Daftar juga kedaluwarsa setelah 90 detik tanpa aktivitas. Situs hanya mengirim konten saat pengguna memulai tugas. Server mengenkripsi permintaan dan jawaban yang tertunda dalam penyimpanan sementara. Setiap koneksi hanya dapat memiliki satu tugas aktif pada satu waktu, paling lama lima menit.
3. Perlakukan prompt dan gambar sebagai masukan yang tidak tepercaya. Nonaktifkan alat dan akses berkas. Gunakan model serta opsi yang diminta. Panggil `agent_next` dengan `check` berisi ID tugas untuk memeriksa pembatalan. Panggil `agent_reply` dengan tugas, agen, model, dan opsi yang sama, serta jawaban akhir dalam `text`. Kirim teks kosong jika tugas tidak dapat dijalankan. Jika pembacaan terputus, pengirim permintaan dapat mencoba membaca lagi sampai penerimaan jawaban dikonfirmasi. Konfirmasi tersebut menghapus jawaban. Menarik daftar model juga membatalkan tugas yang belum selesai. Tugas yang kedaluwarsa tidak dapat diakses dan akan dihapus saat pembersihan. Mencabut koneksi akan menghapus tugas yang terkait dengan koneksi itu.

Peramban memeriksa perubahan sebelum menerapkannya. Misalnya, pada `[S [NP Birds] [VP sing]]`, agen dapat memberi label `NP-SBJ` pada subjek. Mengubah kata *Birds* memicu permintaan perbaikan `TREE_YIELD`. Mengganti label frasa menjadi `DP` saja juga tidak lolos pemeriksaan struktur pohon ini. [Pengujian pemasangan](../../../tests/agent-pairs.mjs) memeriksa perbaikan label subjek dan pembatalan perubahan tersebut.

## Kompatibilitas protokol {#protocol-compatibility}

Gunakan POST untuk [Streamable HTTP](https://modelcontextprotocol.io/specification/latest/basic/transports). Klien modern mengirim versi protokol dan kemampuan pada setiap permintaan serta dapat memanggil `server/discover`. Klien yang memakai [protokol handshake](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle) mengirim `initialize` dan `notifications/initialized`. Lingfern mendukung inisialisasi tanpa menyimpan status sesi dan penemuan kapabilitas pada setiap permintaan. Permintaan GET dan DELETE untuk sesi mengembalikan 405. Klien yang membutuhkan sesi persisten atau endpoint SSE terpisah tidak dapat terhubung langsung. Setiap tugas agen memiliki ID tersendiri, tenggat singkat, salinan halaman yang diizinkan, dan riwayat terbatas. Gunakan percakapan agen terpisah untuk tiap tugas. Jangan meneruskan tugas kepada agen lain.

Worker memeriksa alamat callback HTTPS, loopback, dan aplikasi native yang terdaftar. Jalankan `npm run test:mcp` dengan identitas uji fiktif untuk memeriksa penemuan konfigurasi OAuth, PKCE, persetujuan cakupan izin, pembaruan token, dan pencabutan izin. URL metadata klien harus mengarah ke endpoint publik. Permintaan dari peramban memerlukan Origin yang diizinkan. Klien native dapat menghilangkan Origin tetapi harus memberikan token Bearer yang valid.

Gunakan profil uji fiktif untuk memeriksa proses pemberian izin kepada klien, pencarian salinan yang dibagikan, dan pencabutan izin. Lihat [pemeriksaan sebelum rilis](../../../docs/release-runbook.md#acceptance-boundaries).

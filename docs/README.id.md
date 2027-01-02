<a id="readme-top"></a>

# Lingfern

**[Situs ↗](https://lingfern.com)** · **[Dokumentasi ↗](https://lingfern.com/docs)**<br>
[Pengembangan](#readme-development) · [Lisensi](#readme-license)

<a id="readme-languages"></a>

<details>
<summary>Bahasa</summary>

<table>
<tbody>
<tr><td><a href="../README.md">English</a></td><td><a href="README.zh-CN.md">简体中文</a></td></tr>
<tr><td><a href="README.zh-Hant.md">繁體中文</a></td><td><a href="README.ja.md">日本語</a></td></tr>
<tr><td><a href="README.ko.md">한국어</a></td><td><a href="README.fr.md">Français</a></td></tr>
<tr><td><a href="README.es.md">Español</a></td><td><a href="README.de.md">Deutsch</a></td></tr>
<tr><td><a href="README.pt.md">Português</a></td><td><a href="README.it.md">Italiano</a></td></tr>
<tr><td><a href="README.ru.md">Русский</a></td><td><a href="README.ar.md">العربية</a></td></tr>
<tr><td><a href="README.hi.md">हिन्दी</a></td><td><a href="README.id.md">Bahasa Indonesia</a></td></tr>
</tbody>
</table>

</details>

Lingfern adalah aplikasi peramban untuk berlatih bahasa Inggris, menganalisis kata dan kalimat, serta menulis. Aplikasi ini membuat latihan membaca dan menyimak dari teks dan rekaman di perangkat Anda untuk pelajar berusia 16 tahun ke atas dengan sasaran A1–C2. Unduh bahan yang diperlukan untuk belajar secara luring tanpa akun.

- **[Hari Ini](https://lingfern.com/today)** · Tentukan tingkat membaca dan menyimak secara terpisah. Latih salah satu atau keduanya, tinjau jawaban, atau lanjutkan latihan yang tersimpan.
- **[Pustaka](https://lingfern.com/library)** · Cari definisi dan penggunaan kata dalam bahasa Inggris. Bandingkan bunyi dua bahasa dari 13 bahasa yang tersedia di bagan IPA.
- **[Pohon struktur](https://lingfern.com/library/trees)** · Pelajari sintaksis bahasa Inggris dalam tujuh tampilan dan pembentukan kata dalam 26 bahasa. Sunting pohon dan ekspor sebagai JSON, SVG, PDF, atau LaTeX.
- **[Menulis](https://lingfern.com/writing)** · Sunting DOCX dan Markdown dalam editor yang sama dengan tampilan halaman. Pulihkan versi sebelumnya atau impor teks dari PDF.

Peramban menyimpan draf dan catatan belajar Anda. [Sinkronisasi GitHub](#readme-sync) bersifat opsional dan menggunakan repositori privat khusus milik Anda. Untuk menerima masukan AI, atur penyedia API atau hubungkan [agen eksternal](#readme-agents) melalui MCP.

<details>
<summary>Contoh pohon sintaksis dan draf</summary>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../public/docs-media/id/syntax-dark.webp">
  <img src="../public/docs-media/id/syntax.webp" width="760" alt="Pohon konstituen The birds sing. dengan The dan birds pada cabang yang sama">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../public/docs-media/id/word-dark.webp">
  <img src="../public/docs-media/id/word.webp" width="760" alt="Bilah pemformatan di atas halaman berjudul A walk by the river">
</picture>

</details>

<details>
<summary>Kode sumber dan pemeriksaan lokal</summary>

Antarmuka [`src/app`](../src/app) menggunakan React dan TypeScript. [`src/core`](../src/core) membuat latihan, [`src/data`](../src/data) menyimpan profil di IndexedDB, dan [`src/sw.ts`](../src/sw.ts) menyediakan akses luring. [`worker`](../worker) menangani proses masuk, sinkronisasi, dan permintaan AI.

Jalankan `npm run check:repo` untuk memeriksa tautan dan perintah. Setelah [build lokal](#readme-development), jalankan `npm run test:worker -- --isolated` untuk memeriksa rute dan aset di Worker terisolasi.

</details>

<a id="readme-contents"></a>

<details>
<summary>Daftar isi</summary>

1. [Mulai menggunakan](#readme-start)
2. [Latihan dan tes](#readme-practice)
3. [Kontrol membaca dan audio](#readme-workspace)
4. [Riwayat dan kemajuan](#readme-history)
5. [Pustaka](#readme-library)
   - [Pohon struktur](#readme-syntax-tree)
6. [Unduhan luring dan impor ZIP](#readme-offline)
7. [Profil dan cadangan](#readme-backup)
8. [Sinkronisasi GitHub otomatis](#readme-sync)
9. [Menulis, AI, dan MCP](#readme-ai)
   - [Kunci API dan model](#readme-keys)
   - [Agen eksternal dan penilaian](#readme-agents)
   - [Alat MCP dan berbagi data](#readme-tools)
10. [Bahasa dan tampilan](#readme-preferences)
11. [Data dan privasi](#readme-privacy)
12. [Menjalankan secara lokal dan berkontribusi](#readme-development)
13. [Lisensi dan kredit](#readme-license)

</details>

<a id="readme-start"></a>

## Mulai menggunakan

1. Buka [Lingfern](https://lingfern.com) dan ikuti pengantar. Pilih bahasa, tujuan belajar, dan minat. Atur tingkat awal membaca dan menyimak secara terpisah. Pilihan opsional boleh dilewati. Terakhir, pilih **Simpan dan buka Hari Ini**.
2. Di [Hari Ini](https://lingfern.com/today), pilih **Membaca**, **Menyimak**, atau **Latihan gabungan**. Di pratinjau, pilih **Latihan** atau **Tes**. Latihan gabungan dimulai dengan membaca, lalu dilanjutkan dengan menyimak. Kedua sesi disimpan dan saling tertaut.
3. Gunakan [Pustaka](https://lingfern.com/library) untuk referensi/unduhan dan [Pengaturan](https://lingfern.com/settings) untuk preferensi, profil, serta koneksi opsional.

Pilihan bawaan untuk [Dokumentasi](https://lingfern.com/docs) adalah **Gunakan bahasa peramban**. Saat Anda mengganti bahasa lewat menu, artikel dan bagian yang sama tetap terbuka.

Pilih **Simpan bahasa ini untuk dibaca luring** agar Anda bisa membaca artikel, melihat gambar, dan menelusuri dokumentasi tanpa internet. Tunggu hingga muncul **Tersedia luring** sebelum memutuskan koneksi. Jika **Perbarui salinan luring** gagal, salinan sebelumnya tetap bisa dibaca. Unduh bahan latihan secara terpisah di Pustaka.

<a id="readme-practice"></a>

## Latihan dan tes

Di Hari Ini, pilih topik, bahan, dan jenis soal secara terpisah untuk membaca dan menyimak, atau biarkan **Otomatis**. Untuk mengubah tingkat awal tiap keterampilan, buka Pengaturan → [Ubah titik awal dan minat](https://lingfern.com/start). Pilihan disimpan per profil. Bergantung pada bahan, tersedia pilihan ganda, isian, pemilihan bukti, pencocokan, tabel, pengurutan, dan jawaban terbuka.

Topik dan jenis soal bisa dipilih lebih dari satu. Jika baru memilih satu bahan, tambahkan bahan dari karya lain atau biarkan Lingfern memilihnya.

Untuk pelajaran yang diimpor, pilih semua materinya, maksimal 32. Jika pelajaran mencakup soal dengan jawaban singkat, biarkan **Jenis soal** pada **Otomatis**. Jika tidak, Anda juga bisa memilih semua jenis soal dalam pelajaran asli. Jika melebihi batas atau pilihan tidak bisa disimpan, gunakan **Cari tugas** di Hari Ini untuk mencari judul pelajaran. Daftar tugas memungkinkan Anda memulai atau melanjutkan latihan tanpa opsi **Tes**.

Pratinjau dapat menjelaskan alasan pemilihan otomatis. **Kunjungi lagi** menunjukkan kesalahan berturut-turut pada keterampilan yang sama. **Latihan lagi** dapat muncul jika Anda menjawab salah, menggunakan petunjuk, membuka kamus, atau meminta pemutaran rekaman yang sama lebih dari sekali. Melanjutkan setelah jeda atau mencoba lagi setelah pemutaran gagal juga dihitung sebagai permintaan baru. **Tinjau** menandakan sudah waktunya mengulang materi.

- **Latihan** · Contoh, tiga petunjuk (tujuan, petunjuk sumber, bahasa), kamus, dan penilaian mandiri bila tersedia.
- **Tes** · Latihan yang sama tanpa bantuan atau AI; umpan balik setelah selesai. Pemutaran ulang dan pencarian posisi audio tetap tersedia.

Soal objektif memiliki skor dan penjelasan sesuai jenis soal. Untuk jawaban terbuka, lihat umpan balik bawaan atau lakukan penilaian mandiri. Setelah mengirim latihan, Anda juga bisa meminta **Penilaian AI** secara daring. Pada soal terbuka, **Lewati soal** mempertahankan draf. Pilih **Lanjutkan menjawab** sebelum mengirim latihan untuk meneruskan draf tersebut.

<a id="readme-workspace"></a>

## Kontrol membaca dan audio

- Pilih teks untuk membuka kamus atau menyorotnya, lalu simpan catatan bahan.
- Kartu jawaban hanya menuju soal tanpa mengaktifkan pengetikan. Panel jawaban membaca pada ponsel dapat dibuka dan diubah ukurannya; di desktop, teks bergulir bersama halaman dan panel jawaban bergulir sendiri.
- Kelompok dan soal untuk setiap rekaman ditampilkan berurutan. Anda dapat menjeda, memutar ulang, atau melompat ke bagian tertentu. Saat berpindah soal dalam rekaman yang sama, audio tetap diputar dan draf tersimpan.
- Draf disimpan saat menjawab. Kirim jawaban setelah soal terakhir. Untuk sesi yang belum selesai, Anda bisa melanjutkannya atau mengonfirmasi **Mulai ulang** untuk mengganti sesi tersebut. Jika penyimpanan gagal, gunakan coba lagi, pemulihan, atau ekspor draf sebelum meninggalkan halaman.
- Kerjakan satu tugas di satu tab saja. Jika jawaban yang berbeda tersimpan di tab lain, salin dulu teks yang belum tersimpan, lalu pilih **Coba lagi** untuk memuat jawaban yang tersimpan.

<a id="readme-history"></a>

## Riwayat dan kemajuan

Buka [Riwayat](https://lingfern.com/progress) dari Hari Ini untuk meninjau sesi dan jawaban atau melanjutkan sesi. Setelah konfirmasi, sesi atau catatan sinkron mandiri dapat dihapus. Menghapus sesi gabungan juga menghapus kedua bagian terkait. Konfirmasikan waktu selesai jika opsi koreksi waktu muncul.

Menghapus latihan tetap menyisakan catatan materi yang pernah Anda baca atau dengarkan. Setelah sinkronisasi, perangkat lain juga memakai catatan ini untuk mengurangi pengulangan. **Mulai ulang** menghapus catatan materi untuk latihan itu saja.

Di Riwayat, tekan panah di samping judul untuk melihat jawaban yang tersimpan. Judul catatan lengkap membuka soal asli, umpan balik, dan skor. Jika hanya ada ringkasan yang disinkronkan, menekan judulnya bisa langsung memulai latihan ulang.

Untuk mengulang, buka rincian catatan dan pilih **Latihan** jika tersedia. Anda akan melanjutkan draf yang sesuai untuk soal yang sama di luar latihan gabungan. Jika tidak ada, percobaan baru dimulai. Hasil awal tetap tersimpan. Aturan tes tetap berlaku saat Anda mengulang seluruh rangkaian soal dari tes yang sudah dikumpulkan.

Buka juga ringkasan lain untuk latihan yang sama. Ikuti petunjuk untuk mengunduh materi yang belum tersedia sebelum beralih ke mode luring. Jika hanya ringkasan hasil sinkronisasi yang tersisa, pilihan jawaban atau langkah yang harus diurutkan bisa berbeda saat Anda mengulang latihan. Tanpa teks soal asli, letak bagian yang harus diisi juga bisa berubah.

Di **Pengaturan → [Teman hari ini](https://lingfern.com/settings/growth)**, pilih dan sesuaikan salah satu dari 40 desain atau impor karya sendiri. Jawaban latihan yang sudah dikirim dan pencarian yang tersimpan ikut menentukan pertumbuhan teman. Jawaban yang masih berupa draf tidak dihitung. Cadangan profil dan sinkronisasi GitHub yang diaktifkan menyertakan karya beserta gambarnya. Mengetuk teman hanya memutar animasi tanpa menambah kemajuan. [Panduan dan contoh dalam bahasa Mandarin](growth.md)

Kutipan harian menyertakan tautan ke sumbernya. Buka teks panjang untuk membaca selengkapnya atau muat ulang halaman untuk melihat kutipan lain.

<a id="readme-library"></a>

## Pustaka

Di [Pustaka](https://lingfern.com/library), buka **Referensi** untuk mengakses alat berikut.

- **[Kamus](https://lingfern.com/library/dictionary)** · Ketik kata lalu tekan Enter atau pilih saran untuk melihat definisi dalam bahasa Inggris. Dalam latihan membaca, Anda dapat melihat arti kata yang dipilih. Simpan makna yang Anda inginkan di halaman kamus.
- **[Kamus penggunaan bahasa Inggris](https://lingfern.com/library/grammar)** · Pencarian kata kunci, penelusuran alfabet, dan penjelasan yang dapat dibuka.
- **[Bagan bunyi IPA](https://lingfern.com/library/ipa)** · Pilih satu dari 13 bahasa dalam tampilan sederhana. Pada tampilan terperinci, tandai bunyi satu bahasa atau bandingkan dua bahasa. Kosongkan pilihan untuk mendengarkan bunyi pada bagan acuan IPA tanpa membuka panel detail.
- **[Pohon struktur](https://lingfern.com/library/trees)** · Analisis sintaksis bahasa Inggris dalam tujuh jenis pohon dan pembentukan kata dalam 26 bahasa di perangkat Anda.

Kamus penggunaan menampilkan penjelasan dalam bahasa antarmuka atau dalam bahasa Inggris jika terjemahan belum tersedia. Contoh, pola, dan perbandingan ditulis dalam bahasa Inggris.

Pilih Cambridge, Oxford Learner’s Dictionaries, Wiktionary, atau Merriam-Webster untuk pencarian eksternal. Tautan membuka situs penyedia; tautan penggunaan memakai Cambridge Grammar.

Buka [Markah](https://lingfern.com/library/saved) dari kamus. Gunakan ★/☆ di samping definisi untuk menyimpan atau menghapusnya. Gunakan [Riwayat](https://lingfern.com/library/history) di bagian atas pustaka untuk membuka kembali pencarian kamus, penggunaan, dan IPA, serta pohon struktur yang disimpan dengan nama. Jika beberapa perangkat menyimpan pohon yang berbeda dengan nama yang sama, buka entri tersebut untuk mengunduh salinan lain dalam format JSON.

<a id="readme-syntax-tree"></a>

### Pohon struktur

**Pohon sintaksis** · Masukkan kalimat, pohon dengan tanda kurung siku atau kurung biasa, kerangka berindentasi, atau notasi dependensi. Tekan **Enter** untuk menggambar atau **Shift+Enter** untuk baris baru. Anda juga dapat menempel satu derivasi CCGbank AUTO dan mempertahankan kategori serta cabang aslinya. Pohon dalam tanda kurung dan kerangka berindentasi diproses secara lokal.

Bahasa dikenali di perangkat Anda. Jika tidak ada pengurai lokal untuk bahasa dan jenis pohon tersebut, menekan **Enter** akan mengirim teks ke asisten yang telah Anda atur. Mengetik atau mengganti tampilan tidak mengirim apa pun. **Tinjau otomatis setelah dibuat** awalnya nonaktif. Aktifkan untuk mengirim pohon yang dihasilkan ke AI agar ditinjau.

Jika **Pemindahan** tersedia, aktifkan lalu seret konstituen ke simpul induk baru. Setiap pemindahan konstituen yang sama meninggalkan jejak dengan indeks yang sama. Pada pohon dependensi, induk berubah dan urutan kata tetap. Tekan Escape untuk keluar. Klik kanan atau tekan lama untuk membuka menu simpul. Saat kedua simpul terlihat, aktifkan **Gaya → Panah pemindahan** untuk mengikuti perpindahan dari jejak atau salinan ke posisi berikutnya. Jika perlu, panah melewati bagian bawah baris terakhir.

**Pohon morfologi** · Masukkan kata dalam salah satu dari 26 bahasa yang didukung, seperti `menulis` atau `máy bay`, pemenggalan morfem, atau tahapan seperti `happy → happiness`. Tekan **Enter**, pilih tafsiran dan edit label simpul. Ikon gelembung percakapan membuka asisten dengan keterampilan khusus tiap mode. Analisis lokal tidak memerlukan kunci API.

Untuk kata pendek atau kata yang ejaannya sama dalam beberapa bahasa, pilih **Teori → Bahasa analisis**. Kata dapat tetap utuh jika kamus dan aturan tidak memberi cukup bukti untuk memisahkannya.

Buka **Teori** untuk memilih prasetel, menyesuaikan asumsi dan membandingkan kedua pohon. Simpul yang disembunyikan tetap tersimpan dalam analisis. Sinkronisasi GitHub juga mencakup prasetel teori yang Anda simpan.

Draf tanpa nama tetap di perangkat ini. **Simpan** menambahkan salinan bernama ke riwayat. Ekspor JSON untuk pengeditan lanjutan atau SVG, PNG, WebP, JPEG atau PDF untuk presentasi. [Panduan pohon struktur dalam bahasa Mandarin](structure-tree.md)

Di **Ekspor**, klik ekstensi di samping nama berkas dan pilih **LaTeX**.

- **Menyisipkan pohon ke dalam makalah** — Pilih **Salin preambel** dan tempelkan isinya sebelum `\begin{document}`. Lalu pilih **Salin kode pohon** dan tempelkan kode di tempat pohon akan ditampilkan.
- **Mengompilasi pohon secara terpisah** — Pilih **Salin dokumen lengkap** dan tempelkan isinya ke berkas `.tex` kosong, atau pilih **Unduh** untuk menyimpan kode sumber yang sama. Kompilasi berkas dengan XeLaTeX.

Jika nama berkas yang disarankan terlalu panjang, Lingfern memendekkannya dan menambahkan kode singkat. Anda dapat mengganti nama sebelum menyimpan tanpa mengubah pohon.

<a id="readme-offline"></a>

## Unduhan luring dan impor ZIP

Di **Konten luring**, cari atau jelajahi **Membaca**, **Menyimak**, dan **Referensi**. Pilih paket yang dibutuhkan, lalu pilih **Unduh**. Untuk mengosongkan ruang, pilih paket terpasang dan pilih **Hapus**. Paket terpasang dapat digunakan secara luring di perangkat ini.

Saat latihan menyimak dibuat otomatis, rekaman yang diperlukan diunduh lebih dahulu. Jika statusnya **Tersimpan sebagian**, Anda sudah bisa memulai latihan. Tunggu hingga statusnya **Terpasang** untuk memakai seluruh paket secara luring. Jika unduhan terhenti, pilih paket lalu tekan **Unduh** atau **Hapus**.

Model bahasa Inggris tersedia di **Konten luring → Referensi → Pohon sintaksis**. Untuk pohon konstituen, pemilihan otomatis memeriksa model terpasang yang kompatibel mulai dari **AJ-BERT · Akurasi tinggi** (di ponsel, tablet, dan komputer yang kompatibel), lalu Stanza dan Charniak. Jika AJ-BERT sudah mulai menganalisis kalimat tetapi gagal, editor melewati Stanza untuk kalimat itu dan mencoba Charniak jika tersedia. Untuk dependensi, Stanza didahulukan dari UDPipe. AJ-BERT dan kedua paket Stanza memerlukan UDPipe. CCG menggunakan Hol-CCG. Jika model gagal, aturan bawaan tetap tersedia secara luring. Periksa hasilnya.

Pilihan manual di **Pengurai** disimpan per jenis pohon dan profil di perangkat ini hingga Anda mengaktifkan kembali pemilihan otomatis. Pilih **Aturan bawaan** untuk melewati model. Memasang atau mengganti model tidak mengubah pohon. Pilih **Urai ulang** jika pohon yang dibuat otomatis belum Anda edit. **Pohon saat ini** menunjukkan pengurai yang digunakan.

Untuk memasang ZIP yang kompatibel, gunakan **Impor sumber daya → Impor ZIP**. Simpan berkas untuk pemasangan ulang atau penggunaan di perangkat lain. AJ-BERT, kedua paket Stanza, dan Hol-CCG hanya tersedia melalui unduhan langsung. Jika impor beberapa ZIP terhenti, impor ulang hanya berkas yang belum selesai dipasang.

Jika didukung browser, gunakan pemasangan aplikasi atau tambahkan ke layar utama untuk memakai Lingfern sebagai aplikasi web.

<a id="readme-backup"></a>

## Profil dan cadangan

Ganti profil melalui **Pengaturan → Cadangan**. Ekspor ZIP dengan nama `lingfern-YYYY-MM-DD` atau nama sendiri; nama itu juga disimpan di dalamnya untuk profil yang dipulihkan. Mengganti nama berkas ZIP tidak mengubah nama internal. Jika beberapa profil bernama sama, periksa waktu pembuatan atau nomornya sebelum beralih atau menghapus profil.

ZIP biasa menyimpan draf terkini. Jika ruang mencukupi, ZIP juga menyimpan petunjuk yang dibuka per soal dan pilihan untuk menggunakan bahasa peramban. Simpan berkas asli karena kompresi ulang dapat menghapus kaitan dengan draf yang disinkronkan dan ringkasan soal yang dilewati. Centang **Simpan jawaban lain dan petunjuk per soal (aplikasi lama tidak bisa mengimpor ZIP ini)** saat mengekspor untuk memulihkan latihan yang belum selesai secara offline beserta jawaban lain yang masih terlihat dan petunjuk yang sudah dibuka. ZIP yang lebih lengkap tetap menyimpan data ini setelah dikompresi ulang.

Periksa nama dan jumlah catatan sebelum mengimpor. Setelah dikonfirmasi, profil hasil impor menjadi profil aktif yang terpisah. Menghapus profil lokal memerlukan konfirmasi. Profil lain dan salinan di repositori jarak jauh tetap ada. Jika profil terakhir dihapus, profil lokal baru akan dibuat. Jika dokumen tersimpan berubah saat dialog konfirmasi terbuka, termasuk dokumen di tempat sampah, baca kembali peringatan dan konfirmasikan penghapusan lagi.

ZIP profil **tidak dienkripsi**. Isinya mencakup sesi, jawaban dan draf, markah, riwayat pencarian, umpan balik, preferensi, desain dan gambar Teman hari ini, serta dokumen tulisan, termasuk isi tempat sampah dan versi tersimpan. Simpan dengan aman. Pasang ulang paket dan audio secara terpisah. Kunci API memiliki ekspor terenkripsi tersendiri.

Cadangan JSON ruang kerja Menulis memulihkan salinan dokumen dan ekstensi yang dapat dipindahkan. Kedua cadangan tidak menyertakan percakapan atau draf pohon tanpa nama. Simpan frasa sandi terpisah dari file kunci terenkripsi.

Sebelum berganti perangkat, ekspor pohon penting secara terpisah dalam format JSON. Ekspor juga dokumen besar sebagai DOCX. Percakapan tersimpan dapat disinkronkan. Gunakan cadangan untuk memindahkan seluruh riwayat versi dokumen.

<a id="readme-sync"></a>

## Sinkronisasi GitHub otomatis

1. Di Pengaturan, pilih **Hubungkan GitHub**. Jika diminta memilih profil, pilih **Salin profil saat ini untuk akun** untuk menyinkronkan salinan data saat ini atau data yang baru dipulihkan. **Beralih ke profil akun** membuka profil akun tanpa menggabungkan data lokal.
2. Jika repositori sudah ditautkan, periksa nama repositori dan status sinkronisasi. Untuk penautan pertama, buat repositori **privat** khusus dengan berkas README. Izinkan GitHub App mengakses repositori itu saja. Kembali ke Pengaturan, pilih **Cari repositori yang diotorisasi**, pilih repositori, lalu tekan **Periksa repositori**. Periksa detailnya sebelum menekan **Konfirmasi tautan**. Sinkronisasi otomatis dapat dimulai segera setelah Anda memilih profil atau mengonfirmasi tautan.
3. Sinkronisasi mencakup ringkasan belajar, markah, riwayat pencarian, preferensi, desain dan gambar Teman hari ini, dan penghapusan yang didukung. Jika diaktifkan, [versi dokumen](writing.md#github-sync) yang memenuhi batas ukuran juga diunggah beserta gambar tersemat dan berkas Word. Perubahan luring dikirim saat tersambung kembali.

Untuk latihan yang dapat disinkronkan, baik yang masih dikerjakan maupun yang sudah selesai, teks lengkap materi, soal, dan kunci jawaban yang tersedia dapat diunggah bersama draf dan jawaban yang Anda kirim. Ini termasuk catatan lama yang masih ada di perangkat. Batas sinkronisasi untuk pelajaran dan catatan jawaban masing-masing adalah 4.096.000 unit kode UTF-16 dalam format JSON. Jika salah satunya melebihi batas, gunakan ZIP profil untuk memindahkan latihan lengkap.

Obrolan AI yang disimpan untuk tulisan, pohon bernama, dan desain teman juga disinkronkan bersama riwayat belajar. Dokumen terkait juga dapat diunggah bersama obrolan. Sinkronkan latihan yang belum selesai dan draf di perangkat pertama, lalu lanjutkan dari Hari Ini atau Riwayat di perangkat lain. Riwayat Git dapat menyimpan salinan yang dihapus.

Perubahan pada isian yang berbeda dalam satu soal dapat digabungkan secara terpisah. Jika dua perangkat mengubah isian yang sama dan kedua perubahan dapat diverifikasi, buka **Jawaban lain yang disinkronkan** untuk memilih jawaban yang ingin disimpan.

Jika draf yang dipulihkan tidak dapat digabungkan dengan aman, draf tetap di perangkat ini dan salinan yang disinkronkan tidak berubah. Bandingkan keduanya sebelum mengirim jawaban.

Percakapan hanya tersimpan di perangkat ini jika memerlukan lebih dari 6.000 fragmen pesan atau jika dokumen terkait atau rekaman pohon terlalu besar untuk sinkronisasi pertama. Revisi yang melebihi 220.000 bita dalam UTF-8 juga tetap di perangkat. Ekspor dokumen besar secara terpisah. Jika perubahan yang sudah disimpan gagal masuk ke antrean sinkronisasi, pilih **Coba lagi** di Menulis.

Setelah tes khusus perangkat selesai, ringkasan hasil, teks soal, dan jawaban yang dikirim dapat disinkronkan. Tes lengkap dan audio yang terpasang tetap di perangkat asal. Gunakan ZIP profil untuk memindahkan catatan latihan secara lengkap.

Kartu menampilkan sedang sinkron, sudah sinkron, menunggu offline, atau gagal serta waktu keberhasilan terakhir. Gunakan **Sinkronkan sekarang / Coba lagi**, jeda sinkronisasi otomatis, atau putuskan ikatan repositori saat pengaturan. Jika **Konflik sinkronisasi** muncul, pilih **Ekspor diagnosis konflik** untuk mengunduh ringkasan. Jawaban dan umpan balik asli tidak disertakan.

**Putuskan identitas GitHub** mengakhiri sesi situs pada semua perangkat, menonaktifkan ikatan sinkronisasi, menghapus berbagi aktif, dan mencabut izin OAuth untuk klien MCP akun ini. Putuskan koneksi agen yang dipasangkan di peramban secara terpisah. Catatan lokal dan berkas repositori tetap ada. Ikuti petunjuk jika pencabutan di GitHub tidak terkonfirmasi. Anda juga dapat mencabut satu berbagi atau koneksi MCP tanpa memutuskan identitas.

<a id="readme-ai"></a>

## Menulis, AI, dan MCP

Edit dan ekspor dokumen lokal di [Menulis](https://lingfern.com/writing). Di asisten, gunakan `+` untuk melihat daftar, `/` untuk memilih keterampilan, dan `@` untuk memilih paket.

Buka berkas DOCX dan Markdown di editor berhalaman yang sama. Pulihkan draf lama dari riwayat versi. Di daftar dokumen dan Sampah, Anda dapat menempelkan teks atau rumus beberapa baris ke kolom pencarian.

Saat Anda mengimpor PDF atau melampirkannya ke asisten, Lingfern membaca lapisan teks halaman demi halaman. Tidak ada batas tetap untuk ukuran berkas, jumlah halaman, atau total teks yang diekstrak. Jalankan OCR terlebih dahulu pada halaman hasil pemindaian. PDF berukuran besar memerlukan memori dan ruang penyimpanan lokal yang cukup. Jika teks melebihi batas ukuran permintaan atau kapasitas konteks model, buka PDF di editor dan pilih bagian yang ingin Anda kirim.

Jelaskan perubahan dengan kata-kata sendiri. Perubahan yang jelas dapat langsung diterapkan dan diurungkan. Untuk membandingkan pilihan, minta beberapa alternatif lalu pilih satu dalam percakapan.

Tinjau perubahan sebelum menerimanya dan simpan berkas asli untuk [tata letak Word yang rumit](writing-docx.md).

<a id="readme-keys"></a>

### Kunci API dan model

Di **[Pengaturan → Asisten AI](https://lingfern.com/settings/assistant)**, tambahkan kunci API atau pilih **Server MCP → Agen eksternal**.

Kartu **Asisten AI** menampilkan model bilah samping, status koneksi agen, dan pemberitahuan bila penilaian menggunakan model lain. Buka kartu untuk memeriksa penetapan model serta mengelola kunci API dan alat eksternal. Salin instruksi penyiapan di situs yang ingin Anda gunakan. Alamat MCP dalam instruksi sama dengan yang tertera di kartu. Pratinjau lokal hanya dapat digunakan oleh klien yang bisa menjangkau alamat tersebut.

Untuk OpenAI dan layanan yang kompatibel, pilih Chat Completions atau Responses di **API**. Anthropic dan Gemini menggunakan protokol masing-masing.

Untuk [penyedia khusus](writing.md#choose-a-model-source), masukkan URL dasar HTTPS publik beserta jalur yang diwajibkan. Jangan sertakan parameter kueri atau akhiran `/models`, `/chat/completions`, atau `/responses`. Pilih Bearer, `api-key`, atau `x-api-key` sesuai petunjuk penyedia. Periksa alamat sebelum menggunakan kembali kunci.

Daftar model hanya memastikan akses ke katalog. Gunakan **Uji pembuatan teks** untuk memeriksa jawaban singkat, argumen pemanggilan alat, atau penilaian contoh jawaban. Pengujian memakai data simulasi dan dapat menghabiskan sebagian kuota. Alat eksternal tidak dijalankan dan nilai tidak disimpan.

Untuk menonaktifkan kunci sementara tanpa mengubah pilihan model, buka **Edit kunci**, hapus centang **Aktifkan**, lalu simpan. Centang kembali untuk menggunakan kunci tersebut.

Di **Cadangan kunci terenkripsi**, masukkan frasa sandi, pilih **Cadangkan ke GitHub**, lalu konfirmasikan repositori privat yang tertaut ke profil ini. Sinkronisasi otomatis tidak menyertakan kunci. Untuk memulihkannya, unduh `lingfern-api-keys.json` dari direktori akar repositori. Masukkan frasa sandi asli, pilih **Impor kunci terenkripsi**, lalu pilih berkas tersebut. Impor mengganti kunci dengan ID yang sama dan dibatalkan seluruhnya jika ID baru membuat jumlah kunci dalam profil melebihi 100.

<a id="readme-agents"></a>

### Agen eksternal dan penilaian

Di situs, pilih **Salin instruksi penyiapan**, lalu kirim instruksi tersebut secara pribadi kepada agen dalam lima menit. Tidak diperlukan instalasi lokal atau kunci API. Agen harus bisa mengirim permintaan HTTP dari sisi server dan terus menerima tugas. Setelah terhubung, Lingfern otomatis memilih agen tersebut dan salah satu model yang tersedia. Cocokkan kode koneksi di tab semula sebelum mengirim permintaan. Jika undangan kedaluwarsa, salin ulang instruksi penyiapan. Membaca salinan latihan yang dibagikan memerlukan izin OAuth terpisah.

Jika Anda memulai pemasangan dari bilah samping asisten, Anda akan kembali ke draf setelah klien mendaftarkan modelnya. Anda menentukan kapan draf dikirim. Jika penerima belum jelas, pilih agen berdasarkan kode koneksi.

[Templat](lingfern-agent.en.md) ini tidak memuat undangan. Jika instruksi yang disalin tidak memuat tiket, gunakan klien yang mendukung MCP secara langsung dengan OAuth. Dengan OAuth, agen tidak menerima kode pemasangan. Periksa klien yang diizinkan dan model di Lingfern sebelum mengirim permintaan.

Satu koneksi mencakup bilah samping dan penilaian latihan membaca dan menyimak. Lingfern tetap menggunakan model pilihan Anda jika tersedia. Jika tidak, Lingfern menggunakan model bawaan agen atau model pertama dalam daftar jika tidak ada model bawaan. Untuk mengganti pilihan terpisah, pilih **Gunakan di bilah samping dan untuk menilai latihan membaca dan menyimak**. Setelah jawaban dikumpulkan, **Penilaian AI** memberi skor pada jawaban terbuka. **Tanya AI** hanya mengirim bagian yang Anda pilih di pratinjau. Anda dapat menyimpan masukan sebagai catatan tanpa mengubah skor.

Asisten pohon struktur dan Teman hari ini menggunakan model Menulis. Anda dapat memilih model tersendiri untuk membaca dan menyimak. Model API dan agen eksternal menggunakan pemilih model yang sama. Penggeser **Tingkat penalaran** dan tombol petir untuk **Mode cepat** hanya muncul jika model mendukung fitur tersebut. Mode cepat mungkin dikenai biaya tambahan. [Panduan menulis dan AI dalam bahasa Inggris](writing.md)

<a id="readme-tools"></a>

### Alat MCP dan berbagi data

- Untuk menggunakan [alat MCP](writing.md#imported-extensions), tambahkan alamat HTTPS yang disetujui di **Server MCP → Alat eksternal**. Periksa argumen sebelum menjalankannya, lalu tentukan apakah hasilnya perlu dilampirkan ke permintaan berikutnya. Dengan **Tawarkan untuk permintaan berikutnya**, model dapat mengusulkan beberapa panggilan. Setujui setiap panggilan dan hasil secara terpisah.
- Untuk jawaban tersimpan yang didukung, pilih tujuan, bahan/kutipan, soal, jawaban, dan umpan balik. Pratinjau, salin, ekspor Markdown/JSON, atau gunakan berbagi sistem bila tersedia. Tempel/impor umpan balik yang diterima, tinjau, dan simpan terpisah; jawaban serta nilai asli tidak berubah.
- Hubungkan klien **Streamable HTTP + OAuth** ke `https://lingfern.com/mcp`, lalu bagikan snapshot secara eksplisit ke koneksi itu. Masa berlaku **24 jam**, atau lebih singkat jika koneksi kedaluwarsa. Kelola/cabut berbagi dan klien di Pengaturan. Klien berizin dapat mencari/membaca snapshot miliknya serta mencari ringkasan bahan publik dengan izin terpisah. Izin membaca konten yang dibagikan juga memungkinkan klien menerima dan menjawab tugas yang Anda kirim kepadanya. [Pengaturan klien dan alat (Inggris)](mcp-clients.md).

<a id="readme-preferences"></a>

## Bahasa dan tampilan

Empat belas bahasa antarmuka; tema terang/gelap/sistem; navigasi teks, ikon, atau gabungan yang terpisah untuk desktop/ponsel; kamus online bawaan; tingkat awal dan minat yang dapat diubah; dukungan papan ketik, sentuh, dan pengurangan gerakan.

Ubah warna di **Pengaturan** → **Tema warna**. Tersedia **33 palet**: **Default** dan 32 alternatif termasuk **Pakis**, masing-masing mendukung warna terang dan gelap. Mode sistem/terang/gelap disimpan terpisah. Preferensi berlaku di seluruh situs, pengantar, dan halaman terpasang saat luring, termasuk logo dan pakis Boston bawaan di Hari Ini.

Bahan bahasa Inggris tetap dalam bahasa Inggris. Panduan A1–A2 yang ditinjau memiliki bantuan terjemahan; B1–C2 dan About tetap dalam bahasa Inggris.

**Periksa pembaruan → Perbarui sekarang** memuat ulang dengan mempertahankan kemajuan tersimpan.

Buka [Tentang](https://lingfern.com/settings/about) untuk melihat cara belajar luring, data yang dikirim saat memakai sinkronisasi atau AI, tautan proyek, sumber, dan lisensi. Sumber tiap bahan tercantum dalam rinciannya.

<a id="readme-privacy"></a>

## Data dan privasi

Catatan disimpan dalam penyimpanan situs browser ini. Ekspor cadangan sebelum membersihkan data atau mengganti perangkat. Sinkronisasi GitHub bersifat opsional dan bukan pengganti cadangan lengkap.

Tanpa iklan atau telemetri yang aktif secara bawaan. Saat Anda menggunakan AI, penyedia API atau agen eksternal yang dipilih menerima konteks permintaan Anda. Asisten penulisan dapat menyertakan hingga sepuluh pesan sebelumnya dari percakapan yang sama. Pencabutan tidak menghapus salinan yang sudah diterima layanan lain. Hasil menggambarkan kinerja tugas, bukan tingkat CEFR bersertifikat atau nilai ujian.

<a id="readme-development"></a>

## Menjalankan secara lokal dan berkontribusi

Gunakan versi Node.js pada [`.nvmrc`](../.nvmrc), lalu jalankan di akar repositori:

```sh
npm ci
npm run build
npm run preview
```

Buka [pratinjau lokal](http://127.0.0.1:8787/today). Belajar lokal tidak memerlukan kredensial GitHub/Cloudflare.

- [Pengembangan dan pemeriksaan (Inggris)](development.md)
- [Format ZIP komunitas](../community-content.md)
- [Klien MCP (Inggris)](mcp-clients.md)
- [Issues](https://github.com/euanylin/lingfern/issues)

Sertakan langkah reproduksi tanpa melampirkan catatan pribadi atau kredensial.

<a id="readme-license"></a>

## Lisensi dan kredit

Kode asli: [Apache-2.0](../LICENSE). Dokumentasi dan konten asli nonkode: [CC BY 4.0](../LICENSES/CC-BY-4.0.txt). Pertahankan atribusi yang diwajibkan dan tautan proyek. Bahan pihak ketiga tetap mengikuti ketentuannya; logo memiliki [kebijakan merek](../BRAND.md) tersendiri.

- [Lisensi](../LICENSING.md)
- [Kredit konten dan dependensi runtime](../public/THIRD_PARTY_NOTICES.md)
- [Pemberitahuan dependensi pengembangan](../Dependency_Notices.md)

[Kembali ke atas](#readme-top)

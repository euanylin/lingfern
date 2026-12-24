---
title: "Panduan ruang kerja Menulis"
description: "Temukan perintah penyuntingan, penyimpanan lokal, pemulihan versi, pertukaran berkas, pengaturan model, keterampilan menulis, dan alat eksternal."
---

[Menulis](https://lingfern.com/writing) menyimpan dokumen di profil browser yang aktif. Sistem rail dokumen mengelola naskah, folder, dan sampah. Dokumen baru, naskah Markdown, dan file Word yang didukung berbagi satu editor berhalaman. Membuka naskah yang sudah ada akan mempertahankan sumber aslinya. Sunting pertama yang disimpan menyimpan paket Word bersama teks Markdown. Jika file Word tidak dapat disunting secara aman, fitur Menulis mempertahankan sumber asli dan menawarkan pilihan pemulihan yang tersedia. Buka Assistant saat ingin mendapatkan umpan balik atau perubahan yang direkomendasikan. [Kemampuan kompatibilitas Word](../../../docs/writing-docx.md)

## Penyuntingan dan navigasi {#editing-and-navigation}

Pada layar yang sempit, gulir bar perintah Word dan bar format secara horizontal untuk mencapai kontrol di ujung lain. Kedua bar ini dapat bergerak secara independen dari dokumen.

Gunakan **Ctrl+A** atau **Command+A** di editor atau toolbar untuk memilih dokumen. Dalam field input, singkatan yang sama memilih nilai field. Dalam daftar dokumen, memilih dokumen yang terlihat. Untuk menyalin respons asisten, pilih teks di dalam respons tersebut. Kontrol, pengatur, dan pesan asisten kosong tetap berada di luar pemilihan teks.

- Gunakan gaya paragraf untuk judul dan navigasi dokumen untuk berpindah antar bagian. Gunakan Insert untuk menambahkan tabel, gambar, dan objek lainnya yang didukung.
- Gunakan panah font dan ukuran untuk menjelajahi tanpa fokus pada bidang teks. Klik bidang untuk mengetik. Ketika browser memberikan akses font lokal, daftar font menu menampilkan keluarga font yang terinstal dan melakukan pencarian berdasarkan nama lengkap dan nama PostScript. Tanpa akses, menu tetap menggunakan font dokumen dan mengusulkan keluarga font umum yang memiliki ukuran teks berbeda dari font default browser. Pemeriksaan lokal ini dapat melewatkan font, terutama ketika browser membatasi ukuran teks. Cari nama Inggris atau nama setempat seperti 宋体 dan 游明朝. Anda juga bisa mengetik nama fon dan menekan Enter. Hanya namanya yang disimpan. Jika fon itu tidak tersedia, perangkat menampilkan fon pengganti.
- Field ukuran menerima 1–1638 pt dalam langkah setengah-point, termasuk ukuran bernama dalam bahasa Mandarin. Toolbar Word juga menyediakan tombol untuk meningkatkan dan menurunkan ukuran.
- Gunakan tanda panah di sebelah Riwayat Versi untuk menyusun atau memperluas toolbar pengeditan. Fitur Menulis mengingat pilihan secara lokal. Geser ke luar pilihan yang terbuka untuk menutupnya. Geser ke dalam daftar untuk menjelajahi pilihan yang tersedia.
- Rapatkan atau renggangkan dua jari pada trackpad atau layar sentuh, atau tahan Ctrl atau Command sambil menggulir roda tetikus. Bilah bawah menyediakan pengaturan zoom bertahap dan opsi menyesuaikan tampilan. Ukuran huruf di dokumen tetap sama.
- Gunakan Ctrl atau Command dengan **S** untuk menyimpan perubahan yang belum disimpan secara lokal. Indikator penyimpanan hanya berubah setelah penyimpanan dilakukan. Bagian bawah menghitung kata dan kluster grafem dalam teks editor, menghilangkan baris paragraf, tanda baca, dan data gambar yang terkandung. Penghitungan kata menggunakan teks yang diterima oleh editor.
- Gunakan Ctrl atau Command dengan **F** untuk pencarian. Fitur Menulis meninggalkan **Control+Command+F** pada macOS dan **F11** tersedia untuk browser untuk mode penuh layar. Tekan Enter dan Shift+Enter di field pencarian untuk berpindah ke depan dan ke belakang. Tekan Enter di field pengganti menggantikan kesesuaian saat ini. Tekan Esc untuk menutup bilah pencarian. Anda dapat membedakan huruf besar dan kecil atau hanya mencari kata utuh.

## Penyimpanan dan pemulihan {#saving-and-recovery}

Perubahan disimpan di profil browser aktif setelah periode singkat. Tunggu hingga indikator penyimpanan muncul sebelum menutup tab. Gunakan Ctrl atau Command dengan **Z** untuk membatalkan perubahan, atau Shift dengan kombinasi yang sama untuk mengulang perubahan. Untuk konten yang disimpan sebelumnya, gunakan **Riwayat versi**. Sebuah checkpoint dapat mencakup beberapa perubahan.

Jika penyimpanan gagal, biarkan tab tetap terbuka. Lebihkan penyimpanan lokal dan coba lagi, atau gunakan **Simpan sebagai** di kontrol pemulihan untuk mengunduh dokumen yang sedang ditunggu. Jika tab lain mengubah profil, batalkan perubahan untuk memulihkan kerja yang belum disimpan. Ketika versi yang berbeda sudah ada di disk, bandingkan kedua dokumen sebelum menghapus perubahan. Membersihkan data situs menghapus dokumen lokal dan kunci perangkat.

Ketika memuat kembali tab yang sama dengan ukuran yang sama, Menulis dapat menampilkan salinan sementara dari kontrol yang tidak interaktif sementara membaca data lokal. Tampilan sementara ini menghilangkan judul dokumen dan isi dokumen, kata-kata pencarian, pesan obrolan, serta instruksi yang belum dikirim.

## Penyimpanan dan pertukaran berkas {#storage-and-exchange}

Buka file dari menu **Berkas** atau dropkan di workspace. Pilih **Simpan sebagai** untuk mengeksport dokumen aktif. Eksport membaca dokumen yang disimpan saat Anda mengonfirmasi, termasuk teks draft yang belum selesai di tab ini. Jika editor berbasis halaman tidak dapat menyimpan perubahan yang belum disimpan, gunakan kontrol pemulihan yang ditampilkan di editor.

Untuk judul yang panjang, Lingfern menyingkat nama unduhan yang disarankan dan menambahkan kode singkat. Judul dokumen di editor tetap sama.

| Format | Impor dan ekspor |
| --- | --- |
| Markdown dan teks biasa | Impor dan ekspor teks yang dapat diedit. Markdown mendukung format draft yang didukung. |
| HTML | Import membersihkan tanda baca. Ekspor membawa format yang didukung dan gambar yang terkunci. |
| JSON portabel | Mengsimpan satu dokumen dengan judul, folder, format Markdown, dan paket Word apapun. Buka dokumen portabel besar secara mandiri. |
| DOCX dan DOC | Buka DOCX secara langsung atau impor dokumen DOC dari Word 97–2003 sebagai salinan lokal DOCX. Simpan dokumen DOC asli sebagai referensi. Pilih DOCX untuk diedit lebih lanjut atau pilih DOC untuk versi Word yang lebih lama. [Kemampuan kompatibilitas Word](../../../docs/writing-docx.md) |
| OpenDocument (`.odt`) | Tukar judul dasar, header tabel, dan teks tebal, miring, garis bawah, serta garis lengkung. Periksa gaya halaman kompleks, revisi, dan tata letak tabel yang digabungkan di aplikasi penerima. |
| RTF | Impor mengextract teks Unicode, teks yang di-escape dalam kode halaman Windows umum, tanda baca tipografi, dan gambar terintegrasi yang didukung. Ekspor membawa format dasar. |
| PDF | Saat Anda mengimpor PDF atau melampirkannya ke asisten, Lingfern membaca lapisan teks halaman demi halaman. Tidak ada batas tetap untuk ukuran berkas, jumlah halaman, atau total teks yang diekstrak. Jalankan OCR terlebih dahulu pada halaman hasil pemindaian. **Cetak atau simpan sebagai PDF** membuka dialog cetak peramban. |
| ZIP | Impor arsip Markdown, teks, dan HTML. Sistem rail dokumen mengeksport draft terbaru dalam format Markdown. |

PDF berukuran besar memerlukan memori dan ruang penyimpanan lokal yang cukup. Jika teks melebihi batas ukuran permintaan atau kapasitas konteks model, buka PDF di editor dan pilih bagian yang ingin Anda kirim.

Simpan masukan teks sebagai UTF-8 atau UTF-16 dengan tanda urutan byte untuk UTF-16. Urutan byte yang tidak valid menghentikan proses impor. Konversi encoding lain sebelum mengimpor.

Impor ZIP Menulis secara terpisah jika mengandung lebih dari 50 dokumen. ZIP Menulis mendukung hingga 5,000 file, 24 MB yang dikompresi dan 32 MB yang diperluas.

| Untuk menjaga | Pilih | Apa yang terjadi saat restore |
| --- | --- | --- |
| Rancangan terkini dalam format Markdown | Ekspor ZIP dokumen rail | Mengimpor teks tanpa sampah, sejarah atau paket Word. |
| Menghasilkan dokumen, sampah, versi yang disimpan, dan ekstensi portabel | Menulis backup JSON | Membuat salinan di profil aktif dan menonaktifkan ekstensi yang dipulihkan. |
| Menghasilkan dokumen, sampah, dan versi yang disimpan bersama catatan pembelajaran | [Profile ZIP](../../../README.md#readme-backup) | Membuat profil baru. Ekstensi, percakapan, dan kunci API tetap terpisah. |

Simpan file-file ini secara pribadi. Kedua format backup dapat mencakup paket Word asli dan yang telah diedit. Mereka mendukung hingga 5,000 dokumen dan 20,000 versi yang disimpan. Penyimpanan JSON dibatasi hingga 64,000,000 byte. ZIP profil memungkinkan 32 MiB kompresi dan 64 MiB ekspansi. Simpan ekspor terpisah untuk dokumen besar.

Sebelum mengganti perangkat, simpan draft dan periksa statusnya. Gunakan ZIP profil untuk memindahkan catatan belajar bersama dokumen Anda, atau JSON Menulis untuk menambahkan salinan ke profil yang sudah ada. Pada perangkat baru, buka dokumen dan periksa **Riwayat versi** sebelum membersihkan browser asli. Untuk memulihkan percakapan yang berhak, gunakan profil akun yang ter sinkronisasi. Menyalin profil tamu secara lokal ke akun GitHub untuk pertama kalinya juga dapat menyimpan percakapan Menulis dan pohon percakapan berbasis nama pada perangkat tersebut. Salinan antar-akun tidak termasuk.

Untuk konversi melalui baris perintah atau ekspor DOC melalui browser dengan LibreOffice, gunakan [adapter macOS lokal](../../../docs/development.md#local-word-conversion).

## Sinkronisasi dengan GitHub {#github-sync}

Dalam [Pengaturan](https://lingfern.com/settings), ikat profil saat ini ke repositori pribadinya dan aktifkan sinkronisasi. Simpanan, impor, dan pemulihan JSON berbasis menulis yang layak kemudian masuk ke antrian unggahan, termasuk perubahan terhadap judul, folder, Markdown, gambar yang disisipkan, paket Word yang tersedia, serta status sampah. Mengaktifkan sinkronisasi tidak mengunggah seluruh workspace yang ada atau riwayat versi lokalnya.

Setiap revisi yang di-serialisasi, termasuk ID orang tua dan paket kata yang dienkripsi, harus memenuhi 220,000 byte UTF-8. Bagian yang lebih besar tetap berada di lokasi lokal. Gunakan ekspor dokumen atau backup untuk mentransfernya. Memindahkan dokumen besar ke tempat sampah dapat menyinkronkan penghapusan tanpa mengunggah isi dokumen tersebut. Pindah ke tempat sampah atau menghapus tidak menghapus versi sebelumnya dari sejarah Git.

Jika penyimpanan lokal berhasil tetapi pengiriman gagal, pilih **Coba lagi** di samping peringatan pada Menulis. Setelah revisi dikirim, gunakan kontrol sinkronisasi di Pengaturan untuk memeriksa transfer atau mencoba koneksi yang gagal. Pastikan unduhan lengkap sebelum membersihkan data lokal.

Simpan otomatis lokal independen dari upload. Sincronisasi otomatis menggabungkan perubahan cepat ke titik periksa; sincronisasi manual dapat mengirimkan revisi yang menunggu lebih cepat. Ketika repositori mencapai kapasitas yang ditetapkan, dokumen, karya seni, jawaban asli, dan percakapan yang belum dikirim akan tetap tersimpan di perangkat ini. Ringkasan pembelajaran tetap dapat disinkronkan jika ruang tersedia. Lakukan backup data sebelum mengubah repositori. Aplikasi tidak akan menulis ulang atau memangkas sejarah Git yang sudah dipublikasikan.

Di bawah **Konflik sinkronisasi dokumen**, lihat pratinjau untuk menyalin, menyimpan dokumen terpisah, atau memilih versi yang ingin dipertahankan. Versi lainnya tetap ada dalam sejarah lokal dokumen. Menulis JSON dan backup profil lengkap mencakup badan yang belum terpecah secara terpisah sebagai dokumen pemulihan tanpa memulihkan akses akun atau pengikatan sinkronisasi.

## AI dan ekstensi {#ai-and-extensions}

Untuk penugasan model, buka [Pengaturan → Asisten AI](https://lingfern.com/settings/assistant). Pilihan Menulis juga mengatur asisten dalam struktur pohon dan pembuatan teman. Penugasan membaca atau mendengarkan secara terpisah memiliki prioritas untuk keterampilan tersebut. Untuk memeriksa model mana yang akan menerima permintaan, buka picker di workspace yang relevan.

"Mengapa ini terdengar formal?" meminta penjelasan. "Ubah paragraf ini agar terdengar lebih alami" meminta perbaikan. "Berikan dua alternatif" mempertahankan draft sementara sambil membandingkan keduanya. Anda bisa mengikuti dengan "Gunakan yang kedua" atau menolak saran tersebut. Sertakan permintaan contoh atau penjelasan ketika ingin penjelasan yang lebih lengkap.

Suntingan yang jelas dan bisa dibalik dapat langsung dimasukkan ke dokumen terbuka setelah divalidasi. Ajukan tinjauan atau saran hanya jika ingin memeriksa pilihan terlebih dahulu. Perubahan yang diusulkan mencakup perbedaan (diff). Pilih salah satu dari pilihan yang tersedia, atau terima batch yang kompatibel. Dengan tidak ada dokumen yang terbuka, Anda dapat meminta dokumen baru. Hasilnya tergantung pada cara model yang dipilih memahami permintaan, sehingga periksa editor setelah setiap perubahan.

Pada halaman kosong, Anda dapat meminta draft dan penyesuaian formatnya secara bersamaan. Misalnya, minta sebuah cerita pendek dalam 9 pt Times New Roman dengan penekanan pada frasa-frasa yang dipilih. Jika asisten menciptakan file terpisah, aplikasi Menulis membukanya dan mencatat pertukaran generasi di sana. Konversi percakapan sebelumnya tetap berada di dokumen aslinya. **Diterapkan** muncul setelah editor membuka revisi yang disimpan. **Urungkan** memulihkan versi sebelumnya atau memindahkan file yang baru dibuat ke tempat sampah.

Gunakan **Obrolan baru** di header Assistant untuk memulai percakapan yang baru. **Riwayat obrolan** daftar pertukaran yang telah selesai untuk dokumen terbuka di profil browser ini. Pilih percakapan untuk melanjutkannya setelah memperbarui halaman. Percakapan yang dibuat tanpa dokumen terbuka memiliki sejarah yang terpisah. **Pengaturan asisten → Hapus percakapan** akan menghapus percakapan yang sedang berlangsung. Dengan menghapus dokumen tersebut secara permanen, maka percakapan-percakapan yang terkait dengan dokumen tersebut juga akan dihapus.

Chat AI yang disimpan sinkron dengan catatan pembelajaran saat sinkron otomatis diaktifkan. Ini mencakup chat Writing yang lebih awal dan baru, termasuk yang tanpa dokumen, percakapan berbentuk pohon yang dinamai, serta chat pendamping yang disimpan bersama desain. Jika sebuah percakapan termasuk dokumen tanpa versi yang disinkronkan, versi perubahan dokumen yang pertama kali layak juga diunggah. Buka dokumen yang sama, bernama snapshot atau design untuk melihat percakapannya.

Sebuah thread tetap lokal jika membutuhkan lebih dari 6,000 fragmen pesan (hingga 32,000 unit kode UTF-16 per fragmen), atau jika dokumen atau snapshot pohon yang pertama kali terhubung tidak dapat dimasukkan ke dalam sinkronisasi. Pengaturan menampilkan peringatan dalam kasus-kasus ini. Pesan panjang ditransmisikan dalam bagian-bagian, dan versi perbaikan terakhir yang lengkap tetap terlihat hingga semua bagian baru tiba.

Hanya pesan yang selesai dan ringkasan perubahan yang terlihat yang dikirim. Teks yang belum dikirim, lampiran, kredensial, status pengembalian, dan perintah perbaikan yang masih ditunggu tetap tidak disinkronkan dalam percakapan. Periksa isi teks pesan untuk bahan sensitif sebelum disinkronkan. Pilih percakapan yang sudah disimpan secara sengaja sebelum mengirimkan respons lanjutan ke penyedia lain.

Menonaktifkan sinkronisasi otomatis menghentikan transfer pada perangkat ini. Salinan yang sebelumnya diterima tetap dapat dibaca. Membersihkan percakapan atau menghapus secara permanen dokumennya akan mengirimkan tanda penghapusan saat sinkronisasi otomatis diaktifkan. Sejarah Git mungkin menyimpan teks sebelumnya. Baik profil ZIP maupun file backup berbentuk JSON tidak mencakup informasi mengenai chat-chat yang terjadi.

Untuk model API, Worker memverifikasi permintaan dengan penyedia yang dipilih. Kredensial dimasukkan ke dalam header permintaan. Untuk agen eksternal, klien yang dipilih menangani tugas tersebut menggunakan akun sendiri. Dalam kedua kasus ini, model menerima dokumen aktif atau bagian yang dipilih, instruksi Anda, instruksi keterampilan yang relevan, lampiran, serta hasil alat yang telah Anda lampirkan. Asisten dapat mencakup penyesuaian format pilihan saat ini, posisi kursor pada bagian tubuh ketika editor dapat memetakan posisinya, alternatif yang masih ditunggu, atau ringkasan perubahan terakhir yang berlaku. Asisten mengirim hingga sepuluh pesan sebelumnya dari percakapan ini, terbatas pada 16,000 unit kode UTF-16 per pesan. Pengulangan menggunakan cakupan instruksi dan teks sebelumnya. Lampiran dan hasil alat dibatasi pada permintaan yang mencakupnya. Dokumen besar menggunakan pengantar dan penutup. Model dapat meminta satu ekstrak tambahan dalam teks yang diizinkan. Model harus mengutip sebuah bagian unik dari pengantar yang disediakan untuk memperbaiki dokumen. Pilih bagian yang relevan secara mandiri untuk tinjauan rinci terhadap suatu bagian tertentu.

Menulis dan asisten pohon dapat memuat sejumlah kecil keterampilan tambahan yang telah diinstal secara dinamis. Pemberi layanan yang menerima alat bawaan menerima definisi aksi yang terstruktur. Jika pemberi layanan menolak dukungan alat, Worker dapat mencoba kembali dengan model yang sama dan respons teks yang terstruktur. Kedua rute menggunakan periksa lokal yang sama. Argumen yang tidak valid dapat memicu satu permintaan perbaikan. Pembaruan ini dapat dihitung sebagai penggunaan penyedia. Gagal jaringan, pembatalan, atau kesalahan izin menghentikan operasi. Teks, lampiran, keterampilan, dan hasil alat yang diimpor tidak dapat memberikan akses ke file lain atau menjalankan alat eksternal.

Untuk mengedit sebuah file, buka file tersebut di Menulis. File yang terlampir dalam percakapan adalah referensi hanya baca. Misalnya, lampirkan sebuah spreadsheet untuk memeriksa gambar dalam naskah Anda. Asisten mengekstrak teks dari file office yang didukung dan PDF dengan lapisan teks. Untuk permintaan formatasi, dapat juga mencakup deskripsi ringkas dari gaya paragraf, jarak, dan format teks file Word yang terlampir. Sistem membaca ekspor Menulis dengan paket Word yang terintegrasi sebagai Markdown saat ini. Gambar yang tercantum dalam draft tetap berada di lokasi lokal. Lampirkan gambar secara terpisah jika Anda ingin model melihatnya.

Pilih sebuah bagian teks sebelum mengirimkannya untuk membatasi perubahan hanya pada bagian tersebut. Kosongkan pilihan di komposer untuk kembali ke seluruh dokumen. Rancangan format tetap terikat pada pilihan yang telah dikirim, bahkan jika Anda memindahkan kursor. Perubahan karakter berlaku hanya pada teks yang dipilih. Pengaturan paragraf seperti jarak baris memengaruhi paragraf yang terkait.

Perluas **Diterapkan** untuk memeriksa perubahan terbaru. Asisten menampilkan paragraf yang terpengaruh dan nilai format untuk perubahan tata letak, atau teks asli dan teks yang direvisi untuk perubahan kata. **Urungkan** tersedia selama revisi tersebut masih aktif. Jika permintaan gagal, **Edit permintaan** kembali ke komposer. **Coba lagi** mengirimkan permintaan lagi.

Menulis dapat mengirim struktur paragraf Word, posisi tabel, serta penyesuaian format teks individual dalam cakupan tersebut. Anda dapat meminta Asisten untuk menengahkan judul dan mengatur isi menjadi 1.5 baris jarak, sambil mempertahankan penekanan yang ada. Dengan dokumen lengkap terbuka, satu bagian juga mendukung ukuran kertas, orientasi, dan margin. Ketika model mengulang format saat ini atau mengembalikan teks asli untuk permintaan tata letak, Writing dapat meminta sekali untuk proposal perbaikan.

Untuk bekerja dengan teks di bagian header, footer, footnote, endnote, atau komentar, hilangkan pilihan dan beri nama bagian tersebut dalam permintaan Anda. Dengan demikian, bagian teks yang dirujuk dapat dimasukkan ke dalam detail tata letak. Hal ini juga menghilangkan metadata penulis dan paket Word murni dari detail tersebut. Untuk dokumen panjang, Asisten mungkin melihat ringkasan dan penataan format untuk paragraf utuh dalam ekskripsi. Angka-angka tersebut sesuai dengan dokumen asli. Penggantian ganda dalam satu paragraf harus menggunakan span yang berbeda dan tidak saling tumpang tindih dari versi asli. Jika perubahan tidak dapat ditemukan secara unik, Menulis menolak batch tersebut. Pilih bagian teks yang lebih pendek atau sertakan lebih banyak teks sekitarnya, lalu coba lagi.

Menulis memeriksa revisi dokumen sebelum menerapkan perubahan. Jika teks berubah saat permintaan sedang berjalan, kirimkan permintaan baru terhadap draft yang diperbarui. **Urungkan** memulihkan keadaan sebelum perubahan terakhir dari asisten, jika revisi yang disimpan masih saat ini. Membuka percakapan yang disimpan akan mengembalikan teksnya. Ini tidak memutar kembali perintah. Mengganti kunci aktif atau beralih ke kredensial lain akan membatalkan permintaan yang sedang berjalan dan memulai percakapan baru. Periksa kembali materi yang belum dikirim sebelum mengirimkannya ke penerima lain.

### Memilih sumber model {#choose-a-model-source}

Di **[Pengaturan → Asisten AI](https://lingfern.com/settings/assistant)**, pilih model API atau [hubungkan agen eksternal](#use-an-external-agent-over-mcp). Kedua opsi bekerja di Menulis, struktur pohon, Hari Ini dan penilaian latihan.

Untuk OpenAI dan layanan yang kompatibel, pilih Chat Completions atau Responses di menu **API** sesuai petunjuk penyedia. Pilihan ini berlaku untuk semua model yang memakai kunci tersebut. Buat entri terpisah untuk setiap protokol jika ingin menggunakan keduanya. Pilihan bawaannya adalah Chat Completions.

| Layanan | Koneksi |
|---|---|
| OpenAI | Autentikasi dengan Bearer. Respons menggunakan `store: false`. Kebijakan data penyedia tetap berlaku. |
| Anthropic | Pesan dengan `x-api-key`. Batas output berasal dari metadata model saat tersedia. |
| Google | Gemini GenerateContent dengan `x-goog-api-key`. Pilih model yang mendukung generasi. |
| Kustom | Masukkan prafiks HTTPS publik, misalnya `https://gateway.example/v1`. Lingfern menambahkan `/models`, `/chat/completions`, atau `/responses`. Hilangkan suffix, kredensial, query, dan fragment. Pilih Bearer, `api-key`, atau `x-api-key` untuk both penemuan dan generasi. Header yang sembarang dan kunci berbasis URL tidak didukung. |

Untuk [DeepSeek](https://api-docs.deepseek.com/), pilih **Kustom (kompatibel OpenAI)**, masukkan `https://api.deepseek.com`, gunakan Bearer dengan Chat Completions dan pilih model dari katalog yang dikembalikan. ID manual dan layanan yang hanya mengembalikan nama tidak memiliki tingkat penalaran yang ditebak atau mode Fast.

Buka kunci yang disimpan untuk memeriksa daftar modelnya di latar belakang. Membuka kembali kunci yang sama akan mempertahankan daftar sebelumnya saat pemeriksaan. **Ambil model yang tersedia** meminta daftar baru hingga 200 ID model. Katalog Anthropic dan Google dapat mencakup hingga 20 halaman. Pilih model atau masukkan ID model secara manual jika layanan melewatikannya. Profil menyimpan hingga 24 model API. Pilih default dan override opsional untuk Menulis, Membaca, dan Mendengarkan. Periksa tujuan sebelum mengonfirmasi penggunaan kunci di URL yang berbeda.

Perluas **Uji pembuatan teks** di bawah **Model per fitur** atau dalam pengaturan model asisten. Pilih model API yang disimpan atau model eksternal yang aktif, lalu pilih uji. Setiap eksekusi dapat mengonsumsi kuota. Pengujian ini menggunakan input sintetik tanpa dokumen, lampiran, atau riwayat percakapan.

- **Balasan teks** memeriksa string acak melalui rute Menulis.
- **Argumen alat saja** memeriksa satu panggilan yang diusulkan dengan argumen yang tepat. Uji ini mendukung panggilan native dan rencana JSON. Tidak menghubungi server alat.
- **Uji penilaian tanpa menyimpan** mengirimkan pertanyaan bacaan yang telah dijawab ke rute penilaian. Ini memverifikasi ID item, dua kriteria, dan memberikan skor penuh. Tidak mengubah catatan latihan.

Sebuah perizinan hanya berlaku untuk tes yang dipilih. Dukungan gambar, akses ke server MCP tertentu, dan kualitas model pada tugas lain masih tergantung pada penyedia dan konfigurasi.

### Menggunakan agen eksternal melalui MCP {#use-an-external-agent-over-mcp}

Gunakan [website pairing](../../../docs/mcp-clients.md#pair-from-the-website) untuk mendapatkan respons dari agen. Untuk memungkinkan klien mengambil kembali respons latihan yang disimpan nanti, [bagikan snapshot](../../../docs/mcp-clients.md#connect-and-share) dengan klien tersebut. Untuk menjalankan alat jarak jauh yang disetujui dari editor, gunakan [Alat eksternal](#imported-extensions). Koneksi-koneksi ini memiliki izin yang terpisah.

1. Di sidebar, buka **Pengaturan asisten → Server MCP**. **Agen eksternal** dan **Alat eksternal** muncul bersama. Gunakan **Kembali** atau **Esc** untuk kembali ke naskah yang belum dikirim. Anda juga bisa membuka **Pengaturan → Asisten AI → Server MCP → Agen eksternal**. Pilih **Salin instruksi penyiapan** dan kirimkannya secara pribadi kepada agen Anda dalam waktu lima menit. Pertahankan tab ini terbuka selama sesi komunikasi dengan agen berlangsung. Instruksi penggunaan [setup](../../../docs/lingfern-agent.en.md) menyediakan alur HTTP yang dapat digunakan untuk berkomunikasi dengan agen yang terhubung ke sistem ini. Anda tidak perlu menginstal Lingfern atau memasukkan kata sandi API.
2. Setelah terhubung, Lingfern otomatis memilih agen tersebut dan model yang tersedia. Cocokkan kode koneksi di tab semula sebelum mengirim permintaan. Anda dapat mengganti agen atau model di bilah samping. Setiap agent harus dapat mengirimkan permintaan HTTP, mendaftarkan model aktualnya, dan menunggu [tugas situs web](../../../docs/mcp-clients.md#answer-website-tasks). Sebuah agen yang hanya memiliki konektor MCP native dapat menggunakan [OAuth](../../../docs/mcp-clients.md#use-a-native-mcp-connector). Jika Anda memulai pemasangan dari bilah samping asisten, Anda akan kembali ke draf setelah klien mendaftarkan modelnya. Anda menentukan kapan draf dikirim. Jika penerima belum jelas, pilih agen berdasarkan kode koneksi.
3. Tanyakan sesuatu atau minta perubahan. Misalnya, "Jelaskan kalimat ini" mempertahankan draft. "Ubah kalimat yang dipilih ke bentuk lampau" meminta perubahan pada scope tertentu. Klien yang dipilih menerima konteks dan lampiran untuk permintaan ini. Lingfern menunjukkan saat klien mengklaim tugas, lalu menunggu teks akhir atau tindakan. Pemeriksaan lokal, konfirmasi alat, dan kontrol undo berlaku. Pemikiran pribadi tetap berada di tangan klien.
4. **Putuskan** mengakhiri pasangan sekali pakai. Untuk memasangkan kembali, pilih **Hubungkan** dan salin prompt baru. Pasangan berlaku hingga satu jam dan setiap pekerjaan hingga lima menit. Untuk koneksi OAuth native, **Putuskan** menghentikan penemuan di tab ini. Batalkan akses di **Pembagian dan izin klien** pada halaman utama **Pengaturan**.

### Pilihan model {#model-choices}

Satu pasangan mencakup sidebar dan penilaian untuk Reading dan Listening. Lingfern tetap menggunakan model pilihan Anda jika tersedia. Jika tidak, Lingfern menggunakan model bawaan agen atau model pertama dalam daftar jika tidak ada model bawaan. Untuk menggantikan pilihan terpisah, pilih **Gunakan di bilah samping dan untuk menilai latihan membaca dan menyimak**. Pilihan ini menetapkan default global dan menghapus override untuk Menulis, Reading, dan Listening. Ini mempertahankan kredensial API dan model yang disimpan. Agent harus tetap tersedia di tab yang sama.

Dalam hal penulisan, [assistant pohon](../../../docs/structure-tree.md) dan [Teman hari ini](../../../docs/growth.md) menggunakan model penulisan yang sama, serta melakukan proses penalaran yang sama dalam profil browser saat ini. Setiap perubahan yang terjadi pada salah satu dari ketiganya akan berdampak pada ketiganya. Masing-masing memiliki konversasi tersendiri.

Model API dan agen eksternal menggunakan picker yang sama. Pilih nama model untuk beralih antar model. Slider **Tingkat penalaran** memiliki satu titik per tingkat yang dilaporkan untuk model yang dipilih. Geser slider atau gunakan tombol panah. Jika tidak ada default yang dilaporkan, tidak ada titik yang dipilih hingga Anda memilih satu. Tombol reset menghapus override. Model yang tidak melaporkan tingkat memiliki slider. Melepaskan slider menyimpan tingkat terdekat. Tingkat muncul di sebelah nama model ketika ada ruang. Lingfern menggunakan default hingga Anda memilih tingkat. Lingfern memeriksa pilihan kembali saat model, kredensial, atau katalog berubah. Lingfern tidak pernah mengirimkan level model yang dipilih jika model tersebut tidak lagi menyediakannya. Buka **Pengaturan asisten → Model** untuk memperbarui katalog untuk kunci API yang sudah ada. Discovery tidak mengirimkan prompt uji.

Tombol kilat untuk **Mode cepat** hanya muncul ketika model yang dipilih melaporkan dukungan. Jika kedua kontrol tidak tersedia, pilihan membuka daftar model secara langsung. Mode cepat dimulai dalam keadaan mati. Mengganti penerima atau membuka halaman kembali akan meresetnya. Mengaktifkannya dapat menggunakan kuota tambahan atau menimbulkan biaya tambahan. Sebuah layanan dapat membatasi kecepatan berdasarkan akun. Model tanpa kemampuan akan menggunakan kecepatan default.

Kunci API dienkripsi di browser ini. Sincronisasi otomatis, ZIP profil, dan backup menulis menghilangkan kunci tersebut. Di [Pengaturan → Asisten AI](https://lingfern.com/settings/assistant) atau pengaturan model di sidebar, buka **Cadangan kunci terenkripsi** dan masukkan frasa sandi yang kuat dan unik. Simpan secara terpisah. Lingfern tidak dapat mengembalikannya.

- **Ekspor kunci terenkripsi** unduhan `lingfern-api-keys.json` di perangkat ini.
- **Cadangkan ke GitHub** menunjukkan repositori pribadi yang terhubung dengan profil saat ini. Periksa tujuan dan konfirmasi. Lingfern hanya mengunggah file yang dienkripsi dan memverifikasi isi yang disimpan. Ini memperbarui file yang sama di akar repositori. Versi sebelumnya mungkin tetap ada dalam sejarah Git. Setiap backup membutuhkan konfirmasi terpisah.
- Untuk mengembalikan backup dari GitHub, unduh file JSON dari repositori. Masukkan passphrase asli dan pilih **Impor kunci terenkripsi**. Ekspor lokal bekerja dengan cara yang sama. Impor menggabungkan kunci ke profil aktif dan menggantikan entri dengan ID yang sesuai. Impor yang gagal akan mempertahankan kunci sebelumnya.

Untuk mematikan provider, pilih **Edit kunci**, kosongkan **Aktifkan** dan simpan. Ini akan menghentikan permintaan yang sedang berjalan di tab terbuka pada perangkat ini, menyembunyikan kunci dari penemuan dan pengujian, serta mempertahankan model yang diatur. Untuk mengaktifkan kembali kunci, gunakan kembali. Data yang sudah dikirim tidak dapat diambil kembali. Ekspor kunci terenkripsi mempertahankan status dinonaktifkan.

Jika kunci hilang atau tidak dapat dibaca, restore salinan enkripsi sebagai pengganti atau tambahkan kunci dan pilih model kembali. Kunci yang berfungsi tetap tersedia. Anda dapat mereset fitur ke **Gunakan model bawaan** bahkan jika kunci yang diatur hilang.

### Umpan balik membaca dan menyimak {#reading-and-listening-feedback}

Setelah mengirimkan sesi latihan, buka **Penilaian AI** untuk menilai respons yang masih terbuka atau pilih **Nilai jawaban ini** di samping sebuah jawaban. Ini memerlukan koneksi jaringan dan model yang telah dikonfigurasi. Pemasok API atau agen eksternal yang dipilih menerima jawaban yang dikirim, teks sumber atau transkrip yang relevan, pertanyaan, kriteria penilaian, jawaban referensi, dan penjelasan. Hasilnya menampilkan skor dan alasan singkat untuk setiap kriteria. Model dapat menandai ketidakcukupan bukti. Lingfern memeriksa ID pertanyaan, jumlah kriteria, dan skor yang diizinkan sebelum menyimpan batch. Argumen alat native yang tidak valid dapat memicu satu percobaan ulang. Batch yang tidak valid tetap mempertahankan umpan balik yang disimpan. Anda dapat mencoba ulang satu pertanyaan atau membatalkan permintaan. Umpan balik yang disimpan tetap ada di sejarah lokal dan ZIP profil. Umpan balik dan penilaian diri berbasis built-in tetap tersedia secara offline. Mode ujian menghilangkan penilaian berbasis AI.

Untuk komentar terhadap satu pertanyaan, perluas **Tanya AI**, pilih permintaan, periksa bagian-bagian yang telah ditandai, dan pilih **Kirim pratinjau dan ajukan pertanyaan**. Nama tombol menunjukkan penerima. Permintaan ini mencakup teks yang dipilih dan kredit sumber yang diperlukan, tanpa bagian lain dari pelajaran atau percakapan sebelumnya. Untuk melepas bukti yang disebutkan, hilangkan pilihan pada bagian umpan balik juga. Anda dapat membatalkan, menghapus balasan atau menyimpannya sebagai catatan. Tindakan ini tidak memberi skor pada jawaban. Fitur salin, unduh, dan impor umpan balik secara manual tetap tersedia tanpa model.

### Memilih keterampilan di kolom pesan {#choosing-skills-in-the-composer}

Pilih **+** antara kontrol lampiran dan model untuk menjelajahi paket dan keterampilan secara individual tanpa mengubah draft Anda. Ketik `/` di awal pesan atau setelah spasi untuk menemukan keterampilan atau aturan yang diaktifkan. Ketik `@` untuk memilih paket. Nama dan instruksi bawaan berbahasa Inggris. Anda juga dapat mencari menggunakan judul lokal jika tersedia. Klik hasilnya atau gunakan panah dan **Enter** atau **Tab**. **Escape** menutup menu dan mempertahankan teks yang telah ditulis. Pemilihan hasil mempertahankan pesan di sekitarnya dan menunggu Anda untuk mengirimkannya.

Dengan dokumen, teks yang dipilih, lampiran, atau hasil alat, pilih keterampilan dan tekan **Kirim** tanpa mengetik permintaan. Respons akan sesuai dengan bahasa antarmuka Anda. Sebagai contoh, **Audit Kutipan** memeriksa bukti yang tersedia di chat. **Revisi teks** dan **Pengeditan Bahasa Akademik** dapat memperbaiki teks saat ini ketika dikirim secara terpisah tanpa lampiran atau hasil alat. Permintaan hanya untuk keterampilan lain tetap berada di chat. Aturan sendiri membutuhkan permintaan. Pemilihan akan dihapus setelah permintaan keterampilan saja berhasil.

Gunakan `@writing` untuk paket penulisan bahasa Inggris atau `@apling` untuk paket penelitian. Ketika satu paket utuh dipilih, Asisten mulai dengan panduan yang relevan dan dapat meminta keterampilan yang terinstal secara eksplisit. Setiap pilihan muncul sebagai label yang dapat dihapus di atas pesan. Dengan permintaan yang diinputkan, pilihan tetap aktif untuk pengiriman lanjutan. Kosongkan untuk kembali ke pencocokan otomatis. Pesan saat ini, termasuk instruksi dan konteks, harus sesuai dengan 100,000 unit kode UTF-16. Pesan percakapan yang dikirim dalam satu permintaan harus sesuai dengan 160,000.

### Keterampilan menulis dalam bahasa Inggris {#english-writing-skills}

Enam keterampilan bawaan bekerja bersama dengan model yang dipilih di komposer. Deskripsikan tugas secara langsung. Komposer dapat mengusulkan keterampilan atau menampilkan jumlah untuk beberapa kemungkinan cocok. Usulan memberikan petunjuk, sementara permintaan dan cakupan saat ini menentukan tindakan yang diizinkan. Memilih secara manual keterampilan hanya untuk umpan balik mempertahankan tugas tersebut dalam chat.

| Kemampuan | Apa yang harus ditanyakan |
| --- | --- |
| Pemeriksaan kembali | Temukan kesalahan dalam tata bahasa, ejaan, tanda baca, kolokasi, sintaks, dan ketepatan makna. Tanyakan mengapa perbaikannya benar. |
| Saran menulis | Mohon permintaan perbaikan khusus terhadap struktur, kohesi, bukti, gaya bahasa, atau kealaman. |
| Pembaruan teks | Minta diperbaiki, direfres, diperluas, atau diperpendek, atau diubah nada, sambil mempertahankan maknanya dan nada Anda. |
| Panduan menulis | Minta pertanyaan brainstorming, struktur, tujuan paragraf atau bantuan dalam mengembangkan argumen. |
| Penilaian Menulis | Minta umpan balik berbasis contoh menggunakan [deskripsi produksi tertulis CEFR](https://www.coe.int/en/web/common-european-framework-reference-languages/cefr-descriptors). Umpan balik ini mempertimbangkan akurasi, variasi, kohesi, dan efektivitas komunikatif. Estimasi tingkat apa pun hanya berlaku untuk contoh tersebut. |
| Umpan balik pembelajaran | Minta pola yang berulang, penjelasan singkat, perbaikan contoh, dan latihan yang ditargetkan. |

Pilih teks di editor agar umpan balik atau perubahan fokus pada bagian ekstrak. Komposer menampilkan jumlah baris sumber yang dipilih dan mengirimkan hanya bagian ekstrak tersebut sebagai teks dokumen. Jika tidak ada pilihan, Asisten menggunakan dokumen saat ini jika ada. Umpan balik membedakan kesalahan bahasa dari pilihan gaya yang opsional dan berfokus pada hal-hal yang bisa Anda coba sendiri.

Regenerate menggunakan dokumen dan pilihan sebelumnya. Jika Anda beralih dokumen atau mengubah teksnya, kirim permintaan baru.

Anda dapat meminta Asisten untuk mengisi halaman Word yang kosong, menambahkan judul, atau membagi dan menggabungkan paragraf biasa. Pratinjau proposal menampilkan heading, penekanan, daftar, tautan, kode, dan tabel dalam format Markdown. Ketika dokumen asli kosong, teks baru menggunakan lebar penuh dari pratinjau. Buka proposal sebelumnya dalam percakapan untuk membacanya kembali.

Sebelum disimpan ke file Word yang sudah ada, fitur Menulis memeriksa teks yang telah direvisi dan membuka kembali paketnya di editor sementara. Jika tidak mampu mengawetkan dokumen, dokumen asli tetap tidak berubah. Untuk proposal teks, **Unduh Markdown** menyimpan dokumen yang diusulkan secara terpisah. Unduhan ini mencakup teks sekitar untuk perubahan pilihan. Ini mengabaikan data tata letak dan review Word. Lihat [Kemampuan Word](../../../docs/writing-docx.md).

### Keterampilan riset linguistik terapan {#applied-linguistics-research-skills}

Untuk pengumuman tinjauan kutipan yang fokus, ketik `/citation-auditor` lalu konfirmasi pilihan Anda. Anda juga dapat menggambarkan tugas secara langsung, misalnya "Periksa apakah kutipan-kutipan ini mendukung klaim-klaim tersebut" atau "Buat respons point-by-point menggunakan komentar reviewer ini." Permintaan penelitian menggunakan keterampilan penelitian secara default. Komposer menampilkan keterampilan yang dipilih untuk pesan tersebut.

Paket ini mencakup router tugas `apling` dan dua belas keterampilan khusus untuk pertanyaan penelitian, sintesis literatur, perencanaan artikel, penulisan bagian, editing struktur, editing bahasa akademik, audit kutipan, evaluasi metode, evaluasi manuskrip, pemeriksaan pengiriman, respons pemeriksa, dan adaptasi jurnal. Pilih `apling` ketika satu permintaan mencakup beberapa tugas. Pilih bagian teks yang ingin Anda telaah dan lampirkan sumber yang relevan, hasil, komentar peninjau, atau persyaratan jurnal.

Hasil review dan audit muncul di chat. Untuk perubahan terhadap naskah, pilih keterampilan editing atau hilangkan pilihan baca-hanya, lalu jelaskan revisi yang diinginkan. Untuk membandingkan opsi, minta saran terlebih dahulu. Pemetaan kutipan, identitas sumber, dan dukungan terhadap pernyataan dievaluasi secara terpisah menggunakan bahan yang disediakan. Periksa yang membutuhkan bukti yang hilang tetap tidak teresolusi.

Untuk membandingkan abstrak berpasangan, sertakan kedua versi dan catatan data. Tanyakan perbedaan pada unit, kelompok, titik waktu, atau kesimpulan. Untuk pemeriksaan pengiriman, sebutkan jurnal tujuan dan kategori artikel. Ruang menulis dapat memuat catatan sebagian yang bertanggal untuk *Applied Linguistics*, *Language Testing*, *System*, *现代外语*, *外语教育研究前沿*. Periksa hal yang belum jelas dalam panduan terbaru jurnal.

Browser menggunakan panduan dari paket dengan model Menulis yang dipilih. Untuk validasi lokal Python, pelaksanaan proposal tertutup, pembuatan korpus jurnal, ekspor kata yang tercatat, atau periksa Zotero, gunakan paket mandiri di Codex. [Paket Keterampilan Penelitian Ilmu Pemahaman Bahasa](https://github.com/euanylin/applied-linguistics-research-skill-pack)

### Mengelola ekstensi {#managing-extensions}

Buka **Pengaturan asisten → Ekstensi** untuk melihat ekstensi yang terinstal dan paket bawaan. Klik untuk memperluas paket untuk melihat keterampilannya. Gunakan ikon sampah untuk menghapus satu keterampilan atau seluruh paket bawaan dari profil saat ini. **Pulihkan** membuatnya kembali tersedia tanpa perlu unduhan. Kemampuan yang dihapus hilang dari komposer dan dikecualikan dari pencocokan otomatis dan ulang. Preferensi ini tetap berlaku di perangkat ini.

Gunakan **Baru** untuk membuat ekstensi, **Impor** untuk memilih file lokal atau **GitHub** untuk memasukkan repositori publik, commit SHA, dan jalur. Periksa petunjuk dan file referensi sebelum mengaktifkan ekstensi. Anda dapat mengedit, menonaktifkan, atau menghapus impor secara individual. Penghapusan impor memerlukan konfirmasi. Simpan file sumber untuk menginstal ulangnya.

### Ekstensi yang diimpor {#imported-extensions}

Impor direktori keterampilan Agent yang dipaketkan sebagai ZIP, individu `SKILL.md` dan aturan seperti `AGENTS.md`, `CLAUDE.md` atau Cursor `.mdc`, atau jalur eksplisit dari repositori GitHub umum. Keterampilan membaca metadata dan referensi teks. Gunakan `/` untuk satu keterampilan atau aturan yang diaktifkan. ZIP dengan beberapa keterampilan yang diaktifkan juga muncul di bawah `@` dengan nama file dan jumlah keterampilan yang diaktifkan. Entri yang dinonaktifkan dikecualikan. Pemetaan otomatis untuk keterampilan yang diimpor adalah opsional. Skrip yang diimpor tetap sebagai referensi yang tidak aktif. Plugin JSON dapat mendeklarasikan perintah penulisan sebagai `{"commands":[{"name":"Outline","prompt":"Propose an outline"}]}`. Perintah ditambahkan ke naskah yang belum dikirim.

Untuk memungkinkan klien eksternal membaca snapshot latihan yang dibagikan, ikuti panduan [klien MCP](../../../docs/mcp-clients.md). Menulis, struktur pohon pohon, karya pertumbuhan, serta penilaian membaca atau mendengarkan berbagi server MCP keluar dalam profil. Masukkan URL HTTPS yang disetujui di **Server MCP → Alat eksternal**. Pilih **Simpan** untuk menggunakannya di berbagai asisten, atau gunakan sekali di sidebar tanpa menyimpan. Kembali ke draft akan menghapus field koneksi yang belum disimpan. Alat yang secara eksplisit ditawarkan untuk permintaan berikutnya tetap terpasang hingga Anda menghapusnya atau menggunakan. Dalam Menulis, Anda juga dapat membuat entri MCP dengan `{"url":"https://approved.example/mcp"}` atau mengimpor konfigurasi dengan satu titik akhir HTTP yang dapat di-stream. Administrator Worker harus [mengizinkan titik akhir tersebut](../../../worker/identity-setup.md#writing-mcp-connections). Header autentikasi, nilai lingkungan, dan perintah yang diimpor diabaikan. Jika layanan memerlukan token akses, masukkan token tersebut untuk koneksi tersebut. Entri server yang disimpan hanya mengandung URL.

Pilih **Hubungkan** di Pengaturan untuk memeriksa alat, sumber daya, dan prompt yang diiklankan. Dalam sebuah Menulis, pohon, atau asisten pendamping/penilaian, Anda juga dapat menggunakan mereka. Discovery membaca hingga 20 halaman dan 500 entri per kategori. Pengembalian dapat terhubung kembali sekali jika sesi berakhir atau daftar berubah saat sedang dibaca. Gunakan **Hubungkan** untuk memperbarui perubahan lebih baru. **Putuskan** melepaskan sesi dan membersihkan token sementara.

- **Penggunaan manual** bekerja tanpa model. Pilih operasi, periksa argumennya, dan jalankan. Periksa hasilnya sebelum menghubungkannya ke permintaan berikutnya.
- **Minta AI menyarankan argumen pada permintaan berikutnya** mengirimkan definisi alat yang dipilih ke model atau agen berpasangan untuk permintaan tambahan. Ubah argumen yang diusulkan sebelum eksekusi jika diperlukan.
- **Tawarkan untuk permintaan berikutnya** memungkinkan model memilih dari alat yang telah ditandai. Buka server lain untuk mencakup alat-alatnya. Hingga 12 definisi cocok, tergantung pada batas konteks. Setiap alat memiliki alias tersendiri. Model dapat mengusulkan beberapa panggilan secara bersamaan atau meminta panggilan lanjutan menggunakan hasil sebelumnya. Pemrogram menggunakan hingga tiga putaran model tambahan dan enam panggilan. Permintaan akhir terpisah melakukan tugas halaman.

Periksa alamat server, alat, dan nilai keluar sebelum setiap eksekusi. Setujui hasilnya secara terpisah sebelum mengirimkannya kembali. Pemanggilan berjalan secara berurutan. Perencana menghentikan pemanggilan berulang dengan argumen yang sama. Dalam penilaian massal, hanya batch pertama yang memberikan informasi perencanaan, dan semua batch menerima referensi yang disetujui. Regenerasi dan perbaikan otomatis tidak menjalankan kembali alat. Penciptaan ulang menghentikan langkah-langkah berikutnya. Penulisan jarak jauh mungkin sudah terjadi, sehingga periksa layanan jarak jauh sebelum mengulangnya.

Metadata alat, file, keterampilan yang dipilih, dan hasil merupakan referensi yang tidak dapat dipercaya. Registry menghilangkan token MCP, ID sesi, dan endpoint dari input model. Konten biner dijelaskan berdasarkan jenis dan ukuran. Tautan tidak diunduh secara otomatis. Hasil besar memiliki tampilan pra-anggota atau ditolak pada batas pengiriman. Surat penerimaan menunjukkan alat dan host setelah hasil yang disetujui dikembalikan. Isinya tidak mengandung argumen dan dihapus pada permintaan berikutnya. Adapter tidak berlangganan di latar belakang atau mendukung pengambilan sampel, pengambilan data, penelusuran template sumber daya, atau koneksi HTTP+SSE generasi lama yang terpisah.

### Mengatasi masalah koneksi {#connection-problems}

| Gejala | Periksa |
|---|---|
| Tidak ada katalog atau model yang hilang | Periksa prefix HTTPS, header autentikasi, akses akun, dan ID model yang tepat. Depolosan hanya statik membutuhkan rute Worker. |
| HTTP 401 atau 403 | Periksa kredensial atau token server serta izin-iznnya. Jangan sisipkan rahasia dalam layar diagnosis. |
| HTTP 404 | Periksa prefix jalur, ID model, dan protokol. Untuk sesi MCP yang telah kedaluwarsa, reconnect dan ulangi operasi tersebut. |
| HTTP 408, 429 atau kesalahan server | Tunggu layanan pulih atau batas laju reset. Periksa kuota sebelum mencoba lagi. |
| Respons terputus atau terlalu besar | Periksa akses jaringan, kurangi permintaan atau pilih bagian yang lebih kecil. Aksi yang tidak lengkap tidak dapat disimpan. |
| Agen tidak memiliki model | Tetapkan tab asli terbuka. Periksa akses HTTP, pendaftaran, login, dan kuota di agen. Salin undangan baru setelah masa berlakunya habis. Klien OAuth juga membutuhkan izin konteks. Hanya satu pekerjaan per koneksi yang dapat aktif. |
| Alat ditolak | Periksa URL yang diizinkan secara eksak, kemampuan yang diiklankan, argumen yang diperlukan, dan skema hasilnya. Periksa state jarak jauh sebelum mencoba lagi. |

[Tiptap Markdown](https://tiptap.dev/docs/editor/markdown) · [Spesifikasi Agent Skills](https://agentskills.io/specification) · [Transports MCP](https://modelcontextprotocol.io/specification/latest/basic/transports) · [Pandoc manual](https://pandoc.org/MANUAL.html)

---
title: "Panduan editor pohon struktur"
description: "Buat pohon dari kalimat, notasi kurung, atau kata. Bandingkan analisis sintaksis dan morfologi, sunting simpul serta gaya, lalu pilih format keluaran."
---

Buka [Pohon struktur](https://lingfern.com/library/trees) di Pustaka. Klik judul halaman “Pohon sintaksis” atau “Pohon morfologi” untuk berganti mode. Pengaturan awal **Bahasa analisis** adalah **Otomatis**. Setiap kali membuat pohon, editor mendeteksi bahasa di perangkat berdasarkan sistem tulisan, [ELD](https://github.com/nitotm/efficient-language-detector-js), dan kamus lokal. Untuk pohon berkurung, editor menilai bahasa dari kata pada simpul daun. Mengganti bahasa antarmuka tidak mengubah bahasa analisis.

Kata pendek, masukan multibahasa, dan bahasa yang berkerabat dekat terkadang sulit dibedakan. Jika petunjuknya tidak cukup, editor biasanya memakai aturan bahasa Inggris. Pada jenis pohon yang mendukung prasetel teori, buka **Teori** di samping judul untuk menentukan bahasa secara manual atau menyimpan “Otomatis” dalam prasetel pribadi.

Sintaksis bahasa Inggris dapat dianalisis di perangkat. Semua 26 bahasa di menu memiliki penganalisis morfologi lokal. Cakupan kamus dan aturan berbeda untuk tiap bahasa, sehingga kata yang tidak dikenal bisa tetap utuh. Jika tidak tersedia pengurai lokal untuk bahasa dan jenis pohon yang dipilih, menekan **Enter** di kolom teks sumber akan membuka asisten AI dan mengirim kalimat atau kata ke model yang dikonfigurasi. Permintaan menyertakan masukan saat ini, pengaturan analisis, dan petunjuk penguraian yang aktif. Pohon sebelumnya dan riwayat obrolan tidak disertakan. Gunakan **Shift+Enter** untuk membuat baris baru. Pohon berkurung, kerangka berinden, notasi dependensi, langkah pembentukan kata, dan berkas impor diproses secara lokal. Jika penguraian lokal gagal, hanya pesan kesalahan yang muncul. Teks tidak dikirim secara otomatis.

Ketika model belum dikonfigurasi, berada dalam mode offline, atau analisis gagal, pohon asli dan input tetap disimpan. Setelah model dikonfigurasi atau koneksi internet dipulihkan, tekan **Enter** untuk mengirimkan. Hasil hanya akan diterapkan setelah divalidasi terhadap teks asli, urutan kata, dan struktur. Hasil ini dapat dibatalkan. Perubahan terhadap teks asli selama proses analisis akan membuat permintaan ini tidak berlaku.

Penggantian struktur pohon dan pengaturan teori tidak akan secara otomatis mengirimkan teks asli. Untuk bahasa yang membutuhkan bantuan analisis, jika teks asli dan bahasanya tidak berubah, dan belum ada perubahan manual setelah generasi, editor akan mencoba secara lokal mengonversi menjadi pohon komponen, struktur X′, dan struktur frasa murni. Jika informasi kelas kata kurang tersedia, mengandung teori lokal, atau konversi tidak melewati verifikasi, canvas akan mempertahankan pohon asli. Bisa memilih preset di **Teori**, klik **Gunakan untuk analisis berikutnya**, lalu kembali ke kotak teks asli dan tekan **Enter**.

Sebagai contoh, ketika memilih **DP TP CP** pada kalimat "saya membaca buku", dilakukan pemeriksaan pada inti CP, TP, dan DP serta jejak proyeksi di antaranya. Ketika memilih **GB NP IP CP**, dilakukan pemeriksaan pada inti IP dan subjek dalam jejak predikat. Ketika asisten memberikan informasi komponen dan kelas kata yang cukup, editor akan secara lokal menambahkan proyeksi berdasarkan teori yang dipilih. Jika struktur tidak dapat ditentukan, permintaan perbaikan dari model yang sama akan dilakukan paling banyak sekali. Saat masih ada konflik, pertahankan pohon asli. Analisis yang telah diverifikasi masih mungkin memiliki ketidakjelasan terkait kelas kata, posisi penambahan, atau makna.

## Membuat dan menyunting pohon {#建树与编辑}

**Pohon sintaksis** menyediakan pohon konstituen, pohon sederhana, pohon beranotasi fitur, struktur X′, BPS, pohon dependensi, dan derivasi CCG. Masukkan kalimat atau frasa bahasa Inggris, pohon dalam kurung, atau kerangka berindentasi. Tekan `Enter` untuk menggambar pohon atau `Shift+Enter` untuk membuat baris baru.

- Saat fokus berada pada simpul, `↑` dan `↓` beralih ke simpul yang terlihat sebelum atau sesudahnya menurut urutan pohon. `←` menuju induk yang terlihat dan `→` menuju anak pertama yang terlihat. `Home` dan `End` menuju simpul pertama dan terakhir. Pilihan tetap sama saat fokus berpindah.
- Tekan spasi untuk memilih simpul, lalu `Enter` untuk mengubah labelnya. Klik kanan, tekan lama, atau tekan `Shift+F10` untuk membuka menu simpul. Tekan `8` untuk melihat pintasan.
- Jika tersedia, aktifkan **Pemindahan** dan seret konstituen ke induk baru. Dengan papan ketik, tekan `5` pada simpul asal untuk mengaktifkan mode ini, cari induk baru dengan tombol panah, lalu tekan `Enter` untuk mengonfirmasi. Tekan `Esc` untuk keluar. Pada pohon dependensi, kata inti berubah dan urutan kata tetap sama.

Kata yang bergantung langsung pada inti yang sama mengikuti urutan kata di layar. Pembaca layar dapat menyampaikan tingkat simpul, posisi di antara simpul bersaudara, label induk, serta relasi dependensi dan urutan kemunculan label yang berulang jika ada. Pada `Kim` pertama, deskripsi `saw · nsubj · 1/2` berarti kata itu adalah subjek `saw` dan ada dua simpul berlabel `Kim`.

Buka **Gaya** di samping judul untuk mengubah tampilan pohon. Panel ini hanya menampilkan opsi yang relevan. Misalnya, **Panah pemindahan** muncul jika ada relasi perpindahan atau garis penghubung ke daun yang dapat ditampilkan. Editor menyimpan pengaturan di profil lokal dan menerapkannya saat membuat pohon sintaksis baru atau membuat ulang pohon. Membuka pohon yang tersimpan akan memulihkan gaya pohon tersebut. Sekadar melihatnya tidak mengubah preferensi Anda. Jika Anda mengubah satu pengaturan pada pohon lama, hanya preferensi itu yang diperbarui. Pilih **Pulihkan bawaan** untuk menerapkan gaya bawaan pada pohon saat ini dan pohon yang dibuat berikutnya. Pengaturan panah pemindahan disimpan secara terpisah.

Secara bawaan, **Gaya → Panah pemindahan** dinonaktifkan. Jika diaktifkan, setiap panah menghubungkan jejak atau salinan bawah ke posisi tujuan berikutnya yang terlihat dalam rantai yang sama. Garis tersambung ke sisi atau bagian bawah simpul sesuai ruang yang tersedia. Jika jejak atau salinan tidak muncul, periksa pengaturan kategori kosong dan salinan bawah di **Teori → Tampilan**. Menyembunyikan panah tetap mempertahankan relasi perpindahan dan indeks.

Urutan rantai perpindahan ditentukan oleh hierarki pohon dan indeks yang sama pada beberapa simpul. Arah tulisan dan posisi kiri atau kanan simpul di kanvas tidak memengaruhi urutan itu. Jika rantai melintasi subpohon dengan teori berbeda, setiap posisi yang lebih rendah menggunakan jejak atau salinan sesuai pengaturan subpohonnya. Setelah jenis pohon diganti, hanya posisi perpindahan yang masih ada dalam struktur baru yang dihubungkan. Pohon derivasi CCG menyatakan ekstraksi melalui kategori dan aturan kombinasi, tanpa panah perpindahan frasa.

**Atas** menyusun tingkat pohon dari akar ke bawah. **Sejajarkan daun** menempatkan semua daun dalam satu baris. **Bawah** menyusun tingkat pohon dari daun ke atas. Garis perpindahan sedikit memutar untuk menghindari simpul, cabang, dan panah lain. Saat daun atau bagian bawah disejajarkan, garis dapat melewati bagian bawah baris terakhir. Persilangan yang tidak dapat dihindari diberi celah kecil. Pada pohon dependensi, panah pada busur menunjuk ke kata yang bergantung pada kata inti. Nama relasi ditampilkan di atas busur.

Di **Gaya**, aktifkan **Segitiga untuk kelompok kata** agar frasa sederhana seperti `the old book` digabung menjadi satu simpul daun dengan segitiga di atasnya saat pohon dibuat otomatis. **Gabungkan kata berurutan** juga dapat dipakai sendiri untuk mengelompokkan kata yang berurutan di sebelah pewatas. Pengelompokan otomatis mempertahankan batas klausa, jejak, dan indeks perpindahan. Matikan kedua opsi untuk kembali ke analisis per kata. Jika Anda sudah mengedit frasa gabungan atau mengubah strukturnya secara manual, batalkan perubahan untuk kembali ke analisis sebelumnya.

Di panel gaya, Anda bisa mewarnai simpul menurut jenis, memberi nomor otomatis pada simpul nonterminal berlabel sama, menyembunyikan garis ke daun, serta mengatur perataan, jenis dan ukuran huruf, serta jarak antartingkat. Penomoran otomatis hanya memengaruhi tampilan dan melewati indeks yang sudah dipakai dalam pohon. Jika rantai perpindahan memakai ₁ dan ₂, misalnya, nomor untuk label yang berulang dimulai dari ₃. Aktifkan **Pratinjau langsung** agar kanvas diperbarui setiap kali masukan berkurung sudah valid. Cabang yang Anda tulis sendiri tetap dipertahankan. Apit simpul yang memuat beberapa kata dengan tanda petik ganda atau aktifkan **Gabungkan kata berurutan** sebelum mengetik. Kolom masukan menyorot pasangan tanda kurung yang mengapit kursor.

### Memilih pengurai bahasa Inggris luring {#选择英语离线分析器}

Buka **Pengurai** di atas pohon sintaksis atau pilih jenis pohon di **Konten luring → Referensi → Pohon sintaksis**. Opsi **Gunakan pengurai terpasang yang paling akurat secara otomatis** aktif secara bawaan. Untuk setiap jenis pohon, editor mengikuti urutan pada tabel dan memakai model pertama yang didukung perangkat serta sudah terpasang beserta semua dependensinya. Jika tidak ada yang siap, editor memakai aturan bawaan. Pemilihan otomatis tidak memulai unduhan.

Pilih pengurai secara manual atau nonaktifkan pemilihan otomatis untuk mempertahankan pengurai saat ini. Pilihan tersimpan di perangkat untuk tiap profil dan jenis pohon. Memasang model baru tidak mengubah pilihan manual. Jika model yang dipilih tidak tersedia, editor memakai alternatif sementara. Pasang kembali model untuk menggunakannya lagi atau aktifkan kembali pemilihan otomatis.

| Jenis pohon | Model opsional | Jika model pilihan tidak tersedia atau hasilnya gagal divalidasi |
| --- | --- | --- |
| Pohon konstituen | AJ-BERT, Stanza, Charniak | Jika Anda memilih AJ-BERT atau Stanza, editor mencoba Charniak bila terpasang. Pilihan terakhir adalah aturan bawaan. |
| Pohon dependensi | Stanza, UDPipe | Jika Anda memilih Stanza, editor mencoba UDPipe bila terpasang. Pilihan terakhir adalah aturan bawaan. |
| Pohon derivasi CCG | Hol-CCG | Dengan aturan bawaan, beberapa derivasi mungkin tidak lengkap |
| X-bar, BPS, Pohon frasa sederhana, Pohon beranotasi fitur | Stanza, Charniak | Jika Anda memilih Stanza, editor mencoba Charniak bila terpasang. Pilihan terakhir adalah aturan bawaan. |

Pilih **Aturan bawaan** untuk menganalisis tanpa model dan tetap menyimpan sumber daya yang sudah terinstal. Untuk setiap model, menu menampilkan status instalasi atau ukuran total berkas yang perlu diunduh. Kedua model Stanza dan AJ-BERT menggunakan UDPipe. Berkas pendukung yang belum tersedia otomatis disertakan dalam unduhan. Anda juga dapat memilih **Kamus bahasa Inggris** untuk mencari kata secara luring. Periksa sumber daya dan ukurannya, lalu pilih **Unduh dan instal**.

Tombol **Pengurai** menunjukkan pengurai pilihan Anda. Saat Anda membuat pohon bahasa Inggris dalam sesi ini, nama pengurai yang benar-benar digunakan muncul di atas kolom teks sumber. Di bagian **Pohon saat ini**, “Stanza → UDPipe” berarti editor memakai hasil UDPipe. Mengganti pengurai mempertahankan pohon, teks yang belum dikirim, dan riwayat pengeditan yang dapat diurungkan. Klik **Urai ulang** untuk pohon yang dibuat otomatis dan belum diedit secara manual. Tombol ini tidak muncul untuk pohon yang diedit secara manual, pohon dalam notasi kurung, atau teks yang belum dikirim. Anda tetap bisa menekan Enter di kolom teks sumber untuk mengirimnya.

#### Menggunakan AJ-BERT di ponsel, tablet, dan komputer {#桌面端使用-aj-bert}

1. Di panel **Pengurai** untuk pohon konstituen bahasa Inggris, pilih paket AJ-BERT. Biarkan pemilihan otomatis aktif agar AJ-BERT diprioritaskan setelah terpasang. Unduhan awal AJ-BERT bersama UDPipe sekitar 158.3 MiB, atau sekitar 142.2 MiB jika UDPipe sudah terpasang. Anda bisa menambahkan Charniak sebagai cadangan dengan unduhan sekitar 7 MiB lagi. Sediakan sekitar 331 MiB untuk pemasangan awal ketiga paket. Setelah peramban menghapus berkas sementara, ketiganya menempati sekitar 165.3 MiB. Halaman dapat memakai lebih dari 1 GiB memori saat berjalan.
2. Pastikan sumber daya yang dibutuhkan telah dipilih, lalu klik **Unduh dan instal**. Setelah selesai, klik **Urai ulang** atau tekan Enter di kotak teks asli. AJ-BERT hanya digunakan untuk pohon konstituen bahasa Inggris dan memerlukan peramban yang mendukung WebAssembly SIMD.
3. Jika verifikasi file gagal, sambungkan ke internet lalu buka **Unduh ulang**, dan perbaiki hanya paket yang ditandai. Saat memori terbatas, bisa memilih **Charniak · Ringan**. Memilih **Stanza · Standar** secara manual menetapkan mode standar. Untuk memulihkan urutan bawaan, aktifkan kembali opsi **Gunakan pengurai terpasang yang paling akurat secara otomatis**.

Pemilihan otomatis melihat sumber daya yang tersedia sebelum proses analisis dimulai. Jika AJ-BERT terpilih lebih dulu dan sedang dijeda atau hasilnya tidak lolos pemeriksaan, editor akan melewatkan Stanza dan mencoba Charniak yang telah dipasang, kemudian kembali ke aturan bawaan. Dengan demikian dapat dihindari memuat dua model besar secara berurutan untuk satu kalimat yang sama. AJ-BERT, dua paket Stanza, dan Hol-CCG dapat diunduh langsung dari pustaka. Kamus morfologi disediakan bersama aplikasi dan tidak perlu diinstal model sintaksis ini.

Kalimat panjang terutama perlu diperiksa kembali kata kerja utama, batas klausa, dan posisi kosong. Ketika muncul beberapa interpretasi, dapat dibandingkan satu per satu.

### Kalimat bahasa Inggris yang panjang dan tanda baca {#英语长句和标点}

Dalam `Which report did she say that John filed before the train arrived?`, `Which report` dan jejak setelah `filed` memiliki indeks yang sama. Klausa waktu yang diawali `before` menerangkan `filed`. Jika subjek memuat klausa relatif, pronomina relatif dan jejaknya memiliki indeks tersendiri. Setelah verba yang menyatakan anjuran atau tuntutan, klausa dengan `that` dapat memakai modus subjungtif. Bentuk dasar verba diberi label `VB`. Pohon X′ menandai tafsiran ini dengan `T subj`.

Untuk menemukan jejaknya, kembalikan kata tanya ke posisi asalnya. `Who did she tell not to leave?` menanyakan siapa yang menerima instruksi, jadi jejaknya berada setelah `tell`. Dalam `Which book did she tell him not to read?`, posisi itu sudah diisi oleh `him`. Jejaknya berada setelah `read`. Dalam kedua kalimat, `not` menegasikan predikat infinitif.

Cara ini juga berlaku jika pronomina relatif dilesapkan. Dalam `The book we have is old.`, `we have` menerangkan `book` dan posisi objek yang kosong berada setelah verba leksikal `have`. Dalam `The book we have bought is old.`, `have` adalah verba bantu untuk aspek perfektum dan posisi kosong berada setelah `bought`. Predikat klausa utama dalam kedua kalimat adalah `is old`.

Periksa juga posisi objek dalam klausa tanya yang disisipkan. Dalam `She asked which book to read.`, `which book` adalah objek dari `read`. Dalam `What did you use to open the door?`, `open` sudah memiliki objek `the door`. Kata tanya `What` menanyakan alat yang digunakan, jadi jejaknya berada setelah `use`.

Periksa unsur mana yang dikoordinasikan. Dalam `She knows who he is and where he lives.`, kedua klausa tanya menjadi pelengkap `knows`. Dalam `I knew what it was and told him.`, yang dikoordinasikan adalah dua frasa verba, masing-masing memuat `knew` dan `told`.

Bentuk berakhiran `-ing` juga dapat menerangkan nomina. Bandingkan `I think that washing machines save time.` dan `I think that washing machines saves time.`. Kalimat pertama menyatakan bahwa mesin cuci menghemat waktu. Inti subjek jamaknya adalah `machines`. Dalam kalimat kedua, kegiatan mencuci mesinlah yang menghemat waktu. Di sini `washing machines` adalah [klausa subjek](https://universaldependencies.org/en/dep/csubj.html) dan `machines` adalah objek dari `washing`. Jika kesesuaian subjek dan verba tidak memberi petunjuk yang jelas, periksa konteksnya.

Jika `that` dilesapkan, periksa dulu pelengkap apa saja yang dapat mengikuti verba sebelumnya. Dalam `I think reading matters.`, `reading` adalah subjek dari `matters` dan seluruh klausa melengkapi `think`. Dalam `I remember reading books.`, `reading` langsung melengkapi `remember` dan `books` adalah objek dari `reading`.

#### Tanda baca dan kutipan {#标点和引语}

Pohon konstituen mengikuti [bagian 3 panduan tanda baca Penn Treebank](https://languagelog.ldc.upenn.edu/myl/PennTreebank1995.pdf). Dalam `[. ?]`, titik menandai kategori tanda baca akhir kalimat dan tanda tanya adalah karakter dalam teks asli. Tanda baca akhir biasanya terhubung ke tingkat terluar. Tanda baca di dalam kutipan tetap di dalamnya. Pohon sederhana menghilangkan tanda baca. Tanpa tanda tanya di akhir pun, pengurai dapat mengenali pertanyaan dari frasa tanya dan inversi tanpa mengubah tanda baca asli.

Pohon dependensi mengikuti [aturan punct dalam Universal Dependencies](https://universaldependencies.org/u/dep/punct.html). Koma di antara dua unsur yang dikoordinasikan biasanya terhubung ke unsur kedua. Jika memungkinkan, sepasang tanda kutip, tanda kurung, atau koma yang mengapit sisipan terhubung ke inti yang sama di dalamnya. Relasi yang dimasukkan secara manual atau diimpor tetap memakai anotasi aslinya.

Dalam `“Can I go?” asked my sister.`, `sister` adalah subjek dari `asked`. Predikat dalam kutipan, `go`, terhubung ke `asked` dengan relasi [ccomp](https://universaldependencies.org/u/dep/ccomp.html). Tanda tanya terhubung ke `go` dan titik akhir ke `asked`. Jika klausa pelapor menyela kalimat seperti dalam `They will, I think, arrive early.`, predikatnya, `think`, terhubung ke `arrive` dengan relasi [parataxis](https://universaldependencies.org/u/dep/parataxis.html).

Dalam `“Which book,” the teacher asked us, “did you buy?”`, kedua bagian kutipan membentuk satu pertanyaan. Frasa `Which book` tetap menempati fungsi objek dari `buy`, sedangkan `asked` menjadi inti klausa pelapor yang menyela. Kedua pasang tanda kutip, kedua koma, dan tanda tanya tetap pada posisinya. Jika penutur berhenti lalu mengulang seperti dalam `I — I think it works.`, aturan lokal menempatkan `I` pertama dan tanda pisah di dalam `EDITED`. Pohon dependensi menghubungkan `I` pertama ke yang kedua dengan relasi [reparandum](https://universaldependencies.org/u/dep/reparandum.html).

Ekor pertanyaan memiliki subjek dan predikat sendiri. Dalam `She will leave, won’t she?`, koma terhubung ke ekor pertanyaan. Verba bantunya terhubung ke `leave` dengan relasi [parataxis](https://universaldependencies.org/u/dep/parataxis.html#tag-questions). Tanda tanya di akhir berlaku untuk seluruh pertanyaan.

Koma juga dapat diikuti pertanyaan lengkap, permintaan, atau penanda wacana. Dalam `She is right, do you agree?`, `agree` memiliki subjek `you` dan verba bantu `do` sendiri. Dalam `Close the door, please.`, `please` terhubung ke `Close` dengan relasi `discourse`. Dua verba dapat berbagi subjek, seperti `made` dan `washed` dalam `She made dinner, washed the dishes.`. Koma lalu terhubung ke verba kedua.

Dalam `@Mina, I agree.`, subjeknya adalah `I`. Nama `@Mina` terhubung ke `agree` sebagai [sapaan](https://universaldependencies.org/en/dep/vocative.html). Tanda koma melekat pada sapaan itu. Dalam `@Mina replied.`, nama akun itu sendiri menjadi subjek. Saat sebuah kiriman dibagikan ulang, penyebutan sumber yang diikuti tanda titik dua seperti `RT @Mina:` tetap berada pada tingkat wacana sesuai dengan analisis [Tweebank](https://aclanthology.org/N18-1088/).

Saat membuat pohon dependensi, pengurai membedakan satuan ejaan dan kata sintaksis menurut [aturan tokenisasi UD untuk bahasa Inggris](https://universaldependencies.org/en/index.html#tokenization-and-word-segmentation). Bentuk `well-known` dapat menjadi satu satuan dalam pohon konstituen, sedangkan pohon dependensi memisahkan `well`, tanda hubung, dan `known`. Kata berawalan seperti `e-mail` tetap utuh. Dalam `15%`, angka menerangkan tanda persen. Cara menandai tanda hubung, singkatan, dan tanda baca berbeda-beda antarkorpus.

#### Keterangan waktu, subjek, dan elipsis {#时间主语和省略}

Perhatikan unsur yang diterangkan oleh ungkapan waktu. Dalam `I am leaving at 8am.`, `am` yang pertama adalah kata kerja bantu. Yang kedua, `am`, memperjelas waktu `8`. Dalam `The 8 pm meeting was short.`, seluruh ungkapan waktu menerangkan `meeting`, inti frasa subjek. Dalam `Next year we will start.`, `Next year` tetap dikenali sebagai keterangan waktu di awal kalimat meskipun tanpa koma.

Dalam konstruksi ekstraposisi seperti `It is clear that they left.`, `It` diberi label [expl](https://universaldependencies.org/u/dep/expl.html). Predikat anak kalimat, `left`, terhubung ke `clear` dengan relasi [csubj](https://universaldependencies.org/en/dep/csubj.html). Konteks mungkin diperlukan untuk menentukan unsur yang diterangkan frasa preposisional, batas klausa relatif, dan unsur yang dilesapkan. Pada pohon CCG, `?` menandai posisi tempat pengurai tidak berhasil menggabungkan kategori.

Jika verba dalam bentuk infinitif dilesapkan, seperti dalam jawaban `I want to.`, pohon dependensi mengikuti [aturan elipsis UD](https://universaldependencies.org/v2/ellipsis.html). Partikel `to` yang tersisa mewakili pelengkap dan diberi label `xcomp`. Verba yang dilesapkan tidak ditambahkan ke pohon.

Pertanyaan berkopula mengikuti [pedoman UD untuk kopula dalam bahasa Inggris](https://universaldependencies.org/en/dep/cop.html). Dalam `What is that?`, `What` adalah pelengkap predikatif sekaligus akar pohon dependensi. Subjeknya adalah `that`. Dalam `What is wrong?`, `What` menjadi subjek dan `wrong` menjadi akar. Subjek dapat diikuti klausa relatif tanpa pronomina relatif yang dinyatakan secara eksplisit. Bandingkan `What is the book he is reading?` dan `What is the teacher you met doing?`. Dalam pertanyaan pertama, `he is reading` menerangkan `book`. Dalam pertanyaan kedua, `doing` merupakan bagian dari predikat klausa utama.

### Notasi kurung berlabel {#带标签的括号记法}

Saat Anda menyalin pohon dependensi, setiap baris memuat nomor kata, bentuk kata, nomor kata induk, dan relasi dependensi. Pohon sintaksis lainnya ditulis dengan [kurung siku berlabel](https://lexicon.hum.uu.nl/zoek.pl?lemma=Labeled+bracketing&lemmacode=577). Setiap pasangan kurung dimulai dengan kategori, diikuti simpul anak sesuai urutan kata, seperti `[S [NP [DT The] [NN student]] [VP [VBD left]]]`. Apit beberapa kata dengan tanda petik ganda agar tetap berada dalam satu simpul daun, seperti `[NP "the student"]`. Jenis pohon CCG tetap dipertahankan jika teks yang Anda salin ditempelkan kembali tanpa perubahan ke pohon derivasi yang sama. Gunakan JSON untuk memulihkan jenis pohon dan pengaturan analisis di perangkat lain atau kanvas baru.

Frasa dan jejak menggunakan indeks yang sama. Misalnya, dalam `[CP [DP_i [D Which] [N book]] [C′ [C did] [TP [DP Jo] [VP [V read] [DP t_i]]]]]`, `t_i` merujuk pada seluruh `DP_i`. Bisa juga ditulis sebagai `DP_1` dan `t_1`. `V^0` mewakili inti dengan angka 0 sebagai superskrip. Subskrip huruf juga dapat digunakan untuk salinan rendah, seperti `[DPᵢ Kim]` dan `⟨Kim⟩ᵢ`. Saat pergeseran dilanjutkan, gunakan subskrip yang sama. Jika ada beberapa posisi bawah, pilih **Lepas pemindahan** pada posisi yang ingin dipulihkan.

Anda juga dapat memasukkan satu pohon dengan tanda kurung biasa dalam format [Penn Treebank](https://languagelog.ldc.upenn.edu/myl/PennTreebank1995.pdf), misalnya `((S (NP-SBJ (NNP Kim)) (VP (VBD left)) (. .)))`. Saat pohon disalin, editor memakai kurung siku dan mempertahankan label fungsi. Editor mengenali pasangan `WHNP-1` dan `(-NONE- *T*-1)`. Jika seluruh pohon diubah ke analisis salinan, salinan dan posisi tujuannya diberi indeks angka yang sama. Pohon asli tetap menggunakan notasi Penn.

**Garis penghubung antardaun** dapat ditambahkan bila diperlukan. Dalam `[S [NP Kim] [VP [V^0 saw] [NP "the book" ->1]]]`, tiga simpul daun dari kiri ke kanan adalah `Kim`, `saw`, dan `the book`. Instruksi `->1` menggambar panah dari `the book` ke `Kim`. Gunakan `<-1` untuk membalik arah atau `<>1` untuk menampilkan panah di kedua ujung. Tambahkan paling banyak satu instruksi setelah setiap daun, dipisahkan dengan spasi. Nomor dimulai dari 1 dan harus menunjuk ke daun lain dalam pohon yang sama. Sambungan manual didahulukan tetapi tidak menetapkan adanya perpindahan sintaksis. Sembunyikan panah pemindahan sebelum menyalin agar instruksi sambungan tidak ikut disalin. Saat menyalin, editor menghitung ulang nomor hanya berdasarkan daun yang terlihat.

### Membaca panah perpindahan {#怎样读移位箭头}

Aturan ini menjelaskan prasetel untuk pembelajaran. Editor hanya menggunakan struktur yang ditandai dalam pohon untuk menghubungkan posisi secara otomatis. Struktur itu saja tidak cukup untuk menentukan makna, menguji batasan pulau sintaksis, atau memverifikasi langkah derivasi yang dihilangkan.

- **Posisi tujuan.** Setiap indeks harus mengacu pada satu konstituen yang lebih tinggi dan dapat diidentifikasi secara unik. Konstituen itu harus memiliki [relasi c-command](https://gawron.sdsu.edu/syntax/lectures/lec3.htm) terhadap posisi yang lebih rendah tanpa mencakupnya. Editor menelusuri pohon ke atas dari konstituen tersebut hingga mencapai simpul pertama yang bercabang, lalu mencari posisi kosong di cabang lain. Deretan simpul yang masing-masing hanya memiliki satu anak dihitung sebagai satu posisi. Pengulangan subskrip, penomoran untuk tata letak, atau koreferensi yang melibatkan `PRO` atau `pro` saja tidak cukup untuk menghasilkan panah. [Kuliah sintaksis MIT pertemuan ke-11](https://ocw.mit.edu/courses/24-902-language-and-its-structure-ii-syntax-fall-2015/652fd9df69a4c84a71863b89118daaca_MIT24_902F15_Class11.pdf) membahas PRO dalam konstruksi kontrol.
- **Frasa dan inti.** Dalam analisis otomatis pertanyaan dengan kata tanya, posisi tujuannya adalah [seluruh frasa tanya](https://ocw.mit.edu/courses/24-902-language-and-its-structure-ii-syntax-fall-2015/c8a77ae46237e0acaa426a2e1cb5e61a_MIT24_902F15_Class4.pdf#page=20). Meskipun frasa itu hanya memuat `who`, jika ada simpul `WHNP`, indeks ditempatkan pada `WHNP`. Di sini, analisis X′ untuk `What are you doing?` memiliki dua rantai. Jejak objek `t₁` mengarah ke `NP₁` yang memuat `What`. Verba bantu bergerak dari `t₂` di bawah `V` melalui `t₂` di bawah `T` hingga mencapai `are₂` di bawah `C`. Prasetel GB menggunakan `I`. Posisi kosong yang secara eksplisit ditandai sebagai inti tidak dapat menjadi persinggahan suatu frasa nominal.
- **Subjek berupa frasa tanya dalam kalimat pasif.** Dalam analisis otomatis `Who has been invited?`, frasa yang menyatakan pihak yang diundang berpindah dari posisi setelah `invited` ke posisi subjek (perpindahan A), lalu ke posisi frasa tanya di awal kalimat (perpindahan A′). Kedua langkah memakai indeks yang sama. Dalam `Who was talked to?`, posisi asalnya berada setelah preposisi `to`. Pertanyaan aktif dalam bentuk present perfect, `Who has sung?`, menunjukkan bahwa bentuk past participle saja tidak cukup untuk menyimpulkan adanya posisi objek yang kosong. Pada pohon yang dibuat secara manual, panah hanya menghubungkan posisi yang Anda tandai. Lihat [catatan SDSU tentang perpindahan frasa tanya dan konstruksi pasif](https://gawron.sdsu.edu/syntax/course_core/final11/wh_movement.pdf#page=7).
- **Perpindahan bertahap dan ekstraksi dalam koordinasi.** Rantai menghubungkan posisi sesuai urutan yang ditentukan struktur pohon. Jika satu langkah disembunyikan, panah mengarah ke posisi berikutnya yang terlihat. Editor tidak mengasumsikan adanya urutan antara posisi kosong yang setingkat. Bagian yang diucapkan pada salinan bawah harus sama dengan bagian yang diucapkan pada konstituen yang lebih tinggi. Contoh [ekstraksi serentak dari semua unsur koordinasi](https://users.metu.edu.tr/home102/martina/wwwhome/NELS_2017_handout_15.10.2017_final_NF.pdf#page=3) adalah `What did John buy and Mary sell?`. Posisi kosong setelah `buy` dan `sell` sama-sama mengarah ke frasa yang memuat `What`. Jika setiap unsur koordinasi memiliki frasa tanya sendiri, editor membuat rantai terpisah.
- **Rantai terpisah.** Dalam pohon konstituen untuk `The book I read was written by Mary`, posisi kosong setelah `read` berhubungan dengan anteseden `The book` yang diterangkan oleh klausa relatif. Posisi kosong setelah `written` berhubungan dengan seluruh subjek `The book I read`. Indeks yang berbeda membedakan kedua relasi tersebut. Analisis sederhana ini menghubungkan anteseden dengan posisi kosong dalam klausa relatif tanpa menyisipkan operator kosong. [Kuliah sintaksis MIT pertemuan ke-8](https://ocw.mit.edu/courses/24-902-language-and-its-structure-ii-syntax-fall-2015/f0dfb029367851998eda3baf1ca42127_MIT24_902F15_Class8.pdf#page=10) membahas perpindahan A dalam konstruksi pasif.

### Membandingkan penafsiran {#比较读法}

Saat menganalisis kalimat bahasa Inggris, editor terkadang menampilkan saran di samping kolom masukan untuk memeriksa klausa utama, batas klausa, atau cakupan koordinasi. Periksa bagian yang ditunjuk terlebih dahulu jika dua pengurai dependensi lokal berbeda pendapat tentang predikat utama atau jika klausa bersarang beberapa tingkat. Saran hanya menunjukkan bagian yang perlu diperiksa dan tidak memberikan skor akurasi. Kesalahan tetap mungkin terjadi meskipun tidak ada saran.

Jika pengurai lokal menemukan beberapa analisis, tombol **Alternatif** di samping judul menampilkan tafsiran saat ini. Buka untuk membandingkan letak pelekatan, kelas kata, atau cara pembentukan kata. Pada pohon sintaksis bahasa Inggris yang dibuat otomatis, **Bandingkan tafsiran** di samping kolom masukan membuka daftar yang sama. Jika beberapa tafsiran masuk akal, editor mengutamakan perbedaan di antaranya. Anda dapat beralih kandidat untuk memeriksa dan mengedit setiap pohon secara terpisah. Pencarian dan pergantian kandidat tidak memerlukan permintaan ke AI.

Misalnya, dalam `I saw the man with a telescope.`, frasa `with a telescope` dapat menerangkan `saw` atau `man`. Pada pohon X′, pilih `PP←V'` atau `PP←N'` untuk melihat struktur yang sesuai. Dalam `I met the sister of the teacher who lives nearby.`, klausa `who lives nearby` dapat menerangkan `sister` atau `teacher`. Pilihan bergantung pada hasil penguraian lokal dan kamus. Setiap alternatif mengubah satu bagian analisis. Daftar memuat paling banyak enam tafsiran termasuk pilihan utama. Masukan dengan struktur yang sudah ditentukan, seperti pohon berkurung, tetap mempertahankan hierarkinya.

Kalimat dengan verba persepsi juga bisa memiliki dua tafsiran. Coba uraikan `I saw the bus stop.` dengan aturan lokal. Di **Alternatif**, `NP` berarti “Saya melihat halte bus”, sedangkan `NP + VB` berarti “Saya melihat bus berhenti”. Pada pohon dependensi, objeknya adalah `stop` dalam tafsiran pertama dan `bus` dalam tafsiran kedua. Dalam tafsiran kedua, `stop` merupakan [komplemen klausal terbuka (xcomp)](https://universaldependencies.org/en/dep/xcomp.html).

## Menganalisis kata {#分析单词}

Saat pertama kali membuka **Pohon morfologi**, kolom masukan dan pohon menampilkan `ungrammatically`. Ikuti tahap pembentukan kata dari akar hingga kata utuh, yaitu `grammar` → `grammatical` → `ungrammatical` → `ungrammatically`. Di kedua mode, jika Anda mengosongkan pohon tanpa membuat perubahan lain, contoh akan muncul lagi saat editor dibuka kembali. Jika Anda memulai obrolan baru pada pohon kosong, editor menyimpan pohon tersebut beserta obrolannya.

Pilih bahasa di **Teori → Bahasa analisis**, lalu masukkan satu kata. Bagian berikut menyajikan contoh yang bisa dicoba dan cakupan analisis untuk tiap bahasa.

- [Inggris](#英语形态覆盖) · [Prancis](#法语形态覆盖) · [Bahasa Italia, Bahasa Spanyol, Bahasa Portugis](#意大利语西班牙语葡萄牙语形态覆盖)
- [Jerman, Rusia, Polandia, Magyar, Finlandia](#德语俄语波兰语匈牙利语芬兰语形态覆盖) · [Bahasa Indonesia dan Bahasa Melayu](#印尼语和马来语形态覆盖) · [Turki](#土耳其语形态覆盖)
- [Tionghoa, Jepang, Korea, Tagalog, Swahili, Hindi, Tamil, Persia, Urdu, Arab, Ibrani, Vietnam, Thai](#其他十三种语言的形态覆盖)

Masukkan kata lain lalu tekan Enter untuk mengganti contoh. Dalam `unlockable`, `un- [lock -able]` berarti “tidak bisa dikunci” dan `[un- lock] -able` berarti “bisa dibuka kuncinya”. Gunakan **Alternatif** untuk beralih analisis. Perubahan tiap analisis disimpan terpisah. [Catatan kuliah morfologi Universitas Pennsylvania](https://babel.ling.upenn.edu/courses/Fall_2005/ling001/morphology.html) menjelaskan kedua urutan afiksasi tersebut.

| Informasi yang diketahui | Contoh masukan | Hasil di editor |
| --- | --- | --- |
| Bentuk kata | `governmental` | Menampilkan tahapan `govern` (V) → `government` (N) → `governmental` (Adj). |
| Batas morfem | `govern + ment + al`, `happy + -ness` | Mencari proses derivasi yang didukung bukti. Jika hanya batas yang diketahui, bagian kata ditampilkan berdampingan agar Anda dapat memeriksa hierarkinya. |
| Urutan pembentukan kata | `govern → government → governmental` | Membuat tingkat perantara sesuai urutan yang diberikan. Anda juga dapat memakai `->`. Periksa sendiri setiap tahapnya. |
| Hierarki yang diketahui atau templat khusus | `[blackboards [blackboard black board] -s]` | Mempertahankan urutan cabang. |
| Pembuatan manual | Edit `X` pada pohon kosong | Tambahkan simpul anak per tingkat dari menu simpul. Jika perlu, simpan draf terlebih dahulu. **Kosongkan** membuka pohon kosong yang terpisah. Sebelum keluar dari editor, pilih **Urungkan** untuk memulihkan pohon sebelumnya beserta obrolannya. |

Seret simpul untuk mengubah induknya. Gunakan tombol geser ke kiri atau kanan untuk mengurutkan simpul dengan induk yang sama. Klik dua kali pada simpul untuk menyunting labelnya. Editor memulihkan draf saat ini secara otomatis. Sebelum beralih ke kata lain, pilih **Simpan** dan beri nama pohon agar dapat dibuka kembali dari riwayat. Untuk mengubah kelas kata, ciri, atau hubungan khusus, minta bantuan asisten atau sunting JSON yang diekspor lalu impor kembali.

## Morfologi bahasa Inggris {#英语形态覆盖}

Masukkan `unpredictability`, dari akar hingga kata utuh secara berurutan adalah `predict` (V) → `predictable` (Adj) → `unpredictable` (Adj) → `unpredictability` (N). Setiap langkah dapat diedit secara terpisah. Masukkan `un + predict + able + ity` juga dapat menghasilkan pohon ini.

Penganalisis lokal menelusuri tautan kamus secara terbalik untuk menemukan bentuk dasar. Pohon dibentuk menurut kelas kata, perubahan ejaan, dan urutan imbuhan. Pencarian melebar diadaptasi dari [Crosstem](https://github.com/droidmaximus/crosstem) dan memakai MorphyNet, Open English WordNet, serta data latih bahasa Inggris SIGMORPHON. [Sumber, lisensi, dan penyusunan ulang](../../../public/licenses/english-morphology/README.md)

Editor menampilkan hingga 6 analisis per kata. Periksa kelas kata dan hierarki berdasarkan konteks. Misalnya, `teachers'` dapat dianalisis sebagai bentuk jamak yang diikuti penanda kepemilikan. Bentuk `'s` sendiri dapat ditafsirkan dengan cara lain. Jika bukti hanya berupa entri kamus atau kelas kata, editor mempertahankan kata secara utuh, menandai bukti yang belum cukup, dan tidak menganggapnya sebagai akar bebas. Analisis otomatis bergantung pada bentuk dasar dan aturan yang tersedia.

| Jenis | Analisis dan kandidat yang tersedia secara lokal | Bagian yang memerlukan konteks atau anotasi manual |
| --- | --- | --- |
| Kata tunggal dan akar | Akar bebas seperti `cat` dan [unsur terikat](https://faculty.washington.edu/ogihara/L400/morphology1.pdf#page=11) dalam `cranberry`. | Kata yang belum dikenal dapat dibiarkan sebagai satu simpul. Editor tidak menyimpulkan etimologi atau makna unsur terikat tanpa bukti. |
| Derivasi dan ejaan | `governmental` dan `unhappiness` menunjukkan [derivasi bertingkat](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/5-8-how-to-draw-morphological-trees/) dan [pembatasan kelas kata](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/5-5-derivational-morphology/). [Ejaan permukaan](https://pressbooks.pub/essentialsoflinguistics2cl/chapter/5-2-types-of-morphology-affixes-and-beyond/) `happy` adalah `happi-`. Entri `impossible` mencatat `in- → im-`. | Untuk kata baru, afiks khusus, atau bentuk ambigu, tambahkan kelas kata, segmentasi, bentuk permukaan, dan tautan lain. |
| Pemajemukan dan proses gabungan | Dalam `blackboards`, pemajemukan terjadi sebelum penambahan penanda jamak. `sunflowerseeds` memuat kata majemuk bertingkat, sedangkan `truckdrivers` menggabungkan derivasi, pemajemukan, dan infleksi. | Gunakan kurung siku dan tautan untuk kata majemuk yang belum terdaftar, koordinasi, inti yang tidak biasa, atau struktur bercabang banyak. |
| Infleksi | `walks` bisa berupa nomina jamak atau verba kala kini orang ketiga tunggal. Cakupannya juga meliputi beberapa bentuk kala, partisipel, aspek, komparatif, dan superlatif. Beberapa [pronomina persona](https://dictionary.cambridge.org/us/grammar/british-grammar/subject-and-object-pronouns) seperti `him` dapat menunjukkan persona, jumlah, gender, dan kasus sekaligus. | Bedakan penafsiran `her` dan `walked` berdasarkan konteks. Beberapa ciri gramatikal dapat muncul bersamaan. Editor tidak menganggap semua nomina bahasa Inggris memiliki gender gramatikal. |
| Konversi dan bentuk nol | `bottle` bisa berupa nomina atau verba hasil konversi. Untuk `two sheep` tersedia analisis [jamak dengan penanda nol](https://cr.middlebury.edu/public/usoltan/intd0112a-s07-html/content/class9_morphology.pdf#page=3). | Periksa kelas kata atau jumlah. Tambahkan operasi uner atau tanda `∅` secara manual. |
| Reduplikasi | [Reduplikasi kontrastif](https://languagelog.ldc.upenn.edu/myl/llog/SaladSalad.pdf) dalam `salad-salad` dan [reduplikasi gema](https://lingphil.mit.edu/papers/steriade/steriade1988Sanskrit.pdf#page=6) dalam `book-shmook` mencatat unsur yang disalin, cakupannya, dan kemungkinan fungsinya. | Huruf kapital, tekanan, dan konteks dapat memengaruhi penafsiran. Tandai rentang lain secara manual dengan `copies`. |
| Penyisipan dan kemungkinan konfiksasi | [Penyisipan ekspresif](https://alic.sites.unlv.edu/chapter-12-3-word-formation-by-derivation/) dalam `fan-damn-tastic` menandai titik penyisipan. [Analisis dengan afiks yang mengapit bentuk dasar](https://linguisticapragensia.ff.cuni.cz/wp-content/uploads/sites/12/2018/07/Ales_Klegr_53-70.pdf) seperti dalam `embolden` masih diperdebatkan dan ditampilkan sebagai kandidat untuk diperiksa. | Hanya beberapa bentuk bahasa Inggris yang tercakup. Gunakan `inside` dan `around` untuk rentang dan analisis lain. Editor tidak mengasumsikan adanya aturan konfiksasi umum yang produktif dalam bahasa Inggris. |
| Morfologi tak beraturan dan nonkonkatenatif | [Perubahan internal dan suplesi](https://cr.middlebury.edu/public/usoltan/intd0112a-s07-html/content/class9_morphology.pdf#page=6) seperti `sing → sang`, `mouse → mice`, dan `go → went` dinyatakan dengan operasi dan tautan antar bentuk. Analisis juga membedakan bentuk lampau dan partisipel lampau untuk beberapa [verba tak beraturan](https://dictionary.cambridge.org/grammar/british-grammar/irregular-verbs) seperti `wrote / written`. | Tambahkan operasi dan tautan secara manual untuk perubahan internal lain, unsur tak bersambung, dan hubungan antara akar dan pola. Aturan bahasa Inggris ini tidak menghasilkan bentuk dalam bahasa lain. |
| Pemenggalan dan peleburan kata | Untuk [pemenggalan dan peleburan kata](https://msuweb.montclair.edu/~feldmana/esslli13/HanaFeldmanESSLLI2013-Day1.pdf#page=73) seperti `lab`, `smog`, dan `brunch`, potongan kata asal dicatat terpisah. | Tambahkan sendiri sumber yang belum tercatat. Kata asal tidak otomatis menjadi simpul anak dari kata saat ini. |

## Morfologi bahasa Prancis {#法语形态覆盖}

Masukkan `inutilement` di **Pohon morfologi** lalu tekan **Enter**. Tambahkan awalan `in-` pada adjektiva `utile`, lalu tambahkan akhiran `-ment` pada `inutile` untuk membentuk adverbia. Label terperinci memperlihatkan hubungan antara bentuk dasar dan ejaan sebenarnya. Analisis dilakukan di perangkat dan dapat digunakan secara luring setelah cache aplikasi siap.

| Masukan | Hasil yang dapat diperiksa |
| --- | --- |
| `impossibilités` | `possible → impossible → impossibilité → impossibilités`. Awalan negasi ditulis `im-`. Sebelum `-ité`, `impossible` berubah menjadi `impossibil-`. |
| `malheureusement` | Bandingkan struktur internal `mal- + heureux` dan `malheur + -eux`, lalu periksa tempat melekatnya `-ment`. |
| `heureuses`, `mangées` | Periksa penanda feminin dan jamak pada adjektiva dan partisip lampau. Satu akhiran verba dapat menyatakan beberapa ciri gramatikal. |
| `désengage` | Bandingkan lima analisis untuk modus indikatif, subjungtif, dan imperatif. `1SG` dan `3SG` menandai orang pertama dan ketiga tunggal. Label ketiga modus itu masing-masing `Ind`, `Sub`, dan `Imp`. |
| `chevaux`, `sommes` | Telusuri kedua bentuk itu kembali ke `cheval` dan `être` secara berurutan. Satu simpul operasi dapat menunjukkan perubahan tak beraturan. |
| `porte-monnaie`, `portefeuille` | Pertahankan unsur verba dan nomina, tanda hubung jika ada, serta tautan antar bentuk. Hanya kata majemuk dengan bukti pendukung yang dianalisis. |

Jika ejaan bahasa Inggris dan Prancis sama dan tidak ada konteks, analisis bahasa Inggris yang dikenal didahulukan. Di **Teori → Bahasa analisis**, pilih **Prancis** lalu **Inggris**. Masukkan `internationalisation` pada setiap pilihan dan bandingkan verba antara `internationaliser` dan `internationalise`.

[Leksikon bahasa Prancis](../../../public/licenses/french-morphology/README.md) bersumber dari MorphyNet, UniMorph, dan SIGMORPHON. Bentuk umum bisa tidak tercantum dan beberapa derivasi jarang digunakan atau masih diperdebatkan. Jika hanya batas yang diketahui, pohon tetap datar. Jika pemisahan tidak meyakinkan, kata tetap utuh. Tentukan analisis dengan `mal- + heureux + -ment`, `possible → impossible → impossibilité`, atau pohon berkurung siku.

## Morfologi bahasa Italia, Spanyol, dan Portugis {#意大利语西班牙语葡萄牙语形态覆盖}

Masukkan satu kata di **Pohon morfologi** lalu tekan **Enter**. Setelah cache aplikasi siap saat kunjungan daring pertama, ketiga kamus dapat digunakan secara luring. Pilih bahasa di **Teori → Bahasa analisis** untuk membatasi analisis pada bahasa itu. Bahasa antarmuka diatur secara terpisah.

| Bahasa | Masukan yang dapat diuji | Pemeriksaan fokus |
| --- | --- | --- |
| Italia | `inter- + nazione + -ale` | Pertama buat `nazione` menjadi `nazionale`, lalu tambahkan `inter-`. Bentuk permukaan kata dasar adalah `nazion`. |
| Italia | `sono`, `dimmelo` | Bandingkan bentuk tunggal dan jamak dengan ejaan yang sama dalam `Io sono` dan `Loro sono`. Pada contoh kedua, temukan bentuk imperatif `dire` dan dua pronomina klitik. |
| Spanyol | `increíblemente`, `hablábamos` | Amati hierarki `creíble → increíble → increíblemente` dan akhiran yang sekaligus menyatakan orang pertama, jamak, dan kala lampau imperfektif. |
| Spanyol | `dámelo`, `lápices` | Melihat aksen pada penempatan kata ganti, serta perubahan ejaan saat `lápiz` berubah ke bentuk plural. |
| Portugis | `corações`, `pães`, `mãos` | Membandingkan bentuk jamak dari tiga kata benda yang berakhir dengan `-ão`. |
| Portugis | `falamos`, `falámos`, `falarmos` | Bandingkan kala kini dan lampau. Gunakan `para nós falarmos` dan `quando nós falarmos` untuk membedakan infinitif berpenanda persona dari subjungtif mendatang. |

Pilihan otomatis mendahulukan analisis bahasa Inggris dan Prancis yang jelas. Untuk `fui`, pilih bahasa Spanyol atau Portugis lalu bandingkan `ser` dengan `ir`. Kalimat `Yo fui a Madrid` dan `Eu fui ao Brasil` sama-sama menyatakan perpindahan dan menggunakan bentuk `ir`. Bahasa sebuah kata bisa ambigu tanpa konteks. Cakupan bentuk tak beraturan, variasi daerah, kata majemuk, dan klitik terbatas. Bila ragu, tuliskan langkah derivasi atau sunting simpul. [Sumber dan penyusunan ulang leksikon](../../../public/licenses/romance-morphology/README.md)

## Morfologi bahasa Jerman, Rusia, Polandia, Hungaria, dan Finlandia {#德语俄语波兰语匈牙利语芬兰语形态覆盖}

Pilih bahasa di **Teori → Bahasa analisis** lalu masukkan satu kata di kolom teks sumber. Perluas simpul untuk memeriksa ejaan dan ciri gramatikal bentuk dasar pada tingkat itu. Jika ada beberapa analisis, pilih yang sesuai dengan konteks di **Alternatif**.

| Bahasa | Dapat dimasukkan | Poin perhatian |
| --- | --- | --- |
| Jerman | `Häusern`, `Arbeitszimmer`, `aufgestanden` | Bandingkan perubahan vokal dan akhiran datif jamak pada `Haus → Häuser → Häusern`. Unsur penghubung `-s-` tampil terpisah dalam kata majemuk. Kedua bagian penanda partisip `ge-…-en` melekat pada verba yang sama. |
| Rusia | `читательницами`, `книги`, `учусь`, `водопровод` | Ikuti derivasi sebelum penambahan akhiran instrumental jamak. Untuk `книги`, bandingkan genitif tunggal dan nominatif jamak. Sufiks refleksif `-ся` dapat muncul sebagai `-сь`. Pada `водопровод`, vokal penghubung `-о-` menyatukan dua pangkal. |
| Polandia | `książkami`, `czytającymi`, `napisałbym`, `najpiękniejszy` | Bandingkan bentuk instrumental jamak nomina dan partisip. Periksa juga pangkal lampau dengan penanda kondisional dan prefiks superlatif yang ditambahkan pada bentuk komparatif. |
| Hungaria | `barátságtalanságban`, `házainkban`, `könyvekkel` | Periksa lapisan derivasi, akhiran kasus setelah penanda posesif, dan asimilasi konsonan pada `-vel`. |
| Finlandia | `taloissammekin`, `kädessäni` | Dari dalam ke luar, amati penanda jamak, kasus, kepemilikan, dan klitik. Bandingkan ejaan `käsi` dengan `käde-`. |

Kata `Kinder`, `domami`, dan `on` juga tercatat dalam kamus bahasa Inggris atau Italia. Pilihan otomatis mempertahankan analisis tersebut. Pilih bahasa Jerman, Polandia, dan Finlandia sesuai urutan contoh. Kata tak dikenal, kata majemuk langka, dan homograf dapat tetap utuh atau memiliki beberapa pemenggalan. Tentukan batas dengan `Haus + -er + -n`, `talo + -i + -ssa + -mme + -kin`, atau langkah pembentukan. [Sumber dan penyusunan ulang leksikon](../../../public/licenses/paradigm-morphology/README.md)

## Morfologi bahasa Indonesia dan Melayu {#印尼语和马来语形态覆盖}

Pilih bahasa Indonesia atau Melayu di **Teori → Bahasa analisis**. Keduanya memiliki banyak bentuk yang sama. Kata `membaca` saja tidak cukup untuk membedakannya, jadi deteksi otomatis memakai konteks yang diberikan. Pilihan manual didahulukan. Jika bukti dalam kamus tidak cukup, kata tetap utuh.

| Masukan | Hal yang perlu diperhatikan pada pohon morfologi |
| --- | --- |
| `menulis`, `menyapu` | Bentuk dasarnya masing-masing `tulis` dan `sapu`. Perluas simpul untuk membandingkan bentuk penulisan `meN-` dan perubahan bunyi awal setiap bentuk dasar. Coba masukkan `meN- + sapu` atau `meny- + sapu`. |
| `membacakan`, `dibacakan` | Bentuk `bacakan` terlebih dahulu, lalu bandingkan awalan aktif dan pasif. Anda juga bisa memasukkan `baca → bacakan → membacakan`. |
| `kebaikan`, `pembacaan` | Kedua bagian konfiks melekat pada bentuk dasar yang sama. Coba masukkan `ke- + baik + -an` atau `peN- + baca + -an`. |
| `buku-buku`, `lelaki`, `tetamu` | Bandingkan reduplikasi penuh dan sebagian. Periksa bentuk dasar yang dirujuk oleh bagian yang diulang. Pilih bahasa Melayu untuk contoh terakhir. |
| `buku-bukunya`, `mereka` | Beralihlah antartafsiran. Pada contoh pertama, bandingkan fungsi `-nya` sebagai penanda kepemilikan dan sebagai penentu. Pada contoh kedua, bandingkan struktur pronomina dengan struktur verba. |
| Bahasa Indonesia `bersepeda`, `kesehatan`, bahasa Melayu `berbasikal`, `kesihatan` | Periksa bentuk dasar dan ejaan dalam tiap bahasa. Sebuah bentuk dapat digunakan dalam bahasa tersebut meskipun tidak tercantum dalam kamus tertentu. |

Leksikon lokal berfokus pada ejaan baku beraksara Latin. Bentuk percakapan, dialek, ungkapan berspasi, dan beberapa bentuk tak beraturan mungkin tidak tercantum. [Sumber, penyusunan, dan batasan](../../../public/licenses/malindo-morphology/README.md)

## Morfologi bahasa Turki {#土耳其语形态覆盖}

Pilih bahasa Turki di **Teori → Bahasa analisis**. Deteksi otomatis mempertahankan kecocokan di kamus bahasa lain. Pilihan manual membantu untuk kata pendek dan homograf. Masukkan kata lengkap lalu tekan **Enter**. Ganti pilihan analisis dan buka catatan morfologi untuk membandingkan bentuk dasar dengan ejaannya pada tingkat berikutnya.

| Contoh | Struktur yang dapat diamati |
| --- | --- |
| `işlevlerimizden` | `işlev + ler + imiz + den`. Urutannya ialah penanda jamak, penanda kepemilikan orang pertama jamak, lalu penanda kasus ablatif. |
| `kitabım`, `kitap + -ım` | Akar kata tetap `kitap`. Sebelum sufiks yang diawali vokal, batang kata ditampilkan sebagai `kitab`. |
| `evleri` | Bandingkan akusatif jamak dengan berbagai tafsiran posesif. Masukkan `Onların evleri güzel.` sebagai konteks untuk membantu pemeringkatan. |
| `gidiyorduk`, `geleceğim` | Pada contoh pertama, periksa urutan penanda aspek progresif, kala lampau, dan persona. Pada contoh kedua, amati perubahan ejaan sufiks kala mendatang sebelum penanda persona. |
| `gelemeyebilirsiniz` | `gel + eme + yebil + ir + siniz`. Bandingkan dua lapisan makna, yaitu “tidak bisa datang” pada lapisan dalam dan “mungkin tidak bisa datang” pada lapisan luar. |
| `İstanbul’da`, `Türkiye'nin` | Pertahankan huruf besar dan kecil serta apostrof. Agar bentuk dengan apostrof dapat dianalisis, nama diri yang bersangkutan harus tercantum dalam kamus. |

Anda dapat melengkapi analisis dengan memasukkan batas morfem, tahap pembentukan kata, atau pohon berkurung. Masukan biasa diproses sebagai satu kata. Partikel tanya yang ditulis terpisah, kalimat lengkap, akar kata yang belum tercatat, dan beberapa perubahan tak beraturan mungkin memerlukan penyesuaian manual. Jika tidak ada kecocokan penuh, kata asli tetap utuh.

## Morfologi dalam 13 bahasa lainnya {#其他十三种语言的形态覆盖}

Pilih bahasa di **Teori → Bahasa analisis**, ketik satu kata lalu tekan **Enter**. Bentuk pendek dapat muncul dalam beberapa bahasa. Tentukan bahasa, kelas kata, dan konteks yang memuat kata tersebut, lalu bandingkan hingga enam analisis sekaligus.

| Bahasa | Bisa dicoba masukkan | Lihat poin penting |
| --- | --- | --- |
| Tagalog | `lumiliban` | Periksa bentuk dasar `liban`, pengulangan suku kata pertama, dan posisi sisipan `um`. |
| Swahili | `amefua`, `nitakuona`, `vitabu` | Amati subjek dan aspek pada verba pertama serta kala mendatang dan objek pada verba kedua. Kelas dan jumlah nomina punya label tersendiri. |
| Tionghoa | `对接点`, `買賣`, `学生们`, `人人` | Bandingkan pemajemukan, koordinasi, bentuk jamak, dan reduplikasi secara berurutan. Sebagian kata serapan tetap utuh. |
| Jepang | `会わない`, `食べさせられました` | Periksa bentuk kamus, perubahan pangkal, kausatif, pasif, kesopanan, dan kala. Pilih bahasa Jepang jika semua karakter berupa kanji. |
| Korea | `무너졌다`, `읽으셨다` | Bandingkan bentuk kamus, kontraksi, bentuk penghormatan, kala lampau, dan akhiran kalimat. |
| Hindi | `किताबों`, `चलती` | Satu akhiran nomina menandai bentuk jamak dan kasus oblik. Verba menunjukkan aspek habitual dan persesuaian feminin. Kamus juga mencakup persesuaian adjektiva dan beberapa bentuk kala mendatang. |
| Tamil | `மரங்களில்` | Penanda jamak mendahului penanda kasus. Pangkal dan tanda vokal dipulihkan dari bentuk tertulis. |
| Persia | `کتاب‌ها`, `نمی‌رفتم`, `کتاب‌هایم` | Bentuk asli mempertahankan karakter pemisah tanpa lebar. Bandingkan jamak, negasi lampau, dan kepemilikan. Penganalisis membedakan pangkal kini dan lampau. |
| Urdu | `کتابوں`, `کتابیں` | Bandingkan kasus oblik dan langsung dalam bentuk jamak serta periksa gender. Pilih bahasa Urdu jika ejaannya ambigu. |
| Arab | `كتب`, `كَتَبَ`, `كُتِبَ`, `كُتُب` | Bandingkan akar dan pola bahasa Arab baku modern. Tanda vokal pendek dapat menyingkirkan tafsiran yang tidak sesuai. |
| Ibrani | `אבדה`, `אָבְדָה`, `אֲבֵדָה` | Bandingkan tafsiran tanpa titik vokal dengan verba dan nomina bertanda vokal. |
| Vietnam | `máy bay`, `vui vẻ` | Sebuah entri dapat memuat satu spasi antarsuku kata. Reduplikasi memakai catatan kamus dan pola nada tertentu. |
| Thai | `โรงเรียน`, `เด็กๆ` | Periksa kata majemuk dan seluruh bagian yang dicakup tanda pengulangan. |

Analisis lokal memproses satu satuan leksikal setiap kali. Spasi di dalam kata bahasa Vietnam, spasi sebelum tanda pengulangan bahasa Thai, dan pemisah tanpa lebar bahasa Persia diperiksa secara terpisah. Editor tidak memecah kalimat yang ditempel menjadi kata-kata. Pola morfologis, kontraksi, dan perubahan bunyi dapat menyebabkan bentuk pada tingkat tertentu berbeda dari bentuk kamus. Catatan simpul menunjukkan kedua bentuk dan kaitannya. Jika bukti terbatas, biarkan kata tetap utuh atau masukkan batas morfem, tahap pembentukan kata, atau pohon dalam kurung siku. [Sumber dan lisensi kamus](../../../public/licenses/multilingual-morphology/README.md)

## Memilih teori dan membandingkan struktur {#选择理论与对比结构}

Pilih dahulu jenis pohon sintaksis. Konstituen, X-bar, dan BPS masing-masing memiliki daftar prasetel sendiri. Untuk empat jenis lainnya, label tombol **Teori** di samping judul berubah menjadi **Keterampilan**.

Pilih **X-bar** dan masukkan `The girl loves sushi.`. Buka **Teori**, pilih **DP TP CP**, lalu buka **Bandingkan**. Pada pohon pembanding, `The` menempati posisi D dan `girl` berada di dalam frasa nomina NP yang menjadi komplemen D. Dalam klausa, subjek bergabung dengan proyeksi berinti T untuk membentuk TP. Akar pohon adalah CP.

Kedua pratinjau menyesuaikan diri dengan ruang yang tersedia. Di layar sempit, pohon asli berada di atas pohon usulan. Gunakan ikon salin di samping teks dalam kurung siku untuk menyalin seluruh struktur tanpa menerapkannya. Jika pohon memiliki lebih dari 240 simpul, hanya teks dalam kurung siku yang ditampilkan dan dapat disalin.

Pilih ikon **Pulihkan bawaan** di samping **Prasetel** untuk memulihkan teori bawaan sesuai jenis pohon. Teori bawaan untuk Konstituen adalah PSG, untuk X-bar adalah NP TP (CP), untuk struktur frasa telanjang adalah BPS, dan untuk pohon morfologi adalah Morpheme-based. Bahasa analisis, pengaturan tampilan, dan prasetel yang disimpan tetap sama.

Setelah dikonfirmasi, klik **Terapkan pada pohon**. Langkah ini dapat dibatalkan dan diulang. Menutup panel akan membatalkan perubahan pohon yang belum diterapkan.

Pilih **Sesuaikan**, atur opsi, lalu masukkan nama. Tekan Enter atau pilih **Simpan** untuk menambahkan prasetel ke **Prasetel saya**. Jenis pohon yang berbeda boleh memakai nama prasetel yang sama.

Pilih salah satu prasetel di **Prasetel saya**. Sesuaikan teori, bahasa analisis, atau tampilan, lalu pilih **Perbarui prasetel** di bagian **Lanjutan** untuk menyimpan dengan nama yang sama. Untuk mempertahankan prasetel asli, masukkan nama lain dan pilih **Simpan sebagai** atau tekan Enter. Jika prasetel sudah diperbarui di perangkat lain, simpan perubahan secara terpisah atau pilih kembali prasetel tersebut untuk memuat pengaturan terbaru.

Di menu, pilih ikon pensil untuk mengganti nama. Tekan Enter untuk menyimpan atau Esc untuk membatalkan. Untuk menghapus, pilih ikon tempat sampah, lalu tempat sampah merah pada baris yang sama. Pilih tanda silang untuk membatalkan. Pohon yang sudah menggunakan prasetel itu tidak berubah.

Jika sinkronisasi GitHub aktif, prasetel sintaksis dan morfologi disinkronkan bersama catatan belajar profil tersebut. Data ini mencakup nama, bahasa analisis, teori, pengaturan tampilan, perubahan nama, dan penghapusan. Mengganti nama saat luring di perangkat lain tidak akan memulihkan prasetel yang telah dihapus. Salinan lama mungkin masih tersimpan di riwayat repositori GitHub. Status aktif tiap keterampilan dan instruksi khusus tersimpan di perangkat.

### Analisis sintaksis {#句法分析}

| pohon | Preset | Analisis yang digunakan |
| --- | --- | --- |
| Konstituen | NP S | Tata bahasa struktur frasa (PSG) memungkinkan percabangan majemuk dan mempertahankan batas klausa. |
| Konstituen | NP S (CP) | Menambahkan CP sesuai jenis klausa, misalnya pada klausa sematan dan kalimat tanya. |
| X-bar | NP TP (CP) | Membedakan inti, proyeksi antara, dan proyeksi maksimal. NP untuk frasa nomina dan TP untuk klausa. |
| X-bar | DP TP (CP) | D menjadi inti ungkapan nominal. D dapat tidak terucap. |
| X-bar | DP TP CP | Menambahkan CP pada analisis sebelumnya untuk klausa utama yang memenuhi syarat. |
| X-bar | GB NP IP CP | Teori Government and Binding (GB) memakai IP, CP, subjek di dalam VP, dan jejak. |
| BPS | BPS | Simpul hasil operasi Merge memakai label intinya. Tingkat X′ dan proyeksi bercabang tunggal dihilangkan. |
| BPS | MP DP vP TP CP | Dalam analisis Program Minimalis (MP) ini, proyeksi diberi label kategori. vP dan salinan bawah ditambahkan jika perlu. |

Dalam prasetel, `(CP)` berarti editor memilih secara otomatis berdasarkan jenis klausa. BPS menggunakan label inti. Jika Anda mengubah opsi sintaksis lanjutan, label kategori mengikuti pengaturan yang Anda pilih.

Di **Lanjutan**, Anda dapat mengatur DP, D kosong, jenis klausa, cakupan CP, subjek di dalam VP, vP, dan percabangan secara terpisah. Atur arah inti untuk seluruh pohon atau per kategori frasa. Arah ini memengaruhi analisis komplemen dan posisi inti yang tidak diucapkan tanpa mengubah urutan kata pada struktur permukaan. Struktur X′ lengkap dan proyeksi BPS bercabang dua. Subjek di dalam VP memerlukan IP atau TP sebagai tujuan perpindahan ke posisi yang lebih tinggi. Jika pengaturan bertentangan, periksa dahulu opsi yang ditandai di panel.

Editor hanya menambahkan proyeksi jika mengenali struktur yang sesuai. Misalnya, `not` dalam `John did not leave.` dapat muncul di NegP dan komplemen predikatif dalam `He is happy.` dapat menggunakan PredP. Kemunculan VoiceP, AspP, ModP, AgrP, NumP, DegP, dan PossP juga bergantung pada analisis. Periksa makna, valensi, dan kontrol sesuai konteks. Bandingkan pengendali PRO dalam `John persuaded Mary to leave.` dan `John promised Mary to leave.`.

Di **Perpindahan**, pilih jejak atau salinan. Salinan bawah diapit tanda kurung sudut dengan indeks yang sama seperti konstituen di atasnya. Di **Tampilan**, atur indeks, panah, salinan bawah, kategori kosong, proyeksi uner dan antara, X⁰, serta gaya tanda prima. Data tersembunyi tetap tersimpan. Pilih kembali opsinya untuk menampilkan data. Setiap prasetel memberi satu contoh analisis untuk pembelajaran. Anda dapat meminta asisten membandingkan hipotesis lain. Aturan lokal hanya memeriksa batasan yang dapat dihitung. Aturan itu tidak dapat membuktikan keabsahan keseluruhan derivasi, interpretasi semantik, atau sistem fitur.

### Analisis morfologi {#形态分析}

**Morpheme-based** mempertahankan tiap tahap pembentukan kata. **Distributed Morphology** memisahkan akar yang memiliki bukti kategori dari unsur pemberi kategori. Pilih salah satu dari enam kerangka di **Lanjutan**.

| Kerangka teori | Hal yang perlu diperhatikan pada pohon |
| --- | --- |
| Morpheme-based | Akar, dasar, afiks, dan hierarkinya, termasuk urutan afiksasi yang berbeda untuk kata yang sama. |
| Lexeme-based | Hubungan pembentukan kata antarleksem, kelas kata sebelum dan sesudah proses, serta bentuk infleksi. |
| Item and Arrangement | Satuan dengan batas yang didukung bukti disusun berurutan. Perubahan internal dan reduplikasi mempertahankan struktur masing-masing. |
| Item and Process | Operasi pada bentuk dasar dan hasilnya, misalnya `mouse → mice`. |
| Word and Paradigm | Bentuk kata lengkap, leksem, dan sel yang sesuai dalam paradigma. Misalnya, `went` menghubungkan `GO` dengan kala lampau. Tanda `?` menunjukkan ciri yang belum pasti. Sel lain memerlukan bukti tersendiri. |
| Distributed Morphology | Akar, unsur pemberi kategori, inti fungsional, dan realisasinya pada bentuk permukaan. Pohon `teachers` dapat menampilkan √TEACH, v, n, dan Num. Penyisipan kosakata dan pemilihan alomorf memerlukan bukti dari bahasa yang dianalisis. |

Pilih **Bahasa analisis** terlebih dahulu, lalu masukkan tahap pembentukan kata yang Anda ketahui. Coba `ev → evler → evlerim` dalam bahasa Turki, `buku → buku-buku` dalam bahasa Indonesia, `sulat → sumulat` dalam bahasa Tagalog, atau `k-t-b → kataba` dalam bahasa Arab. Berdasarkan bentuk yang Anda masukkan, editor mencatat afiksasi, penyalinan, penyisipan, atau pemaduan unsur secara berselang-seling. Tahap ini memberi petunjuk untuk analisis. Jika Anda memasukkan satu kata utuh tanpa membaginya lalu menekan Enter, analisis untuk semua 26 bahasa di menu berlangsung di perangkat. Jika kamus gagal dimuat, kata tersebut tidak dikirim ke AI.

## Menggunakan asisten AI di editor pohon {#在树内使用-ai-助手}

Pilih ikon gelembung percakapan di ujung bilah alat di kanan atas kanvas untuk membuka asisten AI. Ikon ini disembunyikan selama bilah samping terbuka. Pilih **×** di bilah samping atau tekan Esc untuk menutup asisten dan menampilkan kembali ikonnya. Di komputer, seret tepi bilah samping untuk mengatur lebar. Percakapan dan teks yang belum dikirim tetap ada saat Anda masuk atau keluar dari mode layar penuh. Dalam mode layar penuh, tekan Esc sekali untuk menutup asisten, lalu sekali lagi untuk keluar dari mode layar penuh.

Klik ikon pena yang terdapat di bagian judul **Obrolan baru**. Pertahankan dialog yang ada, dan mulailah dari awal. Klik ikon jam untuk membuka **Riwayat obrolan**. Pilih salah satu dialog dari karya saat ini untuk melanjutkan pertanyaan. **Pengaturan asisten → Hapus percakapan** hanya akan menghapus dialog yang sedang berlangsung. Membuka riwayat dialog atau beralih antara dialog-dialog tersebut tidak akan mempengaruhi model atau struktur data yang ada.

Pohon struktur, Menulis, dan Teman hari ini menggunakan model Menulis dan tingkat penalaran yang sama di profil aktif. Jika Anda tidak menetapkan model khusus untuk Menulis, model bawaan umum akan digunakan. Pilih sumber model di [Pengaturan → Asisten AI](https://lingfern.com/settings/assistant).

- **API** Simpan kunci. Tambahkan model dari daftar atau masukkan ID model dan konfirmasikan. Lalu pilih model tersebut untuk menulis.
- **Server MCP → Agen eksternal** Klik **Salin instruksi penyiapan**. Dalam 5 menit, kirim [petunjuk](../../../docs/lingfern-agent.en.md) secara pribadi ke agen yang bisa mengirim permintaan HTTP dari sisi server dan terus menerima tugas. Biarkan sesi tetap terbuka. Setelah terhubung, Lingfern otomatis memilih agen tersebut dan model yang tersedia. Cocokkan kode koneksi di tab semula sebelum mengirim permintaan. Pemasangan melalui situs tidak memerlukan instalasi lokal. Klien yang hanya mendukung MCP asli bisa memakai [jalur akses dengan otorisasi tersendiri](../../../docs/mcp-clients.md#use-a-native-mcp-connector). Dengan OAuth, agen tidak menerima kode pemasangan. Periksa klien yang diizinkan dan model di Lingfern sebelum mengirim permintaan.

Model API dan agen eksternal tersedia dalam menu yang sama. Penggeser muncul jika tingkat penalaran dapat diatur. Tombol petir muncul jika model mendukung **Mode cepat**. Mode ini awalnya nonaktif dan dapat meningkatkan penggunaan kuota atau biaya jika diaktifkan. Untuk membaca bahan eksternal, buka **Server MCP** di menu asisten. Jalankan alat secara manual atau tawarkan alat untuk permintaan berikutnya. Periksa argumen dan hasilnya setiap kali. Keluaran alat hanya menjadi referensi dan tidak dapat mengubah simpul atau kerangka analisis secara langsung.

- Jelaskan tugas dengan kata-kata Anda sendiri. Tanyakan “Mengapa ini NP?” untuk meminta penjelasan atau “Apa yang berbeda jika dianalisis sebagai DP?” untuk membandingkan dua analisis. Untuk mengubah pohon, katakan “Gunakan analisis DP kali ini” atau “Periksa dan langsung perbaiki kesalahannya”. Untuk membuat pohon terpisah, kirimkan kalimat atau bentuk kata beserta permintaan Anda. Periksa hasilnya karena model mungkin keliru menafsirkan maksud yang tersirat.
- Dalam `[S [NP Birds] [VP sing]]`, Anda dapat menandai fungsi subjek dengan mengubah `NP` menjadi `NP-SBJ`. Beralih ke analisis DP juga memerlukan penyesuaian struktur proyeksi. Jika Anda hanya mengganti nama `NP` menjadi `DP`, perubahan ditolak saat validasi dan pohon asli tetap utuh.
- Secara bawaan, asisten dapat menangani seluruh pohon. Pilih satu simpul untuk membatasi perubahan pada **Subpohon terpilih** yang ditampilkan di kolom pesan. Proyeksi lokal dapat mengubah satu konstituen saja. Buka **Diterapkan** atau **Perubahan** dalam balasan untuk memeriksa perubahan simpul. Anda dapat mengurungkan perubahan dari balasan terkait selama perubahan itu masih merupakan suntingan terakhir. Editor juga menyediakan **Urungkan** dan **Ulangi**.
- Instruksi sekali pakai hanya memengaruhi analisis pada giliran itu. Anda juga dapat mengatakan “Gunakan X-bar sepanjang percakapan ini” atau “Mulai sekarang gunakan IP untuk pohon ini”. Preferensi percakapan berlaku di halaman yang sedang dibuka. Pengaturan pohon disimpan bersama drafnya.
- **Tinjau dengan AI** hanya menampilkan temuan dan saran. Pilih simpul untuk melihat letaknya. Terima saran satu per satu atau gabungkan saran yang sesuai satu sama lain. Jika ada daftar alternatif, Anda dapat mengatakan “yang kedua” atau “tidak satu pun”. Saat analisis lain diterapkan, pohon asli dan alternatif lain yang valid tetap tersimpan. Pilih **Koreksi dengan AI** lalu kirim permintaan untuk memperbaiki kesalahan yang jelas. Satu langkah yang tidak valid menghentikan seluruh rangkaian perubahan.
- Dalam semua bahasa, asisten meninjau, mengoreksi, dan menyunting pohon sesuai jenis pohon dan teori yang berlaku di kanvas. Pengaturan analisis yang belum diterapkan hanya berlaku untuk pohon baru. Jika subpohon memiliki teori sendiri, teori itu tetap berlaku di dalam subpohon tersebut. Pemeriksaan mencakup struktur internal frasa yang dilipat menjadi segitiga.
- Sebagai contoh, pohon GB tetap menggunakan IP meskipun analisis lain menggunakan TP. Jika kategori inti pada pohon X′ berubah, proyeksi antara dan frasa terkait juga perlu disesuaikan. Jika suatu usulan bertentangan dengan pengaturan saat ini, hasil tinjauan tetap menampilkan alasannya tetapi opsi untuk menerapkannya dinonaktifkan. Pertimbangkan usulan secara terpisah jika saling bertentangan saat digabungkan.
- Keterampilan sintaksis dan morfologi mencakup penguraian, peninjauan, penyuntingan, penjelasan, dan analisis ambiguitas. Sintaksis juga menyediakan uji konstituensi, sedangkan morfologi menyediakan analisis pembentukan kata. Di **Teori → Keterampilan**, aktifkan atau nonaktifkan tugas dan tambahkan petunjuk khusus. Gunakan `/`, `@`, atau **＋** untuk memilih keterampilan atau paket bagi permintaan ini. Nama dan petunjuk bawaan menggunakan bahasa Inggris. Anda juga dapat mencari dengan bahasa antarmuka. Ekstensi yang diimpor di Menulis terpisah dari petunjuk editor pohon.
- Jika pohon atau teks sumber tersedia, Anda dapat memilih keterampilan lalu mengirimnya tanpa menulis permintaan. Misalnya, ketik “/Ambiguitas” dalam antarmuka bahasa Indonesia atau `/歧义分析` dalam bahasa Mandarin sederhana. Pilih **Structural Ambiguity** atau **Morphological Ambiguity** sesuai mode, lalu tekan Enter. Memilih keterampilan saja tidak mengirim permintaan. Setelah Anda mengirimnya, asisten menjelaskan berbagai tafsiran dalam bahasa antarmuka tanpa mengubah pohon. Kirim keterampilan penyuntingan saja untuk memperbaiki kesalahan yang jelas. Jika hanya ada teks sumber, gunakan keterampilan penguraian untuk membuat pohon. Tambahkan instruksi jika Anda ingin membatasi pertanyaan atau menentukan bahasa jawaban.
- **Pengaturan asisten → Tinjau otomatis setelah dibuat** awalnya nonaktif dan hanya berlaku di halaman yang sedang dibuka. Satu tinjauan baca saja berjalan setelah Anda mengirim kata, kalimat, atau frasa dalam teks biasa secara manual dan pohonnya berhasil dibuat. Mengetik, menyeret simpul, berganti mode, atau mengimpor berkas tidak memicu tinjauan otomatis. Tinjauan otomatis dan manual mempertahankan pohon asli. Catatan muncul dalam percakapan. Tombol untuk menerapkan perubahan hanya muncul pada usulan yang lolos validasi.
- Saat Anda mengirim permintaan dalam percakapan, penyedia API atau agen eksternal yang dipilih menerima teks sumber, pohon saat ini, bagian yang dipilih, pengaturan analisis, petunjuk tugas, pilihan yang tertunda, dan pesan terbaru. Bagian yang dipilih membatasi lokasi penyuntingan, tetapi analisis masih dapat mempertimbangkan seluruh pohon. Untuk pohon besar, simpul terpilih, leluhurnya, dan simpul di dekatnya diutamakan. Asisten dapat mengambil konteks sekitar satu kali lagi bila perlu. Draf sebelum konversi tidak disertakan. Jangan sertakan kredensial dalam teks sumber, pohon, atau petunjuk khusus.
- Asisten akan memverifikasi koneksi pohon, bentuk kata atau urutan kata, kutipan, aturan keras dari teori saat ini, serta status draft saat permintaan. Kesalahan data dan konflik yang jelas akan mencegah penulisan. Perlu konteks, analisis opsional, dan perbedaan penandai murni akan diberikan untuk review. Respons henti, gagal, kadaluwarsa, dan operasi melebihi batas tidak akan menggantikan pengeditan saat ini. Jika parameter alat salah, asisten akan secara otomatis meminta perbaikan maksimal sekali. Pemeriksaan hanya membaca dapat menggunakan jawaban teks dari model yang sama. Jika koneksi terputus atau permintaan melebihi waktu, konfirmasi konten saat ini kemudian klik **Coba lagi**.

## Menyimpan, memindahkan, dan mengekspor {#保存迁移和导出}

- Setiap profil lokal menyimpan draf, simpul terpilih, obrolan, dan riwayat tindakan untuk setiap pohon secara terpisah. Setelah halaman dimuat ulang, Anda dapat membatalkan hingga 10 langkah dan mengulangi hingga 10 langkah, tergantung ruang yang tersedia. Setelah memuat ulang halaman atau membuka kembali editor, Anda tidak dapat lagi mengurungkan tindakan mengosongkan pohon. Draf tanpa nama dan obrolannya tetap di perangkat ini. Cadangan profil tidak menyertakan obrolan.
- Jika jendela lain mengubah draf, penyimpanan otomatis berhenti. Sebelum memuat ulang halaman, ekspor pohon sebagai JSON dan salin teks yang belum diubah menjadi pohon. Setelah dikonfirmasi, draf terakhir yang tersimpan di perangkat ini akan terbuka.
- Pilih **Simpan** dan beri nama berbeda pada setiap analisis agar dapat dibuka kembali dari riwayat di Pustaka. Riwayat menampilkan 100 entri unik terbaru dari kamus, kamus penggunaan bahasa Inggris, bagan IPA, dan pohon secara keseluruhan. Nama `Lesson` dan `Lesson.pdf` menghasilkan dua entri terpisah.
- Di **Riwayat pencarian** Pustaka, pilih nama untuk membuka pohon bawaan. Jika isinya berbeda, buka **Pohon bernama sama yang disimpan di perangkat lain** dan pilih berdasarkan tanggal dan waktu untuk mengunduh berkas JSON. Dari setiap perangkat, hanya salinan terakhir yang dapat diverifikasi dan belum dihapus yang bisa ditampilkan. Salinan tersebut mungkin berupa draf lama. Menghapus entri juga menghapus semua salinan dengan nama itu yang sudah disinkronkan hingga saat tersebut. Unduh dahulu salinan yang ingin Anda simpan.
- ZIP profil menyertakan salinan pohon yang sudah diberi nama. Jika sinkronisasi aktif, salinan ini disinkronkan bersama riwayat pencarian. Setiap paket sinkronisasi dibatasi hingga 250 KiB termasuk metadata. Jika paket berisi satu pohon saja sudah melebihi batas ini, salinannya hanya tersimpan di perangkat ini. Ekspor pohon penting secara terpisah dalam format JSON.
- Obrolan tersimpan yang memenuhi syarat disinkronkan bersama catatan belajar. Di perangkat lain, buka salinan pohon yang sama dan pilih percakapan di **Riwayat obrolan**. Hanya teks percakapan dan ringkasan perubahan yang disinkronkan. Langkah penyuntingan asli tidak dapat dijalankan ulang. Jika pohon yang disimpan tidak memiliki kolom analisis, editor mendeteksi bahasa dari teks pada simpul daun serta mempertahankan struktur dan simpul aslinya.
- **Salin teks** hanya menyalin isi pohon. Pohon dependensi memakai satu baris per unsur, sedangkan pohon lain memakai kurung siku berlabel. Nomor otomatis untuk membedakan label yang sama tidak ikut disalin. Saat panah perpindahan ditampilkan, indeks bersama untuk perpindahan frasa tetap disalin walaupun disembunyikan di kanvas. Tempel satu pohon saja tanpa baris penjelas. Gunakan JSON untuk mempertahankan struktur, teori, dan pengaturan tampilan.
- Jika nama berkas bawaan terlalu panjang, editor otomatis menyingkatnya dan menambahkan kode pendek. Anda dapat mengganti namanya sebelum menyimpan tanpa mengubah pohon.
- Di **Ekspor**, klik ekstensi di samping nama berkas dan pilih **LaTeX**.
- **Menyisipkan pohon ke dalam makalah** — Pilih **Salin preambel** dan tempelkan isinya sebelum `\begin{document}`. Lalu pilih **Salin kode pohon** dan tempelkan kode di tempat pohon akan ditampilkan.
- **Mengompilasi pohon secara terpisah** — Pilih **Salin dokumen lengkap** dan tempelkan isinya ke berkas `.tex` kosong, atau pilih **Unduh** untuk menyimpan kode sumber yang sama. Kompilasi berkas dengan XeLaTeX.
- Instalasi lengkap TeX Live dapat mengompilasi pohon dalam semua 26 bahasa analisis. Kami menyarankan XeLaTeX atau LuaLaTeX. Untuk pdfLaTeX, peramban menyertakan bentuk beberapa karakter dan teks yang dapat dicari di preambel. Setelah mengubah label, unduh ulang berkas atau salin ulang kedua bagian. Jika peramban memblokir pembacaan kanvas, gunakan XeLaTeX atau LuaLaTeX.

  | Lingkungan yang disalin | Preambel dokumen |
  | --- | --- |
  | `\begin{forest}` | `\usepackage{forest}` `\useforestlibrary*{linguistics}` |
  | `\begin{dependency}` | `\usepackage{tikz-dependency}` |
  | `\begin{tikzpicture}` | `\usepackage{tikz}` |

- LaTeX mempertahankan pengaturan tampilan dan catatan morfologi yang sedang terbuka. Subskrip dan superskrip pada label simpul ditata sesuai formatnya. Karakter khusus lain ditulis dengan kode escape. Untuk panah perpindahan, busur dependensi bertingkat, atau beberapa label cabang, koordinat TikZ mempertahankan susunan lapisan dan arah garis penghubung. TikZ juga digunakan jika Anda mengatur sendiri warna, fon, ukuran, perataan, jarak antartingkat, segitiga, atau garis ke simpul daun. Pohon yang sangat dalam atau lebar disesuaikan skalanya secara otomatis.
- Saat perlu mengedit kembali, ekspor **JSON**, salin isi file ke kotak masukan asli dan tekan Enter untuk membukanya kembali. Format JSON tetap menyimpan ID node, hierarki, kelas kata, catatan, hubungan, konvensi analisis, teori, dan pengaturan tampilan pohon. JSON yang dihasilkan mungkin masih mengandung draft dari tahap awal, sehingga sebelum dibagikan, periksa kembali seluruh isi tersebut. File ini tidak mencakup percakapan dan kunci akses. Tanda kurung hanya menunjukkan label dan hierarki, tidak dapat menyimpan semua atribut. SVG, PNG, WebP, JPEG, dan PDF digunakan untuk tampilan. Disarankan menggunakan SVG untuk pohon besar.
- Satu pohon dapat memuat hingga 5.000 simpul dan 1.000 tingkat, dengan maksimal 200 karakter per label. Jika teks atau catatan melebihi kapasitas konteks asisten atau draf lokal, ekspor JSON terlebih dahulu. Batas impor adalah 4.000.000 unit kode UTF-16, termasuk spasi dan pergantian baris. Jika berkas terlalu besar, simpan berkas asli dan persingkat catatan yang panjang di salinannya sebelum mengimpor salinan tersebut.

## Referensi teori {#理论参考}

[Bab X′ dalam Essentials of Linguistics](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/x-bar-theory-introduction/) membahas inti dan proyeksi. [Bab uji konstituen](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/identifying-phrases-constituency-tests/) menjelaskan cara memeriksa batas konstituen dengan beberapa uji. Untuk analisis DP, lihat [penelitian Abney tentang frasa nomina](https://dspace.mit.edu/bitstream/handle/1721.1/14638/18147826-MIT.pdf#page=3). Untuk perpindahan, seleksi, pengangkatan, dan kontrol, lihat [catatan kuliah sintaksis MIT](https://ocw.mit.edu/courses/24-902-language-and-its-structure-ii-syntax-fall-2003/pages/lecture-notes/). [Catatan Minimalist Inquiries](https://ocw.mit.edu/courses/24-952-advanced-syntax-spring-2007/9f8a608c5dbdebc17fad85a6031e7429_minimalist_hdt.pdf) menyajikan salah satu analisis Merge dan Agree.

Pembedaan model morfologi dapat dibandingkan dengan [Model Deskripsi Sintaks Hockett](https://babel.ucsc.edu/~hank/Hockett.pdf#page=1) dan [Diskusi Teoritis dalam Introducing Morphology](https://www.cambridge.org/highereducation/books/introducing-morphology/301B4B3CEB4045756E2112603B719426/theoretical-challenges/D15CDE4D340350614F619B5B31D588A2). Morphologi distribusi dapat dilihat dalam [Pembahasan Antarmuka Sintaks dan Morfologi oleh Embick dan Noyer](https://academic.oup.com/edited-volume/28175/chapter-abstract/213049359) serta [Kajian tentang Insertion dan Blocking Kata oleh Marantz](https://web.mit.edu/marantz/Public/StonyBrook/MarantzBlckngHO.pdf).

---
title: "Kursus komunitas dalam ZIP dan akses luring"
description: "Periksa sumber, lisensi, atribusi, dan persyaratan impor ZIP. Temukan teks dan rekaman menurut topik."
---

## Memasang berkas ZIP {#installing-a-zip}

Di [Pustaka](https://lingfern.com/library), pilih **Impor sumber daya → Impor ZIP**. Anda dapat memilih hingga 100 arsip dengan ukuran maksimal 100 MiB per berkas. Lingfern memeriksa jumlah dan ukuran berkas terlebih dahulu, lalu memverifikasi dan memasangnya satu per satu. Jika terjadi kesalahan atau Anda membatalkan proses, paket yang sudah terpasang tetap tersedia. Periksa jumlahnya dan impor ulang hanya paket yang belum terpasang.

Setiap profil dapat memuat hingga 100 paket bacaan khusus dan 100 paket menyimak khusus. ZIP yang memuat kedua jenis korpus dihitung satu kali pada setiap batas. Jika salah satu batas tercapai, buka **Pelajaran terpasang**, pilih **Hapus** di samping paket, lalu konfirmasi. Tindakan ini menghapus seluruh paket dari profil ini, termasuk pelajaran dan media. Riwayat belajar dan profil lain tidak terpengaruh.

| Jenis berkas | Cara menggunakan |
| --- | --- |
| ZIP berisi paket topik atau pelajaran komunitas | Impor berkas asli ke profil yang akan menggunakan pelajaran itu. Simpan ZIP untuk pemulihan. |
| ZIP dari katalog unduhan publik saat ini | Impor tanpa mengemas ulang. Peramban mencocokkan arsip dengan katalog dan memeriksa setiap berkas di dalamnya. Semua profil dalam peramban itu dapat menggunakan sumber daya publik yang telah dipasang. |
| Sumber daya berlabel **Hanya unduhan langsung, tanpa ZIP** | Pilih sumber daya di **Konten luring**, lalu tekan **Unduh**. Cara ini berlaku untuk AJ-BERT, kedua paket Stanza, dan Hol-CCG. |
| Arsip profil, Menulis, atau pendamping | Pulihkan arsip profil melalui [Cadangan](../../../README.md#readme-backup), arsip dokumen melalui [Menulis](../../../docs/writing.md#storage-and-exchange), dan arsip pendamping melalui [editor Teman hari ini](../../../docs/growth.md). |

## Format ZIP kursus komunitas {#building-a-community-lesson-zip}

Lihat [contoh paket yang sudah diuji](../../../tests/communityPack.test.ts) dan [skema pelajaran](../../../src/shared/content.ts). Letakkan berkas JSON berformat UTF-8 di tingkat teratas ZIP. Gunakan Store atau Deflate. Sertakan jalur pada setiap berkas media tanpa membungkus seluruh isi dalam satu folder atau membuat entri direktori terpisah. [Validator](../../../src/data/communityPack.ts) menerima hingga 2.000 entri dengan ukuran total maksimal 300 MiB setelah diekstrak.

| File | Isi yang diperlukan |
| --- | --- |
| `manifest.json` (≤ 64 KiB) | Tetapkan `format` ke `lingfern-community-content` dan `language` ke `en`. Salin nilai `version` dari [contoh manifes](../../../tests/fixtures/community-zip.ts). Gunakan 1–64 karakter untuk `id` (a–z, 0–9, dan tanda hubung), diawali huruf atau angka. Cantumkan tingkat sasaran pelajaran di `levels` dan jumlah seluruh materi di `materialCount`. Untuk setiap berkas lain, catat jalur, ukuran dalam `bytes` setelah diekstrak, dan hash `sha256` dalam heksadesimal huruf kecil di `files`. |
| `sources.json` (≤ 1 MiB) | Daftar sumber 1–100 dengan ID unik. Masing-masing membutuhkan `id`, `title`, `author`, `license` dan `attribution`. Gunakan HTTPS untuk opsi `sourceUrl`. |
| `lessons.json` | Maksimal 5 MiB, 50 pelajaran dengan ID unik, dan 100 materi secara keseluruhan. Setiap pelajaran memerlukan `sourceId` yang valid, kolom `teaching` dan `workedExample`, serta minimal dua materi yang masing-masing memiliki `rootId`. Isi `hints` dengan tepat tiga petunjuk untuk setiap soal pada materi pertama. Kolom multibahasa memerlukan ketiga kunci `en`, `zh-Hans`, dan `zh-Hant`. Daftar boleh kosong hanya jika paket memuat korpus bacaan atau lisan yang lolos pemeriksaan. |
| Entri opsional | `dictionary.json` (≤ 1 MiB) dapat berisi hingga 1.000 entri yang terdiri dari istilah, definisi, contoh, dan ID sumber. Referensikan setiap file media dari konten dan cocokkan dengan hash. Gunakan jalur seperti `media/clip-1.mp3` (≤ 20 MiB) atau `media/map.png` (≤ 2 MiB). |

Saat menyiapkan `lessons.json`, abaikan `generation` pada pelajaran dan `quantity` pada tiap materi. Kolom yang disertakan harus lolos validasi. Proses impor mengabaikan `generation` dan hanya menyimpan `quantity` jika setiap materi dalam pelajaran itu memiliki laporan jumlah soal.

Dalam satu pelajaran, ID materi, nilai `rootId`, dan ID soal harus unik di kategori masing-masing. Batas dalam unit kode UTF-16 adalah 160 untuk ID materi, 85 untuk `rootId` sebelum impor, dan 80 untuk ID soal serta `variantGroup`.

Pilihan jawaban, kutipan pendukung, langkah yang harus diurutkan, dan label baris harus berbeda dalam setiap kategori. Menambah spasi saja tidak cukup. Untuk setiap isian, tandai letak kata atau frasa yang dihilangkan secara tepat dalam teks sumber. Semua jawaban yang diterima harus memenuhi batas jumlah kata untuk isian tersebut.

Untuk soal melengkapi kalimat, isian rumpang, dan tabel, pertahankan bentuk asli kata dan angka dalam `answer`, termasuk tanda hubung opsional, pemisah baris tanpa lebar, dan penanda arah teks. Pada umumnya, bentuk asli dicantumkan dalam `accepted`. Tambahkan bentuk yang terlihat hanya jika penilaian membedakan keduanya. Setiap entri harus memuat karakter yang terlihat. Biarkan teks sumber tetap utuh agar posisi kutipan tidak bergeser. Hindari karakter kontrol seperti `NUL`. Peserta harus dapat membedakan pilihan dan mengetik jawaban tanpa karakter tak terlihat di antara huruf Latin atau angka.

Untuk `completion`, sertakan seluruh bilangan beserta tandanya dalam kutipan. Jika teks memuat `12 500` dan Anda hanya mengutip `500`, impor akan gagal. Bedakan pemisah desimal Arab `٫` dari pemisah ribuan `٬`. Jika bentuk yang terlihat perlu ditambahkan secara terpisah, ganti `٫` dengan `.` dan `٬` dengan `,` pada bentuk itu. `-US $5` dan `US$-5` dianggap sebagai jawaban yang sama, jadi cantumkan satu saja di `accepted`. Pecahan campuran `2½` juga dapat ditulis `2 1/2`. Pecahan `21/2` berarti 21 dibagi 2.

Saat mengutip `1.2e−3`, sertakan pangkatnya. Bedakan `10³` dari `103`. Saat melengkapi kalimat atau mengisi bagian rumpang, jika jawaban yang benar adalah `£5`, sistem menerima `5` dan menolak `€5`. Sistem membedakan `5%`, `5‰`, dan `5°`. Untuk `completion` dan `gap-fill`, jika angka yang sama muncul dengan satuan berbeda, tunjuk lokasi yang tepat. Satuan di sebelahnya tetap berlaku meskipun hanya angkanya yang dikosongkan. Paket tidak dapat diimpor jika simbol mata uang, rasio, atau derajat bertentangan dengan teks asli. Jika hanya angka `5` yang dikosongkan dalam `USD 5`, jawaban `$5` benar dan `€5` salah. Tulis kode mata uang dengan huruf kapital, misalnya `CHF 5`.

Untuk angka tanpa simbol seperti `5` dalam “5 seats”, jawaban tidak boleh menambahkan simbol mata uang, persen, atau derajat. Jika satuan ditulis dengan kata-kata dan Anda ingin menerima simbolnya, tambahkan bentuk dengan simbol yang sesuai ke `accepted`.

Jika soal `completion` hanya mengosongkan angka `5` dalam `5 percent`, gunakan `"answer": "5", "accepted": ["5%"]` agar `5` dan `5%` sama-sama diterima. Jika keduanya dicantumkan dalam `accepted`, impor gagal karena kedua bentuk itu dianggap duplikat.

Untuk penilaian AI, batasi pertanyaan dan penjelasan masing-masing hingga 4.000 unit kode UTF-16 serta setiap kriteria hingga 1.800 unit. Penilaian menggunakan kriteria dan penjelasan dalam bahasa yang ditampilkan di latihan. Lingfern melewati soal yang melampaui batas ini atau ukuran maksimum permintaan. Jawaban yang dikirim tetap dapat ditinjau.

Beberapa pelajaran dapat menggunakan `rootId` yang sama. Materi tersebut muncul sekali dalam daftar, beserta nama pelajaran terkait. Pilihan dapat memuat hingga 32 ID. Panjang JSON pengaturan, termasuk topik dan jenis soal, dibatasi hingga 6.000 unit kode UTF-16. Pelajaran yang lebih besar tetap dapat dibuka dari daftar tugas.

Jika pemilihan otomatis tidak mencakup semua materi pelajaran buatan penulis dan semua soal sesuai dengan filter, latihan dapat memakai soal asli. Jika ada lebih dari 10.000 soal, sistem mengambil sampel secara proporsional dan mempertahankan soal pertama dan terakhir tiap materi. Bagian-bagian satu soal tetap bersama. Pelajaran yang diimpor tetap utuh.

Saat mengimpor, Lingfern memeriksa referensi dan media, lalu menandai pelajaran sebagai draf. Impor yang berhasil hanya memastikan kompatibilitas berkas. Periksa izin penggunaan sumber dan kelayakannya untuk pembelajaran secara terpisah. Paket korpus khusus memiliki persyaratan format dan pemberitahuan tersendiri.

## Mengunduh bahan bacaan dan simakan berdasarkan topik {#reading-and-listening-topic-downloads}

Simpan bukti yang diwajibkan oleh [panduan korpus](../../../content/corpus/README.md). Sebelum membuat ulang paket referensi yang berubah, tambahkan paket lama yang masih dibutuhkan klien yang didukung ke [daftar paket yang dipertahankan](../../../content/retained-resource-packs.json). Gunakan `npm run corpus:rebuild-packs` untuk membuat ulang dan memverifikasi paket dari bahan yang telah ditinjau. Perintah ini menghapus arsip yang sudah tidak digunakan.

Jika isi ZIP berubah, gunakan URL baru. Ikuti [panduan rilis](../../../docs/release-runbook.md) untuk menempatkan berkas beserta katalog yang sesuai di lingkungan praproduksi.

### Berkas sumber paket topik {#reproducing-package-inputs}

Gunakan [pengemas konteks pembelajaran](../../../scripts/teaching-source-packs.mjs) dengan `private/corpus/teaching-contexts/inputs.json`. Untuk [perluasan topik](../../../scripts/topic-expansion-packs.mjs), simpan salinan asli, audio yang dipulihkan, keterangan sumber, data penyelarasan, dan [bukti peninjauan](../../../docs/history/README.md) secara terpisah dari salinan proyek. Periksa masukan dengan `--check` sebelum membuat ulang paket.

Untuk masukan dalam jumlah besar, ganti jalur dan jumlah bagian pada contoh di bawah dengan direktori ekspor yang telah diverifikasi dan jumlah bagian yang dipertahankan. Cocokkan isi berkas hasilnya dengan catatan verifikasi paket yang tersedia.

```sh
CORPUS_BULK_EXPORT=private/corpus/verified-export
RETAINED_READING_SHARDS=8
node scripts/topic-expansion-packs.mjs \
  "$CORPUS_BULK_EXPORT/reading-complete" "$CORPUS_BULK_EXPORT/reading-reviewed" \
  "$CORPUS_BULK_EXPORT/listening-recovered" --append-after="$RETAINED_READING_SHARDS" --bulk-reading \
  --listening-review="$CORPUS_BULK_EXPORT/listening-adjudication.json" --check
```

## Struktur paket topik {#topic-package-structure}

[Data bacaan](../../../src/core/corpus.ts) · [Data simakan](../../../src/core/spokenCorpus.ts) · [Validasi ZIP](../../../src/data/zip.ts) · [Validasi paket](../../../src/data/communityPack.ts) · [Katalog](../../../src/shared/resourceCatalogue.ts)

Untuk materi Project Gutenberg, Wikipedia, dan VOA, cocokkan ID sumber dan ID karya dengan tautan ke teks asli, unduhan, dan lisensi. Di Wikipedia, periksa juga artikel yang memuat revisi tersebut. Latihan baru melewati entri dalam paket terpasang yang datanya tidak cocok. Latihan yang sudah disimpan tetap sama.

Simpan setiap kutipan secara terpisah. Gunakan pengenal karya yang sama untuk beberapa rekaman dari karya yang sama. Periksa izin penggunaan, kualitas audio, dan dukungan sumber untuk setiap pertanyaan secara terpisah. Simpan laporan peninjauan dan pertahankan batasan pada materi yang ditangguhkan. Simpan ZIP asli untuk memasang ulang paket setelah profil dipulihkan.

## Sumber referensi {#reference-resources}

[Validator sumber daya publik](../../../src/data/resourcePack.ts) menerima arsip `lingfern-public-resources` terkini untuk grup dan versi yang terdaftar. Setiap ZIP sumber referensi dapat memuat hingga 2.000 entri dengan ukuran maksimum 20 MiB setelah dikompresi dan 40 MiB setelah diekstrak. Hitung `manifest.json` sebagai satu entri dan sertakan jumlah bita berkas itu dalam ukuran total setelah ekstraksi. Batas ZIP ini tidak berlaku untuk grup yang hanya tersedia melalui unduhan langsung. Dalam [katalog runtime](../../../public/resources/catalogue.json), `downloads.packs` mencantumkan ZIP yang dapat diunduh, `offline.groups` mencantumkan berkas setiap grup, dan `sources.packs` mencantumkan paket topik. Paket yang disimpan untuk klien lama belum tentu dapat diinstal dari katalog saat ini.

[Unduh dan impor ZIP](../../../README.md#readme-offline) · [Model sintaks](../../../README.md#readme-syntax-tree) · [Pembangunan ulang model](../../../scripts/tree-neural/README.md) · [Pengemas](../../../scripts/resource-packs.mjs)

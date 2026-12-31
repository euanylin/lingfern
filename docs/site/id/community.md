---
title: "Pembuatan paket ZIP kursus komunitas untuk belajar luring"
description: "Periksa sumber, lisensi, dan atribusi, siapkan kursus yang dapat diimpor, lalu verifikasi teks dan rekaman setiap topik tanpa jaringan."
---

## Memasang berkas ZIP {#installing-a-zip}

Di [Pustaka](https://lingfern.com/library), pilih **Impor sumber daya → Impor ZIP**. Anda dapat memilih hingga 100 arsip dengan ukuran maksimal 100 MiB per berkas. Lingfern memeriksa jumlah dan ukuran berkas terlebih dahulu, lalu memverifikasi dan memasangnya satu per satu. Jika terjadi kesalahan atau Anda membatalkan proses, paket yang sudah terpasang tetap tersedia. Periksa jumlahnya dan impor ulang hanya paket yang belum terpasang.

| Jenis berkas | Cara menggunakan |
| --- | --- |
| ZIP berisi paket topik atau pelajaran komunitas | Impor berkas asli ke profil yang akan menggunakan pelajaran itu. Simpan ZIP untuk pemulihan. |
| ZIP dari katalog unduhan publik saat ini | Impor tanpa mengemas ulang. Peramban mencocokkan arsip dengan katalog dan memeriksa setiap berkas di dalamnya. Semua profil dalam peramban itu dapat menggunakan sumber daya publik yang telah dipasang. |
| Sumber daya berlabel **Hanya unduhan langsung, tanpa ZIP** | Pilih sumber daya di **Konten luring**, lalu tekan **Unduh**. Cara ini berlaku untuk AJ-BERT, kedua paket Stanza, dan Hol-CCG. |
| Arsip profil, Menulis, atau pendamping | Pulihkan arsip profil melalui [Cadangan](../../../README.md#readme-backup), arsip dokumen melalui [Menulis](../../../docs/writing.md#storage-and-exchange), dan arsip pendamping melalui [editor Teman hari ini](../../../docs/growth.md). |

## Membuat ZIP pelajaran komunitas {#building-a-community-lesson-zip}

Lihat [contoh paket yang sudah diuji](../../../tests/communityPack.test.ts) dan [skema pelajaran](../../../src/shared/content.ts). Letakkan berkas JSON berformat UTF-8 di tingkat teratas ZIP. Gunakan Store atau Deflate. Sertakan jalur pada setiap berkas media tanpa membungkus seluruh isi dalam satu folder atau membuat entri direktori terpisah. [Validator](../../../src/data/communityPack.ts) menerima hingga 2.000 entri dengan ukuran total maksimal 300 MiB setelah diekstrak.

| File | Isi yang diperlukan |
| --- | --- |
| `manifest.json` (≤ 64 KiB) | Tetapkan `format` ke `lingfern-community-content`, `version` ke `1`, dan `language` ke `en`. Gunakan 1–64 karakter untuk `id` (a–z, 0–9, dan tanda hubung), diawali huruf atau angka. Cantumkan tingkat sasaran pelajaran di `levels` dan jumlah seluruh materi di `materialCount`. Untuk setiap berkas lain, catat jalur, ukuran dalam `bytes` setelah diekstrak, dan hash `sha256` dalam heksadesimal huruf kecil di `files`. |
| `sources.json` (≤ 1 MiB) | Daftar sumber 1–100 dengan ID unik. Masing-masing membutuhkan `id`, `title`, `author`, `license` dan `attribution`. Gunakan HTTPS untuk opsi `sourceUrl`. |
| `lessons.json` | Maksimal 5 MiB, 50 pelajaran dengan ID unik, dan 100 materi secara keseluruhan. Setiap pelajaran memerlukan `sourceId` yang valid, kolom `teaching` dan `workedExample`, serta minimal dua materi yang masing-masing memiliki `rootId`. Isi `hints` dengan tepat tiga petunjuk untuk setiap soal pada materi pertama. Kolom multibahasa memerlukan ketiga kunci `en`, `zh-Hans`, dan `zh-Hant`. Daftar boleh kosong hanya jika paket memuat korpus bacaan atau lisan yang lolos pemeriksaan. |
| Entri opsional | `dictionary.json` (≤ 1 MiB) dapat berisi hingga 1.000 entri yang terdiri dari istilah, definisi, contoh, dan ID sumber. Referensikan setiap file media dari konten dan cocokkan dengan hash. Gunakan jalur seperti `media/clip-1.mp3` (≤ 20 MiB) atau `media/map.png` (≤ 2 MiB). |

Dalam satu pelajaran, ID materi, nilai `rootId`, dan ID soal harus unik di kategori masing-masing. Batas dalam unit kode UTF-16 adalah 160 untuk ID materi, 85 untuk `rootId` sebelum impor, dan 80 untuk ID soal serta `variantGroup`.

Pilihan jawaban, kutipan pendukung, langkah yang harus diurutkan, dan label baris harus berbeda dalam setiap kategori. Menambah spasi saja tidak cukup. Untuk setiap isian, tandai letak kata atau frasa yang dihilangkan secara tepat dalam teks sumber. Semua jawaban yang diterima harus memenuhi batas jumlah kata untuk isian tersebut.

Untuk soal melengkapi kalimat, isian rumpang, dan tabel, jawaban yang diketik sesuai tampilan harus dianggap benar. Setiap jawaban dalam `accepted` harus memuat karakter yang terlihat. Jika kata yang disalin memuat tanda hubung lunak atau karakter pemisah baris tanpa lebar, tambahkan juga ejaan tanpa karakter itu ke `accepted`. Pertahankan teks asli agar posisi kutipan tidak bergeser.

Untuk `completion`, seluruh angka beserta tanda positif atau negatifnya harus sesuai dengan kutipan sumber. `-US$5` dan `US$-5` dianggap sebagai jawaban yang sama, jadi cantumkan satu saja di `accepted`. Pecahan campuran `2½` juga dapat ditulis `2 1/2`. Pecahan `21/2` berarti 21 dibagi 2.

Beberapa pelajaran dapat menggunakan `rootId` yang sama. Materi tersebut muncul sekali dalam daftar, beserta nama pelajaran terkait. Pilihan dapat memuat hingga 32 ID. Panjang JSON pengaturan, termasuk topik dan jenis soal, dibatasi hingga 6.000 unit kode UTF-16. Pelajaran yang lebih besar tetap dapat dibuka dari daftar tugas.

Jika pemilihan otomatis tidak mencakup semua materi pelajaran buatan penulis dan semua soal sesuai dengan filter, latihan dapat memakai soal asli. Jika ada lebih dari 10.000 soal, sistem mengambil sampel secara proporsional dan mempertahankan soal pertama dan terakhir tiap materi. Bagian-bagian satu soal tetap bersama. Pelajaran yang diimpor tetap utuh.

Saat mengimpor, Lingfern memeriksa referensi dan media, lalu menandai pelajaran sebagai draf. Impor yang berhasil hanya memastikan kompatibilitas berkas. Periksa izin penggunaan sumber dan kelayakannya untuk pembelajaran secara terpisah. Paket korpus khusus memiliki persyaratan format dan pemberitahuan tersendiri.

## Mengunduh bahan bacaan dan simakan berdasarkan topik {#reading-and-listening-topic-downloads}

Simpan bukti yang diwajibkan oleh [panduan korpus](../../../content/corpus/README.md). Sebelum membuat ulang paket referensi yang berubah, tambahkan paket lama yang masih dibutuhkan klien yang didukung ke [daftar paket yang dipertahankan](../../../content/retained-resource-packs.json). Gunakan `npm run corpus:rebuild-packs` untuk membuat ulang dan memverifikasi paket dari bahan yang telah ditinjau. Perintah ini menghapus arsip yang sudah tidak digunakan.

Jika isi ZIP berubah, gunakan URL baru. Ikuti [panduan rilis](../../../docs/release-runbook.md) untuk menempatkan berkas beserta katalog yang sesuai di lingkungan praproduksi.

### Mereproduksi berkas masukan paket {#reproducing-package-inputs}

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

Simpan setiap kutipan secara terpisah. Gunakan pengenal karya yang sama untuk beberapa rekaman dari karya yang sama. Periksa izin penggunaan, kualitas audio, dan dukungan sumber untuk setiap pertanyaan secara terpisah. Simpan laporan peninjauan dan pertahankan batasan pada materi yang ditangguhkan. Simpan ZIP asli untuk memasang ulang paket setelah profil dipulihkan.

## Sumber referensi {#reference-resources}

[Validator sumber daya publik](../../../src/data/resourcePack.ts) menerima arsip `lingfern-public-resources` terkini untuk grup dan versi yang terdaftar. Setiap ZIP sumber referensi dapat memuat hingga 2.000 entri dengan ukuran maksimum 20 MiB setelah dikompresi dan 40 MiB setelah diekstrak. Hitung `manifest.json` sebagai satu entri dan sertakan jumlah bita berkas itu dalam ukuran total setelah ekstraksi. Batas ZIP ini tidak berlaku untuk grup yang hanya tersedia melalui unduhan langsung. Dalam [katalog runtime](../../../public/resources/catalogue.json), `downloads.packs` mencantumkan ZIP yang dapat diunduh, `offline.groups` mencantumkan berkas setiap grup, dan `sources.packs` mencantumkan paket topik. Paket yang disimpan untuk klien lama belum tentu dapat diinstal dari katalog saat ini.

[Unduh dan impor ZIP](../../../README.md#readme-offline) · [Model sintaks](../../../README.md#readme-syntax-tree) · [Pembangunan ulang model](../../../scripts/tree-neural/README.md) · [Pengemas](../../../scripts/resource-packs.mjs)

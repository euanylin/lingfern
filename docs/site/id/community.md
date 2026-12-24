---
title: "Pembuatan paket ZIP kursus komunitas untuk belajar luring"
description: "Periksa sumber, lisensi, dan atribusi, siapkan kursus yang dapat diimpor, lalu verifikasi teks dan rekaman setiap topik tanpa jaringan."
---

## Memasang berkas ZIP {#installing-a-zip}

Dalam [Pustaka](https://lingfern.com/library), pilih **Resource import → Import ZIP**. Pilih hingga 100 arsip secara bersamaan. Lingfern memeriksa jumlah file dan batas 100 MiB per-file sebelum memulai. Kemudian, memverifikasi dan menginstal satu file secara bertahap. Jika file berikutnya gagal atau Anda membatalkan, instalasi yang berhasil tetap tersedia. Periksa jumlah instalasi yang sudah selesai dan coba ulang hanya untuk paket yang hilang.

| Apa yang kamu miliki | Di mana bisa digunakan |
| --- | --- |
| Topik atau pelajaran komunitas ZIP | Impor file asli ke profil yang akan menggunakan pelajaran. Simpan ZIP untuk pemulihan. |
| ZIP dari katalog unduhan umum saat ini | Impor tanpa memaksa pengemasan kembali. Browser memeriksa arsip terhadap katalog dan memverifikasi file-file individu. Sumber daya umum yang terinstal dibagikan oleh profil di browser tersebut. |
| Sumber yang ditandai **Hanya unduh langsung, tidak ZIP** | Pilihnya di bawah **Konten luring** dan pilih **Unduh**. Ini mencakup AJ-BERT, kedua paket Stanza dan Hol-CCG. |
| Sebuah profil, dokumen menulis atau arsip pendamping | Restorekan dalam [Cadangan](../../../README.md#readme-backup), [Menulis](../../../docs/writing.md#storage-and-exchange), atau [editor pendamping](../../../docs/growth.md), masing-masing. |

## Membuat ZIP pelajaran komunitas {#building-a-community-lesson-zip}

Gunakan contoh paket yang telah teruji tersebut ([contoh paket yang telah teruji](../../../tests/communityPack.test.ts)) dan skema pelajaran yang tersedia ([skema pelajaran](../../../src/shared/content.ts)). Letakkan file-file tersebut di bagian akar arsip. Gunakan format JSON dengan UTF-8 sebagai format pengiriman data. Gunakan entri-entri yang disimpan secara biasa, tanpa perlu menggunakan direktori penghubung. [validator](../../../src/data/communityPack.ts) menerima hingga 2,000 entri dan 300 MiB yang diperluas.

| File | Isi yang diperlukan |
| --- | --- |
| `manifest.json` | `format` adalah `lingfern-community-content`, `version` adalah `1` dan `language` adalah `en`. Sediakan `id` dari 1–64 huruf kecil, angka, dan hubung (-) yang dimulai dengan huruf atau angka. Daftar tujuan pelajaran `levels` dan total `materialCount` di seluruh pelajaran. Dalam `files`, peta setiap jalur lain ke `bytes` yang di-dekompresi dan bentuk heksadesimal huruf kecil `sha256`. |
| `sources.json` | Daftar sumber 1–100 dengan ID unik. Masing-masing membutuhkan `id`, `title`, `author`, `license` dan `attribution`. Gunakan HTTPS untuk opsi `sourceUrl`. |
| `lessons.json` | Daftar hingga 50 pelajaran dengan ID unik dan paling banyak 100 bahan materi. Setiap pelajaran perlu memiliki `sourceId` yang valid dan setiap bahan materi perlu memiliki `rootId`. Hanya paket yang mengandung korpus bacaan atau berbicara yang telah diverifikasi dapat menyediakan daftar pelajaran kosong. |
| Entri opsional | `dictionary.json` dapat berisi hingga 1,000 entri yang terdiri dari istilah, definisi, contoh, dan ID sumber. Referensikan setiap file media dari konten dan cocokkan dengan hash. Gunakan jalur seperti `media/clip-1.mp3` atau `media/map.png`. |

Pengimpor memeriksa referensi dan media, lalu menandai pelajaran yang diimpor sebagai draft. Pembaruan impor hanya menjamin kecocokan file. Periksa izin sumber dan kecocokan dalam pengajaran secara terpisah. Format korpus khusus dan peringatan yang diperlukan dijelaskan di bawah ini.

## Mengunduh bahan bacaan dan simakan berdasarkan topik {#reading-and-listening-topic-downloads}

Hindari bukti yang diperlukan oleh [petunjuk corpus](../../../content/corpus/README.md). Sebelum membangun kembali paket referensi yang diubah, tambahkan versi sebelumnya yang masih dibutuhkan oleh klien yang didukung ke [daftar retensi](../../../content/retained-resource-packs.json). Bangun dan verifikasi dari input yang telah ditinjau dengan `npm run corpus:rebuild-packs`. Ini menghilangkan arsip yang sudah usang.

Gunakan URL versi baru setiap perubahan byte ZIP. Ikuti [buku panduan rilis](../../../docs/release-runbook.md) untuk menstagingkan sumber daya secara tepat dengan katalognya.

### Mereproduksi berkas masukan paket {#reproducing-package-inputs}

Gunakan [packager konteks pengajaran](../../../scripts/teaching-source-packs.mjs) dengan `private/corpus/teaching-contexts/inputs.json`. Untuk [peningkatan topik](../../../scripts/topic-expansion-packs.mjs), simpan tangkapan asli, audio yang dipulihkan, kredit, penyesuaian, dan [bukti review](../../../docs/history/README.md) secara terpisah dari snapshot proyek. Periksa input dengan `--check` sebelum membangun ulang.

Untuk himpunan input massal, ganti direktori ekspor yang telah diverifikasi dan jumlah shard yang dipertahankan. Periksa ukuran byte hasilnya terhadap bukti paket yang tersedia.

```sh
CORPUS_BULK_EXPORT=/path/to/verified/export
RETAINED_READING_SHARDS=8
node scripts/topic-expansion-packs.mjs \
  "$CORPUS_BULK_EXPORT/reading-complete" "$CORPUS_BULK_EXPORT/reading-reviewed" \
  "$CORPUS_BULK_EXPORT/listening-recovered" --append-after="$RETAINED_READING_SHARDS" --bulk-reading \
  --listening-review="$CORPUS_BULK_EXPORT/listening-adjudication.json" --check
```

## Struktur paket topik {#topic-package-structure}

[Catatan pembacaan](../../../src/core/corpus.ts) · [Catatan pendengaran](../../../src/core/spokenCorpus.ts) · [Validasi ZIP](../../../src/data/zip.ts) · [Validasi paket](../../../src/data/communityPack.ts) · [Katalog](../../../src/shared/resourceCatalogue.ts)

Jaga kutipan yang berbeda secara terpisah dan pertahankan identitas pekerjaan dasar dalam setiap rekaman. Hak cipta sumber, kualitas audio, dan dukungan terhadap pertanyaan merupakan keputusan yang independen. Simpan laporan evaluasi dan bahan yang disimpan sesuai dengan cakupan aslinya. Simpan ZIP asli untuk pemulihan setelah memulihkan profil pelajar.

## Sumber referensi {#reference-resources}

[Public Resource Validator](../../../src/data/resourcePack.ts) menerima arsip berukuran `lingfern-public-resources` untuk grup dan versi yang tercantum tersebut. Batasnya adalah 20 MiB untuk ukuran arsip yang dikompresi, dan 40 MiB untuk ukuran arsip yang dibuka setelah dikompresi. Periksa [katalog runtime](../../../public/resources/catalogue.json) untuk ZIP yang dapat diunduh di bawah `downloads.packs`, daftar file individu di bawah `offline.groups` dan paket topik di bawah `sources.packs`. Paket yang disimpan untuk klien lama tidak perlu dapat diinstal dari katalog saat ini.

[Unduh dan impor ZIP](../../../README.md#readme-offline) · [Model sintaks](../../../README.md#readme-syntax-tree) · [Pembangunan ulang model](../../../scripts/tree-neural/README.md) · [Pengemas](../../../scripts/resource-packs.mjs)

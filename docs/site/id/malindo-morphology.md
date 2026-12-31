---
title: "Kamus morfologi bahasa Melayu dan Indonesia"
description: "Pelajari cara menggabungkan MALINDO Morph dan Wordnet Bahasa serta keterbatasan analisis imbuhan, reduplikasi, dan bentuk ambigu dalam kedua bahasa."
---

Kontributor Lingfern menyesuaikan kamus bersama di `content/morphology-malindo.json` dari sumber-sumber berikut. Data yang disesuaikan diberikan di [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) dengan [syarat lengkap](../../../public/licenses/lingfern/CC-BY-4.0.txt) serta notifikasi hak cipta dan izin Wordnet Bahasa. Simpan hak cipta ini, identifikasi perubahan, dan sertakan peringatan yang relevan saat mendistribusikan kembali.

## Sumber dan perubahan {#sources-and-changes}

- [MALINDO Morph · 2024](https://github.com/matbahasa/MALINDO_Morph/tree/e3ab07c435343d39d6ab3cb87cd9ba57c27f49d3), Hiroki Nomoto, Hannah Choi, David Moeljadi & Francis Bond. [Dokumentasi dan pernyataan lisensi · CC BY 4.0](https://github.com/matbahasa/MALINDO_Morph/blob/e3ab07c435343d39d6ab3cb87cd9ba57c27f49d3/readme.md). Nomoto et al. (2018), *MALINDO Morph*. Nomoto (2020), [Towards genuine stemming and lemmatization in Malay/Indonesian](https://www.anlp.jp/proceedings/annual_meeting/2020/pdf_dir/F4-3.pdf).
- [Wordnet Bahasa](https://github.com/omwn/omw-data/tree/406bf83b3c507a3d1f26e88252d5d66893fd36bf/wns/msa) dari Open Multilingual Wordnet. Hak cipta 2011–2015 Francis Bond dan kontributor. Pernyataan hak cipta asli dari [MIT](../../../public/licenses/malindo-morphology/Wordnet-Bahasa-MIT.txt) mencantumkan semua pemegang hak cipta. Field lemma Bahasa Indonesia dan Bahasa Melayu Standar memberikan bukti terpisah terhadap keanggotaan bahasa dan kata kerja. Definisi dikecualikan.
- Lingfern memilih baris MALINDO yang sudah diperiksa (`cc` dan `ec`) dari Kamus, Leipzig, Frogstory-David, dan Melayu-Standard-Lisan. Ejaan dan analisis disaring, bentuk serta keluarga kata dicocokkan dengan kedua leksikon, lalu aturan ejaan dan kelas kata diterapkan. Setiap jalur diverifikasi dengan membentuk kembali wujud yang tertulis. Jalur identik digabungkan sebelum pemampatan. ID sumber dapat merujuk pada bentuk aktif atau bentuk dasar tempat unsur lain melekat.
- Pangkal transitif dapat mendukung bentuk tanpa imbuhan dan bentuk pasif. Beberapa akhiran produktif pada kedua bahasa dipertahankan dengan tingkat keyakinan lebih rendah. Saat pencarian, pengulangan teratur nomina yang dikenal dan pelekatan pronomina atau partikel diperiksa berdasarkan bentuk dasar yang diizinkan. Lingfern menentukan pohon, urutan, perubahan ejaan, preferensi bahasa, dan tafsiran. Kesamaan ejaan, leksikalisasi, ragam percakapan, kamus yang belum lengkap, dan ketidakjelasan pelekatan mungkin memerlukan pilihan manual.

## Build ulang secara luring {#offline-rebuild}

Gunakan versi Node.js yang ditentukan proyek. Unduh `malindo_dic_2024.tsv`, `wn-data-ind.tab`, dan `wn-data-zsm.tab` dari URL yang tercantum dalam `scripts/morphology-malindo-sources.json`. Simpan ketiganya di satu folder tanpa mengubah nama atau isinya. Dari direktori utama repositori, jalankan `node scripts/morphology-malindo.mjs /path/to/files --check` dengan jalur ke folder tersebut untuk memverifikasi hash dan membandingkan hasil kompilasi dengan versi di repositori per bita. Hilangkan `--check` untuk membuat ulang paket. Kompilasi dan analisis berlangsung tanpa koneksi jaringan.

Data beranotasi untuk evaluasi eksternal opsional · [UniMorph Indonesian](https://github.com/unimorph/ind) · Clara Vania, Totok Suhardijanto & Zahroh Nuriah. Data ini tidak digunakan dalam proses build atau disertakan dalam kamus yang didistribusikan.

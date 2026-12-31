---
title: "Sumber dan cakupan kamus morfologi multibahasa"
description: "Periksa data leksikal 13 bahasa, termasuk bahasa Jepang dan Arab Baku Modern, kriteria pemilihan entri, batas analisis, dan pembuatan ulang indeks."
---

Lingfern mendistribusikan data hasil kompilasi ketiga belas bahasa ini dengan lisensi [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). [Teks lisensi](../../../public/ipa/CC-BY-SA-4.0.txt) tersedia secara luring. Tiap komponen di bawah ini mempertahankan ketentuan aslinya. Paket data terpisah dari kode aplikasi dan bahan evaluasi.

## Wikikamus bahasa Inggris {#english-wiktionary}

© [Kontributor Wiktionary bahasa Inggris](https://en.wiktionary.org/wiki/Wiktionary:Copyrights). Data digunakan berdasarkan CC BY-SA 4.0. Untuk melihat atribusi suatu entri, cari lema di [Wiktionary bahasa Inggris](https://en.wiktionary.org/wiki/Special:Search), pilih bagian bahasanya, lalu buka tab **View history**. Gunakan alamat `https://en.wiktionary.org/wiki/HEADWORD#LANGUAGE`. Ganti spasi dengan garis bawah dan gunakan pengodean URL untuk lema. Untuk bentuk infleksi dan ejaan alternatif, periksa entri lema terkait dan entri bentuk yang Anda cari. Lihat [contoh entri](https://en.wiktionary.org/wiki/学校#Japanese) dan [riwayatnya](https://en.wiktionary.org/w/index.php?title=学校&action=history).

Berkas tiap bahasa berasal dari hasil ekstraksi yang telah diolah oleh [kaikki.org](https://kaikki.org/dictionary/). Sumbernya adalah salinan Wiktionary bahasa Inggris bertanggal 2026-10-01. Data diekstrak pada 2026-10-30 dengan [Wiktextract](https://github.com/tatuylonen/wiktextract/tree/19f9a3006a405fb7bfb40193dca41c7117a009a5) dan [wikitextprocessor](https://github.com/tatuylonen/wikitextprocessor/tree/6f96ddf5f3466707f1869fe6618390fd77dfd109). Kredit untuk Tatu Ylonen dan para kontributor alat ekstraksi. Tautan di bawah ini mungkin sudah mengarah ke data yang lebih baru.

- [Tagalog](https://kaikki.org/dictionary/Tagalog/kaikki.org-dictionary-Tagalog.jsonl.gz) · `tl`
- [Swahili](https://kaikki.org/dictionary/Swahili/kaikki.org-dictionary-Swahili.jsonl.gz) · `sw`
- [Vietnam](https://kaikki.org/dictionary/Vietnamese/kaikki.org-dictionary-Vietnamese.jsonl.gz) · `vi`
- [Thai](https://kaikki.org/dictionary/Thai/kaikki.org-dictionary-Thai.jsonl.gz) · `th`
- [Persia](https://kaikki.org/dictionary/Persian/kaikki.org-dictionary-Persian.jsonl.gz) · `fa`
- [Hindi](https://kaikki.org/dictionary/Hindi/kaikki.org-dictionary-Hindi.jsonl.gz) · `hi`
- [Urdu](https://kaikki.org/dictionary/Urdu/kaikki.org-dictionary-Urdu.jsonl.gz) · `ur`
- [Tamil](https://kaikki.org/dictionary/Tamil/kaikki.org-dictionary-Tamil.jsonl.gz) · `ta`
- [Ibrani](https://kaikki.org/dictionary/Hebrew/kaikki.org-dictionary-Hebrew.jsonl.gz) · `he`
- [Korea](https://kaikki.org/dictionary/Korean/kaikki.org-dictionary-Korean.jsonl.gz) · `ko`
- [Jepang](https://kaikki.org/dictionary/Japanese/kaikki.org-dictionary-Japanese.jsonl.gz) · `ja`
- [Tionghoa](https://kaikki.org/dictionary/Chinese/kaikki.org-dictionary-Chinese.jsonl.gz) · `zh`
- [Arab](https://kaikki.org/dictionary/Arabic/kaikki.org-dictionary-Arabic.jsonl.gz) · `ar`

Lingfern menyaring entri menurut bahasa, aksara, dan kelas kata, menormalkan ejaan, serta memilih bentuk infleksi dan informasi terstruktur tentang pemajemukan, imbuhan, dan reduplikasi. Entri ganda digabungkan sebelum data dimampatkan. Paket bahasa Tionghoa mencakup frekuensi karakter menurut posisi dan padanan variannya. Paket bahasa Urdu memuat ejaan Urdu yang dinyatakan dalam entri Hindi. Paket bahasa Arab menambahkan tafsiran kata tugas. Indeks tidak memuat definisi atau contoh. Lingfern menentukan struktur dan peringkat.

## Bahasa Jepang {#japanese}

Aplikasi ini menggunakan [JMdict](https://www.edrdg.org/dokuwiki/doku.php?id=wiki_index.php_jmdict-edict_dictionary_project), hak cipta James William Breen dan Electronic Dictionary Research and Development Group, di bawah [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Lihat [pernyataan lisensi EDRDG](https://www.edrdg.org/edrdg/licence.html), [salinan lokal dalam format HTML](../../../public/licenses/multilingual-morphology/EDRDG-licence.txt) dan [dokumentasi proyek lokal dalam format wiki](../../../public/licenses/multilingual-morphology/JMdict-documentation.txt).

Lingfern memakai [data JSON JMdict berbahasa Inggris](https://github.com/scriptin/jmdict-simplified/releases/download/3.6.2%2B20261215195728/jmdict-eng-3.6.2%2B20261215195728.json.zip) dari [scriptin/jmdict-simplified](https://github.com/scriptin/jmdict-simplified). Ejaan, cara baca, kelas kata, bentuk umum, serta kelas verba dan adjektiva digabungkan dengan data bahasa Jepang dari Wikikamus. Glos JMdict tidak disertakan.

## Bahasa Arab baku modern {#modern-standard-arabic}

[Camel Morph MSA](https://github.com/CAMeL-Lab/camel_morph) © 2024 oleh [New York University Abu Dhabi](https://nyuad.nyu.edu) diizinkan di bawah [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Teks izin lokal](../../../public/licenses/lingfern/CC-BY-4.0.txt).

Christian Khairallah, Salam Khalifa, Reham Marzouk, Mayar Mohamadein Nassar and Nizar Habash (2024). [Camel Morph MSA. A Large-Scale Open-Source Morphological Analyzer for Modern Standard Arabic](https://aclanthology.org/2024.lrec-main.240/). LREC-COLING 2024.

Lingfern memilih dan memampatkan pangkal, ejaan lema, akar, pola terverifikasi, ciri gramatikal, klitik, tabel kompatibilitas, dan bobot leksikal dari [basis data resmi](https://raw.githubusercontent.com/CAMeL-Lab/camel_morph/aaa39653c2a53ebacf087f0b98e7f7cfb55cca81/official_releases/lrec-coling2024_release/databases/camel-morph-msa/camel_morph_msa_v1.0.db). Kelas nama diri, entri cadangan, dan glos dikecualikan. Aplikasi menangani pencocokan, pembentukan kata, dan pemeringkatan. Paket gabungan juga menyertakan tafsiran tambahan dari Wikikamus yang disebutkan di atas.

## Mengulangi proses build {#reproduction}

`scripts/morphology-dictionaries-sources.json` memuat nama berkas asli, alamat sumber, dan hash SHA-256. Simpan berkas asli di luar aplikasi. Ekstrak berkas JMdict berbahasa Inggris yang ditentukan dengan nama `jmdict-eng.json`. Dari direktori utama repositori, jalankan perintah berikut di lingkungan Node.js proyek untuk menyusun ulang dan memeriksa paket secara luring.

```sh
node scripts/morphology-dictionaries.mjs /path/to/sources --check
```

Proses build biasa dan pengurai morfologi lokal tidak mengirim permintaan ke layanan sumber.

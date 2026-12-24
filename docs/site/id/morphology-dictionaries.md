---
title: "Sumber dan cakupan kamus morfologi multibahasa"
description: "Periksa data leksikal 13 bahasa, termasuk bahasa Jepang dan Arab Baku Modern, kriteria pemilihan entri, batas analisis, dan pembuatan ulang indeks."
---

Lingfern mendistribusikan data hasil kompilasi ketiga belas bahasa ini dengan lisensi [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). [Teks lisensi](../../../public/ipa/CC-BY-SA-4.0.txt) tersedia secara luring. Tiap komponen di bawah ini mempertahankan ketentuan aslinya. Paket data terpisah dari kode aplikasi dan bahan evaluasi.

## Wikikamus bahasa Inggris {#english-wiktionary}

© [Kontributor Wiktionary Bahasa Inggris](https://en.wiktionary.org/wiki/Wiktionary:Copyrights), digunakan di bawah CC BY-SA 4.0. Untuk penghargaan terhadap entri gunakan kata inti di [Wiktionary Bahasa Inggris](https://en.wiktionary.org/wiki/Special:Search), bagian bahasa, dan tab **Sejarah Perubahan**. Alamatnya adalah `https://en.wiktionary.org/wiki/HEADWORD#LANGUAGE` dengan kata inti yang dienkod URL dan spasi diganti dengan garis bawah. Untuk bentuk yang terinfleksi dan ejaan alternatif, kunjungi lemma terkait dan entri untuk ejaan lengkapnya. [Contoh entri](https://en.wiktionary.org/wiki/学校#Japanese) dan [sejarah perubahan](https://en.wiktionary.org/w/index.php?title=学校&action=history).

File bahasa ini diproses secara pasca-ekstraksi [kaikki.org](https://kaikki.org/dictionary/) dari ekstraksi dump Wiktionary bahasa Inggris 2026-10-01, diekstraksi pada 2026-10-30 menggunakan [Wiktextract](https://github.com/tatuylonen/wiktextract/tree/19f9a3006a405fb7bfb40193dca41c7117a009a5) dan [wikitextprocessor](https://github.com/tatuylonen/wikitextprocessor/tree/6f96ddf5f3466707f1869fe6618390fd77dfd109). Kredit untuk Tatu Ylonen dan kontributor alat ekstraksi. URL sumber di bawah mungkin menyediakan snapshot terbaru.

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

Lingfern menyaring entri berdasarkan bahasa, script, dan kelas leksikal yang dapat digunakan, menyempurnakan penulisan, memilih infleksi dan informasi komponen terstruktur seperti afiks dan reduplikasi, menggabungkan catatan yang duplikat, dan mengkomprimasi data. Paket Cina juga mencakup perhitungan posisi karakter dan korespondensi varian. Paket Urdu mengintegrasikan ejaan Urdu yang eksplisit dari kata awal bahasa Hindi. Paket Arab menggunakan bacaan kata fungsi tambahan. Indeks mengabaikan definisi dan contoh. Struktur dan peringkat yang diusulkan dihasilkan oleh Lingfern.

## Bahasa Jepang {#japanese}

Aplikasi ini menggunakan [JMdict](https://www.edrdg.org/dokuwiki/doku.php?id=wiki_index.php_jmdict-edict_dictionary_project), hak cipta James William Breen dan Electronic Dictionary Research and Development Group, di bawah [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Lihat [pernyataan lisensi EDRDG](https://www.edrdg.org/edrdg/licence.html), [salinan lokal dalam format HTML](../../../public/licenses/multilingual-morphology/EDRDG-licence.txt) dan [dokumentasi proyek lokal dalam format wiki](../../../public/licenses/multilingual-morphology/JMdict-documentation.txt).

Edisi bahasa Inggris diubah menjadi JSON oleh [scriptin/jmdict-simplified](https://github.com/scriptin/jmdict-simplified) dalam [release 3.6.2+20261215195728](https://github.com/scriptin/jmdict-simplified/releases/download/3.6.2%2B20261215195728/jmdict-eng-3.6.2%2B20261215195728.json.zip). Lingfern memilih bentuk tertulis, pembacaan, kelas kata, bentuk umum, serta kelas kata kerja dan kata sifat, lalu menggabungkannya dengan data Wiktionary bahasa Jepang. Tidak mendistribusikan makna JMdict.

## Bahasa Arab baku modern {#modern-standard-arabic}

[Camel Morph MSA v1.0](https://github.com/CAMeL-Lab/camel_morph) © 2024 oleh [New York University Abu Dhabi](https://nyuad.nyu.edu) diizinkan di bawah [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Teks izin lokal](../../../public/licenses/lingfern/CC-BY-4.0.txt).

Christian Khairallah, Salam Khalifa, Reham Marzouk, Mayar Mohamadein Nassar and Nizar Habash (2024). [Camel Morph MSA. A Large-Scale Open-Source Morphological Analyzer for Modern Standard Arabic](https://aclanthology.org/2024.lrec-main.240/). LREC-COLING 2024.

Lingfern memilih dan mengkomprimikan stemp, ejaan lemma, akar, pola yang diverifikasi, fitur gramatikal, catatan klink, tabel kompatibilitas, dan bobot leksikal dari [database resmi](https://raw.githubusercontent.com/CAMeL-Lab/camel_morph/aaa39653c2a53ebacf087f0b98e7f7cfb55cca81/official_releases/lrec-coling2024_release/databases/camel-morph-msa/camel_morph_msa_v1.0.db). Ini mengabaikan kelas nama khusus, entri backoff, dan gloss. Aplikasi ini menyediakan kode pencocokan, realisasi, dan peringkat sendiri. Paket data yang dikombinasikan mencakup bacaan tambahan dari Wiktionary yang disebutkan di atas.

## Mengulangi proses build {#reproduction}

Nama file asli, alamat sumber dan digest SHA-256 terdapat di `scripts/morphology-dictionaries-sources.json` dalam distribusi sumber Lingfern. Simpan file asli di luar aplikasi. Ekstrak file JMdict bahasa Inggris yang diikat sebagai `jmdict-eng.json`. Dari akar repositori, Node 24 dapat memproduksi dan memeriksa data yang dipakai secara offline.

```sh
node scripts/morphology-dictionaries.mjs /path/to/sources --check
```

Pembangunan aplikasi biasa dan analis lokal tidak melakukan permintaan ke layanan sumber.

---
title: "Sumber dan kriteria bacaan tambahan"
description: "Temukan calon bacaan menurut lembaga, lalu periksa ruang lingkup penggunaan, pengelompokan topik, dan persyaratan untuk masuk ke paket bacaan."
---

[Indeks membaca](../../../content/corpus/additional.json) · [Peta topik](../../../content/corpus/additional-topics.json) · [Siklus air](../../../content/corpus/usgs-water-cycle.json) · [Ulasan jurnal](../../../content/corpus/reading-expansion-source-review.json)

## Lembaga sumber {#agency-sources}

Jalankan `node scripts/additional-corpus.mjs --test` untuk periksa lokal tanpa pengumpulan. Dengan arsip yang tersimpan, `node scripts/additional-corpus.mjs` membangun kembali catatan NASA, NOAA, dan USGS dari akar proyek. Input yang hilang untuk NASA dan NOAA diunduh dari situs resmi yang disetujui. Untuk USGS saja gunakan `node scripts/additional-corpus.mjs --usgs`.

Jangan masukkan kutipan dan teks yang tidak lengkap tanpa diagram pendukung ke dalam bank materi. Jangan tampilkan penggalan teks atau tugas yang dihasilkan sebagai publikasi resmi lembaga pemerintah.

Cocokkan salinan arsip di `raw/` dengan [catatan asal sumber](../../../content/corpus/additional/provenance.json) dan ketentuan di `policies/`. Alamat daring dapat berubah. Jangan sertakan navigasi, media pihak ketiga, atau merek dalam kutipan.

NASA mengizinkan penggunaan kembali untuk tujuan faktual atau editorial dengan mencantumkan sumber dan tanpa menyiratkan dukungan NASA. Pertahankan kebijakan resmi NASA beserta batasan terpisah untuk media pihak ketiga, tanda pengenal, dan atribusi keluaran AI. Kecuali dinyatakan lain, NOAA mengizinkan penyalinan dan distribusi informasi publiknya dengan syarat mencantumkan sumber dan tidak menyesatkan pembaca mengenai asal materi atau dukungan pemerintah. Materi dari kedua sumber tidak dilisensikan ulang sebagai konten Lingfern atau berdasarkan CC0. Proyek ini tidak membuat klaim umum bahwa materi pemerintah tersebut berada dalam domain publik di seluruh dunia. Gambar, rekaman, diagram, video, atau merek pihak ketiga tidak didistribusikan di sini.

Gunakan hasil tinjauan sumber yang disimpan untuk memeriksa paragraf yang disertakan, pengecualian, atribusi, dan hash. Periksa contoh latihan dengan skema korpus dan pengujian generator. Nilai kelayakan sumber secara terpisah dari tingkat kemahiran pelajar, pemutaran setelah instalasi, dan verifikasi deployment.

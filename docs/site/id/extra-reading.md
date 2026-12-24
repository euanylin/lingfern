---
title: "Sumber dan kriteria bacaan tambahan"
description: "Temukan calon bacaan menurut lembaga, lalu periksa ruang lingkup penggunaan, pengelompokan topik, dan persyaratan untuk masuk ke paket bacaan."
---

[Indeks membaca](../../../content/corpus/additional.json) · [Peta topik](../../../content/corpus/additional-topics.json) · [Siklus air](../../../content/corpus/usgs-water-cycle.json) · [Ulasan jurnal](../../../content/corpus/reading-expansion-source-review.json)

## Lembaga sumber {#agency-sources}

Jalankan `node scripts/additional-corpus.mjs --test` untuk periksa lokal tanpa pengumpulan. Dengan arsip yang tersimpan, `node scripts/additional-corpus.mjs` membangun kembali catatan NASA, NOAA, dan USGS dari akar proyek. Input yang hilang untuk NASA dan NOAA diunduh dari situs resmi yang disetujui. Untuk USGS saja gunakan `node scripts/additional-corpus.mjs --usgs`.

Jangan masukkan kutipan dan bagian diagram yang tidak lengkap ke dalam bank. Jangan presentasikan ekstraksi atau tugas yang dihasilkan sebagai publikasi resmi lembaga pemerintah.

Verifikasi salinan yang diarsipkan di `raw/` terhadap [provenance](../../../content/corpus/additional/provenance.json) dan ketentuan di `policies/`. URL live dapat berubah. Keluarkan navigasi, media pihak ketiga, dan tanda dari ekstraksi.

NASA memperboleikan penggunaan fakta/editer dengan pengakuan dan tanpa implikasi dukungan; tetapkan kebijakan resmi NASA dan pembatasan terpisah untuk media pihak ketiga, identifikasi, dan pengaturan karya AI. NOAA memperbolehkan penggandaan/distribusi informasi umumnya kecuali disebutkan, membutuhkan pengakuan dan tidak boleh menyebabkan atribusi atau dukungan pemerintah yang salah. Sumber-sumber tersebut tidak direlisensikan sebagai konten Lingfern, CC0, atau klaim umum wilayah dunia tentang domain umum pemerintah. Tidak ada gambar, rekaman, diagram, video, atau tanda dari pihak ketiga yang didistribusikan di sini.

Gunakan pemeriksaan ulang sumber untuk memverifikasi paragraf yang termasuk, pengecualian, kredit, dan hash. Gunakan skema korpus dan periksa generator untuk memeriksa contoh latihan. Interpretasikan penerimaan sumber secara terpisah dari tingkat pembelajar, pemutaran yang terinstal, dan verifikasi penerapan.

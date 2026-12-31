---
title: "Pemilihan dan verifikasi korpus bacaan dan simakan"
description: "Telusuri sumber teks dan rekaman serta tinjau syarat penerimaan dan bukti yang dipakai untuk menghasilkan latihan di perangkat."
---

[Keputusan persiapan](../../../content/corpus/runtime-audit.json) · [Tujuan pembelajaran](../../../docs/teaching-coverage-matrix.md) · [Paket yang dapat diinstal](../../../public/resources/catalogue.json)

Hitung artikel, kutipan teks, rekaman, tujuan belajar, dan berkas ZIP secara terpisah. Dalam katalog, `sources.packs` mencantumkan paket bacaan dan materi simakan berdasarkan topik. `offline.groups` menjelaskan isi setiap sumber daya luring, sedangkan `downloads.packs` mencantumkan sumber daya yang tersedia dalam format ZIP. Lihat [Memasang berkas ZIP](../../../community-content.md#installing-a-zip) untuk mengetahui lokasi pemasangan dan cara melanjutkan proses yang terhenti.

## Cakupan peninjauan {#review-scope}

Jika materi tidak berubah, keputusan tentang hak penggunaan saat pengumpulan tetap berlaku. Tinjau sumber, edisi, atau ketentuan penggunaan yang baru atau berubah, serta bukti yang saling bertentangan. Tunda penggunaan materi jika hak atau konteksnya belum jelas. Catat peninjau, cakupan, hash, dan materi yang dikecualikan. AI boleh membantu peninjauan. Mendengarkan rekaman bersifat opsional. Kecocokan hasil pengenalan ucapan otomatis (ASR) saja belum membuktikan bahwa rekaman sesuai dengan teks sumber atau cocok untuk pembelajaran. Untuk suara sintetis tingkat pemula, periksa hak penggunaan hasilnya secara terpisah, beri label suara sintetis, dan catat asalnya.

Untuk pengumpulan massal, gunakan lingkungan Colab CLI yang Anda kelola sendiri. Hanya gunakan data dan kode publik yang diizinkan secara eksplisit. Jangan hubungkan Drive atau berikan kredensial maupun data pribadi. Pilih perangkat keras berdasarkan laju pemrosesan yang terukur dan biayanya. Unduh dan periksa hasilnya sebelum melepaskan sumber daya komputasi. Dalam setiap kelompok pengumpulan, jumlah kutipan baru yang memenuhi syarat dari sumber lain harus melebihi jumlah kutipan yang memenuhi syarat dari Wikiquote. Kutipan harian hanya bersumber dari Wikiquote bahasa Inggris. Tetap kecualikan ayat Alkitab dan materi yang sangat kental dengan unsur keagamaan.

## Pemulihan dan pelacakan asal data {#recovery-and-provenance}

Saat memindahkan ruang kerja, buat cadangan `private/corpus/spoken/` secara terpisah. Simpan indeks untuk melanjutkan proses bersama rekaman, HTML asli, dan keterangan atribusi. [Laporan pengumpulan](../../../content/corpus/spoken-report.json)

Jalankan hanya satu [program pemrosesan](../../../scripts/spoken-process.mjs) pada satu waktu. Jika terhenti, lanjutkan dari titik pemeriksaan terakhir. [Uji pemulihan](../../../tests/spoken-process-batch.test.mjs)

## Referensi sumber {#source-references}

- <https://commons.wikimedia.org/wiki/Category:Spoken_English_Wikipedia>
- <https://www.mediawiki.org/wiki/API:Categorymembers>
- <https://www.mediawiki.org/wiki/API:Imageinfo>
- <https://api.wikimedia.org/core/v1/wikipedia/en/revision/82457296/html> (respon revisi lengkap yang diverifikasi)
- <https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use>

Pertahankan lisensi setiap rekaman. Periksa hak dan kewajiban atribusi teks secara terpisah dari hak atas audio. Materi berlisensi CC BY-SA tetap tunduk pada ketentuan BerbagiSerupa. Lisensi umum proyek tidak menggantikan ketentuan ini.

## Diagnostik dan pembaruan opsional {#optional-diagnostics-and-refresh}

Untuk memeriksa sampel tertentu, jalankan `HF_HUB_OFFLINE=1 "$HOME/.local/share/uv/tools/mlx-whisper/bin/python" scripts/spoken-audit.py 1000` dengan alat transkripsi mlx-audio-notes yang terpasang dan model yang sudah tersimpan di tembolok. Bandingkan jumlah pasangan yang tersedia dengan jumlah yang benar-benar diperiksa dalam [laporan audit](../../../content/corpus/spoken-audit-report.json). Python dan bobot model hanya diperlukan di lingkungan penyiapan.

Periksa proses pengumpulan yang sedang berjalan, lalu perbarui metadata hanya untuk cakupan yang diminta. Pertahankan berkas asli, revisi, dan daftar pengecualian. Rekaman yang sudah ada tetap mengikuti ketentuan atribusi dan, jika berlaku, BerbagiSerupa dalam lisensi CC BY atau CC BY-SA masing-masing. Pembaruan katalog tidak boleh memasukkan kembali rekaman yang sudah ditolak.

Untuk penyiapan di cloud, lihat panduan [bacaan dan Wikiquote](../../../scripts/wikiquote-colab-cli.md) serta [materi simakan](../../../scripts/listening-colab.md). Untuk paket lokal, lihat [pengemasan berdasarkan topik](../../../community-content.md). Pemeriksaan sebelum penerbitan dijelaskan dalam [panduan penerbitan](../../../docs/release-runbook.md).

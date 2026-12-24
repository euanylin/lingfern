---
title: "Pemilihan dan verifikasi korpus bacaan dan simakan"
description: "Telusuri sumber teks dan rekaman serta tinjau syarat penerimaan dan bukti yang dipakai untuk menghasilkan latihan di perangkat."
---

[Keputusan persiapan](../../../content/corpus/runtime-audit.json) · [Tujuan pembelajaran](../../../docs/teaching-coverage-matrix.md) · [Paket yang dapat diinstal](../../../public/resources/catalogue.json)

Hitung artikel, ekskripsi, rekaman, tujuan, dan ZIP secara terpisah. Dalam katalog, `sources.packs` mencantumkan paket topik untuk membaca dan mendengarkan. `offline.groups` menjelaskan file-file dalam setiap sumber daya offline, dan `downloads.packs` mencantumkan mana dari sumber daya tersebut yang memiliki ZIP. Untuk jalur instalasi dan cara melanjutkan batch, lihat [Menginstal ZIP](../../../community-content.md#installing-a-zip).

## Cakupan peninjauan {#review-scope}

Keputusan pengaturan hak akses pada waktu pengumpulan mewakili materi yang tidak berubah. Sumber baru, edisi yang berubah, istilah, dan bukti yang saling bertentangan membutuhkan pemeriksaan ulang. Hak akses atau konteks yang belum diselesaikan tetap ditunda. Catat peninjau, cakupan, hash, dan pengecualian. Pemeriksaan dengan bantuan AI diterima. Audition adalah opsional. Kesepakatan ASR sendiri tidak menjamin keterkaitan sumber atau kecocokan untuk pembelajaran. Untuk percakapan awal, rekaman sintetik membutuhkan hak keluaran terpisah, penandaan, dan asal-usul.

Pengambilan massal menggunakan runtime CLI Colab yang dimiliki dengan data dan kode publik yang telah disetel secara eksplisit. Tidak ada penggunaan Drive, kredensial, atau input pribadi. Pemilihan perangkat keras tergantung pada throughput yang diukur dan biaya. Ambil dan verifikasi hasil sebelum melepaskan runtime tersebut. Potongan non-Wikiquote yang layak baru harus lebih banyak daripada potongan Wikiquote yang layak dalam batch pengambilan. English Wikiquote adalah satu-satunya sumber kutipan harian. Pertahankan pengecualian untuk Kitab Suci dan materi yang sangat bersifat agama.

## Pemulihan dan pelacakan asal data {#recovery-and-provenance}

Backup `private/corpus/spoken/` secara terpisah saat memindahkan workspace. Simpan indeks yang dapat dipulihkan, rekaman, HTML murni, dan pengakuan bersama. [Laporan pengumpulan](../../../content/corpus/spoken-report.json)

Jalankan satu [prosesor](../../../scripts/spoken-process.mjs) secara berturut-turut. Pulihkan pekerjaan yang terputus dari checkpoint-nya. [Uji pemulihan](../../../tests/spoken-process-batch.test.mjs)

## Referensi sumber {#source-references}

- <https://commons.wikimedia.org/wiki/Category:Spoken_English_Wikipedia>
- <https://www.mediawiki.org/wiki/API:Categorymembers>
- <https://www.mediawiki.org/wiki/API:Imageinfo>
- <https://api.wikimedia.org/core/v1/wikipedia/en/revision/82457296/html> (respon revisi lengkap yang diverifikasi)
- <https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use>

Jaga lisensi perekaman individu tetap tidak berubah. Hak cipta terhadap teks dan pengakuan hak cipta merupakan hal yang terpisah dari hak cipta audio; konten CC BY-SA tetap mempertahankan syarat share-alike. Lisensi proyek umum tidak boleh menggantikan ketentuan tersebut.

## Diagnostik dan pembaruan opsional {#optional-diagnostics-and-refresh}

Untuk diagnosis berlapis, jalankan `HF_HUB_OFFLINE=1 "$HOME/.local/share/uv/tools/mlx-whisper/bin/python" scripts/spoken-audit.py 1000` dengan transkrip mlx-audio-notes yang terinstal dan model yang di-cache. Bandingkan pasangan yang tersedia dengan jumlah aktual yang diaudit dalam laporan audit [audit report](../../../content/corpus/spoken-audit-report.json). Python dan bobot model milik lingkungan persiapan.

Segarkan metadata hanya untuk cakupan yang diminta setelah memeriksa pengumpul aktif. Pertahankan byte asli, revisi, dan pengecualian. Rekaman yang lebih tua dengan lisensi CC BY/CC BY-SA tetap mempertahankan aturan penghargaan dan syarat berbagi. Metadata direktori yang diperbarui tidak boleh menerima rekaman yang ditolak.

Gunakan alur [baca dan Wikiquote](../../../scripts/wikiquote-colab-cli.md) dan alur [dengar](../../../scripts/listening-colab.md) untuk persiapan cloud. Lihat [paket topik](../../../community-content.md) untuk paket lokal dan [buku panduan rilis](../../../docs/release-runbook.md) untuk pemeriksaan publikasi.

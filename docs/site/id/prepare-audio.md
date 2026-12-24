---
title: "Menyiapkan bahan simakan bahasa Inggris di Colab"
description: "Pilih prosedur sesuai sumber rekaman, olah audio di lingkungan khusus, dan periksa batas penggunaan kumpulan data seperti FLEURS."
---

Gunakan Colab CLI yang dikonfigurasi dan runtime yang dimiliki oleh tugas yang diizinkan. Ikuti [kendala korpus](../../../content/corpus/README.md#review-scope) untuk input publik, privasi, perangkat keras, dan penerimaan. [Isi komunitas](../../../community-content.md) memiliki pengemasan lokal. Verifikasi hash manifest dan kode saat menafsirkan catatan persiapan.

## Memilih alur pengolahan sesuai sumber {#choose-a-source-specific-pipeline}

Baca manifest input dan penyimpanan sumber. Gunakan pengambilan data yang sesuai dengan byte dan cakupan yang dibutuhkan.

| Lingkup | Tahapan yang ada, dalam urutan ketergantungan |
|---|---|
| LibriSpeech test-clean | `listening-expansion-colab.py` → `listening-asr-colab.py` → `listening-original-text-colab.py` → `listening-candidates-colab.mjs` |
| Perbaiki pasangan program/audios dari lembaga resmi | `listening-agency-colab.py` → `listening-agency-asr-colab.py` → `listening-candidates-colab.mjs` |
| FLEURS Bahasa Inggris | `fleurs-listening-allowlist.json` → `listening-fleurs-colab.py --stage self-test` → `--stage acquire --workers 4`. Pengambilan menyisakan semua kandidat yang dipegang |
| LibriSpeech train-clean-360 | `listening-diverse-scope.json` → `listening-diverse-colab.py --stage self-test` → `--stage run`. Gunakan `--partition train-clean-360` untuk tahap-tahap skala yang relevan |
| LibriSpeech train-clean-100 | `listening-scale-colab.py --stage acquire` → `--stage text` → `--stage asr` → `listening-scale-candidates-colab.py` → `listening-scale-export.py --stage export --source-parts` |

Simpan seluruh asli FLAC, transkripsi, metadata, edisi, dan bukti hak cipta. Dekode secara penuh asal-usul dan pertahankan pengawasan host resmi, ekstraksi, identitas, dan perlindungan prasyarat sumber.

ASR independen bersifat diagnosis. Catat perbaikan model dan hash file, ketergantungan, pengaturan, dan perangkat. Simpan `word_timestamps=True`, VAD yang dinonaktifkan dan ukuran beam 1 dalam model skala yang ada kecuali ada bukti perbandingan baru yang telah diverifikasi. Gunakan diagnosis yang di-cache hanya ketika hash model, opsi, dan sumber cocok. Pilih perangkat keras berdasarkan throughput yang diukur.

## Menilai kelayakan audio yang sudah diolah {#qualify-prepared-audio}

Jaga kandidat sebagai rahasia dan dalam status menunggu hingga penerimaan dari sumber. Catat kerja asli dan teks eksak, pisahkan teks regional dan hak pengaturan rekaman, konsistensi transkripsi/kebenaran, dekripsi lengkap, sampel dan batas waktu, margin teknis serta konteks sumber. Simpan karya-karya yang sangat beragama dan konteks yang belum terselesaikan sesuai dengan keadaan. Periksa musik agensi dan suara pihak ketiga secara terpisah. Simpan transkrip dalam huruf besar dan hubungkan teks yang ditampilkan dengan span asli. Hindari penyambungan atau penambahan.

Periksa kelayakan pengajaran dan penilaian, akar asli yang unik untuk operasi yang sama, serta instalasi pemutaran offline, pencarian, dan penyimpanan/jawaban-ekstensi. Catat perangkat dan lingkungan pengujian yang sebenarnya. Perjanjian ASR, pengecekan, lisensi dataset, dan pemutaran masing-masing hanya mencakup lingkup masing-masing. Simpan metadata audisi dan penahanan sumber. Penggunaan menggunakan sumber, hak, penyesuaian, media, dan pengecekan pembelajaran yang tercantum di sini.

## Cakupan data publik FLEURS bahasa Inggris {#fleurs-english-public-input-scope}

[Daftar izin publik](../../../scripts/fleurs-listening-allowlist.json) mengatur proses pembelian tersebut. Setiap artikel yang menjadi dasar pembelian perlu memiliki hak-hak yang jelas serta bukti sumber yang dapat diandalkan. Anggaplah setiap karya secara terpisah setelah menentukan asal-usulnya. Simpan semua entri yang masih belum diproses dalam keadaan tertahan. [Kartu sumber](https://huggingface.co/datasets/google/fleurs/blob/d7c758a6dceecd54a98cac43404d3d576e721f07/README.md)

Unsurkan hanya daftar izin publik yang tetap dan skrip pengolahan ke runtime yang dimiliki tugas; eksekusi melalui CLI Colab yang dikonfigurasikan, tanpa Drive atau input pelajar pribadi:

```sh
python3 listening-fleurs-colab.py --stage self-test
python3 listening-fleurs-colab.py --stage acquire --workers 4
```

Memerlukan semua tiga partisi dan konservasi byte serta hash yang tepat. Pertahankan arsip sumber, metadata, hasil dekode penuh, hash file dan rekam, pengecualian, hash kode, serta log pekerjaan. Versi yang diizinkan secara terpisah `listening-fleurs-asr-colab.py --stage run --workers 4` menggunakan diagnosis berbasis revisi tetap setelah memverifikasi file dan metadata asli. Komponen `--stage self-test` memeriksa batas lokal. Simpan model, opsi, ketergantungan, pengikatan sumber, sampel CPU/GPU yang telah dipanaskan, kegagalan, serta waktu eksekusi bersama catatan eksekusi.

Untuk diagnosis GPU, verifikasi library CUDA dan cuDNN yang terlihat oleh runtime dan catat pengujian pemanasan menggunakan model yang tepat. [Kebutuhan GPU yang Diterbitkan](https://github.com/SYSTRAN/faster-whisper#gpu)

## Pemeriksaan mandiri dan catatan eksekusi di cloud {#self-check-and-cloud-evidence}

Jalankan `listening-scale-colab.py --stage self-test` di awan di mana ketergantungan fixture PyAV/full-frame yang sebenarnya tersedia. Jaga fase pengambilan, teks/sumber, ASR, enkoding/dekoding, dan fase pemrosesan semantik/penahan media secara terpisah, masing-masing dengan jalur pemrosesan kode yang sebenarnya dan waktu eksekusi. Bebankan kode fase freeze sebelum ekspor. Hindari pekerjaan yang terputus dan output fase yang tidak dapat diubah dengan eksklusi yang diterapkan pada masing-masing.

Gunakan bantuan latar belakang/transfer yang dibatasi saat diperlukan, tanpa mencetak state CLI privat. Ekspor arsip asli atau bagian sumber yang dibatasi berdasarkan hash secara lengkap bersama output yang telah diproses, manifest, eksklusi, halaman sumber/kekuatan hak, dan bukti diagnosis. `--data-only` adalah pengembalian data sumber asli yang tidak lengkap, bukan penerimaan penuh.

## Memeriksa berkas yang diambil ke perangkat {#local-retrieval-verification}

Untuk arsip test-clean yang tetap, gunakan Python 3.12+ dan ledger test-clean yang sesuai:

```sh
python3 scripts/listening-colab-check.py --self-test
python3 scripts/listening-colab-check.py <downloaded-zip> <manifest-json> <new-private-destination> <verification-json>
```

Ekspor agensi memerlukan verifikasi manifest/anggota/sumber/audio/hak akses yang tepat terhadap output driver agensi; jangan jalankan verifikasi test-clean tetap pada mereka, atau memperlakukan integritas arsip umum sebagai penerimaan sumber.

Untuk FLEURS versi lengkap asli dan bukti:

```sh
python3 scripts/listening-fleurs-export.py --stage self-test
python3 scripts/listening-fleurs-export.py --stage export
python3 scripts/listening-fleurs-export.py --stage check --parts <downloaded-parts> --destination <new-private-directory> --manifest-sha256 <independently-recorded-cloud-manifest-sha>
```

Jika pengiriman bagian besar CLI gagal, simpan bagian yang telah diverifikasi. Ambil enam byte arsip/TSV resmi dari daftar izin tetap, verifikasi ukuran eksak di cloud/official dan SHA, lalu kirim `--original-sources <verified-original-directory>` untuk pemeriksaan. Ini adalah pengambilan data byte-identical, bukan pra-pemrosesan korpus penggantian lokal. Pemeriksaan ini memverifikasi semua anggota bukti, setiap file asli lengkap dan setiap anggota audio asli, terhadap metadata/diagnostik literal, mempertahankan akar yang belum terpecahkan dan penahanan. Bukti asli dan bukti cloud membutuhkan pemulihan terpisah; snapshot proyek menghilangkan keduanya.

Untuk ekspor skala:

```sh
python3 scripts/listening-scale-export.py --stage self-test
python3 scripts/listening-scale-export.py --stage check --parts <downloaded-directory> --destination <new-private-directory> --original-archive <complete-original-tar> --manifest-sha256 <independently-recorded-cloud-manifest-sha>
```

Untuk pelatihan-clean-360, lakukan `--partition train-clean-360` ke kandidat, ekspor dan periksa lokal. Bebaskan pengambilan aktual, teks, ASR dan kode kandidat plus semua bantuan sebelum ekspor, termasuk fase yang diresum. Gunakan tujuan baru dan verifikasi setiap bagian, ZIP yang direkonstruksi, setiap anggota, serta digest resmi asli. Arsip resmi yang diunduh secara lokal dengan byte identik menyediakan bukti sumber asli. Catat hasil dari setiap klip asli dan tahankan klip-klip tersebut dari kelompok persiapan dan topik akhir.

Setelah mengambil dan memverifikasi output yang dibutuhkan, lepaskan hanya runtime yang tidak aktif dan dimiliki oleh tugas. Catat status pekerjaan dan perbarui status. Publikasikan sumber yang diterima hanya melalui prosedur pakaging dan rilis yang disetujui.

## Melanjutkan unduhan dan verifikasi asal FLORES {#download-recovery-and-flores-provenance-continuation}

Hindari bagian hash yang salah dan pertahankan versi asli. Verifikasi hash driver dan decoder terhadap manifest run mereka.

`listening-fleurs-provenance-colab.py --stage inspect` mengambil arsip resmi FLORES asli dan dokumentasi hak komitmen yang diperbaiki, memeriksa semua anggota tar dan mengawasi arsip tersebut. Periksa header metadata sebelum `--stage map`, yang menggabungkan literal `rawTranscription` dan mempertahankan baris yang tidak cocok dan ambigu.

## Pemeriksaan buku asli dan transfer {#original-book-and-transfer-checks}

Jalankan `python3 scripts/listening-original-text-colab.py --self-test` sebelum melanjutkan persiapan buku yang terputus. Tahan sumber-sumber yang gagal. Berikan checksum yang diverifikasi untuk pemulihan parsial dan manifest SHA yang direkam secara independen untuk pemeriksaan skala lokal. `--data-only` meninggalkan verifikasi anggota asli masih terbuka.

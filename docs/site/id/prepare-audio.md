---
title: "Menyiapkan bahan simakan bahasa Inggris di Colab"
description: "Pilih prosedur sesuai sumber rekaman, olah audio di lingkungan khusus, dan periksa batas penggunaan kumpulan data seperti FLEURS."
---

Gunakan Colab CLI yang telah dikonfigurasi dan runtime khusus yang disetujui untuk tugas ini. Ikuti [batasan korpus](../../../content/corpus/README.md#review-scope) untuk masukan publik, privasi, perangkat keras, dan penerimaan. Lihat [Konten komunitas](../../../community-content.md) untuk pengemasan lokal. Verifikasi hash manifes dan kode saat membaca catatan persiapan.

## Memilih alur pengolahan sesuai sumber {#choose-a-source-specific-pipeline}

Baca manifes masukan dan periksa sumber yang ditangguhkan. Gunakan kembali data hanya jika isinya sama persis hingga setiap bita dan cakupan pengumpulannya sesuai.

| Sumber | Urutan pemrosesan |
|---|---|
| LibriSpeech test-clean serta lima program NOAA dan NASA beserta rekamannya | `listening-expansion-colab.py` → `listening-asr-colab.py` → `listening-original-text-colab.py` → `listening-agency-colab.py` → `listening-agency-asr-colab.py` → `listening-candidates-colab.mjs`. Jalankan semua tahap secara berurutan di ruang kerja yang sama. Tahap terakhir memerlukan hasil dari kedua sumber. Simpan skrip penyelarasan di `/content/spoken-align.py` dan letakkan `spoken-listening-clips.mjs` di folder yang sama dengan `listening-candidates-colab.mjs`. |
| FLEURS Bahasa Inggris | `fleurs-listening-allowlist.json` → `python3 -E listening-fleurs-colab.py --stage self-test` → `--stage acquire --workers 4`. Semua kandidat tetap ditangguhkan setelah pengambilan. |
| LibriSpeech train-clean-360 | `listening-diverse-scope.json` → `python3 -E listening-diverse-colab.py --stage self-test` → `--stage run`. Gunakan `--partition train-clean-360` saat memilih kandidat, mengekspor, dan memverifikasi secara lokal. |
| LibriSpeech train-clean-100 | `python3 -E listening-scale-colab.py --stage acquire` → `--stage text` → `--stage asr` → `listening-scale-candidates-colab.py` → `python3 -E listening-scale-export.py --stage export --source-parts` |

Untuk `train-clean-100` dan `train-clean-360`, simpan `listening-scale-colab.py`, `listening-original-text-colab.py`, dan `listening-asr-colab.py` di direktori yang sama dengan skrip lain untuk partisi tersebut. Pengenalan ucapan otomatis pada kedua partisi memerlukan GPU yang mendukung CUDA. Skrip utama `train-clean-360` memerlukan GPU A100.

Simpan berkas FLAC asli secara utuh, transkrip, metadata, informasi edisi, dan bukti hak penggunaan. Dekode seluruh rekaman asli. Pertahankan pemeriksaan skrip atas host resmi yang ditetapkan, ekstraksi, identitas, dan prasyarat sumber.

Pengenalan ujaran otomatis (ASR) independen digunakan untuk diagnosis. Catat revisi model, hash berkas, dependensi, pengaturan, dan perangkat. Untuk pemrosesan skala besar, pertahankan `word_timestamps=True`, nonaktifkan VAD, dan atur ukuran beam ke 1. Perubahan memerlukan peninjauan dan data pembanding baru. Gunakan kembali hasil diagnosis dalam cache hanya jika hash model, opsi, dan sumber cocok. Pilih perangkat keras berdasarkan laju pemrosesan terukur.

## Menilai kelayakan audio yang sudah diolah {#qualify-prepared-audio}

Jaga kerahasiaan rekaman kandidat dan tangguhkan penggunaannya sampai sumber disetujui. Catat karya asli dan teks persisnya. Periksa hak penggunaan teks dan rekaman secara terpisah untuk tiap wilayah. Dokumentasikan keselarasan transkrip dan bukti secara berkesinambungan, hasil dekode lengkap, batas sampel dan waktu, toleransi teknis, dan konteks asli. Tangguhkan seluruh karya yang sangat kental dengan tema keagamaan serta materi yang konteksnya belum jelas. Periksa musik dalam program lembaga dan suara pihak ketiga secara terpisah. Simpan transkrip mentah dalam huruf kapital dan tautkan teks yang ditampilkan ke bagian asli yang tepat. Hindari menyambung klip atau mengisi jeda.

Periksa kelayakan materi untuk pengajaran dan penilaian serta pastikan materi untuk latihan yang sama berasal dari karya yang berbeda. Setelah instalasi, uji pemutaran, perpindahan posisi audio, penyimpanan dan pemulihan jawaban secara luring. Catat perangkat dan lingkungan uji yang sebenarnya. Kecocokan hasil ASR, dekode, lisensi kumpulan data, dan pemutaran hanya membuktikan aspek masing-masing. Pertahankan metadata hasil penyimakan dan catatan penangguhan sumber. Penerimaan memerlukan pemeriksaan sumber, hak, penyelarasan, media, dan kelayakan pengajaran.

## Cakupan data publik FLEURS bahasa Inggris {#fleurs-english-public-input-scope}

[Daftar izin publik](../../../scripts/fleurs-listening-allowlist.json) menentukan data yang boleh diambil. Setiap artikel asli memerlukan bukti hak dan asal yang terpisah. Identifikasi karya asli sebelum menghitung jumlah karya yang berbeda. Tangguhkan semua baris yang masih menunggu pemeriksaan. [Kartu sumber](https://huggingface.co/datasets/google/fleurs/blob/d7c758a6dceecd54a98cac43404d3d576e721f07/README.md)

Untuk tugas FLEURS baru, letakkan daftar izin, skrip pengambilan, dan `listening-scale-colab.py` di `/content/lingfern-listening-diverse-20261011/processing-code/fleurs/`. Jalankan perintah FLEURS di direktori itu dan simpan berkas tanpa perubahan. Pengenalan suara juga memerlukan `listening-asr-colab.py` dan GPU A100. Ekspor memerlukan `listening-scale-export.py`.

Unggah hanya daftar izin publik yang ditetapkan dan skrip pemrosesan ke runtime khusus tugas. Jalankan melalui Colab CLI yang dikonfigurasi tanpa Drive atau masukan pribadi pelajar.

```sh
python3 -E listening-fleurs-colab.py --stage self-test
python3 -E listening-fleurs-colab.py --stage acquire --workers 4
```

Ketiga partisi wajib tersedia dengan bita dan hash yang sama persis. Simpan arsip sumber, metadata, hasil dekode lengkap, hash berkas dan rekaman, pengecualian, hash kode, serta log pekerjaan. Perintah `python3 -E listening-fleurs-asr-colab.py --stage run --workers 4` memerlukan izin terpisah. Setelah memeriksa berkas asli dan metadata, skrip menjalankan diagnosis dengan revisi model yang ditentukan. Opsi `--stage self-test` memeriksa batas lokal. Catat model, opsi, dependensi, kaitan dengan sumber, sampel CPU dan GPU setelah pemanasan, kegagalan, serta durasi.

Untuk diagnosis GPU, verifikasi library CUDA dan cuDNN yang terlihat oleh runtime dan catat pengujian pemanasan menggunakan model yang tepat. [Kebutuhan GPU yang Diterbitkan](https://github.com/SYSTRAN/faster-whisper#gpu)

## Pemeriksaan mandiri dan catatan eksekusi di cloud {#self-check-and-cloud-evidence}

Jalankan `python3 -E listening-scale-colab.py --stage self-test` di lingkungan cloud yang menyediakan dependensi PyAV dan pengujian bingkai lengkap. Pisahkan pengambilan, pemeriksaan teks dan sumber, ASR, enkode dan dekode, serta penangguhan karena masalah makna atau media. Catat jalur dan SHA kode yang benar-benar digunakan serta durasi setiap tahap. Bekukan kode setiap tahap sebelum ekspor. Simpan pekerjaan yang terhenti, keluaran tahap yang tidak dapat diubah, serta pengecualian untuk masing-masing tahap.

Sebelum mengekspor LibriSpeech, buat `processing-code/phase-code-manifest.json` di direktori tugas, yaitu `/content/lingfern-listening-scale-20261009` untuk `train-clean-100` atau `/content/lingfern-listening-diverse-20261011/librispeech-360` untuk `train-clean-360`. Buat objek JSON untuk setiap tahap (`acquire`, `text`, `asr`, `candidates`). Isi `path` dengan jalur relatif skrip yang dijalankan, diawali `processing-code/`, dan `sha256` dengan hash berkas dalam huruf kecil.

Bila perlu, batasi proses latar belakang dan transfer. Jangan tampilkan status pribadi CLI. Ekspor arsip asli lengkap atau bagian sumber beserta hash-nya, hasil pemrosesan, manifes, pengecualian, halaman sumber dan hak, serta bukti diagnostik.

Untuk FLEURS, jalankan `python3 -E listening-fleurs-export.py --stage export` di Colab setelah hasil diagnostik ketiga partisi tersedia.

## Memeriksa berkas yang diambil ke perangkat {#local-retrieval-verification}

Ganti jalur contoh dengan jalur privat dan pilih nama keluaran baru. Isi `FLEURS_MANIFEST_SHA256` dan `SCALE_MANIFEST_SHA256` dengan hash manifes yang dicatat secara terpisah di Colab untuk tiap ekspor.

Untuk test-clean, gunakan arsip gabungan dan catatan verifikasi yang sesuai. Sertakan tepat satu catatan ASR untuk setiap kandidat yang tidak dikecualikan dan satu catatan untuk setiap program dari kelima program NOAA dan NASA. Simpan skrip menyimak dalam satu direktori. Python harus mendukung `hashlib.file_digest` dan `tarfile.data_filter`.

```sh
python3 -E scripts/listening-colab-check.py --self-test
python3 -E scripts/listening-colab-check.py private/test-clean.zip private/test-clean-manifest.json private/test-clean-checked private/test-clean-verification.json
```

Jika data NOAA atau NASA diekspor secara terpisah, cocokkan manifes, tiap berkas arsip, sumber, audio, dan hak penggunaan dengan keluaran skrip lembaga terkait. Jangan gunakan pemeriksa test-clean untuk ekspor terpisah ini. Integritas arsip saja belum cukup untuk menerima sumber.

Periksa berkas asli FLEURS yang lengkap dan buktinya dengan perintah berikut.

```sh
python3 -E scripts/listening-fleurs-export.py --stage self-test
python3 -E scripts/listening-fleurs-export.py --stage check --parts private/fleurs-parts --destination private/fleurs-checked --manifest-sha256 "$FLEURS_MANIFEST_SHA256"
```

Jika CLI gagal mentransfer bagian berukuran besar, simpan bagian yang telah diverifikasi. Ambil kembali enam berkas resmi yang sama (arsip dan TSV) dari daftar izin tetap. Pastikan ukuran dan hash SHA sama persis dengan salinan di cloud, lalu berikan `--original-sources private/fleurs-originals` pada perintah pemeriksaan. Pulihkan berkas asli yang identik hingga setiap bita tanpa melakukan prapemrosesan korpus pengganti secara lokal. Pemeriksaan mencocokkan semua bukti, setiap berkas asli lengkap, dan setiap rekaman asli dengan metadata dan hasil diagnostik yang persis. Pertahankan catatan asal yang belum jelas dan status penangguhan. Berkas asli pribadi dan bukti di cloud memerlukan pemulihan terpisah karena tidak disertakan dalam snapshot proyek.

Gunakan perintah berikut untuk memeriksa hasil ekspor massal.

```sh
python3 -E scripts/listening-scale-export.py --stage self-test
python3 -E scripts/listening-scale-export.py --stage check --parts private/scale-parts --destination private/scale-checked --original-archive private/train-clean-100.tar.gz --manifest-sha256 "$SCALE_MANIFEST_SHA256"
```

Saat menjalankan `--stage check`, tambahkan `--data-only` untuk melanjutkan jika arsip asli tidak ditentukan dan manifes tidak mencantumkan bagian arsip asli yang diekspor. Untuk memeriksa bagian arsip asli yang diekspor dengan `--source-parts`, hilangkan `--original-archive` beserta jalurnya. Jika Anda menentukan arsip, skrip melewati pemeriksaan bagian tersebut. Jika `completeSourceArchivePending` bernilai `true` dalam `scale-local-verification.json`, periksa arsip asli dan isinya sebelum menerima data.

Untuk train-clean-360, berikan `--partition train-clean-360` saat memilih kandidat, mengekspor, dan memverifikasi secara lokal. Sebelum ekspor, bekukan kode untuk pengambilan, teks, ASR, dan pemilihan kandidat beserta semua skrip pembantu, termasuk tahap yang dilanjutkan. Gunakan tujuan baru dan periksa setiap bagian, ZIP hasil rekonstruksi, setiap berkas di dalamnya, dan hash resmi berkas asli. Arsip resmi yang diambil secara lokal dan identik hingga setiap bita menjadi bukti asal. Catat hasil setiap berkas asli dan keluarkan klip yang ditangguhkan dari persiapan akhir serta kelompok topik.

Setelah mengambil dan memverifikasi hasil, lepaskan hanya runtime khusus tugas ini saat tidak lagi digunakan. Catat status pekerjaan yang sebenarnya dan apakah runtime telah dilepas. Terbitkan sumber yang diterima hanya melalui prosedur pengemasan dan penerbitan yang disetujui.

## Melanjutkan unduhan dan verifikasi asal FLORES {#download-recovery-and-flores-provenance-continuation}

Simpan bagian unduhan yang hash-nya salah serta berkas asli yang sudah ada. Cocokkan hash skrip pengendali dan dekoder dengan manifes eksekusi.

`python3 -E listening-fleurs-provenance-colab.py --stage inspect` mengambil arsip resmi FLORES dan dokumentasi hak dari commit yang ditetapkan, memeriksa semua entri tar dan menyimpan arsip. Periksa tajuk metadata sebelum `--stage map`. Tahap ini menggabungkan baris berdasarkan kecocokan persis nilai `rawTranscription` dan menyimpan baris tanpa kecocokan atau dengan lebih dari satu kecocokan.

## Pemeriksaan buku asli dan transfer {#original-book-and-transfer-checks}

Jalankan `python3 -E scripts/listening-original-text-colab.py --self-test` sebelum melanjutkan persiapan buku yang terhenti. Tangguhkan sumber yang gagal diproses. Berikan checksum terverifikasi untuk pemulihan sebagian dan SHA manifes yang dicatat terpisah untuk pemeriksaan lokal.

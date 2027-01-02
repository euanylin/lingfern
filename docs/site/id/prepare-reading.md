---
title: "Bacaan dan kutipan Wikiquote dengan Colab CLI"
description: "Olah petikan bacaan dan kutipan secara terpisah, batasi sampel data publik, dan periksa catatan sumber sebelum menggabungkan hasilnya."
---

Ikuti [ketentuan korpus](../../../content/corpus/README.md#review-scope) tentang privasi, perangkat keras, pengambilan sampel, dan kriteria penerimaan. Lihat [konten komunitas](../../../community-content.md) untuk pengemasan lokal. Simpan manifes pengambilan data Wikiquote, hash berkas sumber, dan keputusan pengecualian di `private/wikiquote/`.

## Menentukan cakupan pemrosesan data publik {#prepare-a-scoped-public-workload}

1. Periksa hak penggunaan dan materi yang ditangguhkan sebelum memilih pekerjaan dari [catatan sumber](../../../content/corpus/README.md#recovery-and-provenance). Penggunaan PG4710 tetap ditangguhkan. Jangan mengunggahnya. Hanya unggah masukan publik yang tercantum secara tegas dalam daftar izin.
2. Periksa masukan dan keluaran skrip pemrosesan. Untuk Wikiquote, gunakan skrip pengemasan dan eksekusi di bawah ini, daftar edisi dan karya yang diizinkan, serta alat pencocokan teks secara persis.
3. Perintah pertama memeriksa ZIP Wikiquote yang sudah ada. Jika berkas itu tidak ada, tambahkan `--inputs private/wikiquote/colab/inputs` di akhir perintah. Di direktori terpisah tersebut, pulihkan berkas `content/corpus/gutenberg.json` yang ditetapkan untuk 35 buku, `content/corpus/raw/` dan masukan di `private/wikiquote/` (`inventory.py`, `disambiguation-pageids.json`, `expansion/`) dari salinan terverifikasi. Biarkan korpus kerja tetap utuh. Pengujian lokal `--self-test` menggunakan ZIP sintetis untuk memeriksa jalur arsip, manifes, integritas berkas, dan pencegahan penimpaan hasil. Pengurai kutipan diuji di cloud.

```sh
python3 -E scripts/wikiquote-colab-bundle.py
python3 -E scripts/wikiquote-colab-run.py --self-test
```

Bandingkan hash paket dan manifes yang dihasilkan dengan nilai masing-masing yang ditetapkan dalam skrip eksekusi. Catat hasil pemeriksaan lokal secara terpisah dari bukti eksekusi di cloud.

Untuk bacaan di luar Wikiquote, ketiga skrip memerlukan berkas sumber, lisensi, dan catatan sumber yang telah diarsipkan. Salin `reading-expansion-colab.py` tanpa perubahan ke `/content/reading-expansion-colab-scope-reviewed.py` sebelum menjalankan `reading-expansion-additional-colab.py` atau `reading-expansion-scope-colab.py`. Pemeriksaan cakupan hanya menerima kumpulan 2.424 paragraf yang telah ditetapkan beserta metadata catatan sumber yang sesuai. Verifikasi sumber dan hak penggunaan materi baru secara terpisah.

## Menjalankan di lingkungan khusus tugas {#execute-on-a-task-owned-runtime}

Gunakan Colab CLI yang sudah dikonfigurasi dan berkas status privat `private/colab-cli/sessions.json`. Baca bantuan CLI yang terpasang. Pastikan lingkungan eksekusi ini milik tugas yang sedang dikerjakan dan periksa statusnya sebelum mengisi `LINGFERN_COLAB_SESSION` dengan ID sesi tugas tersebut. Rahasiakan kredensial dan jangan kaitkan Drive.

```sh
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" upload -s "$LINGFERN_COLAB_SESSION" private/wikiquote/colab/public-corpus-bundle.zip /content/public-corpus-bundle.zip
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" exec -s "$LINGFERN_COLAB_SESSION" -f scripts/wikiquote-colab-run.py --timeout 1800
```

Di ruang kerja cloud yang sebenarnya, jalankan seluruh pemeriksaan integritas sumber, proses pengecualian, dan persiapan materi. Lakukan penyaringan materi keagamaan bila diperlukan. Pertahankan batas teks asli, sumber kutipan dan karya, serta bukti lisensi dan edisi yang tepat. Catat setiap kandidat sebagai diterima, ditangguhkan, atau dikecualikan. Tinjau makna dan sumber secara terpisah. Lolos pemeriksaan struktur saja belum cukup untuk menerima suatu kutipan.

Jika transfer gagal, simpan bagian yang sudah diverifikasi dan bukti kegagalan. Untuk masukan dan keluaran publik berukuran besar, gunakan alat yang membatasi ukuran setiap transfer. Tetap periksa integritas dan jalur berkas serta simpan keluaran yang dihasilkan di cloud. Tunggu hingga pemrosesan selesai sebelum mengganti perangkat keras.

## Mengambil dan mengintegrasikan hasil, lalu melepaskan lingkungan eksekusi {#retrieve-integrate-and-release}

Melalui CLI, ambil arsip, manifes per berkas, hash kode, catatan pengecualian dan asal materi, serta bukti eksekusi, perangkat, dan waktu pemrosesan. Verifikasi setiap bagian, arsip yang disusun kembali, dan setiap berkas di dalamnya. Cocokkan pula checksum resmi masukan jika tersedia. Bandingkan masukan dan keluaran agar setiap materi memiliki hasil pemrosesan. Simpan berkas asli untuk materi yang gagal diproses atau ditangguhkan.

Masukkan ke alur pengolahan topik dan sumber daya yang ada hanya hasil yang telah diperiksa dan memiliki bukti hak penggunaan. Pastikan pemrosesan berlangsung di cloud, lalu jalankan pemeriksaan yang relevan atas sumber, paket, generator, penilaian, penggunaan setelah pemasangan, penggunaan luring, dan pemulihan. Saat membuat latihan biasa, pertahankan batas penggunaan Wikiquote per sesi.

Setelah mengambil dan memverifikasi semua keluaran yang dibutuhkan, pastikan lingkungan eksekusi khusus tugas ini sudah tidak aktif memproses data. Lepaskan hanya lingkungan tersebut.

```sh
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" stop -s "$LINGFERN_COLAB_SESSION"
```

Catat pelaksanaan tugas, pengambilan hasil, dan pelepasan lingkungan eksekusi dalam jurnal privat bertanggal. Sebelum publikasi, selesaikan pemeriksaan hak penggunaan dan uji penerimaan produk secara terpisah serta dapatkan izin publikasi.

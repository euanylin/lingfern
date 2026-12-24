---
title: "Bacaan dan kutipan Wikiquote dengan Colab CLI"
description: "Olah petikan bacaan dan kutipan secara terpisah, batasi sampel data publik, dan periksa catatan sumber sebelum menggabungkan hasilnya."
---

Ikuti [kendala korpus](../../../content/corpus/README.md#review-scope) terkait privasi, perangkat keras, pengambilan sampel, dan penerimaan. [Isi komunitas](../../../community-content.md) memiliki pengemasan lokal. Simpan manifest pengambilan data dari Wikiquote, hash sumber, dan keputusan pengecualian di bawah `private/wikiquote/`.

## Menentukan cakupan pemrosesan data publik {#prepare-a-scoped-public-workload}

1. Pilih data dari [rekaman sumber](../../../content/corpus/README.md#recovery-and-provenance) setelah memverifikasi hak akses dan penahanan. Jaga PG4710 yang dipegang. Unggah hanya input publik yang secara eksplisit diizinkan.
2. Periksa input dan output pengguna. Wikiquote menggunakan bundle dan skrip run di bawah ini, daftar izin edisi dan kerja, serta pengecekan kesesuaian teks eksak. Gunakan `reading-expansion-colab.py`, `reading-expansion-additional-colab.py`, dan `reading-expansion-scope-colab.py` untuk pembacaan non-Wikiquote baru di mana daftar izin mereka sesuai.
3. Buat bundle publik Wikiquote dan jalankan parser/path/manifest pemeriksaan lokalnya:

```sh
python3 scripts/wikiquote-colab-bundle.py
python3 scripts/wikiquote-colab-run.py --self-test
```

Bandikan hash bundle dan manifest yang dihasilkan dengan pin-driver. Jaga periksa lokal secara terpisah dari bukti eksekusi di cloud.

## Menjalankan di lingkungan khusus tugas {#execute-on-a-task-owned-runtime}

Gunakan Colab CLI yang dikonfigurasi dan file state pribadi `private/colab-cli/sessions.json`. Periksa bantuan CLI yang terinstal dan verifikasi kepemilikan serta state sebelum menetapkan `LINGFERN_COLAB_SESSION` ke identifikasi sesi tugas. Jaga kredensial tetap pribadi dan biarkan Drive tidak terpasang.

```sh
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" upload -s "$LINGFERN_COLAB_SESSION" private/wikiquote/colab/public-corpus-bundle.zip /content/public-corpus-bundle.zip
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" exec -s "$LINGFERN_COLAB_SESSION" -f scripts/wikiquote-colab-run.py --timeout 1800
```

Jalankan integritas sumber daya lengkap, pengelompokan eksklusi, dan persiapan serta pemindaian materi agama-terkait di ruang kerja cloud yang sebenarnya. Pertahankan batas asli, akar karya/kutipan, bukti lisensi/edisi yang tepat, serta setiap hasil yang diterima/dihubungkan/diexklusikan oleh kandidat. Uji hasil semantik/hasil sumber secara terpisah; kandidat struktural tidak diterima sebagai kutipan.

Untuk kegagalan transfer, simpan bagian yang telah diverifikasi dan bukti upaya gagal. Gunakan bantuan transfer terbatas untuk input dan output publik yang besar. Tetapkan cek integritas dan jalur, simpan output yang dihasilkan oleh cloud, dan biarkan proses aktif selesai sebelum mengubah perangkat keras.

## Mengambil dan mengintegrasikan hasil, lalu melepaskan lingkungan eksekusi {#retrieve-integrate-and-release}

Ambil arsip, daftar file per-file, hash kode, log pengecualian dan asal-usul, serta bukti eksekusi, perangkat, dan waktu melalui CLI. Verifikasi setiap bagian, arsip yang direkonstruksi, setiap anggota, dan checksum input resmi. Pastikan konservasi input/output dan simpan versi yang gagal dan ditahan.

Gunakan output yang diinspeksi dan mendukung hak akses dalam pipeline topik dan sumber. Verifikasi eksekusi di cloud, kemudian jalankan periksa sumber, paket, generator, skor, terinstal/offline, dan pemulihan yang relevan. Pertahankan kapasitas Wikiquote tingkat sesi dalam generasi biasa.

Setelah output yang dibutuhkan telah aman diambil/verifikasi dan runtime yang dimiliki berada dalam keadaan idle, lepaskan hanya runtime tersebut:

```sh
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" stop -s "$LINGFERN_COLAB_SESSION"
```

Catat eksekusi, pengambilan, dan pengeluaran runtime secara bersamaan dalam jurnal pribadi yang diberi tanggal. Terapkan hak akses dan penerimaan produk secara terpisah sebelum publikasi yang diizinkan.

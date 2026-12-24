---
title: "Sumber keterampilan riset linguistik terapan"
description: "Temukan versi asal keterampilan riset di ruang Menulis, penyesuaiannya untuk peramban, langkah verifikasi, dan atribusi kepada proyek asal."
---

Ada adaptasi ini untuk browser, yang menggunakan kode yang dikembangkan oleh Euan [upstream commit 03d44e3](https://github.com/euanylin/applied-linguistics-research-skill-pack/tree/03d44e3b5fc80066862146d348650270cdda707a). Materi yang berasal dari upstream tersebut tetap mempertahankan isi aslinya. Lisensi Lingfern tidak mengizinkan penggunaan ulang materi tersebut.

Untuk menghasilkan sumber, jalankan `python3 scripts/build_skill_pack.py` di checkout bersih dari perubahan tersebut, lalu `python3 tests/verify_package.py --archive outputs/distribution/applied-linguistics-skills.pyz`. Hash installer SHA-256 adalah `680357273c093c854a245f291467c61a79dc4aec4e379a2b75385bc25f2b0076`.

- Entri 13 menggunakan nama dan deskripsi keterampilan dari installer. Petunjuk browser menggantikan perintah shell lokal dengan panduan tugas dan dimensi evaluasi dari `scripts/decisions.py` (`TASKS`). Pertahankan urutan pendaftaran Lingfern agar ID keterampilan yang disimpan tetap terjaga.
- Referensi ini menggabungkan panduan proyek dengan `AXES`, `CONTRASTS` serta pengecekan bagian dan abstrak pasangan dari `scripts/writing_rules.py`. Model menerapkan hal tersebut pada teks yang disediakan. Browser tidak menjalankan periksa Python.
- File jurnal mewakili lima himpunan aturan parsial dalam `payload/journals/*.json`. Simpan kategori, sumber, tanggal, keterkaitan, dan status verifikasi setiap aturan saat diperbarui. Snapshot tidak dapat menjamin kepatuhan saat ini.

---
title: "Penyusunan dan analisis pohon sintaksis bahasa Inggris"
description: "Analisis “The birds sing.” dengan pohon konstituen dan dependensi. Temukan frasa nominal dan verbal, lalu amati hubungan subjek dengan verba."
---

1. Buka [Pohon struktur](https://lingfern.com/library/trees). Jika judulnya **Pohon morfologi**, tekan judul untuk beralih ke **Pohon sintaksis**. Pilih pohon konstituen.
2. Ketik `The birds sing.` lalu tekan `Enter`. Gunakan `Shift+Enter` untuk baris baru.
3. Baca kata di dasar pohon. Periksa urutan dan titik di akhir. Ikuti cabang ke atas untuk menemukan frasa nomina `The birds` dan `sing` dalam frasa verba.
4. Buka **Pengurai** dan lihat **Pohon saat ini** untuk mengetahui pengurai yang dipakai. Agar hasil tersimpan, tekan **Simpan** dan beri nama.

![Pohon konstituen The birds sing. dengan The dan birds pada cabang yang sama](/docs-media/id/syntax.webp)

## Konstituen dan dependensi {#check}

Cabang dari `The` dan `birds` bertemu di simpul `NP`. Seluruh frasa nominal ini berfungsi sebagai subjek. Pada tingkat yang sama, `VP` menunjukkan frasa verbal.

Beralihlah ke pohon dependensi. Label `nsubj` menunjukkan bahwa `birds` adalah subjek dari verba `sing`. Label `det` menandai `The` sebagai penentu bagi nomina `birds`.

Untuk membandingkan hasil, [periksa pengurai yang digunakan](doc:parsers). Untuk karya ilmiah, [sunting simpul dan ekspor kode LaTeX](doc:edit-trees).

> [!TIP]
> Bahasa Inggris dapat dianalisis di perangkat. Jika bahasa dan jenis pohon tidak memiliki pengurai lokal, Enter dapat mengirim masukan ke asisten yang sudah diatur. Periksa petunjuk sebelum mengirim.

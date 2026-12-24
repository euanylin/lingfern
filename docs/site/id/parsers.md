---
title: "Memilih jenis pohon, teori, dan pengurai"
description: "Pilih kerangka teori dan model lokal, lalu ulangi penguraian. Lihat rincian pohon saat ini untuk mengetahui pengurai yang menghasilkan analisis tersebut."
---

1. Masukkan kalimat pendek berbahasa Inggris dalam tampilan sintaksis di [Pohon struktur](https://lingfern.com/library/trees). Pilih jenis pohon dan bandingkan hasil dari berbagai pilihan di **Teori**.
2. Untuk menambah model, buka [Pustaka](https://lingfern.com/library) → **Konten luring**. Di bawah **Referensi**, buka **Pohon sintaksis**. Pilih model dan mulai unduhan. Paket yang diperlukan akan dipilih secara otomatis.
3. Kembali ke editor dan buka **Pengurai**. Gunakan pilihan otomatis atau pilih model yang terpasang. Pilih **Aturan bawaan** untuk melewati model.
4. Pada pohon yang dibuat otomatis dan belum diedit, tekan **Urai ulang** lalu periksa **Pohon saat ini**. Memasang atau mengganti model mempertahankan pohon sampai Anda menguraikannya lagi.

## Pemilihan otomatis dan alternatif {#check}

Di perangkat yang didukung, penguraian konstituen bahasa Inggris mencoba model siap pakai dalam urutan AJ-BERT, Stanza, lalu Charniak. Dependensi memakai Stanza lalu UDPipe. CCG memakai Hol-CCG. Jika sumber daya kurang atau pemeriksaan gagal, sistem bisa kembali ke kaidah.

Berkas yang dibutuhkan tiap model tercantum dalam [perbandingan pengurai bahasa Inggris](doc:tree-engines).

> [!TIP]
> AJ-BERT dan kedua paket Stanza memerlukan UDPipe. Pilihan manual disimpan di perangkat untuk tiap profil dan jenis pohon. Simpan salinan perubahan manual sebelum membandingkan.

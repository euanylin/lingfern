---
title: "Memilih jenis pohon, teori, dan pengurai"
description: "Pilih kerangka teori dan model lokal, lalu ulangi penguraian. Lihat rincian pohon saat ini untuk mengetahui pengurai yang menghasilkan analisis tersebut."
---

1. Masukkan kalimat pendek berbahasa Inggris dalam tampilan sintaksis di [Pohon struktur](https://lingfern.com/library/trees). Pilih Konstituen, X-bar, atau BPS, lalu tekan Enter. Bandingkan hasil dari berbagai pilihan di **Teori**.
2. Untuk menambah model, buka [Pustaka](https://lingfern.com/library) → **Konten luring**. Di bawah **Referensi**, buka **Pohon sintaksis**. Pilih model dan mulai unduhan. Paket yang diperlukan akan dipilih secara otomatis.
3. Kembali ke editor dan buka **Pengurai**. Gunakan pilihan otomatis atau pilih model yang terpasang. Pilih **Aturan bawaan** untuk melewati model.
4. Pada pohon yang dibuat otomatis dan belum diedit, tekan **Urai ulang** lalu periksa **Pohon saat ini**. Memasang atau mengganti model mempertahankan pohon sampai Anda menguraikannya lagi.

## Pemilihan otomatis dan alternatif {#check}

Untuk pohon konstituen bahasa Inggris, editor secara otomatis memilih model pertama yang kompatibel dan siap digunakan dalam urutan AJ-BERT, Stanza, lalu Charniak. Jika AJ-BERT terpilih tetapi tidak menghasilkan analisis yang valid, editor melewati Stanza untuk kalimat itu dan mencoba Charniak jika terpasang. Jika perlu, editor memakai aturan bawaan. Untuk pohon dependensi, editor mencoba Stanza lalu UDPipe. Untuk CCG, editor memakai Hol-CCG.

Berkas yang dibutuhkan tiap model tercantum dalam [perbandingan pengurai bahasa Inggris](doc:tree-engines).

> [!TIP]
> AJ-BERT dan kedua paket Stanza memerlukan UDPipe. Pilihan manual disimpan di perangkat untuk tiap profil dan jenis pohon. Simpan salinan perubahan manual sebelum membandingkan.

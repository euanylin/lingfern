---
title: "Pengaturan kunci API dan model asisten AI"
description: "Tambahkan kredensial dan pilih protokol. Uji pengambilan daftar model dan pembuatan teks secara terpisah untuk menelusuri penyebab respons yang tidak muncul."
---

1. Di [Pengaturan](https://lingfern.com/settings) buka [Asisten AI](https://lingfern.com/settings/assistant). Dalam **Kunci API** pilih **Tambah kunci**. Periksa penyedia dan alamat layanan, kemudian masukkan kunci hanya di kolom khusus.
2. Untuk OpenAI dan layanan yang kompatibel, pilih Chat Completions atau Responses di menu **API** sesuai petunjuk penyedia. Tekan **Tambah kunci** untuk menyimpan. Pilih **Ambil model yang tersedia** untuk memperbarui daftar.
3. Centang model yang diinginkan lalu tekan **Tambahkan model terpilih**. Anda juga bisa mengetik ID dari penyedia di kolom **Masukkan ID model** lalu menekan **Tambah model**.
4. Di **Model per fitur**, pilih model panel samping untuk **Menulis**. Penilaian membaca dan menyimak dapat memakai model bawaan yang sama atau model masing-masing.
5. Buka **Uji pembuatan teks**, periksa model dan pilih **Balasan teks**. Jika bersedia memakai kredit layanan, tekan **Uji pembuatan teks** untuk memulai pengujian.

## Ketika model terdaftar tetapi tidak menjawab {#check}

Mengambil daftar dan menghasilkan teks adalah dua permintaan berbeda. Periksa apakah kunci aktif, protokol dan ID model sesuai, serta kredit cukup. Jangan menempelkan kunci ke percakapan atau laporan kesalahan.

Untuk memakai model dari klien lain, [hubungkan agen eksternal](doc:external-agent).

> [!TIP]
> Sinkronisasi biasa dan ZIP profil tidak menyertakan kunci. Gunakan **Cadangan kunci terenkripsi** untuk memindahkannya dan simpan berkas terenkripsi terpisah dari frasa sandi.

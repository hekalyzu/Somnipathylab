# Somnipathy.Lab — Sistem Skrining Awal Kualitas & Risiko Gangguan Tidur

**Somnipathy.Lab** adalah aplikasi web berbasis *client-side AI* untuk melakukan skrining awal kualitas tidur serta memetakan indikasi risiko **Insomnia** dan **Sleep Apnea** berdasarkan 7 parameter gaya hidup harian—cepat, privat, dan tanpa memerlukan perangkat medis khusus.


---

## Fitur Utama

* **Kuesioner Skrining 7 Pertanyaan Singkat** — Memetakan usia, durasi tidur, kualitas tidur, tingkat stres, aktivitas fisik, kategori BMI, dan jumlah langkah harian dalam waktu kurang dari 1 menit.
* **Kalkulator BMI Mini Otomatis** — Panel hitung BMI interaktif (tinggi & berat badan) lengkap dengan skala zona visual yang langsung memilihkan kategori BMI ke formulir.
* **Probabilitas Gradasi (*Soft Decision Tree Inference*)** — Menggunakan transisi lunak (*sigmoid soft split*) dan kalibrasi probabilitas agar hasil risiko mencerminkan kondisi peralihan secara realistis (bukan sekadar lompat 0% atau 100%).
* **Distribusi Persentase 3 Indikasi** — Menampilkan proporsi persentase **Tidak Ada Gangguan**, **Indikasi Insomnia**, dan **Indikasi Sleep Apnea** beserta penanda indikasi dominan.
* **Penjelasan & Rekomendasi Personal** — Menyoroti 3 faktor kebiasaan yang paling berperan serta langkah perbaikan harian yang praktis.
* **Privasi Terjaga 100% di Perangkat** — Seluruh proses inferensi dan riwayat skrining berjalan di browser pengguna (`localStorage`) tanpa mengirim data ke server eksternal.

---

## Struktur Proyek

```text
somnipathy-lab/
├── README.md
├── docs/                                # Folder root untuk GitHub Pages
│   ├── index.html                       # Halaman Beranda & pengenalan layanan
│   ├── skrining.html                    # Formulir kuesioner 7 fitur + Kalkulator BMI
│   ├── hasil.html                       # Visualisasi risiko, distribusi indikasi & riwayat
│   ├── css/
│   │   └── style.css                    # Desain responsif & animasi UI
│   ├── js/
│   │   ├── knowledge_base.js            # Basis pengetahuan, label & rekomendasi
│   │   ├── somnipathy_agent.js          # Mesin agen (validasi, soft inference, guardrail)
│   │   └── main.js                      # Logika antarmuka, animasi & penyimpanan lokal
│   └── model/
│       └── decision_tree.json           # Model Decision Tree hasil ekspor Python
└── machine_learning/                    # Dataset & skrip pelatihan model
    └── Dataset_Tidur_7Fitur_3Kelas.csv

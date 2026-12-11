const SomnipathyKnowledgeBase = {
  BMI_ENCODING: {
    "Berat Badan Kurang": 0,
    "Normal": 1,
    "Kelebihan Berat Badan": 2
  },

  BMI_DECODING: {
    0: "Berat Badan Kurang",
    1: "Normal",
    2: "Kelebihan Berat Badan"
  },

  FEATURE_LABELS: {
    "Usia": "Usia Responden",
    "Durasi Tidur": "Durasi Tidur Harian",
    "Kualitas Tidur": "Skor Kualitas Tidur",
    "Tingkat Aktivitas Fisik": "Durasi Aktivitas Fisik",
    "Tingkat Stres": "Tingkat Stres Harian",
    "BMI_Enc": "Kategori Indeks Massa Tubuh (BMI)",
    "Langkah Harian": "Jumlah Langkah Harian"
  },

  PATTERN_DESCRIPTIONS: {
    "Tidak Ada": {
      label: "Pola Tidur Sehat (Tidak Ada Gangguan)",
      summary: "Kombinasi durasi tidur, kualitas istirahat, dan keseimbangan gaya hidup berada pada pola yang protektif terhadap gangguan tidur."
    },
    "Insomnia": {
      label: "Kecenderungan Pola Insomnia",
      summary: "Ditemukan kombinasi durasi tidur yang singkat, kualitas tidur rendah, atau beban stres tinggi yang kerap berkaitan dengan kesulitan memulai maupun mempertahankan tidur."
    },
    "Sleep Apnea": {
      label: "Kecenderungan Pola Sleep Apnea",
      summary: "Ditemukan kombinasi kualitas tidur yang rendah meskipun durasi tidur terlihat cukup, disertai kategori BMI berlebih yang sering berkaitan dengan gangguan pernapasan saat tidur."
    }
  },

  RECOMMENDATIONS: {
    "Durasi Tidur": {
      low: "Tetapkan jadwal tidur dan bangun yang konsisten setiap hari (termasuk akhir pekan) untuk mengejar target durasi tidur sehat 7–8 jam per malam.",
      high: "Pertahankan durasi tidur 7–8 jam dan hindari tidur berlebihan di siang hari agar ritme sirkadian tetap stabil."
    },
    "Kualitas Tidur": {
      low: "Terapkan sleep hygiene: kurangi paparan layar gawai minimal 45 menit sebelum tidur, redupkan pencahayaan kamar, dan hindari kafein setelah sore hari.",
      high: "Kualitas tidur Anda sudah baik; pertahankan lingkungan tidur yang sejuk, tenang, dan bebas distraksi."
    },
    "Tingkat Stres": {
      high: "Lakukan teknik relaksasi 10–15 menit sebelum tidur seperti pernapasan dalam (4-7-8), peregangan ringan, atau menulis daftar prioritas tugas esok hari.",
      low: "Manajemen stres Anda terkendali; terus jaga jeda istirahat di sela aktivitas harian."
    },
    "BMI_Enc": {
      overweight: "Atur pola makan seimbang di malam hari (hindari makan berat 2–3 jam sebelum tidur), pertimbangkan posisi tidur miring, dan konsultasikan evaluasi kebugaran bila sering mendengkur keras.",
      underweight: "Pastikan asupan nutrisi harian tercukupi dan jaga jadwal makan teratur agar metabolisme tubuh mendukung tidur nyenyak."
    },
    "Tingkat Aktivitas Fisik": {
      low: "Tambahkan aktivitas fisik intensitas ringan hingga sedang minimal 30 menit per hari (misalnya jalan cepat atau bersepeda) pada pagi atau sore hari."
    },
    "Langkah Harian": {
      low: "Tingkatkan mobilitas harian secara bertahap menuju target minimal 7.000–8.000 langkah per hari untuk membantu kualitas tidur malam."
    }
  },

  DISCLAIMER:
    "Peringatan Penting: Hasil skrining Somnipathy.Lab merupakan estimasi berbasis pola data gaya hidup dan BUKAN merupakan diagnosis medis. Jika keluhan sulit tidur, rasa kantuk ekstrem di siang hari, atau henti napas saat tidur berlangsung lebih dari 2 minggu, segera konsultasikan dengan dokter atau tenaga kesehatan profesional."
};
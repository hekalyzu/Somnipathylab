const STORAGE_LATEST = "somnipathy_latest_result_v3";
const STORAGE_HISTORY = "somnipathy_history_v3";

async function fetchModelJson() {
  const response = await fetch("model/decision_tree.json", { cache: "no-store" });
  if (!response.ok) {
    throw new Error("Layanan analisis belum tersedia saat ini.");
  }
  return await response.json();
}

async function loadAgent() {
  const modelJson = await fetchModelJson();
  return new SomnipathyAgent(modelJson, SomnipathyKnowledgeBase);
}

function describeScale(val, type) {
  const n = Number(val);
  if (type === "kualitas") {
    if (n <= 4) return `${n} / 10 (Kurang Nyenyak)`;
    if (n <= 6) return `${n} / 10 (Cukup)`;
    if (n <= 8) return `${n} / 10 (Nyenyak)`;
    return `${n} / 10 (Sangat Nyenyak)`;
  }
  if (n <= 3) return `${n} / 10 (Rendah)`;
  if (n <= 6) return `${n} / 10 (Sedang)`;
  if (n <= 8) return `${n} / 10 (Tinggi)`;
  return `${n} / 10 (Sangat Tinggi)`;
}

document.addEventListener("DOMContentLoaded", async () => {
  // 1. Beranda: cek kesiapan sistem secara diam-diam tanpa mengekspos detail teknis
  if (document.getElementById("systemStatusBadge")) {
    await checkSystemReadiness();
  }

  // 2. Halaman Kuesioner
  const form = document.getElementById("screeningForm");
  if (form) {
    setupScreeningPage(form);
  }

  // 3. Halaman Hasil
  if (document.getElementById("resultContent")) {
    renderResultPage();
  }
});

async function checkSystemReadiness() {
  const badge = document.getElementById("systemStatusBadge");
  const notice = document.getElementById("systemErrorNotice");

  try {
    await fetchModelJson();
    if (badge) {
      badge.className = "hero-pill pill-ready";
      badge.innerHTML = `<span class="dot"></span> Layanan Skrining Siap Digunakan`;
    }
  } catch (err) {
    if (badge) {
      badge.className = "hero-pill pill-error";
      badge.innerHTML = `<span class="dot"></span> Layanan Sedang Tidak Tersedia`;
    }
    if (notice) {
      notice.style.display = "block";
      notice.textContent =
        "Maaf, layanan skrining sedang tidak dapat dimuat. Silakan muat ulang halaman atau coba beberapa saat lagi.";
    }
  }
}

function setupScreeningPage(form) {
  const alertBox = document.getElementById("validationAlert");
  const kualitasSlider = document.getElementById("kualitasTidur");
  const kualitasBadge = document.getElementById("kualitasTidurBadge");
  const stresSlider = document.getElementById("tingkatStres");
  const stresBadge = document.getElementById("tingkatStresBadge");

  const syncSliders = () => {
    if (kualitasSlider && kualitasBadge) {
      kualitasBadge.textContent = describeScale(kualitasSlider.value, "kualitas");
    }
    if (stresSlider && stresBadge) {
      stresBadge.textContent = describeScale(stresSlider.value, "stres");
    }
  };

  if (kualitasSlider) kualitasSlider.addEventListener("input", syncSliders);
  if (stresSlider) stresSlider.addEventListener("input", syncSliders);
  syncSliders();

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    alertBox.style.display = "none";
    alertBox.innerHTML = "";

    const rawInput = {
      "Usia": document.getElementById("usia").value,
      "Durasi Tidur": document.getElementById("durasiTidur").value,
      "Kualitas Tidur": document.getElementById("kualitasTidur").value,
      "Tingkat Aktivitas Fisik": document.getElementById("aktivitasFisik").value,
      "Tingkat Stres": document.getElementById("tingkatStres").value,
      "Kategori BMI": document.getElementById("kategoriBmi").value,
      "Langkah Harian": document.getElementById("langkahHarian").value
    };

    try {
      const agent = await loadAgent();
      const result = agent.analyze(rawInput);

      if (!result.success) {
        alertBox.innerHTML = `<strong>Mohon lengkapi isian berikut:</strong><ul>${result.errors
          .map((err) => `<li>${err}</li>`)
          .join("")}</ul>`;
        alertBox.style.display = "block";
        alertBox.scrollIntoView({ behavior: "smooth" });
        return;
      }

      localStorage.setItem(STORAGE_LATEST, JSON.stringify(result));
      const history = JSON.parse(localStorage.getItem(STORAGE_HISTORY) || "[]");
      history.unshift(result);
      localStorage.setItem(STORAGE_HISTORY, JSON.stringify(history.slice(0, 10)));

      window.location.href = "hasil.html";
    } catch (err) {
      alertBox.textContent = "Terjadi kendala saat memproses skrining. Silakan coba lagi.";
      alertBox.style.display = "block";
    }
  });
}

function renderResultPage() {
  const rawSaved = localStorage.getItem(STORAGE_LATEST);
  const emptyState = document.getElementById("emptyState");
  const resultContent = document.getElementById("resultContent");

  if (!rawSaved) {
    if (emptyState) emptyState.style.display = "block";
    if (resultContent) resultContent.style.display = "none";
    return;
  }

  const data = JSON.parse(rawSaved);
  const { assessment, topFactors, recommendations, timestamp } = data;

  if (emptyState) emptyState.style.display = "none";
  if (resultContent) resultContent.style.display = "block";

  const level = assessment.riskLevel || "Rendah";
  const levelLower = level.toLowerCase();

  const riskBadge = document.getElementById("riskBadge");
  if (riskBadge) {
    riskBadge.textContent = `Risiko ${level}`;
    riskBadge.className = `badge badge-${levelLower}`;
  }

  const tsEl = document.getElementById("resultTimestamp");
  if (tsEl && timestamp) tsEl.textContent = `Diperbarui: ${timestamp}`;

  const patternBadge = document.getElementById("patternBadge");
  if (patternBadge) patternBadge.textContent = assessment.patternLabel;

  const patternSummary = document.getElementById("patternSummary");
  if (patternSummary) patternSummary.textContent = assessment.patternSummary;

  // Meteran Risiko Visual (tanpa metrik internal)
  const score = assessment.riskScorePercent ?? 0;
  const riskScoreText = document.getElementById("riskScoreText");
  if (riskScoreText) riskScoreText.textContent = `${score}%`;

  const riskMeterFill = document.getElementById("riskMeterFill");
  if (riskMeterFill) {
    riskMeterFill.style.width = `${Math.max(score, 4)}%`;
    riskMeterFill.className = `bar-fill fill-${levelLower}`;
  }

  const riskMeterHint = document.getElementById("riskMeterHint");
  if (riskMeterHint) {
    if (level === "Rendah") {
      riskMeterHint.textContent = "Pola tidur Anda saat ini berada pada zona aman. Pertahankan rutinitas yang sudah baik.";
    } else if (level === "Sedang") {
      riskMeterHint.textContent = "Terdapat beberapa kebiasaan yang perlu diperhatikan agar tidak berkembang menjadi gangguan tidur.";
    } else {
      riskMeterHint.textContent = "Indikasi risiko tergolong tinggi. Mulai terapkan saran perbaikan di bawah dan pertimbangkan konsultasi tenaga medis.";
    }
  }

  // Catatan ramah bila ada nilai ekstrem (tanpa bahasa teknis)
  const scopeNotice = document.getElementById("scopeNotice");
  if (scopeNotice && !assessment.inScope) {
    scopeNotice.textContent =
      "Catatan: Sebagian jawaban Anda berada pada angka yang cukup ekstrem dibanding kebiasaan umum. Gunakan hasil ini sebagai gambaran awal dan konsultasikan dengan tenaga kesehatan bila keluhan terus berlangsung.";
    scopeNotice.style.display = "block";
  }

  const topFactorsList = document.getElementById("topFactorsList");
  if (topFactorsList) {
    topFactorsList.innerHTML = topFactors
      .map((f, idx) => `<li><strong>${idx + 1}. ${f.label}</strong> &mdash; ${f.detail}</li>`)
      .join("");
  }

  const recommendationsList = document.getElementById("recommendationsList");
  if (recommendationsList) {
    recommendationsList.innerHTML = recommendations.map((r) => `<li>${r}</li>`).join("");
  }

  const disclaimerBox = document.getElementById("disclaimerBox");
  if (disclaimerBox) disclaimerBox.textContent = assessment.disclaimer;

  renderHistory();
}

function renderHistory() {
  const historyList = document.getElementById("historyList");
  const clearBtn = document.getElementById("clearHistoryBtn");
  if (!historyList) return;

  const history = JSON.parse(localStorage.getItem(STORAGE_HISTORY) || "[]");
  if (history.length === 0) {
    historyList.innerHTML = "<li>Belum ada riwayat skrining tersimpan.</li>";
    return;
  }

  historyList.innerHTML = history
    .map(
      (item) =>
        `<li><strong>${item.timestamp}</strong> &mdash; Risiko <strong>${item.assessment.riskLevel}</strong> (${item.assessment.patternLabel})</li>`
    )
    .join("");

  if (clearBtn) {
    clearBtn.onclick = () => {
      localStorage.removeItem(STORAGE_HISTORY);
      renderHistory();
    };
  }
}
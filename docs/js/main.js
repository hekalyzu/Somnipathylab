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

// Animasi count-up angka persentase
function animateNumber(el, target, suffix = "%", duration = 850) {
  if (!el) return;
  const startTime = performance.now();
  const safeTarget = Math.max(0, Math.round(target));

  function tick(now) {
    const progress = Math.min((now - startTime) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    const current = Math.round(safeTarget * eased);
    el.textContent = `${current}${suffix}`;
    if (progress < 1) {
      requestAnimationFrame(tick);
    } else {
      el.textContent = `${safeTarget}${suffix}`;
    }
  }
  requestAnimationFrame(tick);
}

// Pembulatan persentase 3 kelas agar totalnya selalu tepat 100%
function normalizePercentages(probs) {
  const keys = ["Tidak Ada", "Insomnia", "Sleep Apnea"];
  const raw = keys.map((k) => Math.max(0, Number(probs[k] ?? 0)) * 100);
  const sum = raw.reduce((a, b) => a + b, 0);

  if (sum <= 0) {
    return { "Tidak Ada": 100, "Insomnia": 0, "Sleep Apnea": 0 };
  }

  const scaled = raw.map((v) => (v / sum) * 100);
  const floors = scaled.map((v) => Math.floor(v));
  let remainder = 100 - floors.reduce((a, b) => a + b, 0);

  const order = scaled
    .map((v, i) => ({ i, frac: v - floors[i] }))
    .sort((a, b) => b.frac - a.frac);

  for (let idx = 0; idx < remainder; idx++) {
    floors[order[idx % order.length].i] += 1;
  }

  return {
    "Tidak Ada": floors[0],
    "Insomnia": floors[1],
    "Sleep Apnea": floors[2]
  };
}

// Scroll-reveal halus dengan fallback aman
function initScrollReveal() {
  const items = document.querySelectorAll(".reveal");
  if (items.length === 0) return;

  if (!("IntersectionObserver" in window)) {
    items.forEach((el) => el.classList.add("is-visible"));
    return;
  }

  document.documentElement.classList.add("js-reveal");

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.08, rootMargin: "0px 0px -30px 0px" }
  );

  items.forEach((el) => observer.observe(el));

  // Fallback keamanan jika elemen berada di viewport awal
  setTimeout(() => {
    items.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight) {
        el.classList.add("is-visible");
      }
    });
  }, 120);
}

document.addEventListener("DOMContentLoaded", async () => {
  initScrollReveal();

  if (document.getElementById("systemStatusBadge")) {
    await checkSystemReadiness();
  }

  const form = document.getElementById("screeningForm");
  if (form) {
    setupScreeningPage(form);
  }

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

// Kalkulator BMI Mini di halaman skrining
function setupBmiCalculator() {
  const toggleBtn = document.getElementById("toggleBmiCalcBtn");
  const toggleText = document.getElementById("toggleBmiCalcText");
  const drawer = document.getElementById("bmiCalcDrawer");
  const heightInput = document.getElementById("tinggiBadan");
  const weightInput = document.getElementById("beratBadan");
  const previewBox = document.getElementById("bmiPreviewBox");
  const bmiSelect = document.getElementById("kategoriBmi");

  if (!toggleBtn || !drawer || !heightInput || !weightInput || !previewBox || !bmiSelect) {
    return () => {};
  }

  toggleBtn.addEventListener("click", () => {
    const isOpen = drawer.classList.toggle("is-open");
    toggleBtn.classList.toggle("is-open", isOpen);
    toggleBtn.setAttribute("aria-expanded", String(isOpen));
    drawer.setAttribute("aria-hidden", String(!isOpen));
    if (toggleText) {
      toggleText.textContent = isOpen ? "Tutup Kalkulator" : "Hitung BMI";
    }
    if (isOpen && !heightInput.value) {
      setTimeout(() => heightInput.focus(), 180);
    }
  });

  const flashSelect = () => {
    bmiSelect.classList.remove("select-updated");
    void bmiSelect.offsetWidth;
    bmiSelect.classList.add("select-updated");
  };

  const calculateAndSync = (shouldFlash = true) => {
    const hVal = heightInput.value.trim();
    const wVal = weightInput.value.trim();

    if (!hVal || !wVal) {
      previewBox.innerHTML = `<span class="bmi-placeholder-text">Isi tinggi dan berat badan di atas untuk menghitung BMI dan memilih kategori secara otomatis.</span>`;
      return;
    }

    const heightCm = Number(hVal);
    const weightKg = Number(wVal);

    if (
      Number.isNaN(heightCm) ||
      Number.isNaN(weightKg) ||
      heightCm < 100 ||
      heightCm > 250 ||
      weightKg < 25 ||
      weightKg > 300
    ) {
      previewBox.innerHTML = `<span class="bmi-placeholder-text">Masukkan tinggi (100–250 cm) dan berat (25–300 kg) yang valid.</span>`;
      return;
    }

    const heightM = heightCm / 100;
    const bmi = weightKg / (heightM * heightM);
    const bmiFormatted = bmi.toFixed(1).replace(".", ",");

    let categoryValue = "Normal";
    let categoryLabel = "Berat Badan Ideal (Normal)";
    let pillClass = "bmi-cat-normal";

    if (bmi < 18.5) {
      categoryValue = "Berat Badan Kurang";
      categoryLabel = "Berat Badan Kurang";
      pillClass = "bmi-cat-under";
    } else if (bmi >= 25.0) {
      categoryValue = "Kelebihan Berat Badan";
      categoryLabel = "Kelebihan Berat Badan";
      pillClass = "bmi-cat-over";
    }

    let markerPct = 50;
    if (bmi < 18.5) {
      markerPct = ((Math.max(bmi, 14) - 14) / (18.5 - 14)) * 28;
    } else if (bmi < 25.0) {
      markerPct = 28 + ((bmi - 18.5) / (25.0 - 18.5)) * 34;
    } else {
      markerPct = 62 + ((Math.min(bmi, 33) - 25.0) / (33 - 25.0)) * 38;
    }
    markerPct = Math.max(4, Math.min(96, markerPct));

    previewBox.innerHTML = `
      <div class="bmi-result-header">
        <span class="bmi-score-value">BMI Anda: ${bmiFormatted} kg/m²</span>
        <span class="bmi-cat-pill ${pillClass}">${categoryLabel}</span>
      </div>
      <div class="bmi-scale-track">
        <span class="bmi-scale-marker" style="left: ${markerPct.toFixed(1)}%;"></span>
      </div>
      <div class="bmi-scale-labels">
        <span>Kurang (&lt;18,5)</span>
        <span>Ideal (18,5–24,9)</span>
        <span>Berlebih (&ge;25)</span>
      </div>
    `;

    if (bmiSelect.value !== categoryValue) {
      bmiSelect.value = categoryValue;
      if (shouldFlash) flashSelect();
    }
  };

  heightInput.addEventListener("input", () => calculateAndSync(true));
  weightInput.addEventListener("input", () => calculateAndSync(true));

  return () => calculateAndSync(false);
}

function setupScreeningPage(form) {
  const alertBox = document.getElementById("validationAlert");
  const submitBtn = document.getElementById("submitBtn");
  const kualitasSlider = document.getElementById("kualitasTidur");
  const kualitasBadge = document.getElementById("kualitasTidurBadge");
  const stresSlider = document.getElementById("tingkatStres");
  const stresBadge = document.getElementById("tingkatStresBadge");
  const syncBmiBeforeSubmit = setupBmiCalculator();

  const popBadge = (el) => {
    if (!el) return;
    el.classList.remove("pop");
    void el.offsetWidth;
    el.classList.add("pop");
  };

  const syncSliders = (animate = false) => {
    if (kualitasSlider && kualitasBadge) {
      kualitasBadge.textContent = describeScale(kualitasSlider.value, "kualitas");
      if (animate) popBadge(kualitasBadge);
    }
    if (stresSlider && stresBadge) {
      stresBadge.textContent = describeScale(stresSlider.value, "stres");
      if (animate) popBadge(stresBadge);
    }
  };

  if (kualitasSlider) kualitasSlider.addEventListener("input", () => syncSliders(true));
  if (stresSlider) stresSlider.addEventListener("input", () => syncSliders(true));
  syncSliders(false);

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    alertBox.style.display = "none";
    alertBox.innerHTML = "";
    syncBmiBeforeSubmit();

    const rawInput = {
      "Usia": document.getElementById("usia").value,
      "Durasi Tidur": document.getElementById("durasiTidur").value,
      "Kualitas Tidur": document.getElementById("kualitasTidur").value,
      "Tingkat Aktivitas Fisik": document.getElementById("aktivitasFisik").value,
      "Tingkat Stres": document.getElementById("tingkatStres").value,
      "Kategori BMI": document.getElementById("kategoriBmi").value,
      "Langkah Harian": document.getElementById("langkahHarian").value
    };

    const originalLabel = submitBtn ? submitBtn.innerHTML : "Lihat Hasil Skrining";
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.innerHTML = `<span class="btn-spinner"></span> Menganalisis pola tidur...`;
    }

    try {
      const agent = await loadAgent();
      const result = agent.analyze(rawInput);

      if (!result.success) {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = originalLabel;
        }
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

      // Jeda singkat agar transisi terasa halus
      setTimeout(() => {
        window.location.href = "hasil.html";
      }, 420);
    } catch (err) {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalLabel;
      }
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

  // Meteran Risiko Visual dengan animasi angka & bar
  const score = assessment.riskScorePercent ?? 0;
  const riskScoreText = document.getElementById("riskScoreText");
  animateNumber(riskScoreText, score, "%", 850);

  const riskMeterFill = document.getElementById("riskMeterFill");
  if (riskMeterFill) {
    riskMeterFill.className = `bar-fill fill-${levelLower}`;
    requestAnimationFrame(() => {
      setTimeout(() => {
        riskMeterFill.style.width = `${Math.max(score, 4)}%`;
      }, 80);
    });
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

  // Distribusi Persentase Indikasi Gangguan Tidur (Tidak Ada, Insomnia, Sleep Apnea)
  renderIndicationDistribution(assessment.probabilities || {}, assessment.dominantClass);

  // Catatan ramah bila ada nilai ekstrem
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

function renderIndicationDistribution(probabilities, dominantClass) {
  const stackedBar = document.getElementById("stackedDistributionBar");
  const distContainer = document.getElementById("indicationDistribution");
  if (!distContainer) return;

  const pcts = normalizePercentages(probabilities);

  const items = [
    {
      key: "Tidak Ada",
      label: "Tidak Ada Gangguan",
      pct: pcts["Tidak Ada"],
      cardClass: "dist-healthy",
      dotClass: "dot-healthy",
      segClass: "seg-healthy",
      fillClass: "fill-rendah",
      desc: "Pola istirahat dan gaya hidup cenderung sehat."
    },
    {
      key: "Insomnia",
      label: "Indikasi Insomnia",
      pct: pcts["Insomnia"],
      cardClass: "dist-insomnia",
      dotClass: "dot-insomnia",
      segClass: "seg-insomnia",
      fillClass: "fill-sedang",
      desc: "Terkait tidur singkat, kurang pulas, atau stres tinggi."
    },
    {
      key: "Sleep Apnea",
      label: "Indikasi Sleep Apnea",
      pct: pcts["Sleep Apnea"],
      cardClass: "dist-apnea",
      dotClass: "dot-apnea",
      segClass: "seg-apnea",
      fillClass: "fill-tinggi",
      desc: "Terkait kualitas tidur rendah dan faktor berat badan."
    }
  ];

  // Tentukan kategori dominan
  let topKey = dominantClass;
  if (!topKey) {
    topKey = items.reduce((best, cur) => (cur.pct > best.pct ? cur : best), items[0]).key;
  }

  if (stackedBar) {
    stackedBar.innerHTML = items
      .map(
        (item) =>
          `<div class="stacked-seg ${item.segClass}" data-target-width="${item.pct}%" title="${item.label}: ${item.pct}%"></div>`
      )
      .join("");
  }

  distContainer.innerHTML = items
    .map((item) => {
      const isDom = item.key === topKey;
      return `
        <div class="dist-card ${item.cardClass} ${isDom ? "is-dominant" : ""}">
          <div class="dist-top">
            <span class="dist-title">
              <span class="legend-dot ${item.dotClass}"></span>
              ${item.label}
            </span>
            ${isDom ? `<span class="dominant-tag">Dominan</span>` : ""}
          </div>
          <div class="dist-pct" data-target-pct="${item.pct}">0%</div>
          <div class="bar-track">
            <div class="bar-fill ${item.fillClass}" data-target-width="${item.pct}%"></div>
          </div>
          <p class="dist-desc">${item.desc}</p>
        </div>`;
    })
    .join("");

  // Jalankan animasi count-up & transisi bilah setelah DOM terpasang
  requestAnimationFrame(() => {
    setTimeout(() => {
      document.querySelectorAll("[data-target-width]").forEach((bar) => {
        bar.style.width = bar.getAttribute("data-target-width");
      });
      document.querySelectorAll("[data-target-pct]").forEach((numEl) => {
        animateNumber(numEl, Number(numEl.getAttribute("data-target-pct")), "%", 900);
      });
    }, 100);
  });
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
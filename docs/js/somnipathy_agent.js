class SomnipathyAgent {
  constructor(modelData, knowledgeBase) {
    this.model = modelData;
    this.kb = knowledgeBase;
  }

  // 1. Perception & Input Validator (FR-01)
  validateInput(raw) {
    const errors = [];
    const rules = [
      { key: "Usia", label: "Usia", min: 15, max: 85 },
      { key: "Durasi Tidur", label: "Durasi Tidur", min: 1, max: 16 },
      { key: "Kualitas Tidur", label: "Kualitas Tidur", min: 1, max: 10 },
      { key: "Tingkat Aktivitas Fisik", label: "Aktivitas Fisik", min: 0, max: 300 },
      { key: "Tingkat Stres", label: "Tingkat Stres", min: 1, max: 10 },
      { key: "Langkah Harian", label: "Langkah Harian", min: 0, max: 50000 }
    ];

    for (const r of rules) {
      const val = Number(raw[r.key]);
      if (raw[r.key] === "" || raw[r.key] === null || Number.isNaN(val)) {
        errors.push(`${r.label} wajib diisi dengan angka yang valid.`);
      } else if (val < r.min || val > r.max) {
        errors.push(`${r.label} harus berada pada rentang ${r.min} hingga ${r.max}.`);
      }
    }

    if (!(raw["Kategori BMI"] in this.kb.BMI_ENCODING)) {
      errors.push("Kategori BMI wajib dipilih (Berat Badan Kurang, Normal, atau Kelebihan Berat Badan).");
    }

    return { valid: errors.length === 0, errors };
  }

  // 2. Encoding Fitur
  encodeFeatures(raw) {
    return {
      "Usia": Number(raw["Usia"]),
      "Durasi Tidur": Number(raw["Durasi Tidur"]),
      "Kualitas Tidur": Number(raw["Kualitas Tidur"]),
      "Tingkat Aktivitas Fisik": Number(raw["Tingkat Aktivitas Fisik"]),
      "Tingkat Stres": Number(raw["Tingkat Stres"]),
      "BMI_Enc": this.kb.BMI_ENCODING[raw["Kategori BMI"]],
      "Langkah Harian": Number(raw["Langkah Harian"])
    };
  }

  // 3. Domain Scope & OOD Checker (FR-02)
  checkScope(encoded) {
    const outOfRange = [];
    const ranges = this.model.feature_ranges || {};

    for (const [feat, bounds] of Object.entries(ranges)) {
      const val = encoded[feat];
      if (val < bounds.min || val > bounds.max) {
        outOfRange.push({
          feature: this.kb.FEATURE_LABELS[feat] || feat,
          value: val,
          min: bounds.min,
          max: bounds.max
        });
      }
    }

    return {
      inScope: outOfRange.length === 0,
      outOfRange
    };
  }

  // 4. Decision Tree Inference & Decision Path Tracer (FR-03)
  traverseTree(encoded) {
    let node = this.model.tree;
    const path = [];

    while (node.type === "node") {
      const feat = node.feature;
      const val = encoded[feat];
      const thresh = node.threshold;
      const goLeft = val <= thresh;

      const displayVal = feat === "BMI_Enc" ? this.kb.BMI_DECODING[val] : val;
      const displayThresh = feat === "BMI_Enc"
        ? (thresh <= 0.5 ? "Berat Badan Kurang" : "Normal atau Kurang")
        : thresh;

      path.push({
        feature: feat,
        label: this.kb.FEATURE_LABELS[feat] || feat,
        operator: goLeft ? "<=" : ">",
        value: displayVal,
        threshold: displayThresh,
        rawValue: val,
        rawThreshold: thresh
      });

      node = goLeft ? node.left : node.right;
    }

    return { leaf: node, path };
  }

  // 5. Risk Stratification & Guardrail Policy (FR-04, FR-05, RB-04, RB-07)
  applyGuardrailPolicy(leaf, scopeInfo) {
    const riskScore = leaf.risk_score; // 1 - P("Tidak Ada")
    let riskLevel = "Rendah";

    if (riskScore >= 0.70 && leaf.prediction !== "Tidak Ada") {
      riskLevel = "Tinggi";
    } else if (riskScore >= 0.30 || leaf.prediction !== "Tidak Ada") {
      riskLevel = "Sedang";
    }

    const effectiveConfidence = scopeInfo.inScope
      ? leaf.confidence
      : Math.max(0.5, Number((leaf.confidence * 0.85).toFixed(4)));

    const patternInfo = this.kb.PATTERN_DESCRIPTIONS[leaf.prediction] || {
      label: leaf.prediction,
      summary: ""
    };

    return {
      riskLevel,
      riskScorePercent: Math.round(riskScore * 100),
      dominantClass: leaf.prediction,
      patternLabel: patternInfo.label,
      patternSummary: patternInfo.summary,
      probabilities: leaf.probabilities,
      confidencePercent: Math.round(effectiveConfidence * 100),
      inScope: scopeInfo.inScope,
      outOfRangeFeatures: scopeInfo.outOfRange,
      disclaimer: this.kb.DISCLAIMER
    };
  }

  // 6. Explainability: Ekstraksi 3 Faktor Utama & Rekomendasi Personal
  extractInsights(encoded, path, riskLevel) {
    const importances = this.model.feature_importances || {};
    const pathFeatures = new Set(path.map((step) => step.feature));

    const candidates = [
      {
        feature: "Kualitas Tidur",
        score: (10 - encoded["Kualitas Tidur"]) * 1.2 + (importances["Kualitas Tidur"] || 0) * 10,
        detail: `Skor kualitas tidur ${encoded["Kualitas Tidur"]}/10 (${encoded["Kualitas Tidur"] <= 5 ? "tergolong rendah" : "cukup baik"})`
      },
      {
        feature: "Durasi Tidur",
        score: Math.abs(7.5 - encoded["Durasi Tidur"]) * 1.4 + (importances["Durasi Tidur"] || 0) * 10,
        detail: `Durasi tidur ${encoded["Durasi Tidur"]} jam/malam (${encoded["Durasi Tidur"] < 6.5 ? "di bawah anjuran 7–8 jam" : "mendekati/memenuhi durasi ideal"})`
      },
      {
        feature: "Tingkat Stres",
        score: encoded["Tingkat Stres"] * 1.1 + (importances["Tingkat Stres"] || 0) * 10,
        detail: `Tingkat stres harian berada pada skala ${encoded["Tingkat Stres"]}/10`
      },
      {
        feature: "BMI_Enc",
        score: (encoded["BMI_Enc"] === 2 ? 7.5 : encoded["BMI_Enc"] === 0 ? 4.5 : 1.5) + (importances["BMI_Enc"] || 0) * 10,
        detail: `Status indeks massa tubuh: ${this.kb.BMI_DECODING[encoded["BMI_Enc"]]}`
      },
      {
        feature: "Tingkat Aktivitas Fisik",
        score: (encoded["Tingkat Aktivitas Fisik"] < 40 ? 6.0 : 2.0) + (importances["Tingkat Aktivitas Fisik"] || 0) * 10,
        detail: `Durasi aktivitas fisik ${encoded["Tingkat Aktivitas Fisik"]} menit/hari`
      },
      {
        feature: "Langkah Harian",
        score: (encoded["Langkah Harian"] < 7000 ? 5.5 : 1.5) + (importances["Langkah Harian"] || 0) * 10,
        detail: `Rata-rata mobilitas ${encoded["Langkah Harian"].toLocaleString("id-ID")} langkah/hari`
      }
    ];

    candidates.forEach((c) => {
      if (pathFeatures.has(c.feature)) c.score += 2.0;
    });

    candidates.sort((a, b) => b.score - a.score);
    const topFactors = candidates.slice(0, 3).map((item) => ({
      feature: item.feature,
      label: this.kb.FEATURE_LABELS[item.feature],
      detail: item.detail
    }));

    const recs = [];
    const R = this.kb.RECOMMENDATIONS;

    if (encoded["Durasi Tidur"] < 7) recs.push(R["Durasi Tidur"].low);
    if (encoded["Kualitas Tidur"] <= 6) recs.push(R["Kualitas Tidur"].low);
    if (encoded["Tingkat Stres"] >= 6) recs.push(R["Tingkat Stres"].high);
    if (encoded["BMI_Enc"] === 2) recs.push(R["BMI_Enc"].overweight);
    if (encoded["BMI_Enc"] === 0) recs.push(R["BMI_Enc"].underweight);
    if (encoded["Tingkat Aktivitas Fisik"] < 45) recs.push(R["Tingkat Aktivitas Fisik"].low);
    if (encoded["Langkah Harian"] < 7500) recs.push(R["Langkah Harian"].low);

    if (recs.length === 0 || riskLevel === "Rendah") {
      recs.push(R["Durasi Tidur"].high);
      recs.push(R["Kualitas Tidur"].high);
    }

    return {
      topFactors,
      recommendations: [...new Set(recs)].slice(0, 4)
    };
  }

  // Pipeline Utama Agen
  analyze(rawInput) {
    const validation = this.validateInput(rawInput);
    if (!validation.valid) {
      return { success: false, errors: validation.errors };
    }

    const encoded = this.encodeFeatures(rawInput);
    const scopeInfo = this.checkScope(encoded);
    const { leaf, path } = this.traverseTree(encoded);
    const assessment = this.applyGuardrailPolicy(leaf, scopeInfo);
    const insights = this.extractInsights(encoded, path, assessment.riskLevel);

    return {
      success: true,
      timestamp: new Date().toLocaleString("id-ID"),
      input: rawInput,
      assessment,
      topFactors: insights.topFactors,
      recommendations: insights.recommendations,
      decisionPath: path
    };
  }
}
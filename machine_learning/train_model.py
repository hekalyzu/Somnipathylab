import os
import json
import joblib
import numpy as np
import pandas as pd
from sklearn.tree import DecisionTreeClassifier
from sklearn.model_selection import train_test_split, cross_val_score
from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    confusion_matrix,
    classification_report,
)

# 1. Memuat dataset mentah
RAW_PATH = "machine_learning/data/raw/Dataset_Tidur_7Fitur_3Kelas.csv"
df = pd.read_csv(RAW_PATH)

# 2. Pembersihan data (trimming spasi & deduplikasi baris identik)
for col in ["Kategori BMI", "Gangguan Tidur"]:
    df[col] = df[col].astype(str).str.strip()

df_clean = df.drop_duplicates().copy()

# 3. Encoding ordinal Kategori BMI
BMI_MAP = {
    "Berat Badan Kurang": 0,
    "Normal": 1,
    "Kelebihan Berat Badan": 2,
}
df_clean["BMI_Enc"] = df_clean["Kategori BMI"].map(BMI_MAP)
df_clean = df_clean.dropna(subset=["BMI_Enc"])

FEATURES = [
    "Usia",
    "Durasi Tidur",
    "Kualitas Tidur",
    "Tingkat Aktivitas Fisik",
    "Tingkat Stres",
    "BMI_Enc",
    "Langkah Harian",
]
CLASSES = ["Tidak Ada", "Insomnia", "Sleep Apnea"]

X = df_clean[FEATURES]
y = df_clean["Gangguan Tidur"]

feature_ranges = {
    col: {"min": float(X[col].min()), "max": float(X[col].max())}
    for col in FEATURES
}

# 4. Pembagian data (80% Latih, 20% Uji) & Pelatihan Decision Tree
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42, stratify=y
)

clf = DecisionTreeClassifier(
    criterion="gini",
    max_depth=5,
    min_samples_split=10,
    min_samples_leaf=3,
    random_state=42,
)
clf.fit(X_train, y_train)

# 5. Evaluasi performa model
y_pred = clf.predict(X_test)
cv_scores = cross_val_score(clf, X, y, cv=5, scoring="accuracy")

metrics = {
    "accuracy": round(float(accuracy_score(y_test, y_pred)), 4),
    "precision_macro": round(float(precision_score(y_test, y_pred, average="macro", zero_division=0)), 4),
    "recall_macro": round(float(recall_score(y_test, y_pred, average="macro", zero_division=0)), 4),
    "f1_macro": round(float(f1_score(y_test, y_pred, average="macro", zero_division=0)), 4),
    "cv_5fold_mean": round(float(cv_scores.mean()), 4),
    "confusion_matrix_labels": CLASSES,
    "confusion_matrix": confusion_matrix(y_test, y_pred, labels=CLASSES).tolist(),
}

# 6. Serialisasi pohon keputusan ke JSON untuk GitHub Pages
def export_tree_to_json(clf, feature_names, feature_ranges, metrics):
    tree_ = clf.tree_
    model_classes = list(clf.classes_)

    def recurse(node_id):
        if tree_.feature[node_id] != -2:
            return {
                "type": "node",
                "feature": feature_names[tree_.feature[node_id]],
                "threshold": round(float(tree_.threshold[node_id]), 4),
                "left": recurse(int(tree_.children_left[node_id])),
                "right": recurse(int(tree_.children_right[node_id])),
            }
        counts = tree_.value[node_id][0]
        total = float(np.sum(counts))
        probs_dict = {
            model_classes[i]: round(float(counts[i]) / total, 4)
            for i in range(len(model_classes))
        }
        pred_label = max(probs_dict, key=probs_dict.get)
        risk_score = round(1.0 - probs_dict.get("Tidak Ada", 0.0), 4)
        return {
            "type": "leaf",
            "prediction": pred_label,
            "probabilities": probs_dict,
            "risk_score": risk_score,
            "confidence": max(probs_dict.values()),
        }

    return {
        "model_info": {
            "algorithm": "DecisionTreeClassifier",
            "version": "3.0.0",
            "dataset": "Dataset_Tidur_7Fitur_3Kelas.csv",
            "total_samples": int(len(df_clean)),
            "features": feature_names,
            "classes": CLASSES,
            "metrics": metrics,
        },
        "feature_ranges": feature_ranges,
        "feature_importances": {
            name: round(float(imp), 4)
            for name, imp in zip(feature_names, clf.feature_importances_)
        },
        "tree": recurse(0),
    }

os.makedirs("machine_learning/data/processed", exist_ok=True)
os.makedirs("machine_learning/models", exist_ok=True)
os.makedirs("docs/model", exist_ok=True)

df_clean.drop(columns=["BMI_Enc"]).to_csv(
    "machine_learning/data/processed/Dataset_Tidur_7Fitur_3Kelas_Cleaned.csv",
    index=False,
)
joblib.dump(clf, "machine_learning/models/decision_tree.joblib")

model_json = export_tree_to_json(clf, FEATURES, feature_ranges, metrics)
with open("docs/model/decision_tree.json", "w", encoding="utf-8") as f:
    json.dump(model_json, f, indent=2)

print("=== PELATIHAN MODEL V3.0.0 SELESAI ===")
print(json.dumps(metrics, indent=2))
print("\n=== CLASSIFICATION REPORT ===")
print(classification_report(y_test, y_pred, labels=CLASSES))
"""Train PCA, MiniBatchKMeans, and XGBoost archetype classifier."""

import json
from pathlib import Path

import joblib
import numpy as np
from sklearn.cluster import MiniBatchKMeans
from sklearn.decomposition import PCA
from sklearn.metrics import f1_score
from sklearn.model_selection import StratifiedKFold, cross_val_score, train_test_split
from sklearn.preprocessing import StandardScaler
from xgboost import XGBClassifier

from ml.archetypes import build_cluster_archetype_map
from ml.constants import FEATURE_COLUMNS
from ml.preprocess import load_raw_players, normalize_features, save_processed

MODELS_DIR = Path(__file__).resolve().parent.parent / "models"
N_CLUSTERS = 12
PCA_COMPONENTS = 2
RANDOM_STATE = 42


def train_and_save() -> dict:
    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    df = load_raw_players()
    X, scaler = normalize_features(df)
    save_processed(df, X)

    # PCA
    pca = PCA(n_components=PCA_COMPONENTS, random_state=RANDOM_STATE)
    X_pca = pca.fit_transform(X)
    joblib.dump(pca, MODELS_DIR / "pca.joblib")
    joblib.dump(scaler, MODELS_DIR / "scaler.joblib")

    # KMeans clustering for pseudo-labels
    kmeans = MiniBatchKMeans(
        n_clusters=N_CLUSTERS,
        random_state=RANDOM_STATE,
        batch_size=256,
        n_init=10,
    )
    cluster_labels = kmeans.fit_predict(X)
    joblib.dump(kmeans, MODELS_DIR / "kmeans.joblib")

    cluster_map = build_cluster_archetype_map(kmeans.cluster_centers_, cluster_labels)
    joblib.dump(cluster_map, MODELS_DIR / "cluster_archetype_map.joblib")

    # Held-out test set for honest supervised metrics
    X_train, X_test, y_train, y_test = train_test_split(
        X,
        cluster_labels,
        test_size=0.15,
        random_state=RANDOM_STATE,
        stratify=cluster_labels,
    )

    # XGBoost supervised classifier on cluster labels
    xgb = XGBClassifier(
        n_estimators=200,
        max_depth=6,
        learning_rate=0.1,
        subsample=0.9,
        colsample_bytree=0.9,
        random_state=RANDOM_STATE,
        eval_metric="mlogloss",
    )
    xgb.fit(X_train, y_train)
    joblib.dump(xgb, MODELS_DIR / "xgboost_archetype.joblib")

    y_pred_test = xgb.predict(X_test)
    test_f1 = f1_score(y_test, y_pred_test, average="macro")
    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=RANDOM_STATE)
    cv_scores = cross_val_score(xgb, X, cluster_labels, cv=cv, scoring="f1_macro")
    metrics = {
        "test_macro_f1": round(float(test_f1), 4),
        "cv_macro_f1_mean": round(float(cv_scores.mean()), 4),
        "cv_macro_f1_std": round(float(cv_scores.std()), 4),
        "n_players": len(df),
        "n_features": len(FEATURE_COLUMNS),
        "n_clusters": N_CLUSTERS,
        "pca_explained_variance": round(float(pca.explained_variance_ratio_.sum()), 4),
    }
    with open(MODELS_DIR / "metrics.json", "w") as f:
        json.dump(metrics, f, indent=2)

    print(f"Training complete. Held-out test macro F1: {metrics['test_macro_f1']}")
    print(f"5-fold CV macro F1: {metrics['cv_macro_f1_mean']} (+/- {metrics['cv_macro_f1_std']})")
    return metrics


if __name__ == "__main__":
    train_and_save()

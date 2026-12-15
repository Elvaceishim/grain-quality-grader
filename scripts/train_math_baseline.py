import csv
from pathlib import Path
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

from src.features import ALL_MATH_FEATURES, SHAPE_FEATURES

CLASSES = ["whole", "broken", "discolored", "foreign_matter"]
CSV_PATH = Path("data/processed/dataset.csv")


def load_rows() -> list[dict]:
    with open(CSV_PATH, "r", newline="") as f:
        return list(csv.DictReader(f))


def to_matrix(rows: list[dict], feature_names: list[str]) -> tuple[np.ndarray, np.ndarray]:
    X = np.array([[float(r[col]) for col in feature_names] for r in rows], dtype=np.float32)
    y = np.array([r["label"] for r in rows])
    return X, y


def print_confusion_grid(y_true: np.ndarray, y_pred: np.ndarray) -> None:
    cm = confusion_matrix(y_true, y_pred, labels=CLASSES)
    short = ["whole", "broken", "discol", "foreign"]
    header = f"{'ACTUAL \\ PRED':<15}" + "".join(f"{s:>10}" for s in short)
    print(header)
    print("-" * len(header))
    for label, row in zip(CLASSES, cm):
        print(f"{label:<15}" + "".join(f"{val:>10}" for val in row))


def evaluate_model(
    title: str,
    feature_names: list[str],
    train_rows: list[dict],
    val_rows: list[dict],
) -> None:
    X_train, y_train = to_matrix(train_rows, feature_names)
    X_val, y_val = to_matrix(val_rows, feature_names)

    model = make_pipeline(
        StandardScaler(),
        LogisticRegression(max_iter=1000, class_weight="balanced", random_state=42),
    )
    model.fit(X_train, y_train)
    y_pred = model.predict(X_val)

    acc = accuracy_score(y_val, y_pred)
    print("=" * 68)
    print(f"{title}")
    print(f"Features: {', '.join(feature_names)}")
    print(f"Validation Accuracy (unseen 'pair01' pile): {acc * 100:.1f}%")
    print("=" * 68)
    print(classification_report(y_val, y_pred, labels=CLASSES, digits=2, zero_division=0))
    print_confusion_grid(y_val, y_pred)

    # Check if one lighting setup tripped up the math more than the other
    print("\nBreakdown by lighting:")
    for light in ["light1", "light2"]:
        idx = [i for i, r in enumerate(val_rows) if r["lighting"] == light]
        if idx:
            light_acc = accuracy_score(y_val[idx], y_pred[idx])
            print(f"  {light}: {light_acc * 100:.1f}% ({len(idx)} grains)")
    print()


def main() -> None:
    rows = load_rows()
    train_rows = [r for r in rows if r["pile_group"] == "fresh"]
    val_rows = [r for r in rows if r["pile_group"] == "pair01"]

    print(f"\nLoaded {len(rows)} grains -> Train: {len(train_rows)} ('fresh') | Val: {len(val_rows)} ('pair01')\n")

    evaluate_model("MODEL 1A: Simple Shape Math Only", SHAPE_FEATURES, train_rows, val_rows)
    evaluate_model("MODEL 1B: Full OpenCV Math (Shape + Color + Texture)", ALL_MATH_FEATURES, train_rows, val_rows)


if __name__ == "__main__":
    main()
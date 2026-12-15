import csv
from pathlib import Path
import shutil
import cv2

from src.io_utils import load_image_bgr, list_images
from src.segmenter import segment_grains
from src.features import ALL_MATH_FEATURES, calibrate_to_tray, extract_grain_features

CLASSES = ["whole", "broken", "discolored", "foreign_matter"]
RAW_TRAIN_DIR = Path("data/raw_train")
PROCESSED_DIR = Path("data/processed")
CSV_PATH = PROCESSED_DIR / "dataset.csv"


def parse_photo_tags(stem: str) -> tuple[str, str]:
    """Read lighting (light1/light2) and physical pile (fresh/pair01) from the filename."""
    lower = stem.lower()
    if "light1" in lower:
        lighting = "light1"
    elif "light2" in lower:
        lighting = "light2"
    else:
        lighting = "unknown"

    pile_group = "pair01" if "pair" in lower else "fresh"
    return lighting, pile_group


def main() -> None:
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    rows: list[dict] = []

    print("\nBuilding cropped dataset + tray-calibrated feature table...\n")

    for class_name in CLASSES:
        class_raw_dir = RAW_TRAIN_DIR / class_name
        class_out_dir = PROCESSED_DIR / class_name

        if class_out_dir.exists():
            shutil.rmtree(class_out_dir)
        class_out_dir.mkdir(parents=True, exist_ok=True)

        image_paths = list_images(class_raw_dir)
        class_count = 0

        for img_path in image_paths:
            lighting, pile_group = parse_photo_tags(img_path.stem)
            img_bgr = load_image_bgr(img_path)
            detections, _, fg_mask, _ = segment_grains(img_bgr)

            # Calibrate once per photo for stable math features (crops stay natural)
            cal_bgr = calibrate_to_tray(img_bgr, fg_mask)

            for idx, det in enumerate(detections, start=1):
                class_count += 1
                crop_name = f"{class_name}_{img_path.stem}_{idx:03d}.jpg"
                crop_path = class_out_dir / crop_name
                cv2.imwrite(str(crop_path), det.crop_bgr)

                feats = extract_grain_features(cal_bgr, fg_mask, det)
                rows.append(
                    {
                        "crop_path": str(crop_path),
                        "label": class_name,
                        "source_photo": img_path.name,
                        "lighting": lighting,
                        "pile_group": pile_group,
                        "area": round(det.area, 1),
                        **feats,
                    }
                )

        print(f"  {class_name:<16} -> {class_count} crops saved")

    fieldnames = [
        "crop_path",
        "label",
        "source_photo",
        "lighting",
        "pile_group",
        "area",
        *ALL_MATH_FEATURES,
    ]
    with open(CSV_PATH, "w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)

    train_n = sum(1 for r in rows if r["pile_group"] == "fresh")
    val_n = sum(1 for r in rows if r["pile_group"] == "pair01")
    print(f"\nSaved {len(rows)} total rows to {CSV_PATH}")
    print(f"Leak-free split -> Train ('fresh'): {train_n} | Validation ('pair01'): {val_n}\n")


if __name__ == "__main__":
    main()
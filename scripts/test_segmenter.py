from pathlib import Path
import shutil
import cv2
import numpy as np

from src.io_utils import load_image_bgr, list_images
from src.segmenter import segment_grains

CLASSES = ["whole", "broken", "discolored", "foreign_matter"]
RAW_TRAIN_DIR = Path("data/raw_train")
PROCESSED_DIR = Path("data/processed")
DEBUG_DIR = Path("data/debug")


def resize_for_preview(image: np.ndarray, max_dim: int = 1600) -> np.ndarray:
    """Shrink huge 4K debug previews so they open fast in VS Code."""
    h, w = image.shape[:2]
    scale = min(1.0, max_dim / max(h, w))
    if scale == 1.0:
        return image
    return cv2.resize(image, (int(w * scale), int(h * scale)), interpolation=cv2.INTER_AREA)


def main() -> None:
    DEBUG_DIR.mkdir(parents=True, exist_ok=True)

    print("\nRunning OpenCV grain cropper on data/raw_train/...\n")
    print(f"{'CLASS':<16} {'PHOTOS':<7} {'KEPT':<7} {'REJECTED (S/B/E)':<18} {'AREA (min-med-max)':<22} {'MEDIAN AR'}")
    print("-" * 85)

    for class_name in CLASSES:
        class_raw_dir = RAW_TRAIN_DIR / class_name
        class_out_dir = PROCESSED_DIR / class_name

        # Wipe old crops for this class so re-running never creates duplicate copies
        if class_out_dir.exists():
            shutil.rmtree(class_out_dir)
        class_out_dir.mkdir(parents=True, exist_ok=True)

        image_paths = list_images(class_raw_dir)
        if not image_paths:
            print(f"{class_name:<16} 0       (no photos found)")
            continue

        all_areas: list[float] = []
        all_ratios: list[float] = []
        total_rejected = {"small": 0, "big": 0, "edge": 0}
        crop_index = 0

        for img_path in image_paths:
            img_bgr = load_image_bgr(img_path)
            detections, debug_boxes, fg_mask, rejected = segment_grains(img_bgr)

            for key in total_rejected:
                total_rejected[key] += rejected[key]

            for det in detections:
                crop_index += 1
                out_file = class_out_dir / f"{class_name}_{crop_index:04d}.jpg"
                cv2.imwrite(str(out_file), det.crop_bgr)
                all_areas.append(det.area)
                all_ratios.append(det.aspect_ratio)

            # Save easy-to-read debug previews for each photo
            stem = f"{class_name}_{img_path.stem}"
            cv2.imwrite(str(DEBUG_DIR / f"{stem}_boxes.jpg"), resize_for_preview(debug_boxes))
            cv2.imwrite(str(DEBUG_DIR / f"{stem}_mask.jpg"), resize_for_preview(fg_mask))

        rej_str = f"{total_rejected['small']}/{total_rejected['big']}/{total_rejected['edge']}"
        if all_areas:
            area_str = f"{int(min(all_areas))}-{int(np.median(all_areas))}-{int(max(all_areas))}"
            med_ar = f"{np.median(all_ratios):.2f}"
        else:
            area_str = "none"
            med_ar = "-"

        print(f"{class_name:<16} {len(image_paths):<7} {crop_index:<7} {rej_str:<18} {area_str:<22} {med_ar}")

    print("\nDone! Inspect your box previews in data/debug/ and cropped squares in data/processed/.\n")


if __name__ == "__main__":
    main()
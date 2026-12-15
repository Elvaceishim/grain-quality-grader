from pathlib import Path
import cv2
import numpy as np

from src.io_utils import list_images, load_image_bgr
from src.predictor import GrainGrader

BLIND_DIR = Path("data/raw_blind_test/mixed_piles")
OUT_DIR = Path("data/debug/blind_test")


def resize_for_preview(image: np.ndarray, max_dim: int = 1600) -> np.ndarray:
    h, w = image.shape[:2]
    scale = min(1.0, max_dim / max(h, w))
    if scale == 1.0:
        return image
    return cv2.resize(image, (int(w * scale), int(h * scale)), interpolation=cv2.INTER_AREA)


def main() -> None:
    image_paths = list_images(BLIND_DIR)
    if not image_paths:
        print(f"No images found in {BLIND_DIR}")
        return

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    math_grader = GrainGrader(backend="math")
    onnx_grader = GrainGrader(backend="onnx")

    print(f"\nRunning Blind Test on {len(image_paths)} untouched mixed-pile photo(s)...\n")
    print(f"{'PHOTO':<22} {'MODEL':<6} {'TOTAL':<6} {'WHOLE':<7} {'BROKEN':<8} {'DISCOL':<8} {'FOREIGN':<8} {'QUALITY'}")
    print("-" * 92)

    for img_path in image_paths:
        img_bgr = load_image_bgr(img_path)

        for grader in (math_grader, onnx_grader):
            res = grader.grade_image(img_bgr)
            c = res["counts"]
            warn_flag = "OK" if not res["quality"]["warnings"] else "WARN"
            print(
                f"{img_path.name:<22} {grader.backend.upper():<6} {res['total_detected']:<6} "
                f"{c['whole']:<7} {c['broken']:<8} {c['discolored']:<8} {c['foreign_matter']:<8} {warn_flag}"
            )
            if res["quality"]["warnings"]:
                for w in res["quality"]["warnings"]:
                    print(f"   -> Quality note: {w}")

            out_file = OUT_DIR / f"{img_path.stem}_{grader.backend}.jpg"
            cv2.imwrite(str(out_file), resize_for_preview(res["annotated_bgr"]))

        print("-" * 92)

    print(f"\nSaved annotated previews to {OUT_DIR}/")
    print("Legend -> Green (W): whole | Blue (B): broken | Orange (D): discolored | Red (F): foreign_matter\n")


if __name__ == "__main__":
    main()
import cv2
import numpy as np

from src.segmenter import GrainDetection

SHAPE_FEATURES = ["aspect_ratio", "solidity"]
ALL_MATH_FEATURES = [
    "aspect_ratio",
    "solidity",
    "med_L",
    "p10_L",
    "med_a",
    "med_b",
    "std_L",
]

# Reference BGR color of your blue tray in clean daylight
TARGET_TRAY_BGR = np.array([200.0, 145.0, 95.0], dtype=np.float32)


def calibrate_to_tray(image_bgr: np.ndarray, fg_mask: np.ndarray) -> np.ndarray:
    """
    Use the empty blue tray as a color reference card to undo brightness
    and phone auto-white-balance shifts between photos.
    """
    # Sample every 8th pixel of the tray background (fast and representative)
    bg_pixels = image_bgr[::8, ::8][fg_mask[::8, ::8] == 0]
    if len(bg_pixels) < 100:
        return image_bgr

    tray_bgr = np.median(bg_pixels, axis=0).astype(np.float32)
    scales = np.clip(TARGET_TRAY_BGR / np.maximum(tray_bgr, 1.0), 0.5, 2.5)

    calibrated = np.clip(image_bgr.astype(np.float32) * scales, 0, 255).astype(np.uint8)
    return calibrated


def extract_grain_features(
    image_bgr: np.ndarray,
    fg_mask: np.ndarray,
    det: GrainDetection,
) -> dict[str, float]:
    """Measure 7 height-independent shape, color, and roughness numbers for one grain."""
    x, y, w, h = det.bbox
    crop_bgr = image_bgr[y : y + h, x : x + w]
    crop_mask = fg_mask[y : y + h, x : x + w]

    # Keep only the largest white island inside the box (ignores any neighbor peeking in)
    num_labels, labels, stats, _ = cv2.connectedComponentsWithStats(crop_mask, connectivity=8)
    if num_labels > 1:
        largest_label = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
        grain_mask = np.where(labels == largest_label, 255, 0).astype(np.uint8)
    else:
        grain_mask = crop_mask

    # Peel ~2 pixels off the outer rim so blue tray reflections along the edge don't pollute color
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
    inner_mask = cv2.erode(grain_mask, kernel, iterations=1)
    if cv2.countNonZero(inner_mask) < 20:
        inner_mask = grain_mask

    # Read LAB color & brightness strictly inside the peeled grain
    crop_lab = cv2.cvtColor(crop_bgr, cv2.COLOR_BGR2LAB)
    pixels = crop_lab[inner_mask > 0]

    if len(pixels) == 0:
        pixels = crop_lab.reshape(-1, 3)

    L = pixels[:, 0].astype(np.float32)
    a = pixels[:, 1].astype(np.float32)
    b = pixels[:, 2].astype(np.float32)

    return {
        "aspect_ratio": round(float(det.aspect_ratio), 4),
        "solidity": round(float(det.solidity), 4),
        "med_L": round(float(np.median(L)), 2),
        "p10_L": round(float(np.percentile(L, 10)), 2),
        "med_a": round(float(np.median(a)), 2),
        "med_b": round(float(np.median(b)), 2),
        "std_L": round(float(np.std(L)), 2),
    }
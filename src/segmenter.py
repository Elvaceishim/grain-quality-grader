from dataclasses import dataclass
import cv2
import numpy as np


@dataclass
class GrainDetection:
    """Holds the cropped image and simple shape measurements for one detected grain."""
    bbox: tuple[int, int, int, int]   # (x, y, width, height) in the original photo
    area: float                       # Total pixels covered by the grain
    length: float                     # True long side (from rotated box)
    width: float                      # True short side (from rotated box)
    aspect_ratio: float               # length / width (high = skinny whole, low = stubby broken)
    solidity: float                   # How smooth/filled the shape is (1.0 = smooth, lower = jagged)
    crop_bgr: np.ndarray              # Clean 128x128 padded square image for the AI model


def build_foreground_mask(
    image_bgr: np.ndarray,
    color_thresh: float = 17.0,
    bright_thresh: float = 30.0,
    dark_thresh: float = 55.0,
) -> tuple[np.ndarray, np.ndarray]:
    """
    Separate grains/stones (white) from the tray (black) automatically,
    even when room lighting washes out the tray's blue color.
    """
    h, w = image_bgr.shape[:2]
    lab = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2LAB)

    # 1. Estimate the empty tray & smooth glare patches by shrinking and blurring
    scale = min(1.0, 320.0 / max(h, w))
    small_w, small_h = max(1, int(w * scale)), max(1, int(h * scale))
    small_lab = cv2.resize(lab, (small_w, small_h), interpolation=cv2.INTER_AREA)
    bg_small = cv2.medianBlur(small_lab, 19)
    bg_lab = cv2.resize(bg_small, (w, h), interpolation=cv2.INTER_LINEAR)

    # 2. Measure how much each pixel pops away from the local tray underneath it
    diff = lab.astype(np.float32) - bg_lab.astype(np.float32)
    diff_L = diff[:, :, 0]
    color_dist = np.hypot(diff[:, :, 1], diff[:, :, 2])

    # 3. Mark pixels as foreground if they differ in color, are brighter, or are much darker
    fg_bool = (color_dist > color_thresh) | (diff_L > bright_thresh) | (diff_L < -dark_thresh)
    fg_mask = np.where(fg_bool, 255, 0).astype(np.uint8)

    # 4. Tiny broom cleanup: OPEN sweeps stray dust specks; CLOSE fills pinholes inside grains
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
    fg_mask = cv2.morphologyEx(fg_mask, cv2.MORPH_OPEN, kernel)
    fg_mask = cv2.morphologyEx(fg_mask, cv2.MORPH_CLOSE, kernel)

    bg_mask = cv2.bitwise_not(fg_mask)
    return fg_mask, bg_mask


def extract_square_crop(
    image_bgr: np.ndarray,
    bbox: tuple[int, int, int, int],
    pad_color: tuple[int, int, int],
    margin: int = 12,
    output_size: int = 128,
) -> np.ndarray:
    """Cut out a grain with a small margin and pad it into a square without stretching."""
    img_h, img_w = image_bgr.shape[:2]
    x, y, w, h = bbox

    x1 = max(0, x - margin)
    y1 = max(0, y - margin)
    x2 = min(img_w, x + w + margin)
    y2 = min(img_h, y + h + margin)

    crop = image_bgr[y1:y2, x1:x2]
    crop_h, crop_w = crop.shape[:2]

    side = max(crop_h, crop_w)
    pad_top = (side - crop_h) // 2
    pad_bottom = side - crop_h - pad_top
    pad_left = (side - crop_w) // 2
    pad_right = side - crop_w - pad_left

    square = cv2.copyMakeBorder(
        crop,
        pad_top,
        pad_bottom,
        pad_left,
        pad_right,
        borderType=cv2.BORDER_CONSTANT,
        value=pad_color,
    )

    interp = cv2.INTER_AREA if side > output_size else cv2.INTER_LINEAR
    return cv2.resize(square, (output_size, output_size), interpolation=interp)


def segment_grains(
    image_bgr: np.ndarray,
    min_area: float = 500.0,
    max_area: float = 25000.0,
    edge_margin: int = 60,
    crop_size: int = 128,
) -> tuple[list[GrainDetection], np.ndarray, np.ndarray, dict[str, int]]:
    """
    Find and crop all valid individual grains in a tray photo.

    Returns:
        detections: List of accepted GrainDetection objects
        debug_boxes: Copy of the photo with green (kept) and red (rejected) boxes drawn
        fg_mask: The black-and-white stencil showing what OpenCV saw as foreground
        rejected_counts: Count of why blobs were rejected (small, big, edge)
    """
    img_h, img_w = image_bgr.shape[:2]
    fg_mask, bg_mask = build_foreground_mask(image_bgr)

    if np.any(bg_mask > 0):
        mean_bgr = cv2.mean(image_bgr, mask=bg_mask)[:3]
        pad_color = (int(mean_bgr[0]), int(mean_bgr[1]), int(mean_bgr[2]))
    else:
        pad_color = (200, 120, 60)

    contours, _ = cv2.findContours(fg_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

    detections: list[GrainDetection] = []
    rejected_counts = {"small": 0, "big": 0, "edge": 0}
    debug_boxes = image_bgr.copy()

    for cnt in contours:
        area = cv2.contourArea(cnt)
        x, y, w, h = cv2.boundingRect(cnt)

        if area < min_area:
            rejected_counts["small"] += 1
            if area >= 60:
                cv2.rectangle(debug_boxes, (x, y), (x + w, y + h), (0, 0, 255), 3)
                cv2.putText(
                    debug_boxes, f"small:{int(area)}", (x, max(y - 8, 25)),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.8, (0, 0, 255), 2
                )
            continue

        if x <= edge_margin or y <= edge_margin or (x + w) >= (img_w - edge_margin) or (y + h) >= (img_h - edge_margin):
            rejected_counts["edge"] += 1
            cv2.rectangle(debug_boxes, (x, y), (x + w, y + h), (0, 140, 255), 5)
            cv2.putText(
                debug_boxes, f"edge:{int(area)}", (x, max(y - 10, 30)),
                cv2.FONT_HERSHEY_SIMPLEX, 1.0, (0, 140, 255), 3
            )
            continue

        if area > max_area:
            rejected_counts["big"] += 1
            cv2.rectangle(debug_boxes, (x, y), (x + w, y + h), (0, 0, 255), 5)
            cv2.putText(
                debug_boxes, f"big:{int(area)}", (x, max(y - 10, 30)),
                cv2.FONT_HERSHEY_SIMPLEX, 1.0, (0, 0, 255), 3
            )
            continue

        _, (rw, rh), _ = cv2.minAreaRect(cnt)
        length = float(max(rw, rh))
        width = float(min(rw, rh))
        aspect_ratio = (length / width) if width > 0 else 0.0

        hull_area = cv2.contourArea(cv2.convexHull(cnt))
        solidity = float(area / hull_area) if hull_area > 0 else 0.0

        crop_bgr = extract_square_crop(image_bgr, (x, y, w, h), pad_color, output_size=crop_size)

        detections.append(
            GrainDetection(
                bbox=(x, y, w, h),
                area=float(area),
                length=length,
                width=width,
                aspect_ratio=aspect_ratio,
                solidity=solidity,
                crop_bgr=crop_bgr,
            )
        )

        cv2.rectangle(debug_boxes, (x, y), (x + w, y + h), (0, 220, 0), 5)
        cv2.putText(
            debug_boxes, f"{int(area)} | AR:{aspect_ratio:.1f}", (x, max(y - 10, 30)),
            cv2.FONT_HERSHEY_SIMPLEX, 0.9, (0, 220, 0), 3
        )

    return detections, debug_boxes, fg_mask, rejected_counts
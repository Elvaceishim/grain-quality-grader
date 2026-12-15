from dataclasses import dataclass
import json
from pathlib import Path
import cv2
import joblib
import numpy as np

from src.features import calibrate_to_tray, extract_grain_features
from src.segmenter import GrainDetection, segment_grains

CLASSES = ["whole", "broken", "discolored", "foreign_matter"]

CLASS_COLORS_BGR = {
    "whole": (0, 200, 0),            # Green
    "broken": (235, 190, 0),         # Cyan-blue
    "discolored": (0, 140, 255),     # Orange
    "foreign_matter": (0, 0, 240),   # Red
}
CLASS_SHORT = {
    "whole": "W",
    "broken": "B",
    "discolored": "D",
    "foreign_matter": "F",
}


@dataclass
class ClassifiedGrain:
    grain_id: int
    bbox: tuple[int, int, int, int]
    label: str
    confidence: float
    second_label: str
    second_confidence: float
    aspect_ratio: float
    needs_review: bool
    review_reason: str | None


def check_image_quality(image_bgr: np.ndarray) -> dict:
    """Check if a phone photo is too blurry or too dark before grading."""
    h, w = image_bgr.shape[:2]
    scale = min(1.0, 1000.0 / max(h, w))
    small = cv2.resize(image_bgr, (int(w * scale), int(h * scale)), interpolation=cv2.INTER_AREA)
    gray = cv2.cvtColor(small, cv2.COLOR_BGR2GRAY)

    blur_score = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    brightness = float(np.median(gray))

    warnings: list[str] = []
    if blur_score < 40.0:
        warnings.append(f"Photo looks blurry (sharpness={blur_score:.1f}). Hold steady and tap to focus.")
    if brightness < 60.0:
        warnings.append(f"Photo looks dark (brightness={brightness:.1f}). Move closer to light.")
    elif brightness > 235.0:
        warnings.append(f"Photo looks overexposed (brightness={brightness:.1f}). Avoid harsh glare.")

    return {
        "sharpness": round(blur_score, 1),
        "brightness": round(brightness, 1),
        "warnings": warnings,
    }


def _softmax(logits: np.ndarray) -> np.ndarray:
    shifted = logits - np.max(logits)
    exps = np.exp(shifted)
    return exps / np.sum(exps)


def _assess_review(
    label: str,
    conf: float,
    second_label: str,
    second_conf: float,
    aspect_ratio: float,
    review_threshold: float,
    margin_threshold: float = 0.25,
) -> tuple[bool, str | None]:
    """Flag grains that have low confidence or sit on a tight borderline between two classes."""
    margin = conf - second_conf
    is_low_conf = conf < review_threshold
    is_tight_call = margin < margin_threshold

    if not is_low_conf and not is_tight_call:
        return False, None

    if {label, second_label} == {"whole", "broken"}:
        return (
            True,
            f"Borderline whole vs broken ({round(conf * 100)}% vs {round(second_conf * 100)}%, AR: {aspect_ratio:.2f})",
        )

    if is_low_conf:
        return (
            True,
            f"Low-confidence {label} ({round(conf * 100)}%) — runner-up: {second_label} ({round(second_conf * 100)}%)",
        )

    return (
        True,
        f"Close call: {label} ({round(conf * 100)}%) vs {second_label} ({round(second_conf * 100)}%)",
    )


class GrainGrader:
    """Runs either the ONNX deep learning model or the calibrated OpenCV math baseline."""

    def __init__(
        self,
        backend: str = "onnx",
        onnx_path: str | Path = "models/grain_cnn.onnx",
        meta_path: str | Path = "models/grain_cnn_meta.json",
        math_path: str | Path = "models/math_baseline.joblib",
    ):
        self.backend = backend.lower()

        if self.backend == "onnx":
            onnx_file = Path(onnx_path)
            meta_file = Path(meta_path)
            if not onnx_file.exists() or not meta_file.exists():
                raise FileNotFoundError(
                    f"Missing ONNX model files. Expected {onnx_file} and {meta_file}."
                )
            self.net = cv2.dnn.readNetFromONNX(str(onnx_file))
            meta = json.loads(meta_file.read_text())
            self.classes = meta["classes"]
            self.input_size = int(meta["input_size"])
            self.mean = np.array(meta["mean"], dtype=np.float32)
            self.std = np.array(meta["std"], dtype=np.float32)

        elif self.backend == "math":
            math_file = Path(math_path)
            if not math_file.exists():
                raise FileNotFoundError(f"Missing math baseline file: {math_file}")
            bundle = joblib.load(math_file)
            self.math_model = bundle["model"]
            self.math_features = bundle["features"]
            self.classes = list(self.math_model.classes_)

        else:
            raise ValueError(f"Unknown backend '{backend}'. Use 'onnx' or 'math'.")

    def _top_two(self, probs: np.ndarray) -> tuple[str, float, str, float]:
        order = np.argsort(probs)[::-1]
        i1, i2 = int(order[0]), int(order[1])
        return self.classes[i1], float(probs[i1]), self.classes[i2], float(probs[i2])

    def _predict_onnx(self, detections: list[GrainDetection]) -> list[tuple[str, float, str, float]]:
        results: list[tuple[str, float, str, float]] = []
        for det in detections:
            crop = det.crop_bgr
            if crop.shape[0] != self.input_size or crop.shape[1] != self.input_size:
                crop = cv2.resize(crop, (self.input_size, self.input_size))

            rgb = cv2.cvtColor(crop, cv2.COLOR_BGR2RGB).astype(np.float32) / 255.0
            norm = (rgb - self.mean) / self.std
            blob = np.transpose(norm, (2, 0, 1))[np.newaxis, ...].astype(np.float32)

            self.net.setInput(blob)
            logits = self.net.forward()[0]
            probs = _softmax(logits)
            results.append(self._top_two(probs))
        return results

    def _predict_math(
        self,
        image_bgr: np.ndarray,
        fg_mask: np.ndarray,
        detections: list[GrainDetection],
    ) -> list[tuple[str, float, str, float]]:
        if not detections:
            return []
        cal_bgr = calibrate_to_tray(image_bgr, fg_mask)
        rows = [extract_grain_features(cal_bgr, fg_mask, det) for det in detections]
        X = np.array([[row[col] for col in self.math_features] for row in rows], dtype=np.float32)
        probs_batch = self.math_model.predict_proba(X)
        return [self._top_two(probs) for probs in probs_batch]

    def grade_image(
        self,
        image_bgr: np.ndarray,
        review_threshold: float = 0.75,
    ) -> dict:
        """Segment, classify, flag uncertain grains, summarize, and annotate one tray photo."""
        quality = check_image_quality(image_bgr)
        detections, _, fg_mask, rejected = segment_grains(image_bgr)

        if self.backend == "onnx":
            preds = self._predict_onnx(detections)
        else:
            preds = self._predict_math(image_bgr, fg_mask, detections)

        grains: list[ClassifiedGrain] = []
        counts = {cls: 0 for cls in CLASSES}
        annotated = image_bgr.copy()

        for grain_id, (det, (label, conf, second_label, second_conf)) in enumerate(
            zip(detections, preds), start=1
        ):
            counts[label] += 1
            needs_review, review_reason = _assess_review(
                label=label,
                conf=conf,
                second_label=second_label,
                second_conf=second_conf,
                aspect_ratio=det.aspect_ratio,
                review_threshold=review_threshold,
            )

            grains.append(
                ClassifiedGrain(
                    grain_id=grain_id,
                    bbox=det.bbox,
                    label=label,
                    confidence=round(conf, 4),
                    second_label=second_label,
                    second_confidence=round(second_conf, 4),
                    aspect_ratio=round(det.aspect_ratio, 2),
                    needs_review=needs_review,
                    review_reason=review_reason,
                )
            )

            x, y, w, h = det.bbox
            color = CLASS_COLORS_BGR[label]

            if needs_review:
                # Draw an outer bright yellow ring so flagged grains stand out immediately
                cv2.rectangle(annotated, (x - 6, y - 6), (x + w + 6, y + h + 6), (0, 235, 255), 5)
                tag = f"#{grain_id} {CLASS_SHORT[label]} {round(conf * 100)}%?"
            else:
                tag = f"{CLASS_SHORT[label]} {round(conf * 100)}%"

            cv2.rectangle(annotated, (x, y), (x + w, y + h), color, 5)
            cv2.putText(
                annotated, tag, (x, max(y - 12, 32)),
                cv2.FONT_HERSHEY_SIMPLEX, 0.9, color, 3
            )

        total = len(grains)
        percentages = {
            cls: round((counts[cls] / total) * 100.0, 1) if total > 0 else 0.0
            for cls in CLASSES
        }
        flagged = [g for g in grains if g.needs_review]

        return {
            "backend": self.backend,
            "total_detected": total,
            "rejected_blobs": rejected,
            "counts": counts,
            "percentages_by_count": percentages,
            "quality": quality,
            "review_threshold": review_threshold,
            "review_count": len(flagged),
            "grains": grains,
            "annotated_bgr": annotated,
        }
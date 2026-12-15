import base64
from contextlib import asynccontextmanager
from dataclasses import asdict
from pathlib import Path
import time
from typing import Literal

import cv2
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
import numpy as np

from src.io_utils import SUPPORTED_EXTENSIONS, load_image_bgr_from_bytes
from src.predictor import GrainGrader

MAX_UPLOAD_BYTES = 20 * 1024 * 1024  # 20 MB cap for phone photos

# Holds both preloaded models in memory so every upload grades quickly
graders: dict[str, GrainGrader] = {}


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Load both models once when the server boots up."""
    graders["onnx"] = GrainGrader(backend="onnx")
    graders["math"] = GrainGrader(backend="math")
    yield
    graders.clear()


app = FastAPI(
    title="Post-Harvest Grain Quality Grader API",
    description=(
        "Segments and grades long-grain white rice on a blue tray using either "
        "a lightweight MobileNetV2 ONNX classifier or a tray-calibrated OpenCV math baseline."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

# Allow our local React/Vite frontend to talk to this API without browser CORS blocks
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def encode_preview_data_url(image_bgr: np.ndarray, max_dim: int = 1600) -> str:
    """Shrink the annotated preview and encode it as a data URL ready for an HTML <img> tag."""
    h, w = image_bgr.shape[:2]
    scale = min(1.0, max_dim / max(h, w))
    if scale < 1.0:
        image_bgr = cv2.resize(
            image_bgr, (int(w * scale), int(h * scale)), interpolation=cv2.INTER_AREA
        )
    ok, buffer = cv2.imencode(".jpg", image_bgr, [int(cv2.IMWRITE_JPEG_QUALITY), 88])
    if not ok:
        raise RuntimeError("Failed to encode annotated preview image.")
    b64 = base64.b64encode(buffer.tobytes()).decode("ascii")
    return f"data:image/jpeg;base64,{b64}"


@app.get("/health")
def health_check() -> dict:
    """Quick status endpoint to confirm the API and both models are loaded."""
    return {
        "status": "ok",
        "loaded_backends": list(graders.keys()),
        "supported_extensions": sorted(SUPPORTED_EXTENSIONS),
    }


@app.post("/grade")
async def grade_tray_photo(
    file: UploadFile = File(..., description="Overhead smartphone photo (.heic, .jpg, .png)"),
    backend: Literal["onnx", "math"] = Form(
        "onnx", description="Choose 'onnx' (MobileNetV2) or 'math' (calibrated OpenCV baseline)"
    ),
    review_threshold: float = Form(
        0.75, ge=0.5, le=0.99, description="Flag grains with confidence below this value for human review"
    ),
    include_image: bool = Form(
        True, description="Include the annotated JPEG preview as a base64 data URL"
    ),
) -> dict:
    """Grade one uploaded tray photo and return counts, percentages, review flags, and preview."""
    filename = file.filename or "upload.jpg"
    ext = Path(filename).suffix.lower()
    if ext not in SUPPORTED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '{ext}'. Allowed: {sorted(SUPPORTED_EXTENSIONS)}",
        )

    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(raw_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=400, detail="File exceeds 20 MB limit.")

    try:
        image_bgr = load_image_bgr_from_bytes(raw_bytes)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Could not read image file: {exc}") from exc

    grader = graders.get(backend)
    if grader is None:
        raise HTTPException(status_code=503, detail=f"Model backend '{backend}' is not loaded.")

    t0 = time.perf_counter()
    result = grader.grade_image(image_bgr, review_threshold=review_threshold)
    elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 1)

    grains_list = [asdict(g) for g in result["grains"]]
    flagged_grains = [g for g in grains_list if g["needs_review"]]

    response = {
        "filename": filename,
        "backend": result["backend"],
        "inference_ms": elapsed_ms,
        "measurement_note": (
            "Percentages are by kernel count (2D image analysis), not weight (% m/m)."
        ),
        "total_detected": result["total_detected"],
        "counts": result["counts"],
        "percentages_by_count": result["percentages_by_count"],
        "rejected_blobs": result["rejected_blobs"],
        "quality": result["quality"],
        "review_summary": {
            "threshold": result["review_threshold"],
            "flagged_count": result["review_count"],
            "flagged_grains": flagged_grains,
        },
        "grains": grains_list,
    }

    if include_image:
        response["annotated_image_data_url"] = encode_preview_data_url(result["annotated_bgr"])

    return response
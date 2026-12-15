from io import BytesIO
from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageOps
from pillow_heif import register_heif_opener

# Plug .heic support into Pillow once when this file is imported
register_heif_opener()

# File types our loader accepts (checked in lowercase so .HEIC and .heic both work)
SUPPORTED_EXTENSIONS = {".heic", ".jpg", ".jpeg", ".png"}


def _pil_to_bgr(img: Image.Image) -> np.ndarray:
    """Fix phone EXIF rotation, force RGB, and convert to OpenCV BGR."""
    img = ImageOps.exif_transpose(img)
    img = img.convert("RGB")
    rgb_array = np.array(img)
    return cv2.cvtColor(rgb_array, cv2.COLOR_RGB2BGR)


def load_image_bgr(image_path: str | Path) -> np.ndarray:
    """Load a phone photo (.heic, .jpg, .png) from disk into an OpenCV BGR array."""
    path = Path(image_path)

    if not path.exists():
        raise FileNotFoundError(f"Image not found: {path}")

    with Image.open(path) as img:
        return _pil_to_bgr(img)


def load_image_bgr_from_bytes(image_bytes: bytes) -> np.ndarray:
    """Load an uploaded photo straight from memory bytes into an OpenCV BGR array."""
    with Image.open(BytesIO(image_bytes)) as img:
        return _pil_to_bgr(img)


def list_images(folder: str | Path) -> list[Path]:
    """Return a sorted list of all supported image files inside a folder."""
    folder_path = Path(folder)

    if not folder_path.exists():
        raise FileNotFoundError(f"Folder not found: {folder_path}")

    return sorted(
        file for file in folder_path.iterdir()
        if file.is_file() and file.suffix.lower() in SUPPORTED_EXTENSIONS
    )
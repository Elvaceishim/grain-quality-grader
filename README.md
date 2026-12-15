# Post-Harvest Grain Quality Grader

An end-to-end computer vision web application for inspecting long-grain white rice on a blue plastic tray from overhead smartphone photos (`.heic`, `.jpg`, `.png`).

The system segments individual kernels and foreign matter with OpenCV, classifies every piece into four categories (**whole**, **broken**, **discolored**, **foreign_matter**), flags low-confidence or borderline detections for human review, and lets users compare a tray-calibrated OpenCV math baseline against a lightweight **MobileNetV2 (ONNX)** model side by side.

![ONNX vs OpenCV Math Comparison](docs/ui-comparison.png)

## Why This Project Exists

Post-harvest rice grading in smallholder and local milling settings is still largely manual, slow, and inconsistent. Standard models often look great on clean lab datasets but struggle with real smartphone conditions: `.heic` EXIF rotation quirks, camera height changes, phone auto-white-balance shifts, and harsh indoor cast shadows.

This project treats those real-world failure modes as first-class engineering problems:

- **Adaptive LAB background subtraction** estimates the empty tray surface per photo so segmentation keeps working even when indoor lighting washes out the blue tray.
- **Tray color calibration** uses the empty blue tray as an in-frame reference card to undo exposure and white-balance drift for the OpenCV math baseline.
- **Zero-PyTorch local deployment** exports a fine-tuned MobileNetV2 model to an **8.48 MB ONNX** file and runs inference directly through OpenCV (`cv2.dnn`), adding only **~27 ms** over simple math on a laptop CPU.
- **Human-in-the-loop review queue** surfaces low-confidence detections (such as false stone alarms on chunky broken rice) and tight borderline calls (`whole` vs. `broken`) with runner-up probabilities and matching `#grain_id` rings on the annotated image.

## Model Progression (Leak-Free Validation)

Data was collected from real smartphone `.heic` tray photos across two lighting setups (daylight `light1` and indoor `light2`): **32 raw photos** yielding **1,561 individual 128×128 grain crops**.

To avoid data leakage from repeated physical grains, training and validation were split strictly by physical pile:

- **Train (`fresh`):** 1,270 crops
- **Validation (`pair01`, unseen physical pile):** 291 crops (`102 whole`, `68 broken`, `99 discolored`, `22 foreign_matter`)

| Stage                     | Classifier                                    | Val Accuracy (`pair01`) | Macro F1  | Light 1 / Light 2 | Key Engineering Finding                                                                                                      |
| :------------------------ | :-------------------------------------------- | :---------------------: | :-------: | :---------------: | :--------------------------------------------------------------------------------------------------------------------------- |
| **Model 1A**              | Shape Math Only (`aspect_ratio`, `solidity`)  |          44.0%          |     -     |         -         | Separates long vs. stubby pieces well, but cannot tell color or stone texture.                                               |
| **Model 1B (Raw)**        | Shape + Raw LAB Color & Roughness             |          65.3%          |     -     |         -         | Broken by phone exposure and white-balance drift between sessions.                                                           |
| **Model 1B (Calibrated)** | Shape + Tray-Calibrated LAB Color & Roughness |          85.6%          |   0.86    |   83.6% / 87.6%   | Using the blue tray as a color reference card added **+20.3 points** before touching deep learning.                          |
| **Model 2 (ONNX)**        | Fine-Tuned MobileNetV2 (`128×128`, 8.48 MB)   |        **96.6%**        | **0.955** | **97.3% / 95.9%** | Reads localized brown tips, snap fractures, and stone textures directly (PyTorch vs. OpenCV DNN max logit diff: `0.000013`). |

## Blind Test on Untouched Mixed Piles (9 Photos, 407 Detections)

Because single-class trays are easier than real samples, both final models were evaluated head-to-head on **9 unseen mixed-pile `.heic` photos** across both daylight and harsh directional indoor lighting.

| Blind-Test Subset                                           | Lighting & Ground Truth                                                     | OpenCV Math Baseline                                                                                              | MobileNetV2 (ONNX)                                                                                                                |
| :---------------------------------------------------------- | :-------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------- |
| **`IMG_1523.heic`** (50 pieces)                             | Daylight mixed pile (5 real stones)                                         | Missed 2 stones and several discolored kernels (`24W / 14B / 9D / 3F`, 14 flagged)                                | Caught all 5 real stones and subtle discolored grains (`18W / 13B / 13D / 6F`, 5 flagged including the 1 false-alarm chip at 70%) |
| **4 full-frame shots** (`IMG_1576`, `1577`, `1579`, `1580`) | Daylight, 2 separate piles poured at `20W / 12B / 8D / 5F` (45 pieces)      | Drifted across piles (`21/10/9/5` and `21/12/8/4`), missing 1 stone on Pile 2                                     | Matched `20W / 12B / 8D / 5F` identically across all 4 shots                                                                      |
| **2 edge-clipped shots** (`IMG_1575`, `1578`)               | Daylight, 1 to 2 pieces inside 60 px outer border guard (43 & 44 kept)      | `20/10/9/4` and `21/11/8/4`                                                                                       | `19/12/8/4` and `20/11/8/5`                                                                                                       |
| **2 indoor shadow shots** (`IMG_1581`, `1582`)              | Directional indoor light, heavy black cast shadows (~`20W / 12B / 8D / 5F`) | **Collapsed** (`13/4/5/23` and `11/8/5/21`): dark shadows glued to grain masks lowered `p10_L` and spiked `std_L` | Stayed stable (`22/13/6/4` with 7 flagged on `1581`; `19/13/8/5` with 2 flagged on `1582`)                                        |
| **Human review load** (all 9 photos, 407 pieces)            | Confidence `< 75%` or top-2 margin `< 25%`                                  | **68 / 407** flagged (16.7%)                                                                                      | **20 / 407** flagged (4.9%)                                                                                                       |

**CPU latency (`IMG_1523.heic`, 50 grains on laptop CPU):** `851.3 ms` for ONNX vs. `824.5 ms` for OpenCV Math. Most runtime is spent decoding and segmenting the high-resolution `.heic` photo; neural network inference adds ~27 ms.

![Needs Human Review Queue](docs/ui-review-queue.png)

## Architecture

```text
Smartphone Photo (.heic / .jpg / .png)
        │
        ▼
  src/io_utils.py       ── EXIF orientation fix (Pillow + pillow-heif)
        │
        ▼
  src/segmenter.py      ── Adaptive LAB tray estimation + contour filtering + 128×128 crops
        │
        ├──► backend="math" ──► src/features.py (tray calibration + 7 LAB/shape features) ──► LogisticRegression (.joblib)
        │
        └──► backend="onnx" ──► MobileNetV2 ONNX via OpenCV cv2.dnn (no PyTorch at runtime)
        │
        ▼
  src/predictor.py      ── Quality checks (blur/brightness), review flags, runner-up labels, annotated JPEG
        │
        ▼
  api/main.py (FastAPI) ◄──► frontend/ (React + TypeScript + Vite)
```

## Quick Start (Docker - Recommended)

Make sure Docker Desktop is running, then launch both the FastAPI backend and React frontend in one command:

```bash
docker compose up --build
```

- **Web App:** `http://localhost:5173`
- **Interactive API Docs (Swagger):** `http://localhost:8000/docs`
- **Health Check:** `http://localhost:8000/health`

Ready-to-test sample tray photos are included in `samples/` (`IMG_1523.heic` and `IMG_1576.heic`) so you can try grading and comparing models right away.

To stop the containers cleanly:

```bash
docker compose down
```

## Local Development (Without Docker)

**1. Backend (Python 3.12):**

```bash
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m uvicorn api.main:app --reload
```

**2. Frontend (Node 20+):**

```bash
cd frontend
npm install
npm run dev
```

## API Overview

- `GET /health` - Confirms loaded backends (`onnx`, `math`) and supported file types.
- `POST /grade` - Accepts `multipart/form-data`:
  - `file`: `.heic`, `.jpg`, `.jpeg`, or `.png` (up to 20 MB)
  - `backend`: `"onnx"` (default) or `"math"`
  - `review_threshold`: float from `0.50` to `0.99` (default `0.75`)
  - `include_image`: boolean (`true` returns a resized base64 JPEG preview)

## Honest Limitations & Next Improvements

- **Kernel count vs. weight (`% m/m`):** Commercial rice standards (such as Codex Alimentarius CXS 198-1995) specify defect and foreign-matter limits by weight (`% m/m`). Because a 2D phone camera counts pieces without a scale, this tool explicitly reports **percentages by kernel count**.
- **Blue-tray assumption:** The adaptive segmenter and math calibration assume grains are spread in a single non-overlapping layer on a matte blue tray, kept slightly away from the outer photo edge.
- **Validation caveats:** The 96.6% validation score reflects the best checkpoint on `pair01` (291 crops, including 22 stone crops from 11 physical pebbles); later epochs settled around 94.2%-94.8%.
- **Next engineering upgrades:** Add watershed splitting for touching grains, expand training with harsh directional-shadow samples and additional rice varieties, and explore shadow-invariant chroma segmentation to prevent cast shadows from attaching to foreground masks.

export type GrainClass = "whole" | "broken" | "discolored" | "foreign_matter";
export type ModelBackend = "onnx" | "math";

export interface GrainDetectionItem {
  grain_id: number;
  bbox: [number, number, number, number];
  label: GrainClass;
  confidence: number;
  second_label: GrainClass;
  second_confidence: number;
  aspect_ratio: number;
  needs_review: boolean;
  review_reason: string | null;
}

export interface GradeResponse {
  filename: string;
  backend: ModelBackend;
  inference_ms: number;
  measurement_note: string;
  total_detected: number;
  counts: Record<GrainClass, number>;
  percentages_by_count: Record<GrainClass, number>;
  rejected_blobs: { small: number; big: number; edge: number };
  quality: { sharpness: number; brightness: number; warnings: string[] };
  review_summary: {
    threshold: number;
    flagged_count: number;
    flagged_grains: GrainDetectionItem[];
  };
  grains: GrainDetectionItem[];
  annotated_image_data_url?: string;
}

export interface HealthResponse {
  status: string;
  loaded_backends: string[];
  supported_extensions: string[];
}

export interface ComparisonResult {
  onnx: GradeResponse;
  math: GradeResponse;
}

export const GRAIN_CLASSES: GrainClass[] = [
  "whole",
  "broken",
  "discolored",
  "foreign_matter",
];

export const ALLOWED_EXTENSIONS = [".heic", ".jpg", ".jpeg", ".png"] as const;
export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

export interface GrainClassMeta {
  label: string;
  shortCode: "W" | "B" | "D" | "F";
  textColorVar: string;
  swatchColorVar: string;
  bgColorVar: string;
  borderColorVar: string;
  opencvColorName: string;
}

export const GRAIN_CLASS_META: Record<GrainClass, GrainClassMeta> = {
  whole: {
    label: "Whole",
    shortCode: "W",
    textColorVar: "var(--whole)",
    swatchColorVar: "var(--whole-swatch)",
    bgColorVar: "var(--whole-bg)",
    borderColorVar: "var(--whole-border)",
    opencvColorName: "Green",
  },
  broken: {
    label: "Broken",
    shortCode: "B",
    textColorVar: "var(--broken)",
    swatchColorVar: "var(--broken-swatch)",
    bgColorVar: "var(--broken-bg)",
    borderColorVar: "var(--broken-border)",
    opencvColorName: "Cyan-Blue",
  },
  discolored: {
    label: "Discolored",
    shortCode: "D",
    textColorVar: "var(--discolored)",
    swatchColorVar: "var(--discolored-swatch)",
    bgColorVar: "var(--discolored-bg)",
    borderColorVar: "var(--discolored-border)",
    opencvColorName: "Orange",
  },
  foreign_matter: {
    label: "Foreign Matter",
    shortCode: "F",
    textColorVar: "var(--foreign)",
    swatchColorVar: "var(--foreign-swatch)",
    bgColorVar: "var(--foreign-bg)",
    borderColorVar: "var(--foreign-border)",
    opencvColorName: "Red",
  },
};

export const BACKEND_META: Record<
  ModelBackend,
  { title: string; subtitle: string; shortLabel: string }
> = {
  onnx: {
    title: "MobileNetV2 (ONNX)",
    subtitle: "Deep Learning",
    shortLabel: "ONNX",
  },
  math: {
    title: "OpenCV Math Baseline",
    subtitle: "Tray-Calibrated Shape + Color",
    shortLabel: "OpenCV Math",
  },
};

export function getFileExtension(filename: string): string {
  const idx = filename.lastIndexOf(".");
  return idx >= 0 ? filename.slice(idx).toLowerCase() : "";
}

export function isHeicFile(file: File): boolean {
  const ext = getFileExtension(file.name);
  return ext === ".heic" || file.type === "image/heic" || file.type === "image/heif";
}

export function validateTrayFile(file: File): string | null {
  const ext = getFileExtension(file.name);
  if (!ALLOWED_EXTENSIONS.includes(ext as (typeof ALLOWED_EXTENSIONS)[number])) {
    return `Unsupported file type "${ext || "unknown"}". Please upload a .heic, .jpg, .jpeg, or .png photo.`;
  }
  if (file.size === 0) {
    return "The selected file is empty (0 bytes).";
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return `File size (${formatBytes(file.size)}) exceeds the 20 MB upload limit.`;
  }
  return null;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function formatConfidence(value01: number): string {
  return `${(value01 * 100).toFixed(1)}%`;
}

export function formatSignedDelta(value: number, decimals = 0): string {
  const formatted = decimals > 0 ? value.toFixed(decimals) : String(value);
  if (value > 0) return `+${formatted}`;
  return formatted;
}

function stripImageUrl(result: GradeResponse): Omit<GradeResponse, "annotated_image_data_url"> {
  const { annotated_image_data_url: _omitted, ...cleanReport } = result;
  return cleanReport;
}

export function downloadJsonReport(result: GradeResponse): void {
  const payload = stripImageUrl(result);
  const stem = result.filename.replace(/\.[^/.]+$/, "");
  triggerJsonDownload(`${stem}-${result.backend}-report.json`, payload);
}

export function downloadComparisonJsonReport(comparison: ComparisonResult): void {
  const payload = {
    onnx: stripImageUrl(comparison.onnx),
    math: stripImageUrl(comparison.math),
  };
  const stem = comparison.onnx.filename.replace(/\.[^/.]+$/, "");
  triggerJsonDownload(`${stem}-comparison-report.json`, payload);
}

function triggerJsonDownload(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

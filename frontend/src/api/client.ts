import type {
  ComparisonResult,
  GradeResponse,
  HealthResponse,
  ModelBackend,
} from "../types/grading";

const rawBaseUrl = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";
export const API_BASE_URL = rawBaseUrl.replace(/\/+$/, "");

export class ApiError extends Error {
  status?: number;
  isNetworkError: boolean;

  constructor(message: string, options?: { status?: number; isNetworkError?: boolean }) {
    super(message);
    this.name = "ApiError";
    this.status = options?.status;
    this.isNetworkError = Boolean(options?.isNetworkError);
  }
}

async function parseErrorDetail(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { detail?: unknown };
    if (typeof body?.detail === "string" && body.detail.trim().length > 0) {
      return body.detail;
    }
  } catch {
    // Response body was not JSON; fall through to HTTP status text
  }
  return `Server returned HTTP ${response.status}${response.statusText ? ` (${response.statusText})` : ""}.`;
}

export async function checkHealth(signal?: AbortSignal): Promise<HealthResponse> {
  try {
    const response = await fetch(`${API_BASE_URL}/health`, {
      method: "GET",
      signal,
    });
    if (!response.ok) {
      const detail = await parseErrorDetail(response);
      throw new ApiError(detail, { status: response.status });
    }
    return (await response.json()) as HealthResponse;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError(
      `Cannot reach the FastAPI backend at ${API_BASE_URL}. Start it with: uvicorn api.main:app --reload`,
      { isNetworkError: true }
    );
  }
}

export async function gradeTrayPhoto(
  file: File,
  backend: ModelBackend,
  reviewThreshold: number,
  signal?: AbortSignal
): Promise<GradeResponse> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("backend", backend);
  formData.append("review_threshold", reviewThreshold.toFixed(2));
  formData.append("include_image", "true");

  try {
    const response = await fetch(`${API_BASE_URL}/grade`, {
      method: "POST",
      body: formData,
      signal,
    });
    if (!response.ok) {
      const detail = await parseErrorDetail(response);
      throw new ApiError(detail, { status: response.status });
    }
    return (await response.json()) as GradeResponse;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError(
      `Failed to connect to ${API_BASE_URL}/grade. Verify the FastAPI server is running.`,
      { isNetworkError: true }
    );
  }
}

export async function compareBothModels(
  file: File,
  reviewThreshold: number,
  signal?: AbortSignal
): Promise<ComparisonResult> {
  const [onnx, math] = await Promise.all([
    gradeTrayPhoto(file, "onnx", reviewThreshold, signal),
    gradeTrayPhoto(file, "math", reviewThreshold, signal),
  ]);
  return { onnx, math };
}

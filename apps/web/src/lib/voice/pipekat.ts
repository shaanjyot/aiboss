import type {
  PipekatErrorPayload,
  PipekatHealthResponse,
  PipekatSession,
  PipekatStartRequest,
} from "./pipekat.types";

const DEFAULT_TIMEOUT_MS = 15_000;
const MAX_RETRIES = 2;

export class PipekatServiceError extends Error {
  readonly status: number;
  readonly details?: string;

  constructor(message: string, status: number, details?: string) {
    super(message);
    this.name = "PipekatServiceError";
    this.status = status;
    this.details = details;
  }
}

function getServiceUrl(): string | null {
  const url = process.env.PIPEKAT_SERVICE_URL?.trim();
  return url ? url.replace(/\/$/, "") : null;
}

function parseServiceError(payload: unknown, fallback: string): PipekatErrorPayload {
  if (payload && typeof payload === "object") {
    const record = payload as Record<string, unknown>;
    const detail = record.detail;
    if (detail && typeof detail === "object") {
      const nested = detail as Record<string, unknown>;
      return {
        success: false,
        message:
          typeof nested.message === "string" ? nested.message : fallback,
        details:
          typeof nested.details === "string" ? nested.details : undefined,
      };
    }
    if (typeof record.message === "string") {
      return {
        success: false,
        message: record.message,
        details:
          typeof record.details === "string" ? record.details : undefined,
      };
    }
  }
  return { success: false, message: fallback };
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new PipekatServiceError(
        "Pipekat agent service timed out",
        504,
        `No response within ${timeoutMs}ms`,
      );
    }
    const details =
      error instanceof Error ? error.message : "Unknown connection error";
    throw new PipekatServiceError(
      "Pipekat agent service unavailable",
      503,
      details,
    );
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchWithRetries(
  url: string,
  init: RequestInit,
): Promise<Response> {
  let lastError: PipekatServiceError | null = null;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
    try {
      return await fetchWithTimeout(url, init);
    } catch (error) {
      if (!(error instanceof PipekatServiceError)) {
        throw error;
      }
      lastError = error;
      if (attempt === MAX_RETRIES) {
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 250 * (attempt + 1)));
    }
  }

  throw lastError ?? new PipekatServiceError("Pipekat agent service unavailable", 503);
}

function validateSessionPayload(data: unknown): PipekatSession {
  if (!data || typeof data !== "object") {
    throw new PipekatServiceError(
      "Invalid Pipekat agent response",
      502,
      "Response body was not JSON",
    );
  }

  const record = data as Record<string, unknown>;
  const sessionId =
    typeof record.sessionId === "string" ? record.sessionId : null;
  const roomUrl = typeof record.roomUrl === "string" ? record.roomUrl : null;
  const token = typeof record.token === "string" ? record.token : null;

  if (!sessionId || !roomUrl || !token) {
    throw new PipekatServiceError(
      "Invalid Pipekat agent response",
      502,
      "Missing sessionId, roomUrl, or token",
    );
  }

  return { sessionId, roomUrl, token };
}

export function isPipekatServiceConfigured(): boolean {
  return Boolean(getServiceUrl());
}

export async function checkPipekatHealth(): Promise<PipekatHealthResponse | null> {
  const baseUrl = getServiceUrl();
  if (!baseUrl) {
    return null;
  }

  try {
    const response = await fetchWithTimeout(`${baseUrl}/health`, {
      method: "GET",
      headers: { Accept: "application/json" },
    });
    if (!response.ok) {
      return null;
    }
    return (await response.json()) as PipekatHealthResponse;
  } catch {
    return null;
  }
}

export async function startPipekatSession(
  params: PipekatStartRequest,
): Promise<PipekatSession> {
  const baseUrl = getServiceUrl();
  if (!baseUrl) {
    throw new PipekatServiceError(
      "Pipekat agent service is not configured",
      503,
      "Set PIPEKAT_SERVICE_URL in apps/web/.env",
    );
  }

  const response = await fetchWithRetries(`${baseUrl}/agent/start`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      businessId: params.businessId,
      language: params.language ?? "hi",
      userId: params.userId,
      accessToken: params.accessToken,
    }),
  });

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    const parsed = parseServiceError(
      payload,
      "Pipekat agent service failed to start session",
    );
    throw new PipekatServiceError(
      parsed.message,
      response.status,
      parsed.details,
    );
  }

  return validateSessionPayload(payload);
}

export async function stopPipekatSession(sessionId: string): Promise<void> {
  const baseUrl = getServiceUrl();
  if (!baseUrl) {
    return;
  }

  const response = await fetchWithRetries(`${baseUrl}/agent/stop`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ sessionId }),
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    const parsed = parseServiceError(payload, "Failed to stop Pipekat session");
    throw new PipekatServiceError(
      parsed.message,
      response.status,
      parsed.details,
    );
  }
}

import { supabase } from "@/lib/supabase";
import { describeApiConnectivityHint, resolveApiBaseUrl } from "@/lib/api/config";
import { normalizeSttMimeType, readRecordingBase64, recordingMimeType } from "@/lib/voice/audio";

const API_BASE = resolveApiBaseUrl();

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function authHeaders(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function apiFetch(input: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(input, init);
  } catch (error) {
    if (error instanceof TypeError) {
      throw new ApiError(describeApiConnectivityHint(), 0);
    }
    throw error;
  }
}

async function parseJson<T>(response: Response): Promise<T> {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const payload = data as { error?: string; details?: string[] | string };
    const detailText = Array.isArray(payload.details)
      ? payload.details.join("; ")
      : payload.details;
    const message = [payload.error ?? `Request failed (${response.status})`, detailText]
      .filter(Boolean)
      .join(" — ");
    throw new ApiError(message, response.status, data);
  }
  return data as T;
}

export interface MeResponse {
  user: { id: string; email: string | undefined };
  profile: {
    first_name: string | null;
    last_name: string | null;
    phone: string | null;
    avatar_url: string | null;
    onboarded: boolean;
  };
  businesses: Array<{
    id: string;
    tenantId: string;
    name: string;
    phone: string | null;
    gstNumber: string | null;
    businessType: string;
    language: string;
  }>;
}

export interface LinkBusinessResponse {
  businessId: string;
  tenantId: string;
  business: {
    id: string;
    name: string;
    phone: string | null;
    gstNumber: string | null;
  } | null;
  linked: boolean;
}

export interface TranscribeResponse {
  text: string;
  language: string;
  detectedLanguage?: string;
  confidence?: number;
  provider?: "openrouter" | "sarvam";
}

export interface ChatResponse {
  type: "transaction" | "conversation" | "confirmation" | "cancelled";
  conversationId?: string;
  message: string;
  voiceChunks?: string[];
  fillers?: string[];
  agentState?: string;
  activeLanguage?: string;
  processingMs?: number;
  endSession?: boolean;
  metrics?: Array<{ label: string; value: string }>;
  ledgerEntry?: {
    id: string;
    date: string;
    description: string;
    type: string;
    amount: number;
    account: string;
  };
  pendingPreview?: {
    type: string;
    amount: number;
    description: string;
    account: string;
  };
  transaction?: {
    confidence: number;
    requiresConfirmation: boolean;
    summary?: string;
    totalAmount?: number;
    category?: string;
  };
}

export interface LedgerEntry {
  id: string;
  date: string;
  description: string;
  type: "purchase" | "sale" | "expense" | "payment" | "inventory" | string;
  amount: number;
  account: string;
}

export interface LedgerResponse {
  entries: LedgerEntry[];
}

export interface VoiceSessionResponse {
  sessionId: string;
  roomUrl: string;
  token: string | null;
  pipeline: {
    stt: string;
    orchestration: string;
    llm: string;
    tts: string;
    transport: string;
    pipekat?: boolean;
    mode?: string;
  };
  businessId: string;
  language: string;
  targetLatencyMs: number;
}

export interface DashboardResponse {
  metrics: Array<{ label: string; value: string }>;
  insight: { title: string; body: string };
  source: "api" | "empty" | "books";
}

export async function fetchMe(): Promise<MeResponse> {
  const response = await apiFetch(`${API_BASE}/me`, {
    method: "GET",
    headers: await authHeaders(),
  });
  return parseJson<MeResponse>(response);
}

export async function linkBusiness(params: {
  name: string;
  phone: string;
  gst?: string;
  businessType?: string;
  language: string;
}): Promise<LinkBusinessResponse> {
  const response = await apiFetch(`${API_BASE}/businesses/link`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(await authHeaders()),
    },
    body: JSON.stringify({
      name: params.name,
      phone: params.phone,
      gst: params.gst,
      businessType: params.businessType ?? "other",
      language: params.language,
    }),
  });

  return parseJson<LinkBusinessResponse>(response);
}

export async function updateProfile(params: {
  firstName?: string;
  lastName?: string;
  phone?: string;
}): Promise<void> {
  const response = await apiFetch(`${API_BASE}/profile`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      ...(await authHeaders()),
    },
    body: JSON.stringify({
      firstName: params.firstName,
      lastName: params.lastName,
      phone: params.phone,
    }),
  });

  await parseJson(response);
}

export async function transcribeAudio(params: {
  uri: string;
  mimeType?: string;
  language: string;
}): Promise<TranscribeResponse> {
  const mimeType = normalizeSttMimeType(params.mimeType ?? recordingMimeType());
  const audioBase64 = await readRecordingBase64(params.uri);

  const response = await apiFetch(`${API_BASE}/voice/transcribe`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(await authHeaders()),
    },
    body: JSON.stringify({
      audioBase64,
      mimeType,
      language: params.language,
    }),
  });

  return parseJson<TranscribeResponse>(response);
}

export async function createVoiceSession(params: {
  businessId: string;
  language: string;
}): Promise<VoiceSessionResponse> {
  const response = await apiFetch(`${API_BASE}/voice/session`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(await authHeaders()),
    },
    body: JSON.stringify({
      businessId: params.businessId,
      language: params.language,
    }),
  });

  return parseJson<VoiceSessionResponse>(response);
}

export async function streamSpeech(params: {
  text: string;
  language: string;
}): Promise<Response> {
  const response = await apiFetch(`${API_BASE}/voice/speak`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(await authHeaders()),
    },
    body: JSON.stringify(params),
  });

  if (!response.ok) {
    return parseJson<never>(response);
  }

  return response;
}

export async function sendChatMessage(params: {
  businessId: string;
  message: string;
  language: string;
  detectedLanguage?: string;
  conversationId?: string;
  channel?: "voice" | "chat" | "whatsapp" | "image" | "pdf";
  history?: Array<{ role: "user" | "assistant"; content: string }>;
}): Promise<ChatResponse> {
  const response = await apiFetch(`${API_BASE}/chat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(await authHeaders()),
    },
    body: JSON.stringify(params),
  });

  return parseJson<ChatResponse>(response);
}

export interface VideoSessionResponse {
  conversationId: string;
  conversationUrl: string;
  language: string;
}

export async function startVideoSession(params: {
  businessId: string;
  businessName?: string;
  language: string;
}): Promise<VideoSessionResponse> {
  const response = await apiFetch(`${API_BASE}/video/session`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(await authHeaders()),
    },
    body: JSON.stringify(params),
  });
  return parseJson<VideoSessionResponse>(response);
}

export async function stopVideoSession(params: {
  conversationId: string;
}): Promise<void> {
  const response = await apiFetch(`${API_BASE}/video/session`, {
    method: "DELETE",
    headers: {
      "Content-Type": "application/json",
      ...(await authHeaders()),
    },
    body: JSON.stringify(params),
  });
  await parseJson(response);
}

export async function fetchLedger(params: {
  businessId: string;
}): Promise<LedgerResponse> {
  const search = new URLSearchParams({ businessId: params.businessId });
  const response = await apiFetch(`${API_BASE}/ledger?${search.toString()}`, {
    method: "GET",
    headers: await authHeaders(),
  });
  return parseJson<LedgerResponse>(response);
}

export async function updateLedgerEntry(params: {
  businessId: string;
  entryId: string;
  description?: string;
  amount?: number;
  type?: "purchase" | "sale" | "expense" | "payment" | "inventory";
}): Promise<{ entry: LedgerEntry; metrics: Array<{ label: string; value: string }> }> {
  const response = await apiFetch(`${API_BASE}/ledger`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      ...(await authHeaders()),
    },
    body: JSON.stringify(params),
  });
  return parseJson(response);
}

export async function deleteLedgerEntry(params: {
  businessId: string;
  entryId: string;
}): Promise<{ deleted: boolean; metrics: Array<{ label: string; value: string }> }> {
  const response = await apiFetch(`${API_BASE}/ledger`, {
    method: "DELETE",
    headers: {
      "Content-Type": "application/json",
      ...(await authHeaders()),
    },
    body: JSON.stringify(params),
  });
  return parseJson(response);
}

export async function stopVoiceSession(params: {
  sessionId: string;
}): Promise<void> {
  const response = await apiFetch(`${API_BASE}/voice/session`, {
    method: "DELETE",
    headers: {
      "Content-Type": "application/json",
      ...(await authHeaders()),
    },
    body: JSON.stringify({ sessionId: params.sessionId }),
  });
  await parseJson(response);
}

export async function fetchDashboard(params: {
  businessId: string;
  businessName?: string;
  language?: string;
}): Promise<DashboardResponse> {
  const search = new URLSearchParams({
    businessId: params.businessId,
  });
  if (params.businessName) search.set("businessName", params.businessName);
  if (params.language) search.set("language", params.language);

  const response = await apiFetch(`${API_BASE}/dashboard?${search.toString()}`, {
    method: "GET",
    headers: await authHeaders(),
  });

  return parseJson<DashboardResponse>(response);
}

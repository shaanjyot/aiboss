const TAVUS_API_BASE = "https://tavusapi.com/v2";

export interface TavusConversation {
  conversationId: string;
  conversationUrl: string;
}

export class TavusServiceError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly details?: string,
  ) {
    super(message);
    this.name = "TavusServiceError";
  }
}

export function isTavusConfigured(): boolean {
  return Boolean(process.env.TAVUS_API_KEY && process.env.TAVUS_PERSONA_ID);
}

/**
 * Create a Tavus CVI conversation. The persona is expected to be in echo mode
 * (pipeline_mode: "echo") so the app stays the single brain: we drive speech via
 * `conversation.echo` and run STT + Mastra + HITL ourselves through /chat.
 * `language: "multilingual"` lets Tavus ASR/voice adapt, though spoken-language
 * coverage depends on the chosen replica voice.
 */
export async function createTavusConversation(params: {
  greeting: string;
  context: string;
  maxDurationSeconds?: number;
}): Promise<TavusConversation> {
  const apiKey = process.env.TAVUS_API_KEY;
  const personaId = process.env.TAVUS_PERSONA_ID;
  if (!apiKey || !personaId) {
    throw new TavusServiceError("Tavus is not configured", 503, "Set TAVUS_API_KEY and TAVUS_PERSONA_ID");
  }

  const body: Record<string, unknown> = {
    persona_id: personaId,
    custom_greeting: params.greeting,
    conversational_context: params.context,
    properties: {
      language: "multilingual",
      max_call_duration: params.maxDurationSeconds ?? 1800,
      participant_absent_timeout: 120,
      participant_left_timeout: 30,
    },
  };
  if (process.env.TAVUS_REPLICA_ID) {
    body.replica_id = process.env.TAVUS_REPLICA_ID;
  }

  let response: Response;
  try {
    response = await fetch(`${TAVUS_API_BASE}/conversations`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": apiKey },
      body: JSON.stringify(body),
    });
  } catch (error) {
    throw new TavusServiceError(
      "Tavus API unreachable",
      502,
      error instanceof Error ? error.message : undefined,
    );
  }

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new TavusServiceError(`Tavus conversation failed (${response.status})`, response.status, detail);
  }

  const data = (await response.json()) as { conversation_id?: string; conversation_url?: string };
  if (!data.conversation_id || !data.conversation_url) {
    throw new TavusServiceError("Tavus response missing conversation fields", 502);
  }

  return { conversationId: data.conversation_id, conversationUrl: data.conversation_url };
}

export async function endTavusConversation(conversationId: string): Promise<void> {
  const apiKey = process.env.TAVUS_API_KEY;
  if (!apiKey) return;

  await fetch(`${TAVUS_API_BASE}/conversations/${conversationId}/end`, {
    method: "POST",
    headers: { "x-api-key": apiKey },
  }).catch(() => {
    // Best-effort: Tavus auto-reaps idle rooms via participant timeouts.
  });
}

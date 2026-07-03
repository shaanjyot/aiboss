import type {
  AiGatewayRequest,
  AiGatewayResponse,
  TranscriptionRequest,
  TranscriptionResponse,
} from "@aiboss/shared";
import type { AiProvider } from "../gateway";

function audioFormatFromMime(mimeType?: string): string {
  if (!mimeType) return "m4a";
  const lower = mimeType.toLowerCase();
  if (lower.includes("m4a") || lower.includes("mp4")) return "m4a";
  if (lower.includes("mpeg") || lower.includes("mp3")) return "mp3";
  if (lower.includes("wav")) return "wav";
  if (lower.includes("webm")) return "webm";
  if (lower.includes("ogg")) return "ogg";
  if (lower.includes("aac")) return "aac";
  return "m4a";
}

function isoLanguageCode(language?: string): string | undefined {
  if (!language) return undefined;
  return language.split("-")[0]?.toLowerCase();
}

export class OpenRouterProvider implements AiProvider {
  name = "openrouter";

  constructor(
    private apiKey: string,
    private baseUrl = "https://openrouter.ai/api/v1",
    private defaultModel = "anthropic/claude-sonnet-4",
    private transcriptionModel = "google/gemini-2.0-flash-exp:free",
  ) {}

  async generateText(request: AiGatewayRequest): Promise<AiGatewayResponse> {
    const start = Date.now();
    const model = request.model ?? this.defaultModel;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);

    try {
      const response = await fetch(`${this.baseUrl}/chat/completions`, {
        method: "POST",
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": "https://aiboss.app",
          "X-Title": "AI BOSS",
        },
        body: JSON.stringify({
          model,
          messages: request.messages,
          temperature: request.temperature ?? 0.3,
          max_tokens: request.maxTokens ?? 4096,
          response_format: request.responseFormat === "json"
            ? { type: "json_object" }
            : undefined,
        }),
      });

      if (!response.ok) {
        const error = await response.text();
        throw new Error(`OpenRouter error: ${response.status} ${error}`);
      }

      const data = await response.json() as {
        choices: Array<{ message: { content: string } }>;
        model: string;
        usage?: { total_tokens: number };
      };

      return {
        text: data.choices[0]?.message?.content ?? "",
        model: data.model,
        tokensUsed: data.usage?.total_tokens ?? 0,
        latencyMs: Date.now() - start,
      };
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        throw new Error(`OpenRouter error: timeout waiting for ${model}`);
      }
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }

  async transcribeAudio(request: TranscriptionRequest): Promise<TranscriptionResponse> {
    if (!request.audioBase64) {
      throw new Error("OpenRouter transcription requires audioBase64");
    }

    const format = audioFormatFromMime(request.mimeType);
    const language = isoLanguageCode(request.language);

    try {
      return await this.transcribeViaAudioApi(request.audioBase64, format, language);
    } catch (audioApiError) {
      try {
        return await this.transcribeViaChat(request.audioBase64, format, language);
      } catch (chatError) {
        const audioMsg =
          audioApiError instanceof Error ? audioApiError.message : String(audioApiError);
        const chatMsg = chatError instanceof Error ? chatError.message : String(chatError);
        throw new Error(`OpenRouter STT failed: ${chatMsg} (audio API: ${audioMsg})`);
      }
    }
  }

  private async transcribeViaAudioApi(
    audioBase64: string,
    format: string,
    language?: string,
  ): Promise<TranscriptionResponse> {
    const sttModel =
      process.env.OPENROUTER_STT_MODEL ??
      "openai/gpt-4o-mini-transcribe";

    const response = await fetch(`${this.baseUrl}/audio/transcriptions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://aiboss.app",
        "X-Title": "AI BOSS",
      },
      body: JSON.stringify({
        model: sttModel,
        input_audio: { data: audioBase64, format },
        ...(language ? { language } : {}),
        temperature: 0,
      }),
    });

    if (!response.ok) {
      const detail = await response.text();
      throw new Error(`OpenRouter audio/transcriptions: ${response.status} ${detail}`);
    }

    const data = await response.json() as { text?: string };
    const text = data.text?.trim();
    if (!text) {
      throw new Error("OpenRouter STT returned empty transcript");
    }

    return {
      text,
      language: language ?? "en",
      confidence: 0.9,
    };
  }

  private async transcribeViaChat(
    audioBase64: string,
    format: string,
    language?: string,
  ): Promise<TranscriptionResponse> {
    const languageHint = language
      ? `The speaker language is likely ${language}. `
      : "";

    const response = await fetch(`${this.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://aiboss.app",
        "X-Title": "AI BOSS",
      },
      body: JSON.stringify({
        model: this.transcriptionModel,
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: `${languageHint}Transcribe this audio accurately for a business accounting app. Return only the spoken words, no commentary.`,
              },
              {
                type: "input_audio",
                input_audio: { data: audioBase64, format },
              },
            ],
          },
        ],
        temperature: 0,
        max_tokens: 1024,
      }),
    });

    if (!response.ok) {
      const detail = await response.text();
      throw new Error(`OpenRouter chat STT: ${response.status} ${detail}`);
    }

    const data = await response.json() as {
      choices: Array<{ message: { content: string } }>;
    };

    const text = data.choices[0]?.message?.content?.trim();
    if (!text) {
      throw new Error("OpenRouter chat STT returned empty transcript");
    }

    return {
      text,
      language: language ?? "en",
      confidence: 0.85,
    };
  }
}

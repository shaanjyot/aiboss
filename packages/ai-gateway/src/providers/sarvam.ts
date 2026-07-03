import type { TranscriptionRequest, TranscriptionResponse } from "@aiboss/shared";
import {
  fromSarvamLanguageCode,
  toSarvamSttLanguageCode,
  toSarvamTtsLanguageCode,
} from "@aiboss/shared";
import type { AiProvider } from "../gateway";
import { normalizeSttMimeType, sttFileNameForMime } from "../audioMime";

export interface SarvamProviderConfig {
  apiKey: string;
  baseUrl?: string;
  sttModel?: string;
  ttsModel?: string;
  ttsSpeaker?: string;
}

export interface StreamSpeechRequest {
  text: string;
  language?: string;
}

export class SarvamProvider implements AiProvider {
  name = "sarvam";

  private apiKey: string;
  private baseUrl: string;
  private sttModel: string;
  private ttsModel: string;
  private ttsSpeaker: string;

  constructor(config: SarvamProviderConfig | string, legacyBaseUrl?: string) {
    if (typeof config === "string") {
      this.apiKey = config;
      this.baseUrl = legacyBaseUrl ?? "https://api.sarvam.ai";
      this.sttModel = process.env.SARVAM_STT_MODEL ?? "saaras:v3";
      this.ttsModel = process.env.SARVAM_TTS_MODEL ?? "bulbul:v3";
      this.ttsSpeaker = (process.env.SARVAM_TTS_SPEAKER ?? "shubh").toLowerCase();
      return;
    }

    this.apiKey = config.apiKey;
    this.baseUrl = config.baseUrl ?? "https://api.sarvam.ai";
    this.sttModel = config.sttModel ?? process.env.SARVAM_STT_MODEL ?? "saaras:v3";
    this.ttsModel = config.ttsModel ?? process.env.SARVAM_TTS_MODEL ?? "bulbul:v3";
    this.ttsSpeaker = (
      config.ttsSpeaker ??
      process.env.SARVAM_TTS_SPEAKER ??
      "shubh"
    ).toLowerCase();
  }

  async generateText(): Promise<never> {
    throw new Error("Sarvam provider is voice-only; use OpenRouter for text");
  }

  async transcribeAudio(request: TranscriptionRequest): Promise<TranscriptionResponse> {
    const languageCode = toSarvamSttLanguageCode(request.language ?? "auto");

    if (request.audioBase64) {
      const bytes = Buffer.from(request.audioBase64, "base64");
      const mimeType = normalizeSttMimeType(request.mimeType);
      const formData = new FormData();
      formData.append(
        "file",
        new Blob([bytes], { type: mimeType }),
        sttFileNameForMime(mimeType),
      );
      formData.append("model", this.sttModel);
      formData.append("mode", "transcribe");
      formData.append("language_code", languageCode);

      const response = await fetch(`${this.baseUrl}/speech-to-text`, {
        method: "POST",
        headers: {
          "api-subscription-key": this.apiKey,
        },
        body: formData,
      });

      if (!response.ok) {
        const detail = await response.text();
        throw new Error(`Sarvam STT error: ${response.status} ${detail}`);
      }

      return this.parseSttResponse(await response.json());
    }

    if (!request.audioUrl) {
      throw new Error("Transcription requires audioUrl or audioBase64");
    }

    const response = await fetch(`${this.baseUrl}/speech-to-text`, {
      method: "POST",
      headers: {
        "api-subscription-key": this.apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        audio_url: request.audioUrl,
        language_code: languageCode,
        model: this.sttModel,
        mode: "transcribe",
      }),
    });

    if (!response.ok) {
      const detail = await response.text();
      throw new Error(`Sarvam STT error: ${response.status} ${detail}`);
    }

    return this.parseSttResponse(await response.json());
  }

  async generateSpeech(text: string, language = "auto"): Promise<ArrayBuffer> {
    const response = await fetch(`${this.baseUrl}/text-to-speech`, {
      method: "POST",
      headers: {
        "api-subscription-key": this.apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        inputs: [text],
        target_language_code: toSarvamTtsLanguageCode(language),
        speaker: this.ttsSpeaker,
        model: this.ttsModel,
      }),
    });

    if (!response.ok) {
      const detail = await response.text();
      throw new Error(`Sarvam TTS error: ${response.status} ${detail}`);
    }

    const data = await response.json() as { audios?: string[] };
    const encoded = data.audios?.[0];
    if (!encoded) {
      throw new Error("Sarvam TTS returned no audio");
    }

    return Buffer.from(encoded, "base64").buffer;
  }

  async streamSpeech(request: StreamSpeechRequest): Promise<Response> {
    const response = await fetch(`${this.baseUrl}/text-to-speech/stream`, {
      method: "POST",
      headers: {
        "api-subscription-key": this.apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        text: request.text,
        target_language_code: toSarvamTtsLanguageCode(request.language ?? "auto"),
        speaker: this.ttsSpeaker,
        model: this.ttsModel,
        output_audio_codec: "mp3",
        pace: 1.05,
      }),
    });

    if (!response.ok) {
      const detail = await response.text();
      throw new Error(`Sarvam TTS stream error: ${response.status} ${detail}`);
    }

    return response;
  }

  private parseSttResponse(data: {
    transcript?: string;
    language_code?: string;
    confidence?: number;
  }): TranscriptionResponse {
    const sarvamCode = data.language_code ?? "hi-IN";
    return {
      text: data.transcript?.trim() ?? "",
      language: fromSarvamLanguageCode(sarvamCode),
      confidence: data.confidence,
      detectedLanguage: sarvamCode,
    };
  }
}

import { NextRequest, NextResponse } from "next/server";
import type { TranscriptionRequest } from "@aiboss/shared";
import {
  resolveVoiceLanguage,
  toIsoLanguage,
  toSarvamSttLanguageCode,
} from "@aiboss/shared";
import { normalizeSttMimeType, isUsableOpenRouterKey } from "@aiboss/ai-gateway";
import { getAiGateway } from "@/lib/ai/gateway";
import { requireUser } from "@/lib/auth/require-user";

async function tryTranscribe(
  gateway: ReturnType<typeof getAiGateway>,
  request: TranscriptionRequest,
  provider: "openrouter" | "sarvam",
) {
  return gateway.transcribeAudio(request, provider);
}

async function parseAudioPayload(request: NextRequest): Promise<{
  audioBase64: string;
  mimeType: string;
  language: string;
} | null> {
  const contentType = request.headers.get("content-type") ?? "";

  if (contentType.includes("application/json")) {
    const body = (await request.json()) as {
      audioBase64?: string;
      mimeType?: string;
      language?: string;
    };
    if (!body.audioBase64?.trim()) return null;
    return {
      audioBase64: body.audioBase64,
      mimeType: normalizeSttMimeType(body.mimeType),
      language: String(body.language ?? "auto"),
    };
  }

  const formData = await request.formData();
  const audio = formData.get("audio");
  const language = String(formData.get("language") ?? "auto");

  if (!audio || typeof audio === "string") {
    return null;
  }

  const blob = audio as Blob;
  if (blob.size === 0) {
    return null;
  }

  const arrayBuffer = await blob.arrayBuffer();
  return {
    audioBase64: Buffer.from(arrayBuffer).toString("base64"),
    mimeType: normalizeSttMimeType(blob.type || "audio/mp4"),
    language,
  };
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireUser(request);
    if ("error" in auth) {
      return auth.error;
    }

    const sarvamKey = process.env.SARVAM_API_KEY;
    const openRouterKey = process.env.OPENROUTER_API_KEY;
    const hasSarvam = Boolean(sarvamKey);
    const hasOpenRouter = isUsableOpenRouterKey(openRouterKey);

    if (!hasSarvam && !hasOpenRouter) {
      return NextResponse.json(
        {
          error:
            "Voice transcription is not configured (set SARVAM_API_KEY or a valid OPENROUTER_API_KEY)",
        },
        { status: 503 },
      );
    }

    const payload = await parseAudioPayload(request);
    if (!payload) {
      return NextResponse.json({ error: "Missing or empty audio" }, { status: 400 });
    }

    const gateway = getAiGateway();
    const activeLanguage = resolveVoiceLanguage(payload.language);
    const transcriptionRequest: TranscriptionRequest = {
      audioBase64: payload.audioBase64,
      mimeType: payload.mimeType,
      language: toIsoLanguage(activeLanguage),
    };

    const sarvamRequest: TranscriptionRequest = {
      ...transcriptionRequest,
      language: toSarvamSttLanguageCode(payload.language),
    };

    const errors: string[] = [];
    const providers: Array<{
      name: "sarvam" | "openrouter";
      request: TranscriptionRequest;
    }> = [];

    if (hasSarvam) {
      providers.push({ name: "sarvam", request: sarvamRequest });
    }
    if (hasOpenRouter) {
      providers.push({ name: "openrouter", request: transcriptionRequest });
    }

    for (const { name, request: providerRequest } of providers) {
      try {
        const result = await tryTranscribe(gateway, providerRequest, name);
        const text = result.text.trim();
        if (!text) {
          return NextResponse.json(
            {
              error: "No speech detected. Please speak clearly and try again.",
            },
            { status: 422 },
          );
        }
        const resolvedLanguage = resolveVoiceLanguage(
          payload.language,
          result.detectedLanguage ?? result.language,
        );
        return NextResponse.json({
          ...result,
          text,
          language: resolvedLanguage,
          detectedLanguage: result.detectedLanguage ?? result.language,
          provider: name,
        });
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "transcription failed";
        errors.push(`${name}: ${message}`);
        console.error(`Transcribe provider ${name} failed:`, error);
      }
    }

    return NextResponse.json(
      {
        error: "Transcription failed",
        details: errors,
      },
      { status: 500 },
    );
  } catch (error) {
    console.error("Transcribe API error:", error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Transcription failed",
      },
      { status: 500 },
    );
  }
}

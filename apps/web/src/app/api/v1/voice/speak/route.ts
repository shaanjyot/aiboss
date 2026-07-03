import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { toSarvamTtsLanguageCode } from "@aiboss/shared";
import { getAiGateway } from "@/lib/ai/gateway";
import { requireUser } from "@/lib/auth/require-user";

const bodySchema = z.object({
  text: z.string().min(1).max(3500),
  language: z.string().default("auto"),
});

export async function POST(request: NextRequest) {
  try {
    const auth = await requireUser(request);
    if ("error" in auth) {
      return auth.error;
    }

    if (!process.env.SARVAM_API_KEY) {
      return NextResponse.json(
        { error: "Voice playback is not configured (missing SARVAM_API_KEY)" },
        { status: 503 },
      );
    }

    const parsed = bodySchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const gateway = getAiGateway();
    const upstream = await gateway.streamSpeech(
      parsed.data.text,
      toSarvamTtsLanguageCode(parsed.data.language),
    );

    const contentType = upstream.headers.get("content-type") ?? "audio/mpeg";

    return new NextResponse(upstream.body, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "no-store",
        "X-Voice-Pipeline": "pipekat-sarvam-stream",
      },
    });
  } catch (error) {
    console.error("Voice speak API error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Streaming speech failed",
      },
      { status: 500 },
    );
  }
}

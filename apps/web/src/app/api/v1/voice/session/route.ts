import { NextRequest, NextResponse } from "next/server";
import {
  PipekatServiceError,
  isPipekatServiceConfigured,
  startPipekatSession,
  stopPipekatSession,
} from "@/lib/voice/pipekat";
import { createDailyMeetingToken, createDailyRoom } from "@/lib/voice/daily";
import { requireUserWithBusiness } from "@/lib/auth/require-user";

function extractBearerToken(request: NextRequest): string | null {
  const header = request.headers.get("authorization");
  if (!header?.startsWith("Bearer ")) {
    return null;
  }
  return header.slice("Bearer ".length).trim();
}

export async function POST(request: NextRequest) {
  try {
    const { businessId, language } = (await request.json()) as {
      businessId: string;
      language?: string;
    };

    if (!businessId) {
      return NextResponse.json(
        { success: false, message: "businessId is required" },
        { status: 400 },
      );
    }

    const auth = await requireUserWithBusiness(request, businessId);
    if ("error" in auth) {
      return auth.error;
    }

    const resolvedLanguage = language ?? "auto";
    const accessToken = extractBearerToken(request);

    if (isPipekatServiceConfigured()) {
      try {
        const pipekatSession = await startPipekatSession({
          businessId,
          language: resolvedLanguage,
          userId: auth.user.id,
          accessToken: accessToken ?? undefined,
        });

        return NextResponse.json({
          sessionId: pipekatSession.sessionId,
          roomUrl: pipekatSession.roomUrl,
          token: pipekatSession.token,
          pipeline: {
            stt: "sarvam",
            orchestration: "mastra",
            llm: "openrouter",
            tts: "sarvam",
            transport: "daily-webrtc",
            pipekat: true,
            mode: "realtime-agent",
          },
          businessId,
          language: resolvedLanguage,
          targetLatencyMs: 1500,
        });
      } catch (error) {
        if (error instanceof PipekatServiceError) {
          console.error("Pipekat agent service error:", {
            message: error.message,
            status: error.status,
            details: error.details,
          });
          return NextResponse.json(
            {
              success: false,
              message: error.message,
              details: error.details ?? "Pipekat agent service unavailable",
            },
            { status: error.status >= 400 ? error.status : 503 },
          );
        }
        throw error;
      }
    }

    const room = await createDailyRoom();
    if (!room) {
      return NextResponse.json(
        {
          success: false,
          message: "Voice infrastructure not configured",
          details:
            "Set PIPEKAT_SERVICE_URL for the agent service or DAILY_API_KEY for REST fallback",
        },
        { status: 503 },
      );
    }

    const token = await createDailyMeetingToken(room.name);

    return NextResponse.json({
      sessionId: room.name,
      roomUrl: room.url,
      token,
      pipeline: {
        stt: "openrouter",
        orchestration: "mastra",
        llm: "openrouter",
        tts: "sarvam",
        transport: "daily-webrtc",
        pipekat: false,
        mode: "conversational-rest",
      },
      businessId,
      language: resolvedLanguage,
      targetLatencyMs: 1500,
    });
  } catch (error) {
    console.error("Voice session error:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Failed to create voice session",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { sessionId } = (await request.json()) as { sessionId?: string };
    if (!sessionId) {
      return NextResponse.json({ error: "sessionId is required" }, { status: 400 });
    }

    if (isPipekatServiceConfigured()) {
      await stopPipekatSession(sessionId);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Voice session stop error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to stop session" },
      { status: 500 },
    );
  }
}

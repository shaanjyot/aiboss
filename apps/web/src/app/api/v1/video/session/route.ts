import { NextRequest, NextResponse } from "next/server";
import { getWelcomeMessage, resolveVoiceLanguage } from "@aiboss/shared";
import {
  TavusServiceError,
  createTavusConversation,
  endTavusConversation,
  isTavusConfigured,
} from "@/lib/voice/tavus";
import { requireUserWithBusiness } from "@/lib/auth/require-user";

export async function POST(request: NextRequest) {
  try {
    const { businessId, businessName, language } = (await request.json()) as {
      businessId?: string;
      businessName?: string;
      language?: string;
    };

    if (!businessId) {
      return NextResponse.json({ error: "businessId is required" }, { status: 400 });
    }

    const auth = await requireUserWithBusiness(request, businessId);
    if ("error" in auth) {
      return auth.error;
    }

    if (!isTavusConfigured()) {
      return NextResponse.json(
        {
          error: "Video AI not configured",
          message: "Set TAVUS_API_KEY and TAVUS_PERSONA_ID (echo persona) to enable the video assistant.",
        },
        { status: 503 },
      );
    }

    const activeLanguage = resolveVoiceLanguage(language ?? "auto", null);
    const greeting = getWelcomeMessage(activeLanguage);
    const context = [
      `You are AI BOSS, the business assistant for "${businessName ?? "this business"}".`,
      "Help record purchases, sales, and expenses, and answer questions about the books.",
      `The owner's preferred language is ${activeLanguage}; mirror the language they speak.`,
    ].join(" ");

    const conversation = await createTavusConversation({ greeting, context });

    return NextResponse.json({
      conversationId: conversation.conversationId,
      conversationUrl: conversation.conversationUrl,
      language: activeLanguage,
    });
  } catch (error) {
    if (error instanceof TavusServiceError) {
      return NextResponse.json(
        { error: error.message, details: error.details },
        { status: error.status >= 400 ? error.status : 502 },
      );
    }
    console.error("Video session error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to start video session" },
      { status: 500 },
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { conversationId } = (await request.json()) as { conversationId?: string };
    if (!conversationId) {
      return NextResponse.json({ error: "conversationId is required" }, { status: 400 });
    }
    await endTavusConversation(conversationId);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Video session stop error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to stop video session" },
      { status: 500 },
    );
  }
}

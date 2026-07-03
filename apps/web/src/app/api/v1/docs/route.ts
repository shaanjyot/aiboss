import { NextRequest, NextResponse } from "next/server";
import { getAiGateway } from "@/lib/ai/gateway";

export async function GET() {
  const spec = {
    openapi: "3.1.0",
    info: {
      title: "AI BOSS API",
      version: "1.0.0",
      description: "AI Business Operating System API",
    },
    servers: [{ url: "/api/v1" }],
    paths: {
      "/chat": {
        post: {
          summary: "Send chat message to AI BOSS",
          tags: ["AI"],
        },
      },
      "/transactions/parse": {
        post: {
          summary: "Parse natural language into structured transaction",
          tags: ["Transactions"],
        },
      },
      "/whatsapp/webhook": {
        get: { summary: "WhatsApp webhook verification", tags: ["WhatsApp"] },
        post: { summary: "WhatsApp incoming messages", tags: ["WhatsApp"] },
      },
      "/voice/session": {
        post: { summary: "Create Daily WebRTC voice session", tags: ["Voice"] },
      },
      "/ocr/process": {
        post: { summary: "Process document with OCR", tags: ["OCR"] },
      },
      "/businesses": {
        post: { summary: "Create business", tags: ["Business"] },
        get: { summary: "List businesses", tags: ["Business"] },
      },
      "/analytics/health": {
        get: { summary: "Business health score", tags: ["Analytics"] },
      },
    },
  };

  return NextResponse.json(spec);
}

export async function POST(request: NextRequest) {
  return GET();
}

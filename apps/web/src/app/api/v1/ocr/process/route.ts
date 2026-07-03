import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const businessId = formData.get("businessId") as string | null;

    if (!file || !businessId) {
      return NextResponse.json(
        { error: "file and businessId are required" },
        { status: 400 },
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const base64 = buffer.toString("base64");

    const visionKey = process.env.GOOGLE_VISION_API_KEY;
    if (!visionKey) {
      return NextResponse.json(
        { error: "OCR not configured", status: "queued" },
        { status: 202 },
      );
    }

    const response = await fetch(
      `https://vision.googleapis.com/v1/images:annotate?key=${visionKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requests: [{
            image: { content: base64 },
            features: [{ type: "DOCUMENT_TEXT_DETECTION" }],
          }],
        }),
      },
    );

    if (!response.ok) {
      throw new Error(`Google Vision error: ${response.status}`);
    }

    const result = await response.json() as {
      responses: Array<{
        fullTextAnnotation?: { text: string };
      }>;
    };

    const rawText = result.responses[0]?.fullTextAnnotation?.text ?? "";

    return NextResponse.json({
      status: "completed",
      businessId,
      rawText,
      provider: "google-vision",
      nextStep: "transaction-parse",
    });
  } catch (error) {
    console.error("OCR error:", error);
    return NextResponse.json({ error: "OCR processing failed" }, { status: 500 });
  }
}

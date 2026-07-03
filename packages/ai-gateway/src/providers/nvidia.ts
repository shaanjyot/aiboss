import type {
  EmbeddingRequest,
  EmbeddingResponse,
  ImageAnalysisRequest,
  ImageAnalysisResponse,
} from "@aiboss/shared";
import type { AiGatewayRequest, AiGatewayResponse } from "@aiboss/shared";
import type { AiProvider } from "../gateway";

export class NvidiaProvider implements AiProvider {
  name = "nvidia";

  constructor(
    private apiKey: string,
    private baseUrl = "https://integrate.api.nvidia.com/v1",
    private embeddingModel = "nvidia/nv-embedqa-e5-v5",
    private visionModel = "meta/llama-3.2-90b-vision-instruct",
  ) {}

  async generateText(request: AiGatewayRequest): Promise<AiGatewayResponse> {
    const start = Date.now();
    const response = await fetch(`${this.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: request.model ?? this.visionModel,
        messages: request.messages,
        temperature: request.temperature ?? 0.3,
        max_tokens: request.maxTokens ?? 4096,
        response_format: request.responseFormat === "json"
          ? { type: "json_object" }
          : undefined,
      }),
    });

    if (!response.ok) {
      throw new Error(`NVIDIA error: ${response.status}`);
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
  }

  async generateEmbeddings(request: EmbeddingRequest): Promise<EmbeddingResponse> {
    const inputs = Array.isArray(request.input) ? request.input : [request.input];
    const model = request.model ?? this.embeddingModel;

    const response = await fetch(`${this.baseUrl}/embeddings`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ model, input: inputs }),
    });

    if (!response.ok) {
      throw new Error(`NVIDIA embeddings error: ${response.status}`);
    }

    const data = await response.json() as {
      data: Array<{ embedding: number[] }>;
      model: string;
    };

    return {
      embeddings: data.data.map((d) => d.embedding),
      model: data.model,
      dimensions: data.data[0]?.embedding.length ?? 0,
    };
  }

  async analyzeImage(request: ImageAnalysisRequest): Promise<ImageAnalysisResponse> {
    const prompt = request.prompt ?? "Extract all business document data from this image as JSON.";
    const result = await this.generateText({
      model: this.visionModel,
      messages: [
        {
          role: "user",
          content: `${prompt}\n\nImage URL: ${request.imageUrl}`,
        },
      ],
      responseFormat: "json",
    });

    let extractedData: Record<string, unknown> | undefined;
    try {
      extractedData = JSON.parse(result.text) as Record<string, unknown>;
    } catch {
      extractedData = { raw: result.text };
    }

    return {
      description: result.text,
      extractedData,
    };
  }
}

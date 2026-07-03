import type {
  AiGatewayRequest,
  AiGatewayResponse,
  EmbeddingRequest,
  EmbeddingResponse,
  ImageAnalysisRequest,
  ImageAnalysisResponse,
  TranscriptionRequest,
  TranscriptionResponse,
} from "@aiboss/shared";
import {
  isUsableNvidiaKey,
  isUsableOpenRouterKey,
  resolveTextModelForProvider,
} from "./config";
import { OPENROUTER_FALLBACK_MODELS } from "./models";

export interface AiProvider {
  name: string;
  generateText(request: AiGatewayRequest): Promise<AiGatewayResponse>;
  generateEmbeddings?(request: EmbeddingRequest): Promise<EmbeddingResponse>;
  transcribeAudio?(request: TranscriptionRequest): Promise<TranscriptionResponse>;
  generateSpeech?(text: string, language?: string): Promise<ArrayBuffer>;
  streamSpeech?(request: { text: string; language?: string }): Promise<Response>;
  analyzeImage?(request: ImageAnalysisRequest): Promise<ImageAnalysisResponse>;
}

export interface AiGatewayConfig {
  openRouterApiKey: string;
  openRouterBaseUrl?: string;
  nvidiaApiKey?: string;
  nvidiaBaseUrl?: string;
  defaultTextModel?: string;
  defaultEmbeddingModel?: string;
  defaultVisionModel?: string;
}

export class AiGateway {
  private providers: Map<string, AiProvider> = new Map();
  private config: AiGatewayConfig;

  constructor(config: AiGatewayConfig, providers: AiProvider[]) {
    this.config = config;
    for (const provider of providers) {
      this.providers.set(provider.name, provider);
    }
  }

  async generateText(
    request: AiGatewayRequest,
    providerName = "openrouter",
  ): Promise<AiGatewayResponse> {
    const provider = this.getProvider(providerName);
    return provider.generateText({
      ...request,
      model:
        resolveTextModelForProvider(
          request.model ?? this.config.defaultTextModel,
          providerName === "nvidia" ? "nvidia" : "openrouter",
        ) ?? this.config.defaultTextModel,
    });
  }

  async generateTextWithFallback(
    request: AiGatewayRequest,
  ): Promise<AiGatewayResponse> {
    const errors: string[] = [];
    const primaryModel = request.model ?? this.config.defaultTextModel;
    const fallbackModels = OPENROUTER_FALLBACK_MODELS.filter(
      (model) => model !== primaryModel,
    ).slice(0, 2);
    const candidateModels = [primaryModel, ...fallbackModels];

    if (isUsableOpenRouterKey(this.config.openRouterApiKey)) {
      for (const model of candidateModels) {
        try {
          return await this.generateText({ ...request, model }, "openrouter");
        } catch (error) {
          errors.push(
            `[openrouter:${model}] ${
              error instanceof Error ? error.message : String(error)
            }`,
          );
        }
      }
    }

    if (isUsableNvidiaKey(this.config.nvidiaApiKey)) {
      try {
        return await this.generateText(request, "nvidia");
      } catch (error) {
        errors.push(
          error instanceof Error ? error.message : String(error),
        );
      }
    }

    if (errors.length > 0) {
      throw new Error(`No LLM provider available: ${errors.join("; ")}`);
    }

    throw new Error(
      "No LLM provider configured. Set a valid OPENROUTER_API_KEY or NVIDIA_API_KEY in apps/web/.env.",
    );
  }

  async generateEmbeddings(
    request: EmbeddingRequest,
    providerName = "nvidia",
  ): Promise<EmbeddingResponse> {
    const provider = this.getProvider(providerName);
    if (!provider.generateEmbeddings) {
      throw new Error(`Provider ${providerName} does not support embeddings`);
    }
    return provider.generateEmbeddings({
      ...request,
      model: request.model ?? this.config.defaultEmbeddingModel,
    });
  }

  async transcribeAudio(
    request: TranscriptionRequest,
    providerName = "sarvam",
  ): Promise<TranscriptionResponse> {
    const provider = this.getProvider(providerName);
    if (!provider.transcribeAudio) {
      throw new Error(`Provider ${providerName} does not support transcription`);
    }
    return provider.transcribeAudio(request);
  }

  async streamSpeech(
    text: string,
    language?: string,
    providerName = "sarvam",
  ): Promise<Response> {
    const provider = this.getProvider(providerName);
    if (!provider.streamSpeech) {
      throw new Error(`Provider ${providerName} does not support streaming speech`);
    }
    return provider.streamSpeech({ text, language });
  }

  async analyzeImage(
    request: ImageAnalysisRequest,
    providerName = "nvidia",
  ): Promise<ImageAnalysisResponse> {
    const provider = this.getProvider(providerName);
    if (!provider.analyzeImage) {
      throw new Error(`Provider ${providerName} does not support image analysis`);
    }
    return provider.analyzeImage(request);
  }

  private getProvider(name: string): AiProvider {
    const provider = this.providers.get(name);
    if (!provider) {
      throw new Error(`AI provider not found: ${name}`);
    }
    return provider;
  }
}

export * from "./providers/openrouter";
export * from "./providers/nvidia";
export * from "./providers/sarvam";

import { isUsableOpenRouterKey } from "./config";
import { AiGateway, type AiProvider } from "./gateway";
import { NvidiaProvider } from "./providers/nvidia";
import { OpenRouterProvider } from "./providers/openrouter";
import { SarvamProvider } from "./providers/sarvam";

export { AiGateway, type AiProvider, type AiGatewayConfig } from "./gateway";
export { OpenRouterProvider } from "./providers/openrouter";
export { NvidiaProvider } from "./providers/nvidia";
export { SarvamProvider } from "./providers/sarvam";
export { normalizeSttMimeType, sttFileNameForMime } from "./audioMime";
export {
  isUsableNvidiaKey,
  isUsableOpenRouterKey,
  resolveTextModelForProvider,
} from "./config";
export {
  OPENROUTER_FREE_MODELS,
  resolveOpenRouterFallbackModel,
  resolveOpenRouterModel,
} from "./models";

export function createAiGateway(config: {
  openRouterApiKey: string;
  openRouterBaseUrl?: string;
  openRouterTranscriptionModel?: string;
  nvidiaApiKey?: string;
  sarvamApiKey?: string;
  sarvamSttModel?: string;
  sarvamTtsModel?: string;
  sarvamTtsSpeaker?: string;
}) {
  const providers: AiProvider[] = [];

  if (isUsableOpenRouterKey(config.openRouterApiKey)) {
    providers.push(
      new OpenRouterProvider(
        config.openRouterApiKey,
        config.openRouterBaseUrl ?? "https://openrouter.ai/api/v1",
        "anthropic/claude-sonnet-4",
        config.openRouterTranscriptionModel ??
          process.env.OPENROUTER_TRANSCRIPTION_MODEL ??
          "google/gemini-2.0-flash-exp:free",
      ),
    );
  }

  if (config.nvidiaApiKey) {
    providers.push(new NvidiaProvider(config.nvidiaApiKey));
  }

  if (config.sarvamApiKey) {
    providers.push(
      new SarvamProvider({
        apiKey: config.sarvamApiKey,
        sttModel: config.sarvamSttModel,
        ttsModel: config.sarvamTtsModel,
        ttsSpeaker: config.sarvamTtsSpeaker,
      }),
    );
  }

  return new AiGateway(
    {
      openRouterApiKey: config.openRouterApiKey,
      nvidiaApiKey: config.nvidiaApiKey,
      defaultTextModel: "anthropic/claude-sonnet-4",
      defaultEmbeddingModel: "nvidia/nv-embedqa-e5-v5",
    },
    providers,
  );
}

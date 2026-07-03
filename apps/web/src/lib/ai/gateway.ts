import { createAiGateway } from "@aiboss/ai-gateway";

let gateway: ReturnType<typeof createAiGateway> | null = null;

export function getAiGateway() {
  if (!gateway) {
    gateway = createAiGateway({
      openRouterApiKey: process.env.OPENROUTER_API_KEY!,
      openRouterBaseUrl: process.env.OPENROUTER_BASE_URL,
      openRouterTranscriptionModel: process.env.OPENROUTER_TRANSCRIPTION_MODEL,
      nvidiaApiKey: process.env.NVIDIA_API_KEY,
      sarvamApiKey: process.env.SARVAM_API_KEY,
      sarvamSttModel: process.env.SARVAM_STT_MODEL,
      sarvamTtsModel: process.env.SARVAM_TTS_MODEL,
      sarvamTtsSpeaker: process.env.SARVAM_TTS_SPEAKER,
    });
  }
  return gateway;
}

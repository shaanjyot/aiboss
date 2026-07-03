import "../init-telemetry";
import { Mastra } from "@mastra/core/mastra";
import { cfoAgent } from "./agents/cfo-agent";
import { transactionAgent } from "./agents/transaction-agent";
import { voiceAgent } from "./agents/voice-agent";

export const mastra = new Mastra({
  agents: {
    transactionAgent,
    cfoAgent,
    voiceAgent,
  },
});

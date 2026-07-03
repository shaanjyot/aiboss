import { Agent } from "@mastra/core/agent";
import { CFO_SYSTEM_PROMPT } from "../../prompts";
import { createOpenRouterModel } from "../model";

export const cfoAgent = new Agent({
  name: "ai-cfo",
  instructions: CFO_SYSTEM_PROMPT,
  model: createOpenRouterModel("reasoning"),
});

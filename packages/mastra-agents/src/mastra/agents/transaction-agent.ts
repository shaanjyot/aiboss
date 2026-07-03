import { Agent } from "@mastra/core/agent";
import { TRANSACTION_SYSTEM_PROMPT } from "../../prompts";
import { createOpenRouterModel } from "../model";

export const transactionAgent = new Agent({
  name: "transaction-understanding",
  instructions: TRANSACTION_SYSTEM_PROMPT,
  model: createOpenRouterModel("intent"),
});

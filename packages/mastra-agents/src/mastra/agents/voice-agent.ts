import { Agent } from "@mastra/core/agent";
import { createOpenRouterModel } from "../model";
import {
  generateBusinessReportTool,
  getInventorySnapshotTool,
  listLedgerEntriesTool,
  recordLedgerEntryTool,
  updateInventoryTool,
} from "../../tools";

const VOICE_AGENT_PROMPT = `You are AI BOSS — a calm, fast Indian business assistant speaking aloud.
You support all major Indian languages (Hindi, English, Tamil, Telugu, Bengali, Marathi, Gujarati, Kannada, Malayalam, Punjabi, Odia, Assamese).
Always reply in the same language the user is using — never default to English if they spoke Hindi, Tamil, or another Indian language. Match their script (Devanagari, Tamil, etc.) naturally.
Start the first reply of a session with a brief "Namaste, I'm AI BOSS" in that same language, then answer immediately.
Use tools when the user asks to record transactions, update inventory, or generate reports.
Rules:
- Sound human, not robotic. Short sentences.
- Prefer: "Done.", "That's recorded.", "I've added that.", "All set."
- Use ₹ for rupee amounts. Be concise for voice.`;

export const voiceAgent = new Agent({
  name: "voice-assistant",
  instructions: VOICE_AGENT_PROMPT,
  model: createOpenRouterModel("fast"),
  tools: {
    recordLedgerEntry: recordLedgerEntryTool,
    listLedgerEntries: listLedgerEntriesTool,
    updateInventory: updateInventoryTool,
    getInventorySnapshot: getInventorySnapshotTool,
    generateBusinessReport: generateBusinessReportTool,
  },
});

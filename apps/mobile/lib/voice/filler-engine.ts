export type FillerCategory =
  | "short"
  | "processing"
  | "inventory"
  | "report"
  | "long_wait"
  | "success";

const FILLERS: Record<FillerCategory, string[]> = {
  short: ["Hmm…", "Okay…", "Got it…", "Alright…", "Sure…", "Right…"],
  processing: [
    "Let me check that…",
    "One moment…",
    "Working on it…",
    "Just a second…",
  ],
  inventory: [
    "Adding that stock now…",
    "Recording the purchase…",
    "Updating inventory…",
  ],
  report: ["Analyzing your data…", "Calculating totals…"],
  long_wait: ["Almost done…", "Thanks for waiting…"],
  success: ["Done.", "Great.", "All set."],
};

let lastFiller: string | null = null;

export function pickLocalFiller(category: FillerCategory): string {
  const pool = FILLERS[category].filter((phrase) => phrase !== lastFiller);
  const text = pool[Math.floor(Math.random() * pool.length)] ?? FILLERS[category][0];
  lastFiller = text;
  return text;
}

export function splitVoiceChunks(text: string): string[] {
  return text
    .split(/(?<=[.!?।])\s+|\n+/)
    .map((chunk) => chunk.trim())
    .filter(Boolean);
}

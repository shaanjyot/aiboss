export type FillerCategory =
  | "short"
  | "processing"
  | "inventory"
  | "report"
  | "long_wait"
  | "success"
  | "error"
  | "clarification";

const FILLERS: Record<FillerCategory, string[]> = {
  short: [
    "Hmm…",
    "Okay…",
    "Got it…",
    "Alright…",
    "Sure…",
    "Right…",
    "I see…",
    "Understood…",
    "Perfect…",
    "Sounds good…",
  ],
  processing: [
    "Let me check that…",
    "One moment…",
    "Looking that up…",
    "Just a second…",
    "Working on it…",
    "I'm processing that now…",
  ],
  inventory: [
    "I'm creating that inventory record…",
    "Adding that stock now…",
    "Updating inventory…",
    "Saving the transaction…",
    "Recording the purchase…",
  ],
  report: [
    "I'm generating that report…",
    "Analyzing your data…",
    "Reviewing transactions…",
    "Calculating totals…",
  ],
  long_wait: [
    "Thanks for waiting…",
    "Almost done…",
    "I'm finishing that up now…",
    "Just wrapping things up…",
  ],
  success: ["Done.", "Great.", "Perfect.", "All set.", "That's recorded."],
  error: [
    "Something went wrong.",
    "I couldn't complete that.",
    "Let's try again.",
  ],
  clarification: [
    "Could you repeat that?",
    "I didn't catch the quantity.",
    "Which supplier was that?",
  ],
};

export interface FillerEngineState {
  lastFiller: string | null;
  lastCategory: FillerCategory | null;
  lastTimestamp: number;
}

export function createFillerEngineState(): FillerEngineState {
  return { lastFiller: null, lastCategory: null, lastTimestamp: 0 };
}

export function pickFiller(
  category: FillerCategory,
  state: FillerEngineState,
): { text: string; state: FillerEngineState } {
  const pool = FILLERS[category];
  const candidates = pool.filter((phrase) => phrase !== state.lastFiller);
  const index = Math.floor(Math.random() * (candidates.length || pool.length));
  const text = candidates[index] ?? pool[0] ?? "Okay…";

  return {
    text,
    state: {
      lastFiller: text,
      lastCategory: category,
      lastTimestamp: Date.now(),
    },
  };
}

export function fillersForTransactionType(
  type: string,
  state: FillerEngineState,
): { fillers: string[]; state: FillerEngineState } {
  const fillers: string[] = [];
  let current = state;

  const short = pickFiller("short", current);
  fillers.push(short.text);
  current = short.state;

  const category: FillerCategory =
    type === "inventory" || type === "purchase"
      ? "inventory"
      : type === "sale" || type === "payment"
        ? "processing"
        : "processing";

  const processing = pickFiller(category, current);
  fillers.push(processing.text);
  current = processing.state;

  return { fillers, state: current };
}

export function splitVoiceChunks(text: string): string[] {
  return text
    .split(/(?<=[.!?।])\s+|\n+/)
    .map((chunk) => chunk.trim())
    .filter(Boolean);
}

export interface EvalTestCase {
  id: string;
  agentName: string;
  name: string;
  input: Record<string, unknown>;
  expectedOutput?: Record<string, unknown>;
  validators?: Array<(actual: unknown) => boolean>;
}

export interface EvalResult {
  testId: string;
  agentName: string;
  passed: boolean;
  score: number;
  actualOutput: unknown;
  latencyMs: number;
  tokensUsed?: number;
  hallucinationFlags: string[];
  error?: string;
}

export interface EvalRunSummary {
  runId: string;
  timestamp: string;
  total: number;
  passed: number;
  failed: number;
  avgScore: number;
  avgLatencyMs: number;
  totalTokens: number;
  estimatedCostUsd: number;
  results: EvalResult[];
}

export const TRANSACTION_EVAL_CASES: EvalTestCase[] = [
  {
    id: "tx-001",
    agentName: "transaction-understanding",
    name: "Cement purchase with transport",
    input: {
      text: "Purchased 500 bags of cement from Star Cement at ₹420 per bag. Transport cost ₹5000.",
      language: "en",
    },
    expectedOutput: {
      type: "purchase",
      data: {
        items: [{ quantity: 500, unit: "bag" }],
        transportCharges: 5000,
      },
    },
    validators: [
      (actual) => {
        const a = actual as { type?: string; confidence?: number };
        return a.type === "purchase" && (a.confidence ?? 0) >= 0.7;
      },
    ],
  },
  {
    id: "tx-002",
    agentName: "transaction-understanding",
    name: "Hindi sale entry",
    input: {
      text: "आज 50 बैग सीमेंट बेचे राजेश को ₹450 प्रति बैग",
      language: "hi",
    },
    expectedOutput: { type: "sale" },
    validators: [
      (actual) => (actual as { type?: string }).type === "sale",
    ],
  },
  {
    id: "tx-003",
    agentName: "transaction-understanding",
    name: "Low confidence escalation",
    input: {
      text: "paid something to someone yesterday",
      language: "en",
    },
    validators: [
      (actual) => (actual as { requiresConfirmation?: boolean }).requiresConfirmation === true,
    ],
  },
];

export function detectHallucinations(
  actual: Record<string, unknown>,
  input: Record<string, unknown>,
): string[] {
  const flags: string[] = [];
  const text = String(input.text ?? "");

  const data = actual.data as Record<string, unknown> | undefined;
  if (!data) return flags;

  if (data.vendorName && !text.toLowerCase().includes(String(data.vendorName).toLowerCase().slice(0, 4))) {
    flags.push("invented_vendor_name");
  }

  if (typeof data.totalAmount === "number" && data.totalAmount > 0) {
    const amountStr = String(data.totalAmount);
    if (!text.includes(amountStr.slice(0, 3))) {
      flags.push("unverified_amount");
    }
  }

  return flags;
}

export function computeScore(
  test: EvalTestCase,
  actual: unknown,
  hallucinationFlags: string[],
): number {
  let score = 0;

  if (test.validators?.length) {
    const passed = test.validators.filter((v) => v(actual)).length;
    score = passed / test.validators.length;
  } else if (test.expectedOutput) {
    const a = actual as Record<string, unknown>;
    const e = test.expectedOutput;
    score = a.type === e.type ? 1 : 0;
  }

  if (hallucinationFlags.length > 0) {
    score *= Math.max(0, 1 - hallucinationFlags.length * 0.25);
  }

  return Math.round(score * 100) / 100;
}

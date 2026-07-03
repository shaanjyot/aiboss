/** Must run before @mastra/core is imported (Next.js API routes, not Mastra dev server). */
(globalThis as typeof globalThis & { ___MASTRA_TELEMETRY___?: boolean }).___MASTRA_TELEMETRY___ =
  true;

export {};

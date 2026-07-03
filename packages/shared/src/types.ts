export interface TenantContext {
  tenantId: string;
  businessId: string;
  userId: string;
  role: string;
}

export interface AiGatewayRequest {
  model?: string;
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>;
  temperature?: number;
  maxTokens?: number;
  responseFormat?: "text" | "json";
}

export interface AiGatewayResponse {
  text: string;
  model: string;
  tokensUsed: number;
  latencyMs: number;
}

export interface EmbeddingRequest {
  input: string | string[];
  model?: string;
}

export interface EmbeddingResponse {
  embeddings: number[][];
  model: string;
  dimensions: number;
}

export interface TranscriptionRequest {
  audioUrl?: string;
  audioBase64?: string;
  mimeType?: string;
  language?: string;
}

export interface TranscriptionResponse {
  text: string;
  language: string;
  confidence?: number;
  /** Raw Sarvam BCP-47 code when auto-detected (e.g. hi-IN). */
  detectedLanguage?: string;
}

export interface ImageAnalysisRequest {
  imageUrl: string;
  prompt?: string;
}

export interface ImageAnalysisResponse {
  description: string;
  extractedData?: Record<string, unknown>;
}

export interface AgentExecutionContext {
  tenantId: string;
  businessId: string;
  userId?: string;
  language: string;
  channel: string;
  conversationId?: string;
}

export interface StructuredTransaction {
  type: "purchase" | "sale" | "expense" | "payment" | "inventory";
  confidence: number;
  data: Record<string, unknown>;
  requiresConfirmation: boolean;
  clarificationQuestions?: string[];
}

export interface BusinessInsight {
  type: string;
  title: string;
  description: string;
  impactAmount?: number;
  severity: "info" | "warning" | "critical";
  actionRequired?: boolean;
}

export interface SyncQueueItem {
  id: string;
  entityType: string;
  entityId: string;
  payload: Record<string, unknown>;
  status: "pending" | "syncing" | "synced" | "failed";
  retryCount: number;
  createdAt: string;
}

export interface McpConnectorConfig {
  type: string;
  credentials: Record<string, string>;
  syncEnabled: boolean;
  webhookUrl?: string;
}

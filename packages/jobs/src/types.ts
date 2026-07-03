export const QUEUE_NAMES = {
  OCR: "ocr-processing",
  VOICE: "voice-processing",
  ANALYTICS: "analytics",
  FORECASTING: "forecasting",
  SYNC: "offline-sync",
  WHATSAPP: "whatsapp-jobs",
  NOTIFICATIONS: "notifications",
  RAG: "rag-indexing",
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];

export interface OcrJobPayload {
  tenantId: string;
  businessId: string;
  fileId: string;
  fileUrl: string;
  mimeType: string;
}

export interface VoiceJobPayload {
  tenantId: string;
  businessId: string;
  conversationId: string;
  audioUrl: string;
  language: string;
}

export interface SyncJobPayload {
  tenantId: string;
  businessId: string;
  deviceId: string;
  items: Array<{
    entityType: string;
    entityId: string;
    payload: Record<string, unknown>;
  }>;
}

export interface WhatsAppJobPayload {
  tenantId: string;
  businessId: string;
  phone: string;
  templateName?: string;
  message: string;
  mediaUrl?: string;
}

export interface RagJobPayload {
  tenantId: string;
  businessId: string;
  documentId: string;
  fileUrl: string;
  documentType: string;
}

export interface JobPayloadMap {
  [QUEUE_NAMES.OCR]: OcrJobPayload;
  [QUEUE_NAMES.VOICE]: VoiceJobPayload;
  [QUEUE_NAMES.SYNC]: SyncJobPayload;
  [QUEUE_NAMES.WHATSAPP]: WhatsAppJobPayload;
  [QUEUE_NAMES.RAG]: RagJobPayload;
}

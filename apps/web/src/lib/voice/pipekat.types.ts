export interface PipekatSession {
  sessionId: string;
  roomUrl: string;
  token: string;
}

export interface PipekatStartRequest {
  businessId: string;
  language?: string;
  userId?: string;
  accessToken?: string;
}

export interface PipekatErrorPayload {
  success: false;
  message: string;
  details?: string;
}

export interface PipekatHealthResponse {
  status: string;
  activeSessions: number;
  configured: {
    daily: boolean;
    sarvam: boolean;
    openrouter: boolean;
    mastra: boolean;
  };
}

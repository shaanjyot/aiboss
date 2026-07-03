import { Queue } from "bullmq";
import IORedis from "ioredis";
import { QUEUE_NAMES } from "./types";

export * from "./types";

export function createRedisConnection(redisUrl: string) {
  return new IORedis(redisUrl, { maxRetriesPerRequest: null });
}

export function createQueues(connection: IORedis) {
  return {
    ocr: new Queue(QUEUE_NAMES.OCR, { connection }),
    voice: new Queue(QUEUE_NAMES.VOICE, { connection }),
    analytics: new Queue(QUEUE_NAMES.ANALYTICS, { connection }),
    forecasting: new Queue(QUEUE_NAMES.FORECASTING, { connection }),
    sync: new Queue(QUEUE_NAMES.SYNC, { connection }),
    whatsapp: new Queue(QUEUE_NAMES.WHATSAPP, { connection }),
    notifications: new Queue(QUEUE_NAMES.NOTIFICATIONS, { connection }),
    rag: new Queue(QUEUE_NAMES.RAG, { connection }),
  };
}

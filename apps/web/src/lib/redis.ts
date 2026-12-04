import { Queue } from "bullmq";
import IORedis from "ioredis";

const redisUrl = process.env.REDIS_URL ?? "redis://localhost:6379";

const globalForRedis = globalThis as unknown as {
  redisClient?: IORedis;
  exportQueue?: Queue;
};

export const redis =
  globalForRedis.redisClient ??
  new IORedis(redisUrl, {
    maxRetriesPerRequest: null,
  });

export const EXPORT_QUEUE_NAME = "export-jobs";

export const exportQueue =
  globalForRedis.exportQueue ??
  new Queue(EXPORT_QUEUE_NAME, {
    connection: redis,
  });

if (process.env.NODE_ENV !== "production") {
  globalForRedis.redisClient = redis;
  globalForRedis.exportQueue = exportQueue;
}

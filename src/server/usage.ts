import { prisma } from "./db.js";
import type { Provider } from "./ai.js";

export class AIQuotaError extends Error {
  readonly status = 429;
}

export type DailyAIQuotaLimits = {
  requests: number;
  tokens: number;
  outputTokensPerRequest: number;
  embeddingItems: number;
};

function positiveLimit(
  name: string,
  fallback: number,
  maximum: number,
  environment: Record<string, string | undefined>,
): number {
  const raw = environment[name];
  if (raw === undefined || raw.trim() === "") return fallback;
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < 1 || value > maximum) {
    throw new Error(`${name} must be an integer between 1 and ${maximum}`);
  }
  return value;
}

export function parseDailyAIQuotaLimits(
  environment: Record<string, string | undefined>,
): DailyAIQuotaLimits {
  return {
    requests: positiveLimit("AI_DAILY_REQUEST_LIMIT", 100, 1_000_000, environment),
    tokens: positiveLimit("AI_DAILY_TOKEN_LIMIT", 100_000, 100_000_000, environment),
    outputTokensPerRequest: positiveLimit("AI_MAX_OUTPUT_TOKENS", 2_048, 32_000, environment),
    embeddingItems: positiveLimit("AI_DAILY_EMBEDDING_ITEM_LIMIT", 5_000, 10_000_000, environment),
  };
}

export function getDailyAIQuotaLimits(): DailyAIQuotaLimits {
  return parseDailyAIQuotaLimits(process.env);
}

export function estimateTextTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

function utcDayStart(now = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export type UsageReservation = {
  id: string;
  userId: string;
  provider: Provider;
  model: string;
  task: string;
  inputTokens: number;
  reservedOutputTokens: number;
};

/** Reserve daily quota under a per-user transaction lock before contacting an AI provider. */
export async function reserveAIUsage(input: {
  userId: string;
  provider: Provider;
  model: string;
  task: string;
  inputTokens: number;
  maxOutputTokens?: number;
  embeddingItems?: number;
}): Promise<UsageReservation> {
  const limits = getDailyAIQuotaLimits();
  const inputTokens = Math.max(1, Math.ceil(input.inputTokens));
  const embeddingItems = Math.max(0, Math.floor(input.embeddingItems ?? 0));
  if (embeddingItems > limits.embeddingItems) {
    throw new AIQuotaError("Daily embedding item quota exceeded");
  }
  const outputLimit = Math.min(
    limits.outputTokensPerRequest,
    Math.max(1, Math.floor(input.maxOutputTokens ?? limits.outputTokensPerRequest)),
  );
  const dayStart = utcDayStart();

  return prisma.$transaction(async (tx) => {
    // pg_advisory_xact_lock returns void, which Postgres cannot cast to any
    // other type and Prisma's raw-query deserializer rejects on some driver
    // versions. Wrap it in a SELECT producing a normal boolean instead.
    await tx.$queryRaw`SELECT (SELECT pg_advisory_xact_lock(hashtext(${input.userId}))) IS NULL AS locked`;
    const usage = await tx.usageRecord.aggregate({
      where: { userId: input.userId, createdAt: { gte: dayStart } },
      _count: { _all: true },
      _sum: { inputTokens: true, outputTokens: true, embeddingItems: true },
    });
    const requestCount = usage._count._all;
    if (requestCount >= limits.requests) {
      throw new AIQuotaError("Daily AI request quota exceeded");
    }
    const tokensUsed =
      (usage._sum.inputTokens ?? 0) + (usage._sum.outputTokens ?? 0);
    const embeddingItemsUsed = usage._sum.embeddingItems ?? 0;
    if (embeddingItemsUsed + embeddingItems > limits.embeddingItems) {
      throw new AIQuotaError("Daily embedding item quota exceeded");
    }
    const availableOutput = limits.tokens - tokensUsed - inputTokens;
    if (availableOutput < 1) {
      throw new AIQuotaError("Daily AI token quota exceeded");
    }
    const reservedOutputTokens = Math.min(outputLimit, availableOutput);
    const reservation = await tx.usageRecord.create({
      data: {
        userId: input.userId,
        provider: input.provider,
        model: input.model,
        task: input.task.slice(0, 100),
        inputTokens,
        outputTokens: reservedOutputTokens,
        embeddingItems,
        status: "RUNNING",
      },
      select: { id: true },
    });
    return {
      id: reservation.id,
      userId: input.userId,
      provider: input.provider,
      model: input.model,
      task: input.task,
      inputTokens,
      reservedOutputTokens,
    };
  });
}

export async function finishAIUsage(
  reservation: UsageReservation,
  input: {
    provider: Provider;
    model: string;
    inputTokens: number;
    outputTokens: number;
    status: "SUCCEEDED" | "FAILED";
    latencyMs: number;
    error?: string;
  },
): Promise<void> {
  const inputTokens = Math.max(0, Math.floor(input.inputTokens));
  const outputTokens = Math.max(0, Math.floor(input.outputTokens));
  await prisma.$transaction([
    prisma.usageRecord.update({
      where: { id: reservation.id },
      data: {
        provider: input.provider,
        model: input.model,
        inputTokens,
        outputTokens,
        status: input.status,
        latencyMs: Math.max(0, Math.floor(input.latencyMs)),
      },
    }),
    prisma.providerHealth.create({
      data: {
        provider: input.provider,
        status: input.status === "SUCCEEDED" ? "healthy" : "unhealthy",
        latencyMs: Math.max(0, Math.floor(input.latencyMs)),
        error: input.error?.slice(0, 500) ?? null,
      },
    }),
  ]);
}

export async function readDailyUsage(userId: string) {
  const limits = getDailyAIQuotaLimits();
  const usage = await prisma.usageRecord.aggregate({
    where: { userId, createdAt: { gte: utcDayStart() } },
    _count: { _all: true },
    _sum: { inputTokens: true, outputTokens: true, embeddingItems: true },
  });
  return {
    requestsUsed: usage._count._all,
    tokensUsed: (usage._sum.inputTokens ?? 0) + (usage._sum.outputTokens ?? 0),
    limits: {
      requests: limits.requests,
      tokens: limits.tokens,
      embeddingItems: limits.embeddingItems,
    },
    embeddingItemsUsed: usage._sum.embeddingItems ?? 0,
  };
}

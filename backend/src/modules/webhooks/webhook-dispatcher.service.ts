import {
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { PrismaService } from '../../prisma/prisma.service';
import * as crypto from 'crypto';
import axios from 'axios';
import {
  CreateWebhookSubscriptionDto,
  DispatchWebhookDto,
  UpdateWebhookSubscriptionDto,
} from './dto/webhook.dto';

// Exponential backoff schedule intervals in milliseconds: 1m, 5m, 15m, 1h, 6h
export const RETRY_DELAYS_MS = [
  60 * 1000, // 1 min
  5 * 60 * 1000, // 5 min
  15 * 60 * 1000, // 15 min
  60 * 60 * 1000, // 1 hour
  6 * 60 * 60 * 1000, // 6 hours
];

// Dedicated BullMQ queue exponential backoff intervals: 10s, 30s, 2m, 10m
export const EXPONENTIAL_BACKOFF_DELAYS_MS = [
  10 * 1000, // 10s
  30 * 1000, // 30s
  2 * 60 * 1000, // 2m
  10 * 60 * 1000, // 10m
];

// Maximum consecutive failures before automatically disabling endpoint
export const CONSECUTIVE_FAILURE_THRESHOLD = 50;

export interface WebhookDeliveryResult {
  success: boolean;
  statusCode?: number;
  latencyMs: number;
  responseBody?: string;
  error?: string;
}

export interface WebhookSubscriptionRecord {
  id: string;
  userId?: string | null;
  url: string;
  secret: string;
  description?: string | null;
  events: string[];
  status?: string;
  isActive?: boolean;
  consecutiveFailures: number;
  createdAt?: Date;
  updatedAt?: Date;
  deliveries?: WebhookDeliveryLogRecord[];
  _count?: { deliveries: number };
}

export interface WebhookDeliveryLogRecord {
  id: string;
  subscriptionId: string;
  event: string;
  payload: Record<string, unknown>;
  status?: string;
  statusCode?: number | null;
  latencyMs?: number | null;
  responseBody?: string | null;
  error?: string | null;
  attemptCount?: number;
  maxAttempts?: number;
  isDeadLetter?: boolean;
  dlqReason?: string | null;
  nextRetryAt?: Date | null;
  deliveredAt?: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
  subscription?: WebhookSubscriptionRecord;
}

interface WebhookPrismaAdapter {
  webhookSubscription: {
    create(args: {
      data: {
        userId?: string;
        url: string;
        secret: string;
        description?: string;
        events: string[];
        isActive: boolean;
        consecutiveFailures: number;
      };
    }): Promise<WebhookSubscriptionRecord>;
    findMany(args: {
      where: Record<string, unknown>;
      orderBy?: { createdAt: 'desc' };
      include?: { _count: { select: { deliveries: boolean } } };
    }): Promise<WebhookSubscriptionRecord[]>;
    findUnique(args: {
      where: { id: string };
      include?: {
        deliveries: { take: number; orderBy: { createdAt: 'desc' } };
      };
      select?: { consecutiveFailures: boolean };
    }): Promise<WebhookSubscriptionRecord | null>;
    update(args: {
      where: { id: string };
      data: Partial<{
        url: string;
        secret: string;
        description: string;
        events: string[];
        status: string;
        isActive: boolean;
        consecutiveFailures: number;
      }>;
    }): Promise<WebhookSubscriptionRecord>;
    delete(args: { where: { id: string } }): Promise<WebhookSubscriptionRecord>;
  };
  webhookDeliveryLog: {
    create(args: {
      data: {
        subscriptionId: string;
        event: string;
        payload: Record<string, unknown>;
        status: string;
        attemptCount: number;
        maxAttempts: number;
      };
    }): Promise<WebhookDeliveryLogRecord>;
    update(args: {
      where: { id: string };
      data: Partial<{
        status: string;
        statusCode: number | null;
        latencyMs: number;
        responseBody: string;
        error: string | null;
        attemptCount: number;
        deliveredAt: Date;
        nextRetryAt: Date;
        isDeadLetter: boolean;
        dlqReason: string | null;
      }>;
    }): Promise<WebhookDeliveryLogRecord>;
    findUnique(args: {
      where: { id: string };
      include?: { subscription: boolean };
    }): Promise<
      | (WebhookDeliveryLogRecord & { subscription: WebhookSubscriptionRecord })
      | null
    >;
    findMany(args: {
      where: Record<string, unknown>;
      take?: number;
      orderBy: { createdAt: 'desc' } | { updatedAt: 'desc' };
      include: { subscription: boolean };
    }): Promise<WebhookDeliveryLogRecord[]>;
  };
  webhookDelivery?: {
    create(args: {
      data: {
        id: string;
        subscriptionId: string;
        event: string;
        payload: Record<string, unknown>;
        attempt: number;
      };
    }): Promise<unknown>;
    upsert(args: {
      where: { id: string };
      create: {
        id: string;
        subscriptionId: string;
        event: string;
        payload: Record<string, unknown>;
        statusCode: number | null;
        responseBody: string | null;
        durationMs: number;
        attempt: number;
      };
      update: {
        statusCode: number | null;
        responseBody: string | null;
        durationMs: number;
        attempt: number;
      };
    }): Promise<unknown>;
  };
}

@Injectable()
export class WebhookDispatcherService {
  private readonly logger = new Logger(WebhookDispatcherService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Optional()
    @InjectQueue('webhook-delivery')
    private readonly webhookQueue?: Queue,
  ) {}

  private isWebhookPrismaAdapter(
    client: unknown,
  ): client is WebhookPrismaAdapter {
    if (typeof client !== 'object' || client === null) {
      return false;
    }
    const candidate = client as Record<string, unknown>;
    const sub = candidate.webhookSubscription;
    const log = candidate.webhookDeliveryLog;
    return (
      typeof sub === 'object' &&
      sub !== null &&
      typeof (sub as Record<string, unknown>).create === 'function' &&
      typeof (sub as Record<string, unknown>).findMany === 'function' &&
      typeof (sub as Record<string, unknown>).findUnique === 'function' &&
      typeof log === 'object' &&
      log !== null &&
      typeof (log as Record<string, unknown>).create === 'function' &&
      typeof (log as Record<string, unknown>).update === 'function'
    );
  }

  private get db(): WebhookPrismaAdapter {
    if (!this.isWebhookPrismaAdapter(this.prisma)) {
      throw new InternalServerErrorException(
        'PrismaService does not expose required webhook models',
      );
    }
    return this.prisma;
  }

  /**
   * Generates cryptographic HMAC-SHA256 signature for outgoing webhook payload
   */
  public generateHmacSignature(
    payload: string | Record<string, unknown>,
    secret: string,
  ): string {
    const rawPayload =
      typeof payload === 'string' ? payload : JSON.stringify(payload);
    return crypto
      .createHmac('sha256', secret)
      .update(rawPayload, 'utf8')
      .digest('hex');
  }

  /**
   * Calculates exponential backoff delay with jitter (attempts at 1m, 5m, 15m, 1h, 6h)
   */
  public calculateNextRetryDelay(
    attemptIndex: number,
    withJitter = true,
  ): number {
    const clampedIndex = Math.min(attemptIndex, RETRY_DELAYS_MS.length - 1);
    const baseDelay = RETRY_DELAYS_MS[clampedIndex];

    if (!withJitter) return baseDelay;

    // Add +/- 15% random jitter to avoid thundering herd
    const jitterFactor = 0.85 + Math.random() * 0.3;
    return Math.floor(baseDelay * jitterFactor);
  }

  /**
   * Calculates BullMQ queue exponential backoff delay (10s, 30s, 2m, 10m)
   */
  public calculateQueueBackoffDelay(
    attemptIndex: number,
    withJitter = false,
  ): number {
    const clampedIndex = Math.min(
      attemptIndex,
      EXPONENTIAL_BACKOFF_DELAYS_MS.length - 1,
    );
    const baseDelay = EXPONENTIAL_BACKOFF_DELAYS_MS[clampedIndex];

    if (!withJitter) return baseDelay;

    const jitterFactor = 0.85 + Math.random() * 0.3;
    return Math.floor(baseDelay * jitterFactor);
  }

  /**
   * Create new webhook subscription
   */
  public async createSubscription(
    userId: string | undefined,
    dto: CreateWebhookSubscriptionDto,
  ) {
    const secret =
      dto.secret || `whsec_${crypto.randomBytes(24).toString('hex')}`;
    return this.db.webhookSubscription.create({
      data: {
        userId,
        url: dto.url,
        secret,
        description: dto.description,
        events: dto.events,
        isActive: true,
        consecutiveFailures: 0,
      },
    });
  }

  /**
   * List all subscriptions for a user
   */
  public async listSubscriptions(userId?: string) {
    return this.db.webhookSubscription.findMany({
      where: userId ? { userId } : {},
      orderBy: { createdAt: 'desc' },
      include: {
        _count: {
          select: { deliveries: true },
        },
      },
    });
  }

  /**
   * Get single subscription
   */
  public async getSubscription(id: string) {
    const sub = await this.db.webhookSubscription.findUnique({
      where: { id },
      include: {
        deliveries: {
          take: 20,
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!sub)
      throw new NotFoundException(`Webhook subscription ${id} not found`);
    return sub;
  }

  /**
   * Update subscription
   */
  public async updateSubscription(
    id: string,
    dto: UpdateWebhookSubscriptionDto,
  ) {
    await this.getSubscription(id);
    return this.db.webhookSubscription.update({
      where: { id },
      data: {
        url: dto.url,
        secret: dto.secret,
        description: dto.description,
        events: dto.events,
        status: dto.status,
      },
    });
  }

  /**
   * Delete subscription
   */
  public async deleteSubscription(id: string) {
    await this.getSubscription(id);
    return this.db.webhookSubscription.delete({ where: { id } });
  }

  /**
   * Dispatches an event to all matching active webhook subscriptions
   */
  public async dispatchEvent(dto: DispatchWebhookDto, userId?: string) {
    const subscriptions = await this.db.webhookSubscription.findMany({
      where: {
        status: 'ACTIVE',
        isActive: { not: false },
        ...(userId ? { userId } : {}),
      },
    });

    const matchingSubs = subscriptions.filter(
      (sub: WebhookSubscriptionRecord) =>
        sub.events.includes('*') || sub.events.includes(dto.event),
    );

    const deliveryPromises = matchingSubs.map(
      async (sub: WebhookSubscriptionRecord) => {
        // Create initial delivery record
        const delivery = await this.db.webhookDeliveryLog.create({
          data: {
            subscriptionId: sub.id,
            event: dto.event,
            payload: dto.payload,
            status: 'PENDING',
            attemptCount: 0,
            maxAttempts: 5,
          },
        });

        if (this.db.webhookDelivery) {
          try {
            await this.db.webhookDelivery.create({
              data: {
                id: delivery.id,
                subscriptionId: sub.id,
                event: dto.event,
                payload: dto.payload,
                attempt: 1,
              },
            });
          } catch {
            // non-blocking
          }
        }

        if (this.webhookQueue) {
          await this.webhookQueue.add(
            'deliver',
            {
              deliveryId: delivery.id,
              subscriptionId: sub.id,
              targetUrl: sub.url,
              secret: sub.secret,
              event: dto.event,
              payload: dto.payload,
              attempt: 0,
            },
            {
              attempts: 5,
              backoff: {
                type: 'exponential',
                delay: 10_000,
              },
              removeOnComplete: 1000,
              removeOnFail: 5000,
            },
          );

          return {
            deliveryId: delivery.id,
            subscriptionId: sub.id,
            queued: true,
            event: dto.event,
          };
        }

        return this.executeDelivery(
          sub.id,
          delivery.id,
          sub.url,
          sub.secret,
          dto.event,
          dto.payload,
          0,
        );
      },
    );

    const settled = await Promise.allSettled(deliveryPromises);
    return settled
      .filter((r): r is PromiseFulfilledResult<any> => r.status === 'fulfilled')
      .map((r) => r.value);
  }

  /**
   * Executes HTTP POST delivery with HMAC signature and handles retries / DLQ
   */
  public async executeDelivery(
    subscriptionId: string,
    deliveryId: string,
    url: string,
    secret: string,
    event: string,
    payload: Record<string, unknown>,
    attemptCount: number,
  ): Promise<WebhookDeliveryResult> {
    const currentAttempt = attemptCount + 1;
    const bodyString = JSON.stringify({
      id: deliveryId,
      event,
      timestamp: new Date().toISOString(),
      data: payload,
    });

    const signature = this.generateHmacSignature(bodyString, secret);

    const startTime = Date.now();
    let result: WebhookDeliveryResult;

    try {
      const response = await axios.post(url, bodyString, {
        headers: {
          'Content-Type': 'application/json',
          'X-CodePulse-Signature': `sha256=${signature}`,
          'X-CodePulse-Event': event,
          'X-CodePulse-Delivery': deliveryId,
          'User-Agent': 'CodePulse-Webhook-Dispatcher/1.0',
        },
        timeout: 10000,
      });

      const latencyMs = Date.now() - startTime;
      const isSuccess = response.status >= 200 && response.status < 300;

      result = {
        success: isSuccess,
        statusCode: response.status,
        latencyMs,
        responseBody:
          typeof response.data === 'string'
            ? response.data
            : JSON.stringify(response.data),
      };
    } catch (err: unknown) {
      const latencyMs = Date.now() - startTime;
      const errObj =
        typeof err === 'object' && err !== null
          ? (err as {
              response?: { status?: number; data?: unknown };
              message?: string;
            })
          : {};
      const statusCode = errObj.response?.status;
      const responseBody = errObj.response?.data
        ? typeof errObj.response.data === 'string'
          ? errObj.response.data
          : JSON.stringify(errObj.response.data)
        : undefined;

      result = {
        success: false,
        statusCode,
        latencyMs,
        responseBody,
        error: errObj.message || 'Network delivery failure',
      };
    }

    // Update log state in database
    if (result.success) {
      await this.db.webhookDeliveryLog.update({
        where: { id: deliveryId },
        data: {
          status: 'SUCCESS',
          statusCode: result.statusCode,
          latencyMs: result.latencyMs,
          responseBody: result.responseBody?.slice(0, 1000),
          attemptCount: currentAttempt,
          deliveredAt: new Date(),
          isDeadLetter: false,
        },
      });

      // Reset consecutive delivery failures on success
      try {
        await this.db.webhookSubscription.update({
          where: { id: subscriptionId },
          data: { consecutiveFailures: 0 },
        });
      } catch {
        // non-blocking
      }

      this.logger.log(
        `Webhook delivery ${deliveryId} succeeded [${result.statusCode}] in ${result.latencyMs}ms`,
      );
    } else {
      // Increment consecutive failures and auto-deactivate after 50 consecutive failures
      try {
        const sub = await this.db.webhookSubscription.findUnique({
          where: { id: subscriptionId },
          select: { consecutiveFailures: true },
        });
        const consecutiveFailures = (sub?.consecutiveFailures ?? 0) + 1;
        const shouldDeactivate =
          consecutiveFailures >= CONSECUTIVE_FAILURE_THRESHOLD;

        await this.db.webhookSubscription.update({
          where: { id: subscriptionId },
          data: {
            consecutiveFailures,
            ...(shouldDeactivate
              ? { isActive: false, status: 'DISABLED' }
              : {}),
          },
        });

        if (shouldDeactivate) {
          this.logger.warn(
            `[CIRCUIT BREAKER] Webhook subscription ${subscriptionId} automatically disabled after ${consecutiveFailures} consecutive delivery failures.`,
          );
        }
      } catch {
        // non-blocking
      }

      // Check if attempts exhausted -> send to Dead-Letter Queue (DLQ)
      const maxAttempts = 5;
      if (currentAttempt >= maxAttempts) {
        await this.db.webhookDeliveryLog.update({
          where: { id: deliveryId },
          data: {
            status: 'DEAD_LETTER',
            statusCode: result.statusCode,
            latencyMs: result.latencyMs,
            responseBody: result.responseBody?.slice(0, 1000),
            error: result.error,
            attemptCount: currentAttempt,
            isDeadLetter: true,
            dlqReason: `Exhausted ${maxAttempts} delivery attempts. Last error: ${result.error}`,
          },
        });
        this.logger.error(
          `Webhook delivery ${deliveryId} moved to DLQ after ${currentAttempt} attempts`,
        );
      } else {
        // Schedule next retry with exponential backoff & jitter
        const delayMs = this.calculateNextRetryDelay(currentAttempt - 1);
        const nextRetryAt = new Date(Date.now() + delayMs);

        await this.db.webhookDeliveryLog.update({
          where: { id: deliveryId },
          data: {
            status: 'RETRYING',
            statusCode: result.statusCode,
            latencyMs: result.latencyMs,
            responseBody: result.responseBody?.slice(0, 1000),
            error: result.error,
            attemptCount: currentAttempt,
            nextRetryAt,
            isDeadLetter: false,
          },
        });
        this.logger.warn(
          `Webhook delivery ${deliveryId} failed. Retry #${currentAttempt} scheduled at ${nextRetryAt.toISOString()}`,
        );
      }
    }

    // Also record into WebhookDelivery model if present
    if (this.db.webhookDelivery) {
      try {
        await this.db.webhookDelivery.upsert({
          where: { id: deliveryId },
          create: {
            id: deliveryId,
            subscriptionId,
            event,
            payload,
            statusCode: result.statusCode ?? null,
            responseBody: result.responseBody?.slice(0, 1000) ?? null,
            durationMs: result.latencyMs,
            attempt: currentAttempt,
          },
          update: {
            statusCode: result.statusCode ?? null,
            responseBody: result.responseBody?.slice(0, 1000) ?? null,
            durationMs: result.latencyMs,
            attempt: currentAttempt,
          },
        });
      } catch {
        // non-blocking
      }
    }

    return result;
  }

  /**
   * Dispatches a test webhook event to verify endpoint connectivity
   */
  public async testEndpoint(id: string) {
    const sub = await this.getSubscription(id);
    const testEvent = 'ping';
    const testPayload = {
      message: 'CodePulse webhook test ping',
      subscriptionId: id,
      timestamp: new Date().toISOString(),
    };

    return this.executeDelivery(
      sub.id,
      `test-${Date.now()}`,
      sub.url,
      sub.secret,
      testEvent,
      testPayload,
      0,
    );
  }

  /**
   * One-click redelivery of a failed or DLQ webhook delivery
   */
  public async redeliverWebhook(deliveryId: string) {
    const delivery = await this.db.webhookDeliveryLog.findUnique({
      where: { id: deliveryId },
      include: { subscription: true },
    });

    if (!delivery)
      throw new NotFoundException(`Delivery record ${deliveryId} not found`);

    // Reset DLQ status and attempt count for manual replay
    await this.db.webhookDeliveryLog.update({
      where: { id: deliveryId },
      data: {
        status: 'PENDING',
        isDeadLetter: false,
        dlqReason: null,
        error: null,
      },
    });

    return this.executeDelivery(
      delivery.subscriptionId,
      delivery.id,
      delivery.subscription.url,
      delivery.subscription.secret,
      delivery.event,
      delivery.payload,
      0, // restart attempt count
    );
  }

  /**
   * Move failed delivery explicitly to Dead Letter Queue
   */
  public async moveToDeadLetterQueue(deliveryId: string, errorReason: string) {
    if (!this.db.webhookDeliveryLog) return;
    try {
      await this.db.webhookDeliveryLog.update({
        where: { id: deliveryId },
        data: {
          status: 'DEAD_LETTER',
          isDeadLetter: true,
          dlqReason: errorReason,
          error: errorReason,
        },
      });
    } catch {
      // non-blocking
    }
  }

  /**
   * Get Dead-Letter Queue (DLQ) entries
   */
  public async getDeadLetterQueue(userId?: string) {
    return this.db.webhookDeliveryLog.findMany({
      where: {
        isDeadLetter: true,
        ...(userId ? { subscription: { userId } } : {}),
      },
      orderBy: { updatedAt: 'desc' },
      include: {
        subscription: true,
      },
    });
  }

  /**
   * Get delivery logs for a subscription or overall dashboard
   */
  public async getDeliveryLogs(subscriptionId?: string, limit = 50) {
    return this.db.webhookDeliveryLog.findMany({
      where: subscriptionId ? { subscriptionId } : {},
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        subscription: true,
      },
    });
  }
}

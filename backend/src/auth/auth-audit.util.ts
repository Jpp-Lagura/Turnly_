import { createHash } from 'node:crypto';
import type { PrismaService } from '../prisma/prisma.service.js';

export type AuthAuditRole =
  | 'Student'
  | 'Instructor'
  | 'Admin'
  | 'Unauthenticated';

export type AuthAuditAction =
  | 'PASSWORD_RESET_REQUESTED'
  | 'PASSWORD_RESET_COMPLETED'
  | 'PASSWORD_RESET_FAILED';

export interface RecordAuthAuditParams {
  actorId?: number | string | null;
  actorName: string;
  actorEmail?: string | null;
  actorRole: AuthAuditRole;
  action: AuthAuditAction;
  targetId: string;
  status: 'SUCCESS' | 'FAILURE';
  ipAddress?: string | null;
  newValues?: Record<string, unknown> | null;
  transactionType?: string;
  transactionDescription?: string;
  activityAction?: string;
}

let serverAuditQueue: Promise<void> = Promise.resolve();

export function createServerCorrelationId(): string {
  const stamp = Date.now().toString(36).toUpperCase().slice(-5);
  const rand = Math.floor(Math.random() * 9000 + 1000);
  return `TXN-${stamp}${rand}`;
}

export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  const entries = keys
    .filter((k) => obj[k] !== undefined)
    .map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`);
  return `{${entries.join(',')}}`;
}

export function canonicalizeAuditRecord(
  record: Record<string, unknown>,
): string {
  return stableStringify({
    id: record.id ?? null,
    event_id: record.event_id ?? null,
    actor_id: record.actor_id ?? null,
    actor_username: record.actor_username ?? null,
    actor_role: record.actor_role ?? null,
    event_category: record.event_category ?? null,
    action: record.action ?? null,
    target_type: record.target_type ?? null,
    target_id: record.target_id ?? null,
    old_values: record.old_values ?? null,
    new_values: record.new_values ?? null,
    status: record.status ?? null,
    ip_address: record.ip_address ?? null,
    correlation_id: record.correlation_id ?? null,
    timestamp: record.timestamp ?? null,
    previous_hash: record.previous_hash ?? null,
  });
}

export function computeServerAuditHash(
  record: Record<string, unknown>,
): string {
  return createHash('sha256')
    .update(canonicalizeAuditRecord(record), 'utf8')
    .digest('hex');
}

function nextPrefixedId(
  values: string[],
  prefix: string,
  pad = 4,
): string {
  const existing = new Set(values);
  const pattern = new RegExp(`^${prefix}(\\d+)$`);
  let max = 0;
  for (const val of values) {
    const match = val.trim().match(pattern);
    if (!match) continue;
    const num = Number(match[1]);
    if (Number.isSafeInteger(num) && num > max) max = num;
  }
  let next = max + 1;
  const fmt = (n: number) => `${prefix}${String(n).padStart(pad, '0')}`;
  while (existing.has(fmt(next))) next += 1;
  return fmt(next);
}

/**
 * Persists an authoritative server-side AuditLog (plus optional ActivityTransaction
 * and ActivityLog) with SHA-256 hash chaining compatible with `/admin/auditlogs`.
 * Works even for unauthenticated flows such as Forgot Password recovery.
 */
export async function recordAuthAuditEvent(
  prisma: PrismaService,
  params: RecordAuthAuditParams,
): Promise<boolean> {
  let recorded = false;

  const writeTask = async () => {
    const auditDelegate = (prisma as unknown as { auditLog?: PrismaService['auditLog'] }).auditLog;
    if (!auditDelegate?.findMany || !auditDelegate?.create) {
      return;
    }

    try {
      const now = new Date();
      const timestampIso = now.toISOString();
      const correlationId = createServerCorrelationId();
      const cleanIp =
        typeof params.ipAddress === 'string' && params.ipAddress.trim()
          ? params.ipAddress.trim()
          : null;

      const existing = await auditDelegate.findMany({
        select: {
          id: true,
          event_id: true,
          timestamp: true,
          integrity_hash: true,
        },
      });

      const ordered = [...existing].sort((a, b) => {
        const diff =
          new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime();
        if (diff !== 0) return diff;
        return String(a.id).localeCompare(String(b.id));
      });

      const id = nextPrefixedId(
        ordered.map((r) => String(r.id ?? '')),
        'AUD-',
        4,
      );
      const eventId = nextPrefixedId(
        ordered.map((r) => String(r.event_id ?? '')),
        'EVT-',
        4,
      );
      const latest = ordered[ordered.length - 1];
      const previousHash = latest
        ? latest.integrity_hash || 'UNHASHED_PREVIOUS'
        : 'GENESIS';

      const actorIdStr =
        params.actorId != null && String(params.actorId).trim() !== ''
          ? String(params.actorId)
          : null;
      const actorName = params.actorName.trim() || 'Unknown visitor';
      const targetId = params.targetId.trim() || 'unknown';
      const newValues =
        params.newValues && Object.keys(params.newValues).length > 0
          ? params.newValues
          : null;

      const canonicalBase: Record<string, unknown> = {
        id,
        event_id: eventId,
        actor_id: actorIdStr,
        actor_username: actorName,
        actor_role: params.actorRole,
        event_category: 'AUTHENTICATION',
        action: params.action,
        target_type: 'USER',
        target_id: targetId,
        old_values: null,
        new_values: newValues,
        status: params.status,
        ip_address: cleanIp,
        correlation_id: correlationId,
        timestamp: timestampIso,
        previous_hash: previousHash,
      };

      const integrityHash = computeServerAuditHash(canonicalBase);

      await auditDelegate.create({
        data: {
          id,
          event_id: eventId,
          actor_id: actorIdStr ?? undefined,
          actor_username: actorName,
          actor_role: params.actorRole,
          event_category: 'AUTHENTICATION',
          action: params.action,
          target_type: 'USER',
          target_id: targetId,
          new_values: (newValues ?? undefined) as never,
          status: params.status,
          ip_address: cleanIp ?? undefined,
          correlation_id: correlationId,
          timestamp: new Date(timestampIso),
          previous_hash: previousHash,
          integrity_hash: integrityHash,
        },
      });
      recorded = true;

      const txDelegate = (
        prisma as unknown as {
          activityTransaction?: PrismaService['activityTransaction'];
        }
      ).activityTransaction;
      if (params.transactionType && txDelegate?.create) {
        const txId = `ACT-${String(now.getTime()).slice(-6)}${Math.floor(Math.random() * 90 + 10)}`;
        const txStatus = params.status === 'FAILURE' ? 'Failed' : 'Success';
        const desc =
          params.transactionDescription || params.transactionType;
        await txDelegate
          .create({
            data: {
              id: txId,
              time: new Date(timestampIso),
              type: params.transactionType,
              actor: actorName,
              actorRole:
                params.actorRole === 'Unauthenticated'
                  ? 'Guest'
                  : params.actorRole,
              actorEmail: params.actorEmail?.trim() || '',
              userId: actorIdStr ?? undefined,
              description: desc,
              activityCount: 1,
              status: txStatus,
              route: '/auth',
              location: 'Authentication Portal',
              ip: cleanIp ?? undefined,
              timeline: [
                {
                  id: 'ev-1',
                  time: timestampIso,
                  title: params.transactionType,
                  detail: desc,
                  actor: actorName,
                  status: txStatus,
                },
              ] as never,
            },
          })
          .catch(() => null);
      }

      const actDelegate = (
        prisma as unknown as { activityLog?: PrismaService['activityLog'] }
      ).activityLog;
      if (params.activityAction && actDelegate?.create) {
        const actId = `LOG-${String(now.getTime()).slice(-6)}${Math.floor(Math.random() * 90 + 10)}`;
        await actDelegate
          .create({
            data: {
              id: actId,
              user_id: actorIdStr ?? undefined,
              username: actorName,
              user_role: params.actorRole,
              activity_type: 'AUTH',
              module: 'Authentication',
              action: params.activityAction,
              description:
                params.transactionDescription ||
                `${params.action} for ${targetId}`,
              reference_id: correlationId,
              timestamp: new Date(timestampIso),
              archived: false,
            },
          })
          .catch(() => null);
      }
    } catch {
      recorded = false;
    }
  };

  const next = serverAuditQueue.then(writeTask, writeTask);
  serverAuditQueue = next.then(
    () => undefined,
    () => undefined,
  );
  await next;
  return recorded;
}

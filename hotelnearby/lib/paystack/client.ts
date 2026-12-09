import 'server-only';
import { serverEnv } from '@/lib/env.server';

const API_BASE = 'https://api.paystack.co';

export type PaystackEnvelope<T> = { status: boolean; message: string; data: T };

export async function paystackRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const secret = serverEnv.PAYSTACK_SECRET_KEY;
  if (!secret) throw new Error('Paystack is not configured.');
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    cache: 'no-store',
    headers: {
      Authorization: `Bearer ${secret}`,
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
    signal: init.signal ?? AbortSignal.timeout(15000),
  });
  const body = await response.json().catch(() => null) as PaystackEnvelope<T> | null;
  if (!response.ok || !body?.status) {
    throw new Error(typeof body?.message === 'string' ? body.message : `Paystack request failed (${response.status}).`);
  }
  return body.data;
}

export type PaystackTransaction = {
  id: number;
  status: string;
  reference: string;
  amount: number;
  currency: string;
  paid_at?: string | null;
  paidAt?: string | null;
  createdAt?: string | null;
  customer?: { customer_code?: string; email?: string };
  authorization?: { authorization_code?: string; reusable?: boolean };
  plan?: { plan_code?: string; amount?: number; interval?: string } | string | number | null;
  metadata?: Record<string, unknown> | string | null;
  domain?: 'test' | 'live' | string;
  subscription?: {
    subscription_code?: string;
    next_payment_date?: string;
    email_token?: string;
  } | null;
};

export async function verifyTransaction(reference: string): Promise<PaystackTransaction> {
  return paystackRequest<PaystackTransaction>(`/transaction/verify/${encodeURIComponent(reference)}`);
}

export function metadataObject(value: unknown): Record<string, unknown> {
  if (value && typeof value === 'object' && !Array.isArray(value)) return value as Record<string, unknown>;
  if (typeof value === 'string') {
    try {
      const parsed: unknown = JSON.parse(value);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed as Record<string, unknown>;
    } catch { /* invalid metadata is treated as empty */ }
  }
  return {};
}

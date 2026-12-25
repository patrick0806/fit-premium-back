import { createHmac, timingSafeEqual } from 'node:crypto';
import {
  InvalidNotification,
  PaymentGateway,
  type ChargeResult,
  type CheckoutInput,
  type PaymentNotification,
  type SavedMethodCharge,
} from './paymentGateway';

export const MOCK_SIGNATURE_HEADER = 'x-mock-signature';
export const MOCK_CARD = 'mock_card';
/** A stored method whose renewals are refused, to try the new attempts. */
export const MOCK_CARD_REFUSING = 'mock_card_refused';
export const MOCK_CHECKOUT_TTL_MS = 30 * 60 * 1000;

export type MockOutcome = 'APPROVE' | 'APPROVE_THEN_REFUSE' | 'REFUSE';

/**
 * Simulated provider, for development and tests only. It keeps charges in
 * memory, as a restart of the API would not happen to a real provider.
 */
export class MockPaymentGateway extends PaymentGateway {
  private readonly charges = new Map<string, ChargeResult & { expiresAt?: number }>();

  constructor(
    private readonly secret: string,
    private readonly appUrl: string,
  ) {
    super();
  }

  createCheckout({ chargeId }: CheckoutInput): Promise<{ url: string }> {
    if (!this.charges.has(chargeId)) {
      this.charges.set(chargeId, {
        status: 'PROCESSING',
        expiresAt: Date.now() + MOCK_CHECKOUT_TTL_MS,
      });
    }
    const url = new URL('/pagamento-simulado', this.appUrl);
    url.searchParams.set('cobranca', chargeId);
    return Promise.resolve({ url: url.toString() });
  }

  chargeSavedMethod({ chargeId, paymentMethodRef }: SavedMethodCharge) {
    const result: ChargeResult = this.charges.get(chargeId) ?? {
      status: paymentMethodRef === MOCK_CARD_REFUSING ? 'REFUSED' : 'APPROVED',
    };
    this.charges.set(chargeId, result);
    return Promise.resolve({ status: result.status });
  }

  findCharge(chargeId: string): Promise<ChargeResult | null> {
    const found = this.charges.get(chargeId);
    if (!found) {
      return Promise.resolve(null);
    }
    const expired =
      found.status === 'PROCESSING' && (found.expiresAt ?? Infinity) <= Date.now();
    return Promise.resolve({
      status: expired ? 'REFUSED' : found.status,
      paymentMethodRef: found.paymentMethodRef,
    });
  }

  readNotification(
    rawBody: Buffer,
    headers: Record<string, string | string[] | undefined>,
  ): PaymentNotification {
    const given = Buffer.from(String(headers[MOCK_SIGNATURE_HEADER] ?? ''));
    const expected = Buffer.from(this.sign(rawBody));
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
      throw new InvalidNotification('Invalid signature');
    }
    return JSON.parse(rawBody.toString()) as PaymentNotification;
  }

  /** What the simulated provider page does: decides and builds the webhook. */
  decide(chargeId: string, outcome: MockOutcome) {
    const notification: PaymentNotification = {
      chargeId,
      status: outcome === 'REFUSE' ? 'REFUSED' : 'APPROVED',
      paymentMethodRef:
        outcome === 'REFUSE'
          ? undefined
          : outcome === 'APPROVE'
            ? MOCK_CARD
            : MOCK_CARD_REFUSING,
    };
    this.charges.set(chargeId, notification);
    const rawBody = Buffer.from(JSON.stringify(notification));
    return { rawBody, headers: { [MOCK_SIGNATURE_HEADER]: this.sign(rawBody) } };
  }

  private sign(rawBody: Buffer): string {
    return createHmac('sha256', `mock-payments:${this.secret}`)
      .update(rawBody)
      .digest('hex');
  }
}

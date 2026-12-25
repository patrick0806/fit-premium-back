/**
 * The only door to the payment provider. Replacing the provider means writing
 * another implementation of this class; the subscription rules do not change.
 * The id of the charge is the reference and the idempotency key at the provider.
 */
export type ChargeStatus = 'APPROVED' | 'REFUSED' | 'PROCESSING';

export interface ChargeResult {
  status: ChargeStatus;
  /** Reference of the stored payment method, never card data. */
  paymentMethodRef?: string;
}

export interface PaymentNotification extends ChargeResult {
  chargeId: string;
  status: 'APPROVED' | 'REFUSED';
}

export interface CheckoutInput {
  chargeId: string;
  amountCents: number;
  /** Where the browser comes back to. Coming back confirms nothing. */
  returnUrl: string;
}

export interface SavedMethodCharge {
  chargeId: string;
  amountCents: number;
  paymentMethodRef: string;
}

export class InvalidNotification extends Error {}

export abstract class PaymentGateway {
  /** Page of the provider where the person pays. Safe to repeat. */
  abstract createCheckout(input: CheckoutInput): Promise<{ url: string }>;

  /** Recurring charge, without the person. Safe to repeat. */
  abstract chargeSavedMethod(input: SavedMethodCharge): Promise<ChargeResult>;

  /** What the provider knows of a charge; null when it never received it. */
  abstract findCharge(chargeId: string): Promise<ChargeResult | null>;

  /**
   * Authenticates the webhook over the raw body. Throws `InvalidNotification`;
   * null for a notification that changes nothing.
   */
  abstract readNotification(
    rawBody: Buffer,
    headers: Record<string, string | string[] | undefined>,
  ): PaymentNotification | null;
}

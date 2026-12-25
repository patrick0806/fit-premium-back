import { ServiceUnavailableException } from '@nestjs/common';
import {
  InvalidNotification,
  PaymentGateway,
  type ChargeResult,
} from './paymentGateway';

/** Environment without a provider: nothing can be paid or confirmed. */
export class NoPaymentGateway extends PaymentGateway {
  createCheckout(): Promise<{ url: string }> {
    return Promise.reject(this.unavailable());
  }

  chargeSavedMethod(): Promise<ChargeResult> {
    return Promise.reject(this.unavailable());
  }

  findCharge(): Promise<ChargeResult | null> {
    return Promise.reject(this.unavailable());
  }

  readNotification(): never {
    throw new InvalidNotification('There is no payment provider');
  }

  private unavailable() {
    return new ServiceUnavailableException('Online payment is not available');
  }
}

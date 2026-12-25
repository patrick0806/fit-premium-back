import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MockPaymentGateway } from './mockPaymentGateway';
import { NoPaymentGateway } from './noPaymentGateway';
import { PaymentGateway } from './paymentGateway';

/** Chooses the implementation by `PAYMENT_PROVIDER`. A new provider enters here. */
@Module({
  providers: [
    {
      provide: PaymentGateway,
      inject: [ConfigService],
      useFactory: (config: ConfigService): PaymentGateway =>
        config.get<string>('PAYMENT_PROVIDER') === 'mock'
          ? new MockPaymentGateway(
              config.getOrThrow<string>('JWT_SECRET'),
              config.getOrThrow<string>('APP_URL'),
            )
          : new NoPaymentGateway(),
    },
  ],
  exports: [PaymentGateway],
})
export class PaymentsModule {}

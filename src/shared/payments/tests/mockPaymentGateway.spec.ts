import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  MOCK_CARD,
  MOCK_CARD_REFUSING,
  MOCK_CHECKOUT_TTL_MS,
  MockPaymentGateway,
} from '../mockPaymentGateway';
import { NoPaymentGateway } from '../noPaymentGateway';
import { InvalidNotification } from '../paymentGateway';

const input = { chargeId: 'c1', amountCents: 3000, returnUrl: 'http://app.test/assinatura' };
const build = () => new MockPaymentGateway('secret', 'http://app.test');

describe('MockPaymentGateway', () => {
  afterEach(() => vi.useRealTimers());

  it('sends the person to the simulated page and keeps the charge processing', async () => {
    const gateway = build();

    await expect(gateway.createCheckout(input)).resolves.toEqual({
      url: 'http://app.test/pagamento-simulado?cobranca=c1',
    });
    await expect(gateway.findCharge('c1')).resolves.toMatchObject({ status: 'PROCESSING' });
    await expect(gateway.findCharge('other')).resolves.toBeNull();
  });

  it('refuses an abandoned checkout after its time', async () => {
    vi.useFakeTimers();
    const gateway = build();
    await gateway.createCheckout(input);

    vi.advanceTimersByTime(MOCK_CHECKOUT_TTL_MS);

    await expect(gateway.findCharge('c1')).resolves.toMatchObject({ status: 'REFUSED' });
  });

  it('charges the stored method, once per charge', async () => {
    const gateway = build();
    const charge = (chargeId: string, paymentMethodRef: string) =>
      gateway.chargeSavedMethod({ chargeId, amountCents: 3000, paymentMethodRef });

    await expect(charge('a', MOCK_CARD)).resolves.toEqual({ status: 'APPROVED' });
    await expect(charge('b', MOCK_CARD_REFUSING)).resolves.toEqual({ status: 'REFUSED' });
    await expect(charge('a', MOCK_CARD_REFUSING)).resolves.toEqual({ status: 'APPROVED' });
  });

  it.each([
    ['APPROVE', 'APPROVED', MOCK_CARD],
    ['APPROVE_THEN_REFUSE', 'APPROVED', MOCK_CARD_REFUSING],
    ['REFUSE', 'REFUSED', undefined],
  ] as const)('signs the notification of %s', (outcome, status, paymentMethodRef) => {
    const gateway = build();
    const { rawBody, headers } = gateway.decide('c1', outcome);

    expect(gateway.readNotification(rawBody, headers)).toEqual({
      chargeId: 'c1',
      status,
      paymentMethodRef,
    });
  });

  it('refuses a changed body, a missing or a foreign signature', () => {
    const gateway = build();
    const { rawBody, headers } = gateway.decide('c1', 'REFUSE');
    const forged = Buffer.from(rawBody.toString().replace('REFUSED', 'APPROVED'));
    const foreign = new MockPaymentGateway('other', 'http://app.test').decide('c1', 'APPROVE');

    for (const attempt of [
      () => gateway.readNotification(forged, headers),
      () => gateway.readNotification(rawBody, {}),
      () => gateway.readNotification(foreign.rawBody, foreign.headers),
    ]) {
      expect(attempt).toThrow(InvalidNotification);
    }
  });
});

describe('NoPaymentGateway', () => {
  it('pays and confirms nothing', async () => {
    const gateway = new NoPaymentGateway();

    await expect(gateway.createCheckout()).rejects.toThrow('not available');
    await expect(gateway.chargeSavedMethod()).rejects.toThrow('not available');
    await expect(gateway.findCharge()).rejects.toThrow('not available');
    expect(() => gateway.readNotification()).toThrow(InvalidNotification);
  });
});

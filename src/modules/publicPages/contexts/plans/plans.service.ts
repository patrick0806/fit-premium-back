import { Injectable } from '@nestjs/common';
import { Plan } from '@config/database/schema';
import { PlansRepository } from '@shared/repository';
import type { PublicPlansDto } from './plans.schema';

/** Offered by the catalog, in the order shown. Business is negotiated. */
const PUBLIC_PLANS = [Plan.FREE, Plan.BASIC, Plan.STANDARD] as const;

@Injectable()
export class PublicPlansService {
  constructor(private readonly plansRepository: PlansRepository) {}

  /** The catalog belongs to the platform: no organization is read. */
  async execute(): Promise<PublicPlansDto> {
    const catalog = await this.plansRepository.catalog();
    return {
      plans: PUBLIC_PLANS.map((plan) => ({
        plan,
        studentLimit: catalog[plan].studentLimit,
        priceCents: catalog[plan].priceCents,
      })),
    };
  }
}

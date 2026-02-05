import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Cron, CronExpression } from '@nestjs/schedule';
import Decimal from 'decimal.js';
import { getDaysInYear } from 'date-fns';
import { Wallet } from '../wallet/entities/wallet.entity';
import { Ledger } from '../wallet/entities/ledger.entity';
import { Sequelize } from 'sequelize-typescript';

@Injectable()
export class InterestService {
  private readonly logger = new Logger(InterestService.name);
  private readonly ANNUAL_RATE_PERCENTAGE = 27.5;

  constructor(
    @InjectModel(Wallet)
    private readonly walletModel: typeof Wallet,
    @InjectModel(Ledger)
    private readonly ledgerModel: typeof Ledger,
    private readonly sequelize: Sequelize,
  ) {}

  /**
   * Calculate and credit daily interest for all active wallets.
   * Interest = Balance * (Rate / 100) / DaysInYear
   */
  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async calculateAndCreditDailyInterest(): Promise<{
    processed: number;
    totalInterest: string;
  }> {
    this.logger.log('Starting daily interest calculation...');

    const transaction = await this.sequelize.transaction();
    let processedCount = 0;
    let totalInterestAccrued = new Decimal(0);

    try {
      const wallets = await this.walletModel.findAll({
        where: { status: 'active' },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });

      const today = new Date();
      const daysInCurrentYear = getDaysInYear(today);

      const annualRate = new Decimal(this.ANNUAL_RATE_PERCENTAGE).div(100);
      const dailyRate = annualRate.div(daysInCurrentYear);

      for (const wallet of wallets) {
        const currentBalance = new Decimal(wallet.balance);

        if (currentBalance.lessThanOrEqualTo(0)) {
          continue;
        }

        const interestAmount = currentBalance.times(dailyRate);
        const interestToCredit = interestAmount.toDecimalPlaces(
          2,
          Decimal.ROUND_HALF_UP,
        );

        if (interestToCredit.isZero()) {
          continue;
        }

        const newBalance = currentBalance.plus(interestToCredit);

        await wallet.update(
          { balance: newBalance.toFixed(2) },
          { transaction },
        );

        await this.ledgerModel.create(
          {
            walletId: wallet.id,
            transactionId: null,
            type: 'credit',
            amount: interestToCredit.toFixed(2),
            balanceBefore: currentBalance.toFixed(2),
            balanceAfter: newBalance.toFixed(2),
            description: `Daily Interest (${this.ANNUAL_RATE_PERCENTAGE}% p.a.)`,
          },
          { transaction },
        );

        totalInterestAccrued = totalInterestAccrued.plus(interestToCredit);
        processedCount++;
      }

      await transaction.commit();

      this.logger.log(
        `Interest calculation completed. Processed: ${processedCount}, Total Interest: ${totalInterestAccrued.toFixed(2)}`,
      );

      return {
        processed: processedCount,
        totalInterest: totalInterestAccrued.toFixed(2),
      };
    } catch (error) {
      await transaction.rollback();
      this.logger.error('Failed to calculate interest', error);
      throw error;
    }
  }
}

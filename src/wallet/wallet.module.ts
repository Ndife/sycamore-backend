import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { WalletService } from './wallet.service';
import { WalletController } from './wallet.controller';
import { Wallet } from './entities/wallet.entity';
import { TransactionLog } from './entities/transaction-log.entity';
import { Ledger } from './entities/ledger.entity';
import { IdempotencyInterceptor } from '../core/interceptors/idempotency.interceptor';

@Module({
  imports: [SequelizeModule.forFeature([Wallet, TransactionLog, Ledger])],
  controllers: [WalletController],
  providers: [WalletService, IdempotencyInterceptor],
  exports: [WalletService],
})
export class WalletModule {}

import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { InterestService } from './interest.service';
import { Wallet } from '../wallet/entities/wallet.entity';
import { Ledger } from '../wallet/entities/ledger.entity';

@Module({
  imports: [SequelizeModule.forFeature([Wallet, Ledger])],
  providers: [InterestService],
  exports: [InterestService],
})
export class InterestModule {}

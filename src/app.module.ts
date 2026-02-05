import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { DatabaseModule } from './core/database.module';
import { WalletModule } from './wallet/wallet.module';
import { InterestModule } from './interest/interest.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    ScheduleModule.forRoot(),
    DatabaseModule,
    WalletModule,
    InterestModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule {}

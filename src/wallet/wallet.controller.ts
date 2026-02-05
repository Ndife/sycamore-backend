import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  Headers,
  BadRequestException,
  UseInterceptors,
} from '@nestjs/common';
import { WalletService } from './wallet.service';
import { TransferDto } from './dto/transfer.dto';
import { CreateWalletDto } from './dto/create-wallet.dto';
import { IdempotencyInterceptor } from '../core/interceptors/idempotency.interceptor';

@Controller('wallet')
export class WalletController {
  constructor(private readonly walletService: WalletService) {}

  /**
   * Create a new wallet
   * POST /wallet
   */
  @Post()
  async createWallet(@Body() createWalletDto: CreateWalletDto) {
    const wallet = await this.walletService.createWallet(createWalletDto);
    return {
      success: true,
      data: wallet,
    };
  }

  /**
   * Get wallet details
   * GET /wallet/:id
   */
  @Get(':id')
  async getWallet(@Param('id') id: string) {
    const wallet = await this.walletService.getWallet(id);
    return {
      success: true,
      data: wallet,
    };
  }

  /**
   * Get wallet balance
   * GET /wallet/:id/balance
   */
  @Get(':id/balance')
  async getBalance(@Param('id') id: string) {
    const balance = await this.walletService.getBalance(id);
    return {
      success: true,
      data: { balance },
    };
  }

  /**
   * Transfer funds between wallets
   * POST /wallet/transfer
   * Uses IdempotencyInterceptor efficiently with Redis
   */
  @Post('transfer')
  @UseInterceptors(IdempotencyInterceptor)
  async transfer(
    @Body() transferDto: TransferDto,
    @Headers('x-idempotency-key') idempotencyKey: string | undefined,
  ) {
    // Validate idempotency key is provided
    if (!idempotencyKey) {
      throw new BadRequestException(
        'x-idempotency-key header is required for transfer operations',
      );
    }

    const transaction = await this.walletService.transfer(
      transferDto,
      idempotencyKey,
    );

    return {
      success: true,
      data: transaction,
      message: 'Transfer completed successfully',
    };
  }

  /**
   * Get transaction history for a wallet
   * GET /wallet/:id/transactions
   */
  @Get(':id/transactions')
  async getTransactionHistory(@Param('id') id: string) {
    const transactions = await this.walletService.getTransactionHistory(id);
    return {
      success: true,
      data: transactions,
    };
  }

  /**
   * Get ledger entries for a wallet
   * GET /wallet/:id/ledger
   */
  @Get(':id/ledger')
  async getLedgerEntries(@Param('id') id: string) {
    const entries = await this.walletService.getLedgerEntries(id);
    return {
      success: true,
      data: entries,
    };
  }
}

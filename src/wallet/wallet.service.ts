import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Op } from 'sequelize';
import Decimal from 'decimal.js';
import { Wallet } from './entities/wallet.entity';
import { TransactionLog } from './entities/transaction-log.entity';
import { Ledger } from './entities/ledger.entity';
import { TransferDto } from './dto/transfer.dto';
import { CreateWalletDto } from './dto/create-wallet.dto';

@Injectable()
export class WalletService {
  constructor(
    @InjectModel(Wallet)
    private walletModel: typeof Wallet,
    @InjectModel(TransactionLog)
    private transactionLogModel: typeof TransactionLog,
    @InjectModel(Ledger)
    private ledgerModel: typeof Ledger,
    private sequelize: Sequelize,
  ) {}

  /**
   * Create a new wallet for a user
   */
  async createWallet(createWalletDto: CreateWalletDto): Promise<Wallet> {
    const { userId, initialBalance = '0' } = createWalletDto;

    // Check if wallet already exists for this user
    const existingWallet = await this.walletModel.findOne({
      where: { userId },
    });

    if (existingWallet) {
      throw new ConflictException(`Wallet already exists for user ${userId}`);
    }

    // Validate initial balance
    const balance = new Decimal(initialBalance);
    if (balance.isNegative()) {
      throw new BadRequestException('Initial balance cannot be negative');
    }

    const wallet = await this.walletModel.create({
      userId,
      balance: balance.toFixed(2),
      status: 'active',
    });

    return wallet;
  }

  /**
   * Get wallet by ID
   */
  async getWallet(walletId: string): Promise<Wallet> {
    const wallet = await this.walletModel.findByPk(walletId);

    if (!wallet) {
      throw new NotFoundException(`Wallet with ID ${walletId} not found`);
    }

    return wallet;
  }

  /**
   * Get wallet balance
   */
  async getBalance(walletId: string): Promise<string> {
    const wallet = await this.getWallet(walletId);
    return wallet.balance;
  }

  /**
   * Transfer funds between wallets with idempotency and race condition handling
   */
  async transfer(
    transferDto: TransferDto,
    idempotencyKey: string,
  ): Promise<TransactionLog> {
    const { sourceWalletId, destinationWalletId, amount, description } =
      transferDto;

    const transferAmount = new Decimal(amount);
    if (transferAmount.lessThanOrEqualTo(0)) {
      throw new BadRequestException('Transfer amount must be greater than 0');
    }

    if (sourceWalletId === destinationWalletId) {
      throw new BadRequestException('Cannot transfer to the same wallet');
    }

    const existingTransaction = await this.transactionLogModel.findOne({
      where: { idempotencyKey },
    });

    if (existingTransaction) {
      if (existingTransaction.status === 'completed') {
        return existingTransaction;
      }
      if (existingTransaction.status === 'pending') {
        throw new ConflictException('Transaction is already being processed');
      }
      if (existingTransaction.status === 'failed') {
        throw new BadRequestException(
          `Previous transaction failed: ${existingTransaction.errorMessage}`,
        );
      }
    }

    // Create transaction log with PENDING state before starting DB transaction
    // This ensures we have a record even if the connection drops during processing
    const transactionLog = await this.transactionLogModel.create({
      idempotencyKey,
      sourceWalletId,
      destinationWalletId,
      amount: transferAmount.toFixed(2),
      status: 'pending',
      description,
    });

    const transaction = await this.sequelize.transaction();

    try {
      // Lock rows to prevent race conditions during update
      const sourceWallet = await this.walletModel.findByPk(sourceWalletId, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });

      const destinationWallet = await this.walletModel.findByPk(
        destinationWalletId,
        {
          transaction,
          lock: transaction.LOCK.UPDATE,
        },
      );

      if (!sourceWallet) {
        throw new NotFoundException(
          `Source wallet ${sourceWalletId} not found`,
        );
      }

      if (!destinationWallet) {
        throw new NotFoundException(
          `Destination wallet ${destinationWalletId} not found`,
        );
      }

      if (sourceWallet.status !== 'active') {
        throw new BadRequestException('Source wallet is not active');
      }

      if (destinationWallet.status !== 'active') {
        throw new BadRequestException('Destination wallet is not active');
      }

      const sourceBalance = new Decimal(sourceWallet.balance);
      if (sourceBalance.lessThan(transferAmount)) {
        throw new BadRequestException('Insufficient balance');
      }

      const newSourceBalance = sourceBalance.minus(transferAmount);
      const destinationBalance = new Decimal(destinationWallet.balance);
      const newDestinationBalance = destinationBalance.plus(transferAmount);

      await sourceWallet.update(
        { balance: newSourceBalance.toFixed(2) },
        { transaction },
      );

      await destinationWallet.update(
        { balance: newDestinationBalance.toFixed(2) },
        { transaction },
      );

      // Create ledger entries (double-entry bookkeeping)
      // Debit entry for source wallet
      await this.ledgerModel.create(
        {
          walletId: sourceWalletId,
          transactionId: transactionLog.id,
          type: 'debit',
          amount: transferAmount.toFixed(2),
          balanceBefore: sourceBalance.toFixed(2),
          balanceAfter: newSourceBalance.toFixed(2),
          description: description || 'Transfer out',
        },
        { transaction },
      );

      // Credit entry for destination wallet
      await this.ledgerModel.create(
        {
          walletId: destinationWalletId,
          transactionId: transactionLog.id,
          type: 'credit',
          amount: transferAmount.toFixed(2),
          balanceBefore: destinationBalance.toFixed(2),
          balanceAfter: newDestinationBalance.toFixed(2),
          description: description || 'Transfer in',
        },
        { transaction },
      );

      // Update existing record inside the transaction
      await this.transactionLogModel.update(
        { status: 'completed' },
        {
          where: { id: transactionLog.id },
          transaction,
        },
      );

      await transaction.commit();

      await transactionLog.reload();
      return transactionLog;
    } catch (error) {
      // Rollback on any error
      await transaction.rollback();

      // Update transaction log status to failed
      // This happens OUTSIDE the rolled-back transaction, so it persists
      try {
        await this.transactionLogModel.update(
          {
            status: 'failed',
            errorMessage:
              error instanceof Error ? error.message : 'Unknown error',
          },
          {
            where: { id: transactionLog.id },
          },
        );
      } catch (updateError) {
        // Log but don't throw - the original error is more important
        console.error('Failed to update transaction log:', updateError);
      }

      // Re-throw the original error
      if (
        error instanceof NotFoundException ||
        error instanceof BadRequestException ||
        error instanceof ConflictException
      ) {
        throw error;
      }

      throw new InternalServerErrorException(
        'Transfer failed: ' +
          (error instanceof Error ? error.message : 'Unknown error'),
      );
    }
  }

  /**
   * Get transaction history for a wallet
   */
  async getTransactionHistory(walletId: string): Promise<TransactionLog[]> {
    await this.getWallet(walletId); // Validate wallet exists

    const transactions = await this.transactionLogModel.findAll({
      where: {
        [Op.or]: [
          { sourceWalletId: walletId },
          { destinationWalletId: walletId },
        ],
      },
      order: [['createdAt', 'DESC']],
    });

    return transactions;
  }

  /**
   * Get ledger entries for a wallet
   */
  async getLedgerEntries(walletId: string): Promise<Ledger[]> {
    await this.getWallet(walletId); // Validate wallet exists

    const entries = await this.ledgerModel.findAll({
      where: { walletId },
      order: [['createdAt', 'DESC']],
    });

    return entries;
  }
}

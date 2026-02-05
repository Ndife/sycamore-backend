import { Test, TestingModule } from '@nestjs/testing';
import { WalletService } from './wallet.service';
import { getModelToken } from '@nestjs/sequelize';
import { Wallet } from './entities/wallet.entity';
import { TransactionLog } from './entities/transaction-log.entity';
import { Ledger } from './entities/ledger.entity';
import { Sequelize } from 'sequelize-typescript';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';

// Type definitions for mocks
interface MockWallet {
  id: string;
  userId?: string;
  balance: string;
  status: string;
  update?: jest.Mock;
  reload?: jest.Mock;
}

interface MockTransactionLog {
  id: string;
  idempotencyKey: string;
  sourceWalletId: string;
  destinationWalletId: string;
  amount: string;
  status: string;
  description?: string;
  errorMessage?: string;
  reload?: jest.Mock;
}

interface MockTransaction {
  LOCK: { UPDATE: string };
  commit: jest.Mock;
  rollback: jest.Mock;
}

interface MockWalletModel {
  create: jest.Mock;
  findOne: jest.Mock;
  findByPk: jest.Mock;
}

interface MockTransactionLogModel {
  create: jest.Mock;
  findOne: jest.Mock;
  findAll: jest.Mock;
  update: jest.Mock;
}

interface MockLedgerModel {
  create: jest.Mock;
  findAll: jest.Mock;
}

interface MockSequelize {
  transaction: jest.Mock;
  getQueryInterface: jest.Mock;
}

describe('WalletService', () => {
  let service: WalletService;
  let mockWalletModel: MockWalletModel;
  let mockTransactionLogModel: MockTransactionLogModel;
  let mockLedgerModel: MockLedgerModel;
  let mockSequelize: MockSequelize;
  let mockTransaction: MockTransaction;

  beforeEach(async () => {
    // Create mock transaction object
    mockTransaction = {
      LOCK: { UPDATE: 'UPDATE' },
      commit: jest.fn().mockResolvedValue(undefined),
      rollback: jest.fn().mockResolvedValue(undefined),
    };

    // Mock models
    mockWalletModel = {
      create: jest.fn(),
      findOne: jest.fn(),
      findByPk: jest.fn(),
    };

    mockTransactionLogModel = {
      create: jest.fn(),
      findOne: jest.fn(),
      findAll: jest.fn(),
      update: jest.fn(),
    };

    mockLedgerModel = {
      create: jest.fn(),
      findAll: jest.fn(),
    };

    mockSequelize = {
      transaction: jest.fn().mockResolvedValue(mockTransaction),
      getQueryInterface: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WalletService,
        {
          provide: getModelToken(Wallet),
          useValue: mockWalletModel,
        },
        {
          provide: getModelToken(TransactionLog),
          useValue: mockTransactionLogModel,
        },
        {
          provide: getModelToken(Ledger),
          useValue: mockLedgerModel,
        },
        {
          provide: Sequelize,
          useValue: mockSequelize,
        },
      ],
    }).compile();

    service = module.get<WalletService>(WalletService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createWallet', () => {
    it('should create a wallet successfully with initial balance', async () => {
      const createWalletDto = {
        userId: 'user123',
        initialBalance: '1000.00',
      };

      const mockWallet: MockWallet = {
        id: 'wallet-uuid',
        userId: 'user123',
        balance: '1000.00',
        status: 'active',
      };

      mockWalletModel.findOne.mockResolvedValue(null);
      mockWalletModel.create.mockResolvedValue(mockWallet);

      const result = await service.createWallet(createWalletDto);

      expect(result).toEqual(mockWallet);
      expect(mockWalletModel.findOne).toHaveBeenCalledWith({
        where: { userId: 'user123' },
      });
      expect(mockWalletModel.create).toHaveBeenCalledWith({
        userId: 'user123',
        balance: '1000.00',
        status: 'active',
      });
    });

    it('should create a wallet with zero balance when no initial balance provided', async () => {
      const createWalletDto = {
        userId: 'user456',
      };

      const mockWallet: MockWallet = {
        id: 'wallet-uuid-2',
        userId: 'user456',
        balance: '0.00',
        status: 'active',
      };

      mockWalletModel.findOne.mockResolvedValue(null);
      mockWalletModel.create.mockResolvedValue(mockWallet);

      const result = await service.createWallet(createWalletDto);

      expect(result).toEqual(mockWallet);
      expect(mockWalletModel.create).toHaveBeenCalledWith({
        userId: 'user456',
        balance: '0.00',
        status: 'active',
      });
    });

    it('should throw ConflictException if wallet already exists', async () => {
      const createWalletDto = {
        userId: 'user123',
        initialBalance: '1000.00',
      };

      mockWalletModel.findOne.mockResolvedValue({ id: 'existing-wallet' });

      await expect(service.createWallet(createWalletDto)).rejects.toThrow(
        ConflictException,
      );
      await expect(service.createWallet(createWalletDto)).rejects.toThrow(
        'Wallet already exists for user user123',
      );
    });

    it('should throw BadRequestException for negative initial balance', async () => {
      const createWalletDto = {
        userId: 'user123',
        initialBalance: '-100.00',
      };

      mockWalletModel.findOne.mockResolvedValue(null);

      await expect(service.createWallet(createWalletDto)).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.createWallet(createWalletDto)).rejects.toThrow(
        'Initial balance cannot be negative',
      );
    });
  });

  describe('getWallet', () => {
    it('should return wallet by ID', async () => {
      const mockWallet: MockWallet = {
        id: 'wallet-uuid',
        balance: '1500.50',
        status: 'active',
      };

      mockWalletModel.findByPk.mockResolvedValue(mockWallet);

      const result = await service.getWallet('wallet-uuid');

      expect(result).toEqual(mockWallet);
      expect(mockWalletModel.findByPk).toHaveBeenCalledWith('wallet-uuid');
    });

    it('should throw NotFoundException if wallet does not exist', async () => {
      mockWalletModel.findByPk.mockResolvedValue(null);

      await expect(service.getWallet('non-existent')).rejects.toThrow(
        NotFoundException,
      );
      await expect(service.getWallet('non-existent')).rejects.toThrow(
        'Wallet with ID non-existent not found',
      );
    });
  });

  describe('getBalance', () => {
    it('should return wallet balance', async () => {
      const mockWallet: MockWallet = {
        id: 'wallet-uuid',
        balance: '1500.50',
        status: 'active',
      };

      mockWalletModel.findByPk.mockResolvedValue(mockWallet);

      const balance = await service.getBalance('wallet-uuid');

      expect(balance).toBe('1500.50');
    });

    it('should throw NotFoundException if wallet does not exist', async () => {
      mockWalletModel.findByPk.mockResolvedValue(null);

      await expect(service.getBalance('non-existent')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('transfer - validation', () => {
    it('should throw BadRequestException for zero amount', async () => {
      const transferDto = {
        sourceWalletId: 'source-uuid',
        destinationWalletId: 'dest-uuid',
        amount: '0',
      };

      await expect(
        service.transfer(transferDto, 'idempotency-key'),
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.transfer(transferDto, 'idempotency-key'),
      ).rejects.toThrow('Transfer amount must be greater than 0');
    });

    it('should throw BadRequestException for negative amount', async () => {
      const transferDto = {
        sourceWalletId: 'source-uuid',
        destinationWalletId: 'dest-uuid',
        amount: '-50.00',
      };

      await expect(
        service.transfer(transferDto, 'idempotency-key'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for self-transfer', async () => {
      const transferDto = {
        sourceWalletId: 'same-uuid',
        destinationWalletId: 'same-uuid',
        amount: '100.00',
      };

      await expect(
        service.transfer(transferDto, 'idempotency-key'),
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.transfer(transferDto, 'idempotency-key'),
      ).rejects.toThrow('Cannot transfer to the same wallet');
    });
  });

  describe('transfer - idempotency', () => {
    it('should return existing transaction if idempotency key already used (completed)', async () => {
      const transferDto = {
        sourceWalletId: 'source-uuid',
        destinationWalletId: 'dest-uuid',
        amount: '100.00',
      };

      const existingTransaction: MockTransactionLog = {
        id: 'transaction-uuid',
        status: 'completed',
        idempotencyKey: 'idempotency-key',
        sourceWalletId: 'source-uuid',
        destinationWalletId: 'dest-uuid',
        amount: '100.00',
      };

      mockTransactionLogModel.findOne.mockResolvedValue(existingTransaction);

      const result = await service.transfer(transferDto, 'idempotency-key');

      expect(result).toEqual(existingTransaction);
      expect(mockTransactionLogModel.create).not.toHaveBeenCalled();
    });

    it('should throw ConflictException if transaction is pending (race condition)', async () => {
      const transferDto = {
        sourceWalletId: 'source-uuid',
        destinationWalletId: 'dest-uuid',
        amount: '100.00',
      };

      const pendingTransaction: MockTransactionLog = {
        id: 'transaction-uuid',
        status: 'pending',
        idempotencyKey: 'idempotency-key',
        sourceWalletId: 'source-uuid',
        destinationWalletId: 'dest-uuid',
        amount: '100.00',
      };

      mockTransactionLogModel.findOne.mockResolvedValue(pendingTransaction);

      await expect(
        service.transfer(transferDto, 'idempotency-key'),
      ).rejects.toThrow(ConflictException);
      await expect(
        service.transfer(transferDto, 'idempotency-key'),
      ).rejects.toThrow('Transaction is already being processed');
    });

    it('should throw BadRequestException if previous transaction failed', async () => {
      const transferDto = {
        sourceWalletId: 'source-uuid',
        destinationWalletId: 'dest-uuid',
        amount: '100.00',
      };

      const failedTransaction: MockTransactionLog = {
        id: 'transaction-uuid',
        status: 'failed',
        idempotencyKey: 'idempotency-key',
        sourceWalletId: 'source-uuid',
        destinationWalletId: 'dest-uuid',
        amount: '100.00',
        errorMessage: 'Insufficient balance',
      };

      mockTransactionLogModel.findOne.mockResolvedValue(failedTransaction);

      await expect(
        service.transfer(transferDto, 'idempotency-key'),
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.transfer(transferDto, 'idempotency-key'),
      ).rejects.toThrow('Previous transaction failed: Insufficient balance');
    });
  });

  describe('transfer - successful flow', () => {
    it('should successfully transfer funds between wallets', async () => {
      const transferDto = {
        sourceWalletId: 'source-wallet-id',
        destinationWalletId: 'dest-wallet-id',
        amount: '100.00',
        description: 'Payment for services',
      };

      const sourceWallet: MockWallet = {
        id: 'source-wallet-id',
        balance: '500.00',
        status: 'active',
        update: jest.fn().mockResolvedValue(undefined),
      };

      const destinationWallet: MockWallet = {
        id: 'dest-wallet-id',
        balance: '200.00',
        status: 'active',
        update: jest.fn().mockResolvedValue(undefined),
      };

      const transactionLog: MockTransactionLog = {
        id: 'transaction-log-id',
        idempotencyKey: 'unique-key-123',
        sourceWalletId: 'source-wallet-id',
        destinationWalletId: 'dest-wallet-id',
        amount: '100.00',
        status: 'pending',
        description: 'Payment for services',
        reload: jest.fn().mockImplementation(function (
          this: MockTransactionLog,
        ) {
          this.status = 'completed';
          return Promise.resolve(this);
        }),
      };

      mockTransactionLogModel.findOne.mockResolvedValue(null);
      mockTransactionLogModel.create.mockResolvedValue(transactionLog);
      mockWalletModel.findByPk
        .mockResolvedValueOnce(sourceWallet)
        .mockResolvedValueOnce(destinationWallet);
      mockLedgerModel.create.mockResolvedValue({});
      mockTransactionLogModel.update.mockResolvedValue([1]);

      const result = await service.transfer(transferDto, 'unique-key-123');

      // Verify transaction log was created with pending status
      expect(mockTransactionLogModel.create).toHaveBeenCalledWith({
        idempotencyKey: 'unique-key-123',
        sourceWalletId: 'source-wallet-id',
        destinationWalletId: 'dest-wallet-id',
        amount: '100.00',
        status: 'pending',
        description: 'Payment for services',
      });

      // Verify wallets were locked
      expect(mockWalletModel.findByPk).toHaveBeenCalledWith(
        'source-wallet-id',
        {
          transaction: mockTransaction,
          lock: mockTransaction.LOCK.UPDATE,
        },
      );
      expect(mockWalletModel.findByPk).toHaveBeenCalledWith('dest-wallet-id', {
        transaction: mockTransaction,
        lock: mockTransaction.LOCK.UPDATE,
      });

      // Verify balances were updated
      expect(sourceWallet.update).toHaveBeenCalledWith(
        { balance: '400.00' },
        { transaction: mockTransaction },
      );
      expect(destinationWallet.update).toHaveBeenCalledWith(
        { balance: '300.00' },
        { transaction: mockTransaction },
      );

      // Verify ledger entries were created (double-entry bookkeeping)
      expect(mockLedgerModel.create).toHaveBeenCalledTimes(2);
      expect(mockLedgerModel.create).toHaveBeenCalledWith(
        {
          walletId: 'source-wallet-id',
          transactionId: 'transaction-log-id',
          type: 'debit',
          amount: '100.00',
          balanceBefore: '500.00',
          balanceAfter: '400.00',
          description: 'Payment for services',
        },
        { transaction: mockTransaction },
      );
      expect(mockLedgerModel.create).toHaveBeenCalledWith(
        {
          walletId: 'dest-wallet-id',
          transactionId: 'transaction-log-id',
          type: 'credit',
          amount: '100.00',
          balanceBefore: '200.00',
          balanceAfter: '300.00',
          description: 'Payment for services',
        },
        { transaction: mockTransaction },
      );

      // Verify transaction was marked as completed
      expect(mockTransactionLogModel.update).toHaveBeenCalledWith(
        { status: 'completed' },
        {
          where: { id: 'transaction-log-id' },
          transaction: mockTransaction,
        },
      );

      // Verify transaction was committed
      expect(mockTransaction.commit).toHaveBeenCalled();
      expect(mockTransaction.rollback).not.toHaveBeenCalled();

      // Verify the reload was called and result matches
      expect(transactionLog.reload).toHaveBeenCalled();
      expect(result.id).toBe('transaction-log-id');
      expect(result.status).toBe('completed');
    });

    it('should use default description when none provided', async () => {
      const transferDto = {
        sourceWalletId: 'source-wallet-id',
        destinationWalletId: 'dest-wallet-id',
        amount: '50.00',
      };

      const sourceWallet: MockWallet = {
        id: 'source-wallet-id',
        balance: '100.00',
        status: 'active',
        update: jest.fn().mockResolvedValue(undefined),
      };

      const destinationWallet: MockWallet = {
        id: 'dest-wallet-id',
        balance: '0.00',
        status: 'active',
        update: jest.fn().mockResolvedValue(undefined),
      };

      const transactionLog: MockTransactionLog = {
        id: 'transaction-log-id',
        idempotencyKey: 'unique-key-456',
        sourceWalletId: 'source-wallet-id',
        destinationWalletId: 'dest-wallet-id',
        amount: '50.00',
        status: 'pending',
        reload: jest.fn().mockResolvedValue({
          id: 'transaction-log-id',
          status: 'completed',
        }),
      };

      mockTransactionLogModel.findOne.mockResolvedValue(null);
      mockTransactionLogModel.create.mockResolvedValue(transactionLog);
      mockWalletModel.findByPk
        .mockResolvedValueOnce(sourceWallet)
        .mockResolvedValueOnce(destinationWallet);
      mockLedgerModel.create.mockResolvedValue({});
      mockTransactionLogModel.update.mockResolvedValue([1]);

      await service.transfer(transferDto, 'unique-key-456');

      // Verify default descriptions were used
      expect(mockLedgerModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          description: 'Transfer out',
        }),
        { transaction: mockTransaction },
      );
      expect(mockLedgerModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          description: 'Transfer in',
        }),
        { transaction: mockTransaction },
      );
    });
  });

  describe('transfer - error handling', () => {
    it('should throw NotFoundException if source wallet does not exist', async () => {
      const transferDto = {
        sourceWalletId: 'non-existent',
        destinationWalletId: 'dest-wallet-id',
        amount: '100.00',
      };

      const transactionLog: MockTransactionLog = {
        id: 'transaction-log-id',
        idempotencyKey: 'key-123',
        sourceWalletId: 'non-existent',
        destinationWalletId: 'dest-wallet-id',
        amount: '100.00',
        status: 'pending',
      };

      mockTransactionLogModel.findOne.mockResolvedValue(null);
      mockTransactionLogModel.create.mockResolvedValue(transactionLog);
      mockWalletModel.findByPk.mockResolvedValue(null);
      mockTransactionLogModel.update.mockResolvedValue([1]);

      await expect(service.transfer(transferDto, 'key-123')).rejects.toThrow(
        NotFoundException,
      );
      await expect(service.transfer(transferDto, 'key-123')).rejects.toThrow(
        'Source wallet non-existent not found',
      );

      expect(mockTransaction.rollback).toHaveBeenCalled();
      expect(mockTransaction.commit).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException if destination wallet does not exist', async () => {
      const transferDto = {
        sourceWalletId: 'source-wallet-id',
        destinationWalletId: 'non-existent',
        amount: '100.00',
      };

      const sourceWallet: MockWallet = {
        id: 'source-wallet-id',
        balance: '500.00',
        status: 'active',
      };

      const transactionLog: MockTransactionLog = {
        id: 'transaction-log-id',
        idempotencyKey: 'key-456',
        sourceWalletId: 'source-wallet-id',
        destinationWalletId: 'non-existent',
        amount: '100.00',
        status: 'pending',
      };

      mockTransactionLogModel.findOne.mockResolvedValue(null);
      mockTransactionLogModel.create.mockResolvedValue(transactionLog);
      mockWalletModel.findByPk
        .mockResolvedValueOnce(sourceWallet)
        .mockResolvedValueOnce(null);
      mockTransactionLogModel.update.mockResolvedValue([1]);

      await expect(service.transfer(transferDto, 'key-456')).rejects.toThrow(
        'Destination wallet non-existent not found',
      );

      expect(mockTransaction.rollback).toHaveBeenCalled();
    });

    it('should throw BadRequestException if source wallet is not active', async () => {
      const transferDto = {
        sourceWalletId: 'source-wallet-id',
        destinationWalletId: 'dest-wallet-id',
        amount: '100.00',
      };

      const sourceWallet: MockWallet = {
        id: 'source-wallet-id',
        balance: '500.00',
        status: 'inactive',
      };

      const destinationWallet: MockWallet = {
        id: 'dest-wallet-id',
        balance: '200.00',
        status: 'active',
      };

      const transactionLog: MockTransactionLog = {
        id: 'transaction-log-id',
        idempotencyKey: 'key-789',
        sourceWalletId: 'source-wallet-id',
        destinationWalletId: 'dest-wallet-id',
        amount: '100.00',
        status: 'pending',
      };

      mockTransactionLogModel.findOne.mockResolvedValue(null);
      mockTransactionLogModel.create.mockResolvedValue(transactionLog);
      mockWalletModel.findByPk
        .mockResolvedValueOnce(sourceWallet)
        .mockResolvedValueOnce(destinationWallet);
      mockTransactionLogModel.update.mockResolvedValue([1]);

      await expect(service.transfer(transferDto, 'key-789')).rejects.toThrow(
        'Source wallet is not active',
      );

      expect(mockTransaction.rollback).toHaveBeenCalled();
    });

    it('should throw BadRequestException if destination wallet is not active', async () => {
      const transferDto = {
        sourceWalletId: 'source-wallet-id',
        destinationWalletId: 'dest-wallet-id',
        amount: '100.00',
      };

      const sourceWallet: MockWallet = {
        id: 'source-wallet-id',
        balance: '500.00',
        status: 'active',
      };

      const destinationWallet: MockWallet = {
        id: 'dest-wallet-id',
        balance: '200.00',
        status: 'suspended',
      };

      const transactionLog: MockTransactionLog = {
        id: 'transaction-log-id',
        idempotencyKey: 'key-101',
        sourceWalletId: 'source-wallet-id',
        destinationWalletId: 'dest-wallet-id',
        amount: '100.00',
        status: 'pending',
      };

      mockTransactionLogModel.findOne.mockResolvedValue(null);
      mockTransactionLogModel.create.mockResolvedValue(transactionLog);
      mockWalletModel.findByPk
        .mockResolvedValueOnce(sourceWallet)
        .mockResolvedValueOnce(destinationWallet);
      mockTransactionLogModel.update.mockResolvedValue([1]);

      await expect(service.transfer(transferDto, 'key-101')).rejects.toThrow(
        'Destination wallet is not active',
      );

      expect(mockTransaction.rollback).toHaveBeenCalled();
    });

    it('should throw BadRequestException for insufficient balance', async () => {
      const transferDto = {
        sourceWalletId: 'source-wallet-id',
        destinationWalletId: 'dest-wallet-id',
        amount: '1000.00',
      };

      const sourceWallet: MockWallet = {
        id: 'source-wallet-id',
        balance: '100.00',
        status: 'active',
      };

      const destinationWallet: MockWallet = {
        id: 'dest-wallet-id',
        balance: '200.00',
        status: 'active',
      };

      const transactionLog: MockTransactionLog = {
        id: 'transaction-log-id',
        idempotencyKey: 'key-202',
        sourceWalletId: 'source-wallet-id',
        destinationWalletId: 'dest-wallet-id',
        amount: '1000.00',
        status: 'pending',
      };

      mockTransactionLogModel.findOne.mockResolvedValue(null);
      mockTransactionLogModel.create.mockResolvedValue(transactionLog);
      mockWalletModel.findByPk
        .mockResolvedValueOnce(sourceWallet)
        .mockResolvedValueOnce(destinationWallet);
      mockTransactionLogModel.update.mockResolvedValue([1]);

      await expect(service.transfer(transferDto, 'key-202')).rejects.toThrow(
        'Insufficient balance',
      );

      expect(mockTransaction.rollback).toHaveBeenCalled();
      expect(mockTransactionLogModel.update).toHaveBeenCalledWith(
        {
          status: 'failed',
          errorMessage: 'Insufficient balance',
        },
        {
          where: { id: 'transaction-log-id' },
        },
      );
    });

    it('should rollback and mark transaction as failed on database error', async () => {
      const transferDto = {
        sourceWalletId: 'source-wallet-id',
        destinationWalletId: 'dest-wallet-id',
        amount: '100.00',
      };

      const sourceWallet: MockWallet = {
        id: 'source-wallet-id',
        balance: '500.00',
        status: 'active',
        update: jest
          .fn()
          .mockRejectedValue(new Error('Database connection lost')),
      };

      const destinationWallet: MockWallet = {
        id: 'dest-wallet-id',
        balance: '200.00',
        status: 'active',
      };

      const transactionLog: MockTransactionLog = {
        id: 'transaction-log-id',
        idempotencyKey: 'key-303',
        sourceWalletId: 'source-wallet-id',
        destinationWalletId: 'dest-wallet-id',
        amount: '100.00',
        status: 'pending',
      };

      mockTransactionLogModel.findOne.mockResolvedValue(null);
      mockTransactionLogModel.create.mockResolvedValue(transactionLog);
      mockWalletModel.findByPk
        .mockResolvedValueOnce(sourceWallet)
        .mockResolvedValueOnce(destinationWallet);
      mockTransactionLogModel.update.mockResolvedValue([1]);

      await expect(service.transfer(transferDto, 'key-303')).rejects.toThrow(
        'Transfer failed: Database connection lost',
      );

      expect(mockTransaction.rollback).toHaveBeenCalled();
      expect(mockTransaction.commit).not.toHaveBeenCalled();
      expect(mockTransactionLogModel.update).toHaveBeenCalledWith(
        {
          status: 'failed',
          errorMessage: 'Database connection lost',
        },
        {
          where: { id: 'transaction-log-id' },
        },
      );
    });
  });

  describe('getTransactionHistory', () => {
    it('should return transaction history for a wallet', async () => {
      const mockWallet: MockWallet = {
        id: 'wallet-uuid',
        balance: '1000.00',
        status: 'active',
      };

      const mockTransactions: MockTransactionLog[] = [
        {
          id: 'tx-1',
          idempotencyKey: 'key-1',
          sourceWalletId: 'wallet-uuid',
          destinationWalletId: 'other-wallet',
          amount: '100.00',
          status: 'completed',
        },
        {
          id: 'tx-2',
          idempotencyKey: 'key-2',
          sourceWalletId: 'another-wallet',
          destinationWalletId: 'wallet-uuid',
          amount: '50.00',
          status: 'completed',
        },
      ];

      mockWalletModel.findByPk.mockResolvedValue(mockWallet);
      mockTransactionLogModel.findAll.mockResolvedValue(mockTransactions);

      const result = await service.getTransactionHistory('wallet-uuid');

      expect(result).toEqual(mockTransactions);
      expect(mockTransactionLogModel.findAll).toHaveBeenCalledWith(
        expect.objectContaining({
          order: [['createdAt', 'DESC']],
        }),
      );
    });

    it('should throw NotFoundException if wallet does not exist', async () => {
      mockWalletModel.findByPk.mockResolvedValue(null);

      await expect(
        service.getTransactionHistory('non-existent'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('getLedgerEntries', () => {
    it('should return ledger entries for a wallet', async () => {
      const mockWallet: MockWallet = {
        id: 'wallet-uuid',
        balance: '1000.00',
        status: 'active',
      };

      const mockLedgerEntries = [
        {
          id: 'ledger-1',
          walletId: 'wallet-uuid',
          type: 'credit',
          amount: '100.00',
        },
        {
          id: 'ledger-2',
          walletId: 'wallet-uuid',
          type: 'debit',
          amount: '50.00',
        },
      ];

      mockWalletModel.findByPk.mockResolvedValue(mockWallet);
      mockLedgerModel.findAll.mockResolvedValue(mockLedgerEntries);

      const result = await service.getLedgerEntries('wallet-uuid');

      expect(result).toEqual(mockLedgerEntries);
      expect(mockLedgerModel.findAll).toHaveBeenCalledWith({
        where: { walletId: 'wallet-uuid' },
        order: [['createdAt', 'DESC']],
      });
    });

    it('should throw NotFoundException if wallet does not exist', async () => {
      mockWalletModel.findByPk.mockResolvedValue(null);

      await expect(service.getLedgerEntries('non-existent')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});

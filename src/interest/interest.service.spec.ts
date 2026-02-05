import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/sequelize';
import { InterestService } from './interest.service';
import { Wallet } from '../wallet/entities/wallet.entity';
import { Ledger } from '../wallet/entities/ledger.entity';
import { Sequelize } from 'sequelize-typescript';
import { getDaysInYear } from 'date-fns';

// Mock date-fns
jest.mock('date-fns', () => ({
  getDaysInYear: jest.fn(),
}));

// Type definitions for mocks
interface MockWallet {
  id: string;
  balance: string;
  status?: string;
  update: jest.Mock;
}

interface MockTransaction {
  LOCK: { UPDATE: string };
  commit: jest.Mock;
  rollback: jest.Mock;
}

interface MockWalletModel {
  findAll: jest.Mock;
}

interface MockLedgerModel {
  create: jest.Mock;
}

interface MockSequelize {
  transaction: jest.Mock;
}

describe('InterestService', () => {
  let service: InterestService;
  let walletModel: MockWalletModel;
  let ledgerModel: MockLedgerModel;
  let sequelize: MockSequelize;
  let mockTransaction: MockTransaction;
  const mockGetDaysInYear = getDaysInYear as jest.Mock;

  beforeEach(async () => {
    // Create mock transaction object
    mockTransaction = {
      LOCK: { UPDATE: 'UPDATE' },
      commit: jest.fn().mockResolvedValue(undefined),
      rollback: jest.fn().mockResolvedValue(undefined),
    };

    walletModel = {
      findAll: jest.fn(),
    };

    ledgerModel = {
      create: jest.fn(),
    };

    sequelize = {
      transaction: jest.fn().mockResolvedValue(mockTransaction),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InterestService,
        {
          provide: getModelToken(Wallet),
          useValue: walletModel,
        },
        {
          provide: getModelToken(Ledger),
          useValue: ledgerModel,
        },
        {
          provide: Sequelize,
          useValue: sequelize,
        },
      ],
    }).compile();

    service = module.get<InterestService>(InterestService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('calculateAndCreditDailyInterest', () => {
    it('should calculate and credit interest correctly for non-leap year (365 days)', async () => {
      // Mock 365 days year
      mockGetDaysInYear.mockReturnValue(365);

      const wallet: MockWallet = {
        id: 'wallet-123',
        balance: '1000.00',
        status: 'active',
        update: jest.fn().mockResolvedValue(undefined),
      };

      walletModel.findAll.mockResolvedValue([wallet]);

      // Calculation: Rate 27.5%, 365 days. 1000 * (0.275/365) = 0.753... -> 0.75
      const result = await service.calculateAndCreditDailyInterest();

      expect(walletModel.findAll).toHaveBeenCalledWith({
        where: { status: 'active' },
        transaction: mockTransaction,
        lock: mockTransaction.LOCK.UPDATE,
      });

      expect(wallet.update).toHaveBeenCalledWith(
        { balance: '1000.75' },
        { transaction: mockTransaction },
      );

      expect(ledgerModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          walletId: 'wallet-123',
          type: 'credit',
          amount: '0.75',
          balanceBefore: '1000.00',
          balanceAfter: '1000.75',
          description: 'Daily Interest (27.5% p.a.)',
        }),
        { transaction: mockTransaction },
      );

      expect(mockTransaction.commit).toHaveBeenCalled();
      expect(mockTransaction.rollback).not.toHaveBeenCalled();
      expect(result.processed).toBe(1);
      expect(result.totalInterest).toBe('0.75');
    });

    it('should calculate interest correctly for leap year (366 days)', async () => {
      // Mock 366 days year
      mockGetDaysInYear.mockReturnValue(366);

      const wallet: MockWallet = {
        id: 'wallet-high-val',
        balance: '1000000.00',
        status: 'active',
        update: jest.fn().mockResolvedValue(undefined),
      };

      walletModel.findAll.mockResolvedValue([wallet]);

      // 1M * 0.275 / 366 = 751.366... -> 751.37
      const result = await service.calculateAndCreditDailyInterest();

      expect(wallet.update).toHaveBeenCalledWith(
        { balance: '1000751.37' },
        { transaction: mockTransaction },
      );

      expect(ledgerModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          amount: '751.37',
          balanceBefore: '1000000.00',
          balanceAfter: '1000751.37',
        }),
        { transaction: mockTransaction },
      );

      expect(result.processed).toBe(1);
      expect(result.totalInterest).toBe('751.37');
    });

    it('should process multiple wallets and sum total interest', async () => {
      mockGetDaysInYear.mockReturnValue(365);

      const wallets: MockWallet[] = [
        {
          id: 'wallet-1',
          balance: '1000.00',
          status: 'active',
          update: jest.fn().mockResolvedValue(undefined),
        },
        {
          id: 'wallet-2',
          balance: '2000.00',
          status: 'active',
          update: jest.fn().mockResolvedValue(undefined),
        },
        {
          id: 'wallet-3',
          balance: '5000.00',
          status: 'active',
          update: jest.fn().mockResolvedValue(undefined),
        },
      ];

      walletModel.findAll.mockResolvedValue(wallets);

      const result = await service.calculateAndCreditDailyInterest();

      expect(result.processed).toBe(3);
      // 1000*0.275/365 = 0.75, 2000*0.275/365 = 1.51, 5000*0.275/365 = 3.77
      // Total = 6.03
      expect(result.totalInterest).toBe('6.03');
      expect(wallets[0].update).toHaveBeenCalled();
      expect(wallets[1].update).toHaveBeenCalled();
      expect(wallets[2].update).toHaveBeenCalled();
    });

    it('should ignore wallets with negative balances', async () => {
      mockGetDaysInYear.mockReturnValue(365);

      const wallet: MockWallet = {
        id: 'wallet-negative',
        balance: '-100.00',
        status: 'active',
        update: jest.fn(),
      };

      walletModel.findAll.mockResolvedValue([wallet]);

      const result = await service.calculateAndCreditDailyInterest();

      expect(wallet.update).not.toHaveBeenCalled();
      expect(ledgerModel.create).not.toHaveBeenCalled();
      expect(result.processed).toBe(0);
      expect(result.totalInterest).toBe('0.00');
    });

    it('should ignore wallets with zero balance', async () => {
      mockGetDaysInYear.mockReturnValue(365);

      const wallet: MockWallet = {
        id: 'wallet-zero',
        balance: '0.00',
        status: 'active',
        update: jest.fn(),
      };

      walletModel.findAll.mockResolvedValue([wallet]);

      const result = await service.calculateAndCreditDailyInterest();

      expect(wallet.update).not.toHaveBeenCalled();
      expect(ledgerModel.create).not.toHaveBeenCalled();
      expect(result.processed).toBe(0);
    });

    it('should skip wallets where interest rounds to zero (dust)', async () => {
      mockGetDaysInYear.mockReturnValue(365);

      // Balance 1.00 -> Interest 0.00075... -> Rounds to 0.00
      const wallet: MockWallet = {
        id: 'wallet-dust',
        balance: '1.00',
        status: 'active',
        update: jest.fn(),
      };

      walletModel.findAll.mockResolvedValue([wallet]);

      const result = await service.calculateAndCreditDailyInterest();

      expect(wallet.update).not.toHaveBeenCalled();
      expect(ledgerModel.create).not.toHaveBeenCalled();
      expect(result.processed).toBe(0);
    });

    it('should handle empty wallet list', async () => {
      mockGetDaysInYear.mockReturnValue(365);
      walletModel.findAll.mockResolvedValue([]);

      const result = await service.calculateAndCreditDailyInterest();

      expect(result.processed).toBe(0);
      expect(result.totalInterest).toBe('0.00');
      expect(mockTransaction.commit).toHaveBeenCalled();
    });

    it('should rollback transaction on error', async () => {
      mockGetDaysInYear.mockReturnValue(365);

      const wallet: MockWallet = {
        id: 'wallet-error',
        balance: '1000.00',
        status: 'active',
        update: jest.fn().mockRejectedValue(new Error('Database error')),
      };

      walletModel.findAll.mockResolvedValue([wallet]);

      await expect(service.calculateAndCreditDailyInterest()).rejects.toThrow(
        'Database error',
      );

      expect(mockTransaction.rollback).toHaveBeenCalled();
      expect(mockTransaction.commit).not.toHaveBeenCalled();
    });

    it('should handle precision correctly for large balances', async () => {
      mockGetDaysInYear.mockReturnValue(365);

      const wallet: MockWallet = {
        id: 'wallet-large',
        balance: '999999999.99',
        status: 'active',
        update: jest.fn().mockResolvedValue(undefined),
      };

      walletModel.findAll.mockResolvedValue([wallet]);

      const result = await service.calculateAndCreditDailyInterest();

      // 999999999.99 * 0.275 / 365 = 753424.66
      expect(wallet.update).toHaveBeenCalledWith(
        { balance: '1000753424.65' },
        { transaction: mockTransaction },
      );

      expect(result.processed).toBe(1);
    });

    it('should create correct ledger entries with all required fields', async () => {
      mockGetDaysInYear.mockReturnValue(365);

      const wallet: MockWallet = {
        id: 'wallet-ledger-test',
        balance: '10000.00',
        status: 'active',
        update: jest.fn().mockResolvedValue(undefined),
      };

      walletModel.findAll.mockResolvedValue([wallet]);

      await service.calculateAndCreditDailyInterest();

      expect(ledgerModel.create).toHaveBeenCalledWith(
        {
          walletId: 'wallet-ledger-test',
          transactionId: null,
          type: 'credit',
          amount: '7.53',
          balanceBefore: '10000.00',
          balanceAfter: '10007.53',
          description: 'Daily Interest (27.5% p.a.)',
        },
        { transaction: mockTransaction },
      );
    });
  });
});

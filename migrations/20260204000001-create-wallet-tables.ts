import { QueryInterface, DataTypes } from 'sequelize';

export default {
  async up(queryInterface: QueryInterface): Promise<void> {
    // Create wallets table
    await queryInterface.createTable('wallets', {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      userId: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
        field: 'user_id',
      },
      balance: {
        type: DataTypes.DECIMAL(20, 2),
        allowNull: false,
        defaultValue: 0,
      },
      status: {
        type: DataTypes.ENUM('active', 'suspended', 'closed'),
        allowNull: false,
        defaultValue: 'active',
      },
      createdAt: {
        type: DataTypes.DATE,
        allowNull: false,
        field: 'created_at',
      },
      updatedAt: {
        type: DataTypes.DATE,
        allowNull: false,
        field: 'updated_at',
      },
    });

    // Create transaction_logs table
    await queryInterface.createTable('transaction_logs', {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      idempotencyKey: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
        field: 'idempotency_key',
      },
      sourceWalletId: {
        type: DataTypes.UUID,
        allowNull: false,
        field: 'source_wallet_id',
        references: {
          model: 'wallets',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      destinationWalletId: {
        type: DataTypes.UUID,
        allowNull: false,
        field: 'destination_wallet_id',
        references: {
          model: 'wallets',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      amount: {
        type: DataTypes.DECIMAL(20, 2),
        allowNull: false,
      },
      status: {
        type: DataTypes.ENUM('pending', 'completed', 'failed', 'reversed'),
        allowNull: false,
        defaultValue: 'pending',
      },
      description: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      errorMessage: {
        type: DataTypes.TEXT,
        allowNull: true,
        field: 'error_message',
      },
      metadata: {
        type: DataTypes.JSONB,
        allowNull: true,
      },
      createdAt: {
        type: DataTypes.DATE,
        allowNull: false,
        field: 'created_at',
      },
      updatedAt: {
        type: DataTypes.DATE,
        allowNull: false,
        field: 'updated_at',
      },
    });

    // Create ledgers table
    await queryInterface.createTable('ledgers', {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      walletId: {
        type: DataTypes.UUID,
        allowNull: false,
        field: 'wallet_id',
        references: {
          model: 'wallets',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      transactionId: {
        type: DataTypes.UUID,
        allowNull: true,
        field: 'transaction_id',
        references: {
          model: 'transaction_logs',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      type: {
        type: DataTypes.ENUM('debit', 'credit'),
        allowNull: false,
      },
      amount: {
        type: DataTypes.DECIMAL(20, 2),
        allowNull: false,
      },
      balanceBefore: {
        type: DataTypes.DECIMAL(20, 2),
        allowNull: false,
        field: 'balance_before',
      },
      balanceAfter: {
        type: DataTypes.DECIMAL(20, 2),
        allowNull: false,
        field: 'balance_after',
      },
      description: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      createdAt: {
        type: DataTypes.DATE,
        allowNull: false,
        field: 'created_at',
      },
    });

    // Create indexes
    await queryInterface.addIndex('transaction_logs', ['idempotency_key'], {
      name: 'idx_transaction_logs_idempotency_key',
    });

    await queryInterface.addIndex('ledgers', ['wallet_id'], {
      name: 'idx_ledgers_wallet_id',
    });

    await queryInterface.addIndex('transaction_logs', ['source_wallet_id'], {
      name: 'idx_transaction_logs_source_wallet_id',
    });

    await queryInterface.addIndex(
      'transaction_logs',
      ['destination_wallet_id'],
      {
        name: 'idx_transaction_logs_destination_wallet_id',
      },
    );
  },

  async down(queryInterface: QueryInterface): Promise<void> {
    await queryInterface.dropTable('ledgers');
    await queryInterface.dropTable('transaction_logs');
    await queryInterface.dropTable('wallets');
  },
};

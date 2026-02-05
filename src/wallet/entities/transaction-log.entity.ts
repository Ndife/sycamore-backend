import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  Default,
  CreatedAt,
  UpdatedAt,
  ForeignKey,
  BelongsTo,
  Index,
} from 'sequelize-typescript';
import { Wallet } from './wallet.entity';

@Table({
  tableName: 'transaction_logs',
  timestamps: true,
  underscored: true,
})
export class TransactionLog extends Model<
  TransactionLog,
  Partial<TransactionLog>
> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column({
    type: DataType.UUID,
    allowNull: false,
  })
  declare id: string;

  @Index
  @Column({
    type: DataType.STRING,
    allowNull: false,
    unique: true,
  })
  declare idempotencyKey: string;

  @ForeignKey(() => Wallet)
  @Column({
    type: DataType.UUID,
    allowNull: false,
  })
  declare sourceWalletId: string;

  @ForeignKey(() => Wallet)
  @Column({
    type: DataType.UUID,
    allowNull: false,
  })
  declare destinationWalletId: string;

  @Column({
    type: DataType.DECIMAL(20, 2),
    allowNull: false,
  })
  declare amount: string;

  @Column({
    type: DataType.ENUM('pending', 'completed', 'failed', 'reversed'),
    allowNull: false,
    defaultValue: 'pending',
  })
  declare status: 'pending' | 'completed' | 'failed' | 'reversed';

  @Column({
    type: DataType.STRING,
    allowNull: true,
  })
  declare description: string;

  @Column({
    type: DataType.TEXT,
    allowNull: true,
  })
  declare errorMessage: string;

  @Column({
    type: DataType.JSONB,
    allowNull: true,
  })
  declare metadata: Record<string, unknown>;

  @CreatedAt
  @Column({
    type: DataType.DATE,
    allowNull: false,
  })
  declare createdAt: Date;

  @UpdatedAt
  @Column({
    type: DataType.DATE,
    allowNull: false,
  })
  declare updatedAt: Date;

  @BelongsTo(() => Wallet, 'sourceWalletId')
  declare sourceWallet: Wallet;

  @BelongsTo(() => Wallet, 'destinationWalletId')
  declare destinationWallet: Wallet;
}

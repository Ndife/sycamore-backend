import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  Default,
  CreatedAt,
  ForeignKey,
  BelongsTo,
  Index,
} from 'sequelize-typescript';
import { Wallet } from './wallet.entity';
import { TransactionLog } from './transaction-log.entity';

@Table({
  tableName: 'ledgers',
  timestamps: true,
  updatedAt: false,
  underscored: true,
})
export class Ledger extends Model<Ledger, Partial<Ledger>> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column({
    type: DataType.UUID,
    allowNull: false,
  })
  declare id: string;

  @ForeignKey(() => Wallet)
  @Index
  @Column({
    type: DataType.UUID,
    allowNull: false,
  })
  declare walletId: string;

  @ForeignKey(() => TransactionLog)
  @Column({
    type: DataType.UUID,
    allowNull: true,
  })
  declare transactionId: string | null;

  @Column({
    type: DataType.ENUM('debit', 'credit'),
    allowNull: false,
  })
  declare type: 'debit' | 'credit';

  @Column({
    type: DataType.DECIMAL(20, 2),
    allowNull: false,
  })
  declare amount: string;

  @Column({
    type: DataType.DECIMAL(20, 2),
    allowNull: false,
  })
  declare balanceBefore: string;

  @Column({
    type: DataType.DECIMAL(20, 2),
    allowNull: false,
  })
  declare balanceAfter: string;

  @Column({
    type: DataType.STRING,
    allowNull: true,
  })
  declare description: string;

  @CreatedAt
  @Column({
    type: DataType.DATE,
    allowNull: false,
  })
  declare createdAt: Date;

  @BelongsTo(() => Wallet)
  declare wallet: Wallet;

  @BelongsTo(() => TransactionLog)
  declare transaction: TransactionLog;
}

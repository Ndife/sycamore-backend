import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  Default,
  CreatedAt,
  UpdatedAt,
  HasMany,
} from 'sequelize-typescript';
import { TransactionLog } from './transaction-log.entity';

@Table({
  tableName: 'wallets',
  timestamps: true,
  underscored: true,
})
export class Wallet extends Model<Wallet, Partial<Wallet>> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column({
    type: DataType.UUID,
    allowNull: false,
  })
  declare id: string;

  @Column({
    type: DataType.STRING,
    allowNull: false,
    unique: true,
  })
  declare userId: string;

  @Column({
    type: DataType.DECIMAL(20, 2),
    allowNull: false,
    defaultValue: 0,
  })
  declare balance: string;

  @Column({
    type: DataType.ENUM('active', 'suspended', 'closed'),
    allowNull: false,
    defaultValue: 'active',
  })
  declare status: 'active' | 'suspended' | 'closed';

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

  @HasMany(() => TransactionLog, 'sourceWalletId')
  declare outgoingTransactions: TransactionLog[];

  @HasMany(() => TransactionLog, 'destinationWalletId')
  declare incomingTransactions: TransactionLog[];
}

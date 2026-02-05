import {
  IsNotEmpty,
  IsUUID,
  IsNumberString,
  IsOptional,
  IsString,
} from 'class-validator';

export class TransferDto {
  @IsUUID()
  @IsNotEmpty()
  sourceWalletId: string;

  @IsUUID()
  @IsNotEmpty()
  destinationWalletId: string;

  @IsNumberString()
  @IsNotEmpty()
  amount: string;

  @IsOptional()
  @IsString()
  description?: string;
}

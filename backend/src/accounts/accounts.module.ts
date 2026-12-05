import { Module } from '@nestjs/common';
import { AccountsController } from './accounts.controller';
import { AccountsService } from './accounts.service';
import { TransfersService } from './transfers.service';

@Module({ controllers: [AccountsController], providers: [AccountsService, TransfersService] })
export class AccountsModule {}

// Module racine : agrège tous les domaines fonctionnels du cahier des charges
import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { AccountsModule } from './accounts/accounts.module';
import { CategoriesModule } from './categories/categories.module';
import { TransactionsModule } from './transactions/transactions.module';
import { BudgetsModule } from './budgets/budgets.module';
import { ImportsModule } from './imports/imports.module';
import { SavingsModule } from './savings/savings.module';
import { EnvelopesModule } from './envelopes/envelopes.module'; // Kakeibo §A
import { RecurringModule } from './recurring/recurring.module'; // Firefly III 16.1 — transactions récurrentes
import { StatisticsModule } from './statistics/statistics.module';
import { ReportsModule } from './reports/reports.module';
import { NotificationsModule } from './notifications/notifications.module';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    UsersModule,
    AccountsModule,
    CategoriesModule,
    TransactionsModule,
    BudgetsModule,
    ImportsModule,
    SavingsModule,
    EnvelopesModule,
    RecurringModule,
    StatisticsModule,
    ReportsModule,
    NotificationsModule,
  ],
})
export class AppModule {}

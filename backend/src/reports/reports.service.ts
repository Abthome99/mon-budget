// Service rapports (6.8) : rapport mensuel / annuel + export PDF via pdfkit.
// Remboursements identifiés séparément des revenus ordinaires (7.6).
import { Injectable } from '@nestjs/common';
import PDFDocument = require('pdfkit');
import { PrismaService } from '../prisma/prisma.service';

function round2(v: number): number { return Math.round(v * 100) / 100; }

/** Format français : "1 250,50 EUR" (espace insécable fine). */
function fr(value: number): string {
  const [i, f] = absFormat(value);
  return `${value < 0 ? '-' : ''}${i}\u00a0${f} EUR`;
}
function absFormat(value: number): [string, string] {
  const a = Math.abs(value).toFixed(2);
  const [int, frac] = a.split('.');
  return [int.replace(/\B(?=(\d{3})+(?!\d))/g, ' '), frac];
}

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async monthly(userId: string, year: number, month: number) {
    const start = new Date(Date.UTC(year, month - 1, 1));
    const end = new Date(Date.UTC(year, month, 0, 23, 59, 59));

    const [incomeAgg, expenseAgg, refunds, byCat] = await Promise.all([
      this.prisma.transaction.aggregate({ _sum: { amount: true }, where: { userId, status: 'VALIDATED', type: 'INCOME', transactionDate: { gte: start, lte: end } } }),
      this.prisma.transaction.aggregate({ _sum: { amount: true }, where: { userId, status: 'VALIDATED', type: 'EXPENSE', transactionDate: { gte: start, lte: end } } }),
      this.prisma.transaction.findMany({ where: { userId, status: 'VALIDATED', isRefund: true, transactionDate: { gte: start, lte: end } }, select: { amount: true, type: true } }),
      this.prisma.transaction.groupBy({ by: ['categoryId'], _sum: { amount: true }, where: { userId, status: 'VALIDATED', type: 'EXPENSE', transactionDate: { gte: start, lte: end } } }),
    ]);

    const income = Number(incomeAgg._sum.amount ?? 0);
    const expenses = Number(expenseAgg._sum.amount ?? 0);
    const cats = await this.prisma.category.findMany({ where: { userId } });
    const catName = (id: string | null) => cats.find((c) => c.id === id)?.name ?? 'Sans catégorie';

    return {
      period: `${year}-${String(month).padStart(2, '0')}`,
      income: round2(income),
      expenses: round2(expenses),
      refunds: { total: round2(refunds.reduce((s, r) => s + Number(r.amount), 0)), count: refunds.length },
      expensesByCategory: byCat
        .map((r) => ({ category: catName(r.categoryId), total: round2(Number(r._sum.amount ?? 0)) }))
        .sort((a, b) => b.total - a.total),
      savingsRatePct: income > 0 ? round2(((income - expenses) / income) * 100) : null, // null si revenus nuls (section 8)
    };
  }

  async annual(userId: string, year: number) {
    const months = [];
    for (let m = 1; m <= 12; m++) months.push({ month: m, data: await this.monthly(userId, year, m) });
    return { year, months };
  }

  /** Rapport mensuel au format PDF (LIV-07 / section 3.9). */
  generateMonthlyPdf(report: any): Promise<Buffer> {
    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    return new Promise((resolve, reject) => {
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      doc.fontSize(18).text(`Mon Budget - Rapport du ${report.period}`, { align: 'center' });
      doc.moveDown();
      const line = (label: string, value: string) => doc.fontSize(12).text(`${label} : ${value}`);

      line('Revenus', fr(report.income));
      line('Depenses', fr(report.expenses));
      line('Reste a vivre', fr(report.income - report.expenses));
      line('Remboursements', `${fr(report.refunds.total)} (${report.refunds.count} operation(s))`);
      if (report.savingsRatePct !== null) line('Taux d\'epargne', `${report.savingsRatePct} %`);

      doc.moveDown();
      doc.fontSize(14).text('Depenses par categorie');
      for (const c of report.expensesByCategory) {
        doc.fontSize(11).text(`- ${c.category} : ${fr(c.total)}`);
      }

      doc.end();
    });
  }
}

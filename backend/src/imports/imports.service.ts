// Service d'import bancaire (fonctionnalité prioritaire, section 4.7) :
// upload sécurisé → analyse → prévisualisation → détection de doublons →
// confirmation ATOMIQUE → annulation conditionnelle → historique.
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { createHash } from 'crypto';
import * as fs from 'fs/promises';
import * as path from 'path';
import { PrismaService } from '../prisma/prisma.service';
import { buildDedupeHash, normalizeLabel } from '../finance/dedupe';
import type { ParseResult, ParsedRow } from './parsers';
import { parseCsvBuffer, parseXlsxBuffer } from './parsers';

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 Mo
const ALLOWED_EXTENSIONS = ['.csv', '.txt', '.xlsx'];
const UPLOAD_DIR = path.join(process.env.TMPDIR ?? '/tmp', 'mon-budget-uploads');

export interface PreviewRow {
  index: number;
  date: string;
  label: string;
  amount: number;
  externalReference?: string | null;
  duplicateOf?: string;  // transaction existante identique (doublon signalé, jamais supprimé)
  similarOf?: string[];  // opérations proches : même compte, ±3 jours, même montant
}

export interface UploadResult {
  batchId: string;
  filename: string;
  format: 'csv' | 'xlsx';
  rowCountDetected: number;
  previewRows: PreviewRow[];
  errors: { line: number; reason: string }[];
  detectedColumns: ParseResult['detected'];
}

@Injectable()
export class ImportsService {
  constructor(private readonly prisma: PrismaService) {}

  // ------------------ Etape 1 : upload ------------------
  async upload(userId: string, accountId: string, originalName: string, buffer: Buffer): Promise<UploadResult> {
    if (buffer.length > MAX_FILE_SIZE) throw new BadRequestException('Fichier trop volumineux (max 10 Mo).');

    const ext = path.extname(originalName).toLowerCase();
    if (!ALLOWED_EXTENSIONS.includes(ext)) throw new BadRequestException('Format non pris en charge : seuls CSV et XLSX sont acceptés en V1.');

    // Vérification réelle du format (magic bytes) : un XLSX est une archive ZIP.
    if (ext === '.xlsx') {
      const isZip = buffer.length > 4 && buffer[0] === 0x50 && buffer[1] === 0x4b;
      if (!isZip) throw new BadRequestException('Le fichier XLSX est illisible ou corrompu.');
    }

    const account = await this.prisma.account.findFirst({ where: { id: accountId, userId } });
    if (!account) throw new NotFoundException('Compte introuvable ou accès refusé.');

    let parsed: ParseResult;
    try {
      parsed = ext === '.xlsx' ? await parseXlsxBuffer(buffer) : parseCsvBuffer(buffer);
    } catch {
      throw new BadRequestException('Fichier illisible.');
    }

    if (!parsed.rows.length && !parsed.errors.length) throw new BadRequestException('Fichier vide ou sans opération détectée.');

    const batch = await this.prisma.importBatch.create({
      data: {
        userId,
        accountId,
        filename: originalName.slice(0, 255),
        format: ext === '.xlsx' ? 'xlsx' : 'csv',
        status: 'UPLOADED',
        fileHash: createHash('sha256').update(buffer).digest('hex'),
        rowCountDetected: parsed.rows.length + parsed.errors.length,
      },
    });

    // Lignes parsées mises en cache hors répertoire public pour le flux preview -> confirm.
    const cachePath = this.cachePath(batch.id);
    await fs.mkdir(UPLOAD_DIR, { recursive: true });
    await fs.writeFile(cachePath, JSON.stringify(parsed.rows), 'utf8');

    const previewRows = await this.buildPreview(userId, batch.accountId, parsed.rows);

    return {
      batchId: batch.id,
      filename: originalName,
      format: ext === '.xlsx' ? 'xlsx' : 'csv',
      rowCountDetected: parsed.rows.length + parsed.errors.length,
      previewRows,
      errors: parsed.errors,
      detectedColumns: parsed.detected,
    };
  }

  // ------------------ Etape 4 : mapping manuel (si besoin) ------------------
  async saveMapping(userId: string, batchId: string, mapping: Record<string, number>) {
    const batch = await this.getOwnedBatch(userId, batchId);
    if (batch.status !== 'UPLOADED') throw new ConflictException("Ce lot n\u2019est plus modifiable.");
    return this.prisma.importBatch.update({ where: { id: batch.id }, data: { mappingJson: mapping, status: 'MAPPED' } });
  }

  // ------------------ Etape 6 : détection des doublons ------------------
  private async buildPreview(userId: string, accountId: string, rows: ParsedRow[]): Promise<PreviewRow[]> {
    const existing = await this.prisma.transaction.findMany({
      where: { userId, accountId },
      select: { id: true, transactionDate: true, amount: true, description: true, externalReference: true, dedupeHash: true },
    });

    // Le parseur ne retient que des lignes avec date et montant valides : on resserre le type pour TS.
    const validRows = rows.filter((r): r is ParsedRow & { date: string; amount: number } =>
      r.date !== null && r.amount !== null,
    );

    return validRows.map((r, i) => {
      const hash = buildDedupeHash({
        accountId,
        transactionDate: r.date as string,
        amount: Math.abs(r.amount as number),
        label: r.label,
        externalReference: r.externalReference,
      });
      const existingRow = existing.find((t) => t.dedupeHash === hash);
      const similarOf = existing
        .filter((t) => !existingRow || t.id !== existingRow.id)
        .filter((t) => Math.abs(+t.transactionDate - +new Date(`${r.date}T12:00:00Z`)) <= 3 * 86400000)
        .filter((t) => Math.round(Math.abs(Number(t.amount) - Math.abs(r.amount as number)) * 100) === 0)
        .map((t) => t.id);

      return {
        index: i,
        date: r.date,
        label: normalizeLabel(r.label),
        amount: r.amount,
        externalReference: r.externalReference,
        duplicateOf: existingRow?.id ?? undefined, // doublon exact signalé, jamais supprimé (RG-008)
        similarOf: existingRow ? undefined : similarOf.slice(0, 3),
      };
    });
  }

  async duplicates(userId: string, batchId: string): Promise<PreviewRow[]> {
    const batch = await this.getOwnedBatch(userId, batchId);
    const rows = await this.readCachedRows(batch.id);
    return this.buildPreview(userId, batch.accountId, rows);
  }

  // ------------------ Etape 7 : confirmation ATOMIQUE ------------------
  async confirmImport(userId: string, batchId: string, selectedIndexes: number[]) {
    const batch = await this.getOwnedBatch(userId, batchId);
    if (batch.status === 'CONFIRMED') throw new ConflictException('Ce lot a déjà été importé.');
    if (!selectedIndexes?.length) throw new BadRequestException('Sélectionnez au moins une opération à importer.');

    const rows = await this.readCachedRows(batch.id);
    const existingHashes = new Set(
      (await this.prisma.transaction.findMany({ where: { userId, accountId: batch.accountId }, select: { dedupeHash: true } }))
        .map((t) => t.dedupeHash)
        .filter(Boolean) as string[],
    );

    let imported = 0, skipped = 0, rejected = 0;
    const toCreate: any[] = []; // typé explicitement (TS strict : pas d'inférence implicite)
    for (const idx of selectedIndexes) {
      const r = rows[idx];
      if (!r || !r.date || r.amount === null || Number.isNaN(Number(r.amount))) { rejected++; continue; }

      // RG-008 : une opération déjà présente (même empreinte) n'est jamais ajoutée deux fois.
      const hash = buildDedupeHash({
        accountId: batch.accountId,
        transactionDate: r.date,
        amount: Math.abs(r.amount),
        label: r.label,
        externalReference: r.externalReference,
      });
      if (existingHashes.has(hash)) { skipped++; continue; }
      existingHashes.add(hash);

      toCreate.push({
        userId,
        accountId: batch.accountId,
        type: r.amount > 0 ? ('INCOME' as const) : ('EXPENSE' as const),
        amount: Math.abs(r.amount),
        transactionDate: new Date(`${r.date}T12:00:00Z`), // midi UTC : préserve la date civile sans décalage TZ
        source: 'IMPORT' as const,
        // La confirmation par l'utilisateur (après prévisualisation des doublons) vaut
        // validation : les opérations importées sont immédiatement comptabilisées
        // dans les soldes et statistiques (REC-04 / REC-06). Un lot reste annulable via POST /imports/:id/cancel.
        status: 'VALIDATED' as const,
        description: r.label,
        externalReference: r.externalReference,
        dedupeHash: hash,
        importBatchId: batch.id, // RG-012 traçabilité + indispensable à l'annulation du lot (POST /imports/:id/cancel)
      });
      imported++;
    }

    try {
      // Import TRANSACTIONNEL : tout ou rien, pas d'enregistrement partiel.
      await this.prisma.$transaction(async (tx) => {
        if (toCreate.length) await tx.transaction.createMany({ data: toCreate as any });
        await tx.importBatch.update({
          where: { id: batch.id },
          data: { status: 'CONFIRMED', rowCountImported: imported, rowCountSkipped: skipped, rowCountRejected: rejected, confirmedAt: new Date() },
        });
      });
    } catch (e) {
      await this.prisma.importBatch.update({ where: { id: batch.id }, data: { status: 'FAILED', errorDetail: String(e).slice(0, 500) } });
      throw new ConflictException("Échec de l\u2019import : aucune opération n\u2019a été enregistrée.");
    } finally {
      await this.cleanup(batch.id); // suppression du fichier temporaire après traitement (politique 9.2)
    }

    return { batchId, imported, skipped, rejected };
  }

  // ------------------ Annulation conditionnelle d'un lot ------------------
  async cancelBatch(userId: string, batchId: string) {
    const batch = await this.getOwnedBatch(userId, batchId);
    if (batch.status !== 'CONFIRMED') throw new BadRequestException('Seul un lot confirmé peut être annulé.');

    // Condition : transactions du lot non modifiées depuis l'import.
    const txs = await this.prisma.transaction.findMany({ where: { importBatchId: batch.id, userId }, select: { id: true, modifiedAt: true } });
    if (txs.some((t) => t.modifiedAt)) {
      throw new ConflictException("Annulation impossible : des transactions de ce lot ont été modifiées depuis l\u2019import.");
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.transaction.deleteMany({ where: { importBatchId: batch.id, userId } });
      await tx.importBatch.update({ where: { id: batch.id }, data: { status: 'CANCELLED', cancelledAt: new Date() } });
    });

    return { batchId, cancelledTransactions: txs.length };
  }

  // ------------------ Historique des imports (4.7) ------------------
  async history(userId: string) {
    const batches = await this.prisma.importBatch.findMany({ where: { userId }, orderBy: { uploadedAt: 'desc' } });
    return batches.map(({ fileHash, mappingJson, errorDetail, ...rest }) => rest);
  }

  async getBatch(userId: string, batchId: string) {
    const batch = await this.getOwnedBatch(userId, batchId);
    const { mappingJson, ...rest } = batch;
    return rest; // le propriétaire accède aux détails de son lot uniquement (RG-010)
  }

  // ------------------ internes ------------------
  private cachePath(batchId: string) { return path.join(UPLOAD_DIR, `batch-${batchId}.json`); }

  private async readCachedRows(batchId: string): Promise<ParsedRow[]> {
    const cached = await fs.readFile(this.cachePath(batchId), 'utf8').catch(() => null);
    if (!cached) throw new BadRequestException('Prévisualisation expirée : relancez l\u2019import du fichier.');
    try { return JSON.parse(cached); } catch { throw new BadRequestException('Données de prévisualisation corrompues.'); }
  }

  private async cleanup(batchId: string) {
    await fs.rm(this.cachePath(batchId), { force: true }).catch(() => undefined);
  }

  private async getOwnedBatch(userId: string, batchId: string) {
    const batch = await this.prisma.importBatch.findFirst({ where: { id: batchId, userId } });
    if (!batch) throw new NotFoundException("Lot d\u2019import introuvable ou accès refusé.");
    return batch;
  }
}

// Analyseurs de fichiers bancaires (4.7) : CSV et XLSX.
// Détection automatique des colonnes + parsing tolérant aux formats français (virgule décimale, séparateurs).
import * as fs from 'fs';
import Papa from 'papaparse';
import ExcelJS from 'exceljs';

export interface ParsedRow {
  date: string | null;              // ISO yyyy-mm-dd après normalisation (date civile, pas de TZ)
  label: string;
  amount: number | null;            // positif ou négatif selon le sens détecté
  externalReference?: string | null;
  valueDate?: string | null;
}

export interface ParseResult {
  headers: string[];
  rows: ParsedRow[];
  errors: { line: number; reason: string }[];
  detected: {
    dateCol: number;
    labelCol: number;
    amountCol: number | null;   // colonne unique si signé
    debitCol: number | null;
    creditCol: number | null;
    refCol: number | null;
  };
}

// Formats de nombres : "1250.50", "1 250,50", "-85.50".
export function parseAmount(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  let s = String(raw).trim();
  if (!s) return null;
  // Séparateur de milliers français puis virgule décimale.
  s = s.replace(/\u00a0/g, ' ').replace(/(?<=\d) (?=\d)/g, '').replace(/,(?=\d{2}($|[^\d]))/g, '.');
  if (!/^[+-]?\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

// Formats de date : ISO, jj/mm/aaaa, dd.mm.yyyy. On garde la date civile (aucun décalage TZ).
export function parseDate(raw: unknown): string | null {
  if (raw === null || raw === undefined) return null;
  const s = String(raw).trim();
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const fr = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s);
  if (fr) {
    const day = Number(fr[1]), month = Number(fr[2]);
    if (day < 1 || day > 31 || month < 1 || month > 12) return null;
    return `${fr[3]}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
}

const DATE_HINTS = ['date operation', 'date_op', 'date'];
const LABEL_HINTS = ['libelle', 'label', 'description', 'intitule', 'merchant', 'detail', 'designation'];
const AMOUNT_HINTS = ['montant', 'amount', 'value', 'import'];
const DEBIT_HINTS = ['debit', 'debet', 'out', 'sortie', 'paid out'];
const CREDIT_HINTS = ['credit', 'entree', 'in', 'arrivee', 'recu'];
const REF_HINTS = ['reference', 'ref', 'id operation'];

function findCol(headers: string[], hints: string[]): number {
  const lower = headers.map((h) => String(h ?? '').toLowerCase().trim());
  for (const hint of hints) {
    const idx = lower.findIndex((h) => h === hint || h.includes(hint));
    if (idx >= 0) return idx;
  }
  return -1;
}

function detectColumns(headers: string[]) {
  let debitCol = findCol(headers, DEBIT_HINTS);
  let creditCol = findCol(headers, CREDIT_HINTS);
  let amountCol = -1;
  if (debitCol === -1 || creditCol === -1) {
    // Colonne unique signée, si aucune paire débit/crédit n'est identifiable.
    if (findCol(headers, AMOUNT_HINTS) >= 0 || headers.some((h) => /montant|amount/i.test(String(h)))) {
      amountCol = findCol(headers, AMOUNT_HINTS) >= 0 ? findCol(headers, AMOUNT_HINTS) : headers.findIndex((h) => /montant|amount/i.test(String(h)));
    }
  }
  return {
    dateCol: findCol(headers, DATE_HINTS),
    labelCol: findCol(headers, LABEL_HINTS),
    amountCol,
    debitCol,
    creditCol,
    refCol: findCol(headers, REF_HINTS),
  };
}

function cellToText(cell: ExcelJS.Cell): string {
  const v = cell.value;
  if (v === null || v === undefined) return '';
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'object' && 'text' in (v as any)) return String((v as any).text ?? (v as any).result ?? '');
  if (typeof v === 'number' || typeof v === 'string') return String(v);
  return '';
}

export function parseCsvBuffer(buffer: Buffer): ParseResult {
  const text = buffer.toString('utf8');
  const parsed = Papa.parse<Record<string, string>>(text, { header: true, skipEmptyLines: true });
  const headers = (parsed.meta.fields ?? []).filter((h) => h !== '');
  const detected = detectColumns(headers);

  const rows: ParsedRow[] = [];
  const errors: ParseResult['errors'] = [];
  parsed.data.forEach((rec, i) => {
    const line = i + 2; // +1 en-tête, base 1 pour l'utilisateur
    if (!Object.values(rec).some((v) => v && String(v).trim())) return; // ligne vide ignorée

    const dateRaw = detected.dateCol >= 0 ? Object.values(rec)[detected.dateCol] : '';
    const label = detected.labelCol >= 0 ? String(Object.values(rec)[detected.labelCol] ?? '') : '';

    let amount: number | null = null;
    if (detected.debitCol >= 0 && detected.creditCol >= 0) {
      const debitRaw = parseAmount(Object.values(rec)[detected.debitCol]);
      const creditRaw = parseAmount(Object.values(rec)[detected.creditCol]);
      if ((debitRaw ?? 0) > 0) amount = -(debitRaw as number); // débit = sortie
      else if ((creditRaw ?? 0) > 0) amount = creditRaw;
    } else if (detected.amountCol >= 0) {
      amount = parseAmount(Object.values(rec)[detected.amountCol]);
    }

    const date = parseDate(dateRaw);
    if (!date) { errors.push({ line, reason: 'Date invalide ou absente' }); return; }
    if (amount === null || amount === 0) { errors.push({ line, reason: 'Montant non numérique ou manquant' }); return; }

    rows.push({
      date,
      label: label.trim() || 'Import bancaire',
      amount,
      externalReference: detected.refCol >= 0 ? (String(Object.values(rec)[detected.refCol] ?? '') || null) : null,
    });
  });

  return { headers, rows, errors, detected };
}

export async function parseXlsxBuffer(buffer: Buffer): Promise<ParseResult> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer as any);
  const ws = wb.worksheets[0];
  if (!ws) return { headers: [], rows: [], errors: [{ line: 0, reason: 'Feuille absente' }], detected: { dateCol: -1, labelCol: -1, amountCol: -1, debitCol: -1, creditCol: -1, refCol: -1 } };

  const headerRow = ws.getRow(1);
  const headers: string[] = [];
  for (let c = 1; c <= ws.columnCount; c++) {
    const t = cellToText(headerRow.getCell(c)).trim();
    if (t) headers.push(t); else headers.push('');
  }
  const detected = detectColumns(headers);

  const rows: ParsedRow[] = [];
  const errors: ParseResult['errors'] = [];
  ws.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    if (rowNumber === 1) return;
    const values: unknown[] = [];
    for (let c = 1; c <= Math.max(ws.columnCount, headers.length); c++) values.push(cellToText(row.getCell(c)));
    if (!values.some((v) => String(v ?? '').trim())) return;

    const dateRaw = detected.dateCol >= 0 ? values[detected.dateCol] : '';
    const label = detected.labelCol >= 0 ? String(values[detected.labelCol] ?? '') : '';

    let amount: number | null = null;
    if (detected.debitCol >= 0 && detected.creditCol >= 0) {
      const debitRaw = parseAmount(values[detected.debitCol]);
      const creditRaw = parseAmount(values[detected.creditCol]);
      if ((debitRaw ?? 0) > 0) amount = -(debitRaw as number);
      else if ((creditRaw ?? 0) > 0) amount = creditRaw;
    } else if (detected.amountCol >= 0) {
      amount = parseAmount(values[detected.amountCol]);
    }

    const date = parseDate(dateRaw);
    if (!date) { errors.push({ line: rowNumber, reason: 'Date invalide ou absente' }); return; }
    if (amount === null || amount === 0) { errors.push({ line: rowNumber, reason: 'Montant non numérique ou manquant' }); return; }

    rows.push({
      date,
      label: label.trim() || 'Import bancaire',
      amount,
      externalReference: detected.refCol >= 0 ? (String(values[detected.refCol] ?? '') || null) : null,
    });
  });

  return { headers, rows, errors, detected };
}

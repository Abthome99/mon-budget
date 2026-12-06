import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) { return twMerge(clsx(inputs)); }

// Formatage montant français : 1 250,50 EUR (inchangé vs lib/format.ts existant).

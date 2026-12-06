import * as React from "react";
import { cn } from "@/lib/utils";

const Table = ({ className, children }: { className?: string; children: React.ReactNode }) => (
  <div className="relative w-full overflow-x-auto">
    <table className={cn("w-full caption-bottom text-sm", className)}>{children}</table>
  </div>
);
const TableHeader = ({ className, children }: { className?: string; children: React.ReactNode }) => (
  <thead className={cn("[&_tr]:border-b border-border/70 bg-muted/40", className)}>{children}</thead>
);
const TableBody = ({ className, children }: { className?: string; children: React.ReactNode }) => (
  <tbody className={cn("[&_tr:last-child]:border-0", className)}>{children}</tbody>
);
const TableRow = ({ className, children, ...props }: React.HTMLAttributes<HTMLTableRowElement>) => (
  <tr className={cn("border-b border-border/50 transition-colors hover:bg-accent/40 data-[state=selected]:bg-accent", className)} {...props}>{children}</tr>
);
const TableHead = ({ className, children, ...props }: React.ThHTMLAttributes<HTMLTableCellElement>) => (
  <th className={cn("h-10 px-4 align-middle text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground", className)} {...props}>{children}</th>
);
const TableCell = ({ className, children, ...props }: React.TdHTMLAttributes<HTMLTableCellElement>) => (
  <td className={cn("px-4 py-3 align-middle", className)} {...props}>{children}</td>
);

export { Table, TableHeader, TableBody, TableRow, TableHead, TableCell };

/** Terminal formatting and flag parsing shared by every command. */
import type { ApiResponse, CursorPage, CursorQuery } from '@political-comms/sdk';

export interface CliIO {
  out: (text: string) => void;
  err: (text: string) => void;
}

export class UsageError extends Error {}

export type Column = { key: string; header: string };

export function printJson(io: CliIO, value: unknown): number {
  io.out(JSON.stringify(value, null, 2));
  return 0;
}

export function str(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

export function kv(obj: unknown): string {
  const entries = Object.entries((obj ?? {}) as Record<string, unknown>);
  if (entries.length === 0) return '(empty)';
  const width = Math.max(...entries.map(([key]) => key.length));
  return entries.map(([key, value]) => `${key.padEnd(width)}  ${str(value)}`).join('\n');
}

export function table<Row extends object>(rows: Row[], columns: Column[]): string {
  const cell = (row: Row, key: string) => str((row as Record<string, unknown>)[key]);
  if (rows.length === 0) return '(no results)';
  const widths = columns.map((col) =>
    Math.max(col.header.length, ...rows.map((row) => cell(row, col.key).length)),
  );
  const line = (cells: string[]) =>
    cells.map((cell, i) => cell.padEnd(widths[i] ?? 0)).join('  ').trimEnd();
  const out = [line(columns.map((c) => c.header))];
  for (const row of rows) out.push(line(columns.map((c) => cell(row, c.key))));
  return out.join('\n');
}

export function parseInteger(value: string | undefined, flag: string): number | undefined {
  if (value === undefined) return undefined;
  const parsed = Number(value);
  if (!Number.isInteger(parsed)) throw new UsageError(`${flag} must be an integer`);
  return parsed;
}

/** `--limit` and `--cursor` as a query, or undefined when neither was given. */
export function pageQuery(flags: { limit?: string; cursor?: string }): CursorQuery | undefined {
  if (flags.limit === undefined && flags.cursor === undefined) return undefined;
  return { limit: parseInteger(flags.limit, '--limit'), cursor: flags.cursor };
}

export function printCursorPage<Row extends object>(
  io: CliIO,
  page: CursorPage<Row> | undefined,
  columns: Column[],
  toRow: (row: Row) => object = (row) => row,
): void {
  io.out(table((page?.data ?? []).map(toRow), columns));
  if (page?.next_cursor) io.out(`More: --cursor ${page.next_cursor}`);
}

/**
 * A list that answers with the whole array, unless `--limit` or `--cursor` asks
 * for one page. The plain form keeps the output it has always had.
 */
export async function printList<Row extends object>(
  io: CliIO,
  flags: { json?: boolean; limit?: string; cursor?: string },
  lists: {
    all: () => Promise<ApiResponse<Row[]>>;
    page: (query: CursorQuery) => Promise<ApiResponse<CursorPage<Row>>>;
  },
  columns: Column[],
  toRow: (row: Row) => object = (row) => row,
): Promise<number> {
  const query = pageQuery(flags);
  if (query) {
    const result = await lists.page(query);
    if (flags.json) return printJson(io, result);
    printCursorPage(io, result.data, columns, toRow);
    return 0;
  }
  const result = await lists.all();
  if (flags.json) return printJson(io, result);
  io.out(table((result.data ?? []).map(toRow), columns));
  return 0;
}

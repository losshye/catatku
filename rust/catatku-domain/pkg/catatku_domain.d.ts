/* tslint:disable */
/* eslint-disable */

export function advanceNextDate(date_str: string, frequency: string): string;

export function assertValidPin(pin: string): string;

export function assertValidRupiah(amount: number, allow_zero: boolean, allow_negative: boolean): number;

export function base64UrlToBytes(value: string): Uint8Array;

export function buildTransactionRowModelJson(tx_json: string, categories_json: string, wallets_json: string, mode: string, today?: string | null): string;

export function bytesToBase64Url(bytes: Uint8Array | number[]): string;

export function clampCycleStartDay(day: number): number;

export function computeAllWalletBalancesJson(wallets_json: string, transactions_json: string): string;

export function computeBudgetProgressJson(budget_json: string, transactions_json: string, cycle_start_day: number): string;

export function computeCategoryBreakdownJson(transactions_json: string, categories_json: string, month: string, cycle_start_day: number): string;

export function computeDebtSummaryJson(debts_json: string): string;

export function computeMonthlySummaryJson(transactions_json: string, month: string, today: string, cycle_start_day: number): string;

export function computeSavingsProgressJson(goal_json: string, today: string): string;

export function computeSixMonthTrendJson(transactions_json: string, end_month: string, cycle_start_day: number): string;

export function computeTotalRemainingBudgetJson(progress_list_json: string): number;

export function computeWalletBalanceJson(wallet_json: string, transactions_json: string): number;

export function exportTransactionsToCsvJson(transactions_json: string, categories_json: string, wallets_json: string): string;

export function filterAndGroupTransactionsJson(transactions_json: string, filter_json: string, categories_json: string): string;

export function filterCategoriesJson(categories_json: string, tx_type: string, include_hidden: boolean): string;

export function formatCycleLabel(cycle_month: string, start_day: number): string;

export function formatDayLabel(date_str: string, today?: string | null): string;

export function formatMonthLabel(month: string): string;

export function formatRupiah(amount: number, signed: boolean): string;

export function getCycleMonthKey(date_str: string, start_day: number): string;

export function getNextMonthKey(month: string): string;

export function getPreviousMonthKey(month: string): string;

export function normalizeRecoveryPhrase(raw: string): string;

export function parseBackupJson(raw_text: string, now_ms: number): string;

export function parseReceiptTextJson(raw_text: string): string;

export function parseRupiahDigits(raw: string): number;

export function parseSharedWalletPack(raw_text: string, now_ms: number): string;

export function rankFavoriteCategoriesJson(categories_json: string, transactions_json: string, tx_type: string): string;

export function sanitizeCsvCell(raw: string): string;

export function serializeBackupJson(data_json: string, now_ms: number): string;

export function serializeSharedWalletPack(input_json: string, now_ms: number): string;

export function toMonthKey(date_str: string): string;

export function validateDebtInputJson(input_json: string): string;

export function validateRecoveryPhrase(raw: string): boolean;

export function validateRecurringInputJson(input_json: string): string;

export function validateSavingsGoalInputJson(input_json: string): string;

export function validateTransactionInputJson(input_json: string): string;

export function verifyPinJson(pin: string, record_json: string): boolean;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly advanceNextDate: (a: number, b: number, c: number, d: number) => [number, number, number, number];
    readonly assertValidPin: (a: number, b: number) => [number, number, number, number];
    readonly assertValidRupiah: (a: number, b: number, c: number) => [number, number, number];
    readonly base64UrlToBytes: (a: number, b: number) => [number, number, number, number];
    readonly buildTransactionRowModelJson: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number) => [number, number, number, number];
    readonly bytesToBase64Url: (a: number, b: number) => [number, number];
    readonly clampCycleStartDay: (a: number) => number;
    readonly computeAllWalletBalancesJson: (a: number, b: number, c: number, d: number) => [number, number, number, number];
    readonly computeBudgetProgressJson: (a: number, b: number, c: number, d: number, e: number) => [number, number, number, number];
    readonly computeCategoryBreakdownJson: (a: number, b: number, c: number, d: number, e: number, f: number, g: number) => [number, number, number, number];
    readonly computeDebtSummaryJson: (a: number, b: number) => [number, number, number, number];
    readonly computeMonthlySummaryJson: (a: number, b: number, c: number, d: number, e: number, f: number, g: number) => [number, number, number, number];
    readonly computeSavingsProgressJson: (a: number, b: number, c: number, d: number) => [number, number, number, number];
    readonly computeSixMonthTrendJson: (a: number, b: number, c: number, d: number, e: number) => [number, number, number, number];
    readonly computeTotalRemainingBudgetJson: (a: number, b: number) => [number, number, number];
    readonly computeWalletBalanceJson: (a: number, b: number, c: number, d: number) => [number, number, number];
    readonly exportTransactionsToCsvJson: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number, number, number];
    readonly filterAndGroupTransactionsJson: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number, number, number];
    readonly filterCategoriesJson: (a: number, b: number, c: number, d: number, e: number) => [number, number, number, number];
    readonly formatCycleLabel: (a: number, b: number, c: number) => [number, number, number, number];
    readonly formatDayLabel: (a: number, b: number, c: number, d: number) => [number, number];
    readonly formatMonthLabel: (a: number, b: number) => [number, number];
    readonly formatRupiah: (a: number, b: number) => [number, number];
    readonly getCycleMonthKey: (a: number, b: number, c: number) => [number, number, number, number];
    readonly getNextMonthKey: (a: number, b: number) => [number, number, number, number];
    readonly getPreviousMonthKey: (a: number, b: number) => [number, number, number, number];
    readonly normalizeRecoveryPhrase: (a: number, b: number) => [number, number];
    readonly parseBackupJson: (a: number, b: number, c: number) => [number, number, number, number];
    readonly parseReceiptTextJson: (a: number, b: number) => [number, number, number, number];
    readonly parseRupiahDigits: (a: number, b: number) => number;
    readonly parseSharedWalletPack: (a: number, b: number, c: number) => [number, number, number, number];
    readonly rankFavoriteCategoriesJson: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number, number, number];
    readonly sanitizeCsvCell: (a: number, b: number) => [number, number];
    readonly serializeBackupJson: (a: number, b: number, c: number) => [number, number, number, number];
    readonly serializeSharedWalletPack: (a: number, b: number, c: number) => [number, number, number, number];
    readonly toMonthKey: (a: number, b: number) => [number, number, number, number];
    readonly validateDebtInputJson: (a: number, b: number) => [number, number, number, number];
    readonly validateRecoveryPhrase: (a: number, b: number) => number;
    readonly validateRecurringInputJson: (a: number, b: number) => [number, number, number, number];
    readonly validateSavingsGoalInputJson: (a: number, b: number) => [number, number, number, number];
    readonly validateTransactionInputJson: (a: number, b: number) => [number, number, number, number];
    readonly verifyPinJson: (a: number, b: number, c: number, d: number) => [number, number, number];
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __wbindgen_malloc: (a: number, b: number) => number;
    readonly __wbindgen_realloc: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_free: (a: number, b: number, c: number) => void;
    readonly __externref_table_dealloc: (a: number) => void;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;

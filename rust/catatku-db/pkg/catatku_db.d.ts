/* tslint:disable */
/* eslint-disable */

export class CatatkuWasmDb {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    addTransactionJson(input_json: string): Promise<string>;
    contributeSavingsGoalJson(goal_id: string, delta_amount: number): Promise<string>;
    copyBudgetsFromPreviousMonthJson(target_month: string): Promise<string>;
    createBookmarkJson(input_json: string): Promise<string>;
    createCategoryJson(input_json: string): Promise<string>;
    createDebtJson(input_json: string): Promise<string>;
    createRecurringRuleJson(input_json: string): Promise<string>;
    createSavingsGoalJson(input_json: string): Promise<string>;
    createWalletJson(input_json: string): Promise<string>;
    deleteBookmark(id: string): Promise<void>;
    deleteBudget(id: string): Promise<void>;
    deleteCategoryIfUnused(id: string): Promise<void>;
    deleteDebt(debt_id: string): Promise<void>;
    deleteRecurringRule(id: string): Promise<void>;
    deleteSavingsGoal(goal_id: string): Promise<void>;
    deleteTransactionJson(id: string): Promise<string>;
    loadLedgerSnapshotJson(): Promise<string>;
    mergeSharedWalletPackJson(pack_json: string): Promise<string>;
    static open(db_name: string): Promise<CatatkuWasmDb>;
    recordDebtPaymentJson(debt_id: string, amount: number): Promise<string>;
    recordDueRecurringRuleJson(rule_id: string, record_date: string): Promise<string>;
    renameCategoryJson(id: string, new_name: string): Promise<string>;
    restoreBackupSnapshotJson(payload_json: string): Promise<void>;
    restoreTransactionJson(tx_json: string): Promise<string>;
    revision(): number;
    seedInitialData(): Promise<void>;
    setCategoryHiddenJson(id: string, is_hidden: boolean): Promise<string>;
    setCycleStartDay(day: number): void;
    updateTransactionJson(id: string, patch_json: string): Promise<string>;
    updateWalletJson(id: string, patch_json: string): Promise<string>;
    upsertBudgetJson(input_json: string): Promise<string>;
}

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

export function getDevDatasetSnapshotJson(mode: string, now_ms: number): string;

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
    readonly __wbg_catatkuwasmdb_free: (a: number, b: number) => void;
    readonly advanceNextDate: (a: number, b: number, c: number, d: number) => [number, number, number, number];
    readonly assertValidPin: (a: number, b: number) => [number, number, number, number];
    readonly assertValidRupiah: (a: number, b: number, c: number) => [number, number, number];
    readonly base64UrlToBytes: (a: number, b: number) => [number, number, number, number];
    readonly buildTransactionRowModelJson: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number) => [number, number, number, number];
    readonly bytesToBase64Url: (a: number, b: number) => [number, number];
    readonly catatkuwasmdb_addTransactionJson: (a: number, b: number, c: number) => any;
    readonly catatkuwasmdb_contributeSavingsGoalJson: (a: number, b: number, c: number, d: number) => any;
    readonly catatkuwasmdb_copyBudgetsFromPreviousMonthJson: (a: number, b: number, c: number) => any;
    readonly catatkuwasmdb_createBookmarkJson: (a: number, b: number, c: number) => any;
    readonly catatkuwasmdb_createCategoryJson: (a: number, b: number, c: number) => any;
    readonly catatkuwasmdb_createDebtJson: (a: number, b: number, c: number) => any;
    readonly catatkuwasmdb_createRecurringRuleJson: (a: number, b: number, c: number) => any;
    readonly catatkuwasmdb_createSavingsGoalJson: (a: number, b: number, c: number) => any;
    readonly catatkuwasmdb_createWalletJson: (a: number, b: number, c: number) => any;
    readonly catatkuwasmdb_deleteBookmark: (a: number, b: number, c: number) => any;
    readonly catatkuwasmdb_deleteBudget: (a: number, b: number, c: number) => any;
    readonly catatkuwasmdb_deleteCategoryIfUnused: (a: number, b: number, c: number) => any;
    readonly catatkuwasmdb_deleteDebt: (a: number, b: number, c: number) => any;
    readonly catatkuwasmdb_deleteRecurringRule: (a: number, b: number, c: number) => any;
    readonly catatkuwasmdb_deleteSavingsGoal: (a: number, b: number, c: number) => any;
    readonly catatkuwasmdb_deleteTransactionJson: (a: number, b: number, c: number) => any;
    readonly catatkuwasmdb_loadLedgerSnapshotJson: (a: number) => any;
    readonly catatkuwasmdb_mergeSharedWalletPackJson: (a: number, b: number, c: number) => any;
    readonly catatkuwasmdb_open: (a: number, b: number) => any;
    readonly catatkuwasmdb_recordDebtPaymentJson: (a: number, b: number, c: number, d: number) => any;
    readonly catatkuwasmdb_recordDueRecurringRuleJson: (a: number, b: number, c: number, d: number, e: number) => any;
    readonly catatkuwasmdb_renameCategoryJson: (a: number, b: number, c: number, d: number, e: number) => any;
    readonly catatkuwasmdb_restoreBackupSnapshotJson: (a: number, b: number, c: number) => any;
    readonly catatkuwasmdb_restoreTransactionJson: (a: number, b: number, c: number) => any;
    readonly catatkuwasmdb_revision: (a: number) => number;
    readonly catatkuwasmdb_seedInitialData: (a: number) => any;
    readonly catatkuwasmdb_setCategoryHiddenJson: (a: number, b: number, c: number, d: number) => any;
    readonly catatkuwasmdb_setCycleStartDay: (a: number, b: number) => void;
    readonly catatkuwasmdb_updateTransactionJson: (a: number, b: number, c: number, d: number, e: number) => any;
    readonly catatkuwasmdb_updateWalletJson: (a: number, b: number, c: number, d: number, e: number) => any;
    readonly catatkuwasmdb_upsertBudgetJson: (a: number, b: number, c: number) => any;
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
    readonly getDevDatasetSnapshotJson: (a: number, b: number, c: number) => [number, number, number, number];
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
    readonly wasm_bindgen_5250fd6ed7aeca90___convert__closures_____invoke___js_sys_8474032e6bed6b4a___Function_fn_wasm_bindgen_5250fd6ed7aeca90___JsValue_____wasm_bindgen_5250fd6ed7aeca90___sys__Undefined___js_sys_8474032e6bed6b4a___Function_fn_wasm_bindgen_5250fd6ed7aeca90___JsValue_____wasm_bindgen_5250fd6ed7aeca90___sys__Undefined_______true_: (a: number, b: number, c: any, d: any) => void;
    readonly wasm_bindgen_5250fd6ed7aeca90___convert__closures_____invoke___wasm_bindgen_5250fd6ed7aeca90___JsValue__core_6a51abefd5362b2___result__Result_____wasm_bindgen_5250fd6ed7aeca90___JsError___true_: (a: number, b: number, c: any) => [number, number];
    readonly wasm_bindgen_5250fd6ed7aeca90___convert__closures_____invoke___web_sys_4222e73753498293___features__gen_Event__Event______true_: (a: number, b: number, c: any) => void;
    readonly wasm_bindgen_5250fd6ed7aeca90___convert__closures_____invoke___web_sys_4222e73753498293___features__gen_IdbVersionChangeEvent__IdbVersionChangeEvent______true_: (a: number, b: number, c: any) => void;
    readonly __wbindgen_malloc: (a: number, b: number) => number;
    readonly __wbindgen_realloc: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_free: (a: number, b: number, c: number) => void;
    readonly __wbindgen_exn_store: (a: number) => void;
    readonly __externref_table_alloc: () => number;
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __wbindgen_destroy_closure: (a: number, b: number) => void;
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

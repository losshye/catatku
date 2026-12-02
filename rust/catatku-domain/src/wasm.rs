//! `wasm-bindgen` entrypoints for browser/Node WASM delivery.

#![forbid(unsafe_code)]

use crate::analytics::{
    BudgetProgress, HistoryFilter, RowDisplayMode, build_transaction_row_model,
    compute_budget_progress, compute_category_breakdown, compute_six_month_trend,
    compute_total_remaining_budget, filter_and_group_transactions,
};
use crate::core::{
    advance_next_date, assert_valid_pin, assert_valid_rupiah, clamp_cycle_start_day,
    compute_all_wallet_balances, compute_debt_summary, compute_monthly_summary,
    compute_savings_progress, compute_wallet_balance, filter_categories_for_transaction,
    format_cycle_label, format_day_label, format_month_label, format_rupiah, get_cycle_month_key,
    get_next_month_key, get_previous_month_key, normalize_recovery_phrase, parse_receipt_text,
    parse_rupiah_digits, rank_favorite_categories, to_month_key, validate_debt_input,
    validate_recovery_phrase, validate_recurring_input, validate_savings_goal_input,
    validate_transaction_input, verify_pin,
};
use crate::serialization::{
    BackupData, SharedWalletPackInput, base64_url_to_bytes, bytes_to_base64_url,
    export_transactions_to_csv, parse_backup_json, parse_shared_wallet_pack, sanitize_csv_cell,
    serialize_backup_json, serialize_shared_wallet_pack,
};
use crate::types::{
    Budget, Category, DebtRecord, PinRecord, RecurringFrequency, SavingsGoal, Transaction,
    TransactionType, Wallet,
};
use std::collections::HashMap;
use wasm_bindgen::prelude::*;

fn to_js_err(e: impl std::fmt::Display) -> JsValue {
    JsValue::from_str(&e.to_string())
}

#[wasm_bindgen(js_name = "formatRupiah")]
pub fn wasm_format_rupiah(amount: f64, signed: bool) -> String {
    let safe = if amount.is_finite() {
        amount.trunc() as i64
    } else {
        0
    };
    format_rupiah(safe, signed)
}

#[wasm_bindgen(js_name = "parseRupiahDigits")]
pub fn wasm_parse_rupiah_digits(raw: &str) -> f64 {
    parse_rupiah_digits(raw) as f64
}

#[wasm_bindgen(js_name = "assertValidRupiah")]
pub fn wasm_assert_valid_rupiah(
    amount: f64,
    allow_zero: bool,
    allow_negative: bool,
) -> Result<f64, JsValue> {
    if !amount.is_finite() || amount.fract() != 0.0 {
        return Err(to_js_err(
            "Nominal harus berupa bilangan bulat rupiah yang valid.",
        ));
    }
    assert_valid_rupiah(amount as i64, allow_zero, allow_negative)
        .map(|v| v as f64)
        .map_err(to_js_err)
}

#[wasm_bindgen(js_name = "toMonthKey")]
pub fn wasm_to_month_key(date_str: &str) -> Result<String, JsValue> {
    to_month_key(date_str).map_err(to_js_err)
}

#[wasm_bindgen(js_name = "getPreviousMonthKey")]
pub fn wasm_get_previous_month_key(month: &str) -> Result<String, JsValue> {
    get_previous_month_key(month).map_err(to_js_err)
}

#[wasm_bindgen(js_name = "getNextMonthKey")]
pub fn wasm_get_next_month_key(month: &str) -> Result<String, JsValue> {
    get_next_month_key(month).map_err(to_js_err)
}

#[wasm_bindgen(js_name = "formatMonthLabel")]
pub fn wasm_format_month_label(month: &str) -> String {
    format_month_label(month)
}

#[wasm_bindgen(js_name = "clampCycleStartDay")]
pub fn wasm_clamp_cycle_start_day(day: i32) -> i32 {
    clamp_cycle_start_day(day)
}

#[wasm_bindgen(js_name = "getCycleMonthKey")]
pub fn wasm_get_cycle_month_key(date_str: &str, start_day: i32) -> Result<String, JsValue> {
    get_cycle_month_key(date_str, start_day).map_err(to_js_err)
}

#[wasm_bindgen(js_name = "formatCycleLabel")]
pub fn wasm_format_cycle_label(cycle_month: &str, start_day: i32) -> Result<String, JsValue> {
    format_cycle_label(cycle_month, start_day).map_err(to_js_err)
}

#[wasm_bindgen(js_name = "formatDayLabel")]
pub fn wasm_format_day_label(date_str: &str, today: Option<String>) -> String {
    format_day_label(date_str, today.as_deref())
}

#[wasm_bindgen(js_name = "assertValidPin")]
pub fn wasm_assert_valid_pin(pin: &str) -> Result<String, JsValue> {
    assert_valid_pin(pin).map_err(to_js_err)
}

#[wasm_bindgen(js_name = "verifyPinJson")]
pub fn wasm_verify_pin_json(pin: &str, record_json: &str) -> Result<bool, JsValue> {
    let record: PinRecord = serde_json::from_str(record_json).map_err(to_js_err)?;
    Ok(verify_pin(pin, &record))
}

#[wasm_bindgen(js_name = "normalizeRecoveryPhrase")]
pub fn wasm_normalize_recovery_phrase(raw: &str) -> String {
    normalize_recovery_phrase(raw)
}

#[wasm_bindgen(js_name = "validateRecoveryPhrase")]
pub fn wasm_validate_recovery_phrase(raw: &str) -> bool {
    validate_recovery_phrase(raw)
}

#[wasm_bindgen(js_name = "parseReceiptTextJson")]
pub fn wasm_parse_receipt_text_json(raw_text: &str) -> Result<String, JsValue> {
    serde_json::to_string(&parse_receipt_text(raw_text)).map_err(to_js_err)
}

#[wasm_bindgen(js_name = "sanitizeCsvCell")]
pub fn wasm_sanitize_csv_cell(raw: &str) -> String {
    sanitize_csv_cell(raw)
}

#[wasm_bindgen(js_name = "bytesToBase64Url")]
pub fn wasm_bytes_to_base64_url(bytes: &[u8]) -> String {
    bytes_to_base64_url(bytes)
}

#[wasm_bindgen(js_name = "base64UrlToBytes")]
pub fn wasm_base64_url_to_bytes(value: &str) -> Result<Vec<u8>, JsValue> {
    base64_url_to_bytes(value).map_err(to_js_err)
}

#[wasm_bindgen(js_name = "advanceNextDate")]
pub fn wasm_advance_next_date(date_str: &str, frequency: &str) -> Result<String, JsValue> {
    let freq = match frequency {
        "daily" => RecurringFrequency::Daily,
        "weekly" => RecurringFrequency::Weekly,
        _ => RecurringFrequency::Monthly,
    };
    advance_next_date(date_str, freq).map_err(to_js_err)
}

#[wasm_bindgen(js_name = "computeAllWalletBalancesJson")]
pub fn wasm_compute_all_wallet_balances_json(
    wallets_json: &str,
    transactions_json: &str,
) -> Result<String, JsValue> {
    let wallets: Vec<Wallet> = serde_json::from_str(wallets_json).map_err(to_js_err)?;
    let txs: Vec<Transaction> = serde_json::from_str(transactions_json).map_err(to_js_err)?;
    serde_json::to_string(&compute_all_wallet_balances(&wallets, &txs)).map_err(to_js_err)
}

#[wasm_bindgen(js_name = "computeWalletBalanceJson")]
pub fn wasm_compute_wallet_balance_json(
    wallet_json: &str,
    transactions_json: &str,
) -> Result<f64, JsValue> {
    let wallet: Wallet = serde_json::from_str(wallet_json).map_err(to_js_err)?;
    let txs: Vec<Transaction> = serde_json::from_str(transactions_json).map_err(to_js_err)?;
    Ok(compute_wallet_balance(&wallet, &txs) as f64)
}

#[wasm_bindgen(js_name = "computeBudgetProgressJson")]
pub fn wasm_compute_budget_progress_json(
    budget_json: &str,
    transactions_json: &str,
    cycle_start_day: i32,
) -> Result<String, JsValue> {
    let budget: Budget = serde_json::from_str(budget_json).map_err(to_js_err)?;
    let txs: Vec<Transaction> = serde_json::from_str(transactions_json).map_err(to_js_err)?;
    let progress = compute_budget_progress(&budget, &txs, cycle_start_day).map_err(to_js_err)?;
    serde_json::to_string(&progress).map_err(to_js_err)
}

#[wasm_bindgen(js_name = "computeTotalRemainingBudgetJson")]
pub fn wasm_compute_total_remaining_budget_json(progress_list_json: &str) -> Result<f64, JsValue> {
    let list: Vec<BudgetProgress> = serde_json::from_str(progress_list_json).map_err(to_js_err)?;
    Ok(compute_total_remaining_budget(&list) as f64)
}

#[wasm_bindgen(js_name = "computeMonthlySummaryJson")]
pub fn wasm_compute_monthly_summary_json(
    transactions_json: &str,
    month: &str,
    today: &str,
    cycle_start_day: i32,
) -> Result<String, JsValue> {
    let txs: Vec<Transaction> = serde_json::from_str(transactions_json).map_err(to_js_err)?;
    let summary = compute_monthly_summary(&txs, month, today, cycle_start_day).map_err(to_js_err)?;
    serde_json::to_string(&summary).map_err(to_js_err)
}

#[wasm_bindgen(js_name = "filterAndGroupTransactionsJson")]
pub fn wasm_filter_and_group_transactions_json(
    transactions_json: &str,
    filter_json: &str,
    categories_json: &str,
) -> Result<String, JsValue> {
    let txs: Vec<Transaction> = serde_json::from_str(transactions_json).map_err(to_js_err)?;
    let filter: HistoryFilter = serde_json::from_str(filter_json).map_err(to_js_err)?;
    let categories: Vec<Category> = serde_json::from_str(categories_json).map_err(to_js_err)?;
    let map: HashMap<String, Category> = categories.into_iter().map(|c| (c.id.clone(), c)).collect();
    let groups = filter_and_group_transactions(&txs, &filter, &map);
    serde_json::to_string(&groups).map_err(to_js_err)
}

#[wasm_bindgen(js_name = "computeCategoryBreakdownJson")]
pub fn wasm_compute_category_breakdown_json(
    transactions_json: &str,
    categories_json: &str,
    month: &str,
    cycle_start_day: i32,
) -> Result<String, JsValue> {
    let txs: Vec<Transaction> = serde_json::from_str(transactions_json).map_err(to_js_err)?;
    let categories: Vec<Category> = serde_json::from_str(categories_json).map_err(to_js_err)?;
    let map: HashMap<String, Category> = categories.into_iter().map(|c| (c.id.clone(), c)).collect();
    let items = compute_category_breakdown(&txs, &map, month, cycle_start_day).map_err(to_js_err)?;
    serde_json::to_string(&items).map_err(to_js_err)
}

#[wasm_bindgen(js_name = "computeSixMonthTrendJson")]
pub fn wasm_compute_six_month_trend_json(
    transactions_json: &str,
    end_month: &str,
    cycle_start_day: i32,
) -> Result<String, JsValue> {
    let txs: Vec<Transaction> = serde_json::from_str(transactions_json).map_err(to_js_err)?;
    let trend = compute_six_month_trend(&txs, end_month, cycle_start_day).map_err(to_js_err)?;
    serde_json::to_string(&trend).map_err(to_js_err)
}

#[wasm_bindgen(js_name = "computeSavingsProgressJson")]
pub fn wasm_compute_savings_progress_json(goal_json: &str, today: &str) -> Result<String, JsValue> {
    let goal: SavingsGoal = serde_json::from_str(goal_json).map_err(to_js_err)?;
    let progress = compute_savings_progress(&goal, today).map_err(to_js_err)?;
    serde_json::to_string(&progress).map_err(to_js_err)
}

#[wasm_bindgen(js_name = "computeDebtSummaryJson")]
pub fn wasm_compute_debt_summary_json(debts_json: &str) -> Result<String, JsValue> {
    let debts: Vec<DebtRecord> = serde_json::from_str(debts_json).map_err(to_js_err)?;
    serde_json::to_string(&compute_debt_summary(&debts)).map_err(to_js_err)
}

#[wasm_bindgen(js_name = "exportTransactionsToCsvJson")]
pub fn wasm_export_transactions_to_csv_json(
    transactions_json: &str,
    categories_json: &str,
    wallets_json: &str,
) -> Result<String, JsValue> {
    let txs: Vec<Transaction> = serde_json::from_str(transactions_json).map_err(to_js_err)?;
    let categories: Vec<Category> = serde_json::from_str(categories_json).map_err(to_js_err)?;
    let wallets: Vec<Wallet> = serde_json::from_str(wallets_json).map_err(to_js_err)?;
    let c_map = categories.into_iter().map(|c| (c.id.clone(), c)).collect();
    let w_map = wallets.into_iter().map(|w| (w.id.clone(), w)).collect();
    Ok(export_transactions_to_csv(&txs, &c_map, &w_map))
}

#[wasm_bindgen(js_name = "serializeBackupJson")]
pub fn wasm_serialize_backup_json(data_json: &str, now_ms: f64) -> Result<String, JsValue> {
    let data: BackupData = serde_json::from_str(data_json).map_err(to_js_err)?;
    serialize_backup_json(&data, now_ms as i64).map_err(to_js_err)
}

#[wasm_bindgen(js_name = "parseBackupJson")]
pub fn wasm_parse_backup_json(raw_text: &str, now_ms: f64) -> Result<String, JsValue> {
    let payload = parse_backup_json(raw_text, now_ms as i64).map_err(to_js_err)?;
    serde_json::to_string(&payload).map_err(to_js_err)
}

#[wasm_bindgen(js_name = "serializeSharedWalletPack")]
pub fn wasm_serialize_shared_wallet_pack(input_json: &str, now_ms: f64) -> Result<String, JsValue> {
    let input: SharedWalletPackInput = serde_json::from_str(input_json).map_err(to_js_err)?;
    serialize_shared_wallet_pack(&input, now_ms as i64).map_err(to_js_err)
}

#[wasm_bindgen(js_name = "parseSharedWalletPack")]
pub fn wasm_parse_shared_wallet_pack(raw_text: &str, now_ms: f64) -> Result<String, JsValue> {
    let pack = parse_shared_wallet_pack(raw_text, now_ms as i64).map_err(to_js_err)?;
    serde_json::to_string(&pack).map_err(to_js_err)
}

#[wasm_bindgen(js_name = "buildTransactionRowModelJson")]
pub fn wasm_build_transaction_row_model_json(
    tx_json: &str,
    categories_json: &str,
    wallets_json: &str,
    mode: &str,
    today: Option<String>,
) -> Result<String, JsValue> {
    let tx: Transaction = serde_json::from_str(tx_json).map_err(to_js_err)?;
    let categories: Vec<Category> = serde_json::from_str(categories_json).map_err(to_js_err)?;
    let wallets: Vec<Wallet> = serde_json::from_str(wallets_json).map_err(to_js_err)?;
    let c_map = categories.into_iter().map(|c| (c.id.clone(), c)).collect();
    let w_map = wallets.into_iter().map(|w| (w.id.clone(), w)).collect();
    let row_mode = if mode == "home" {
        RowDisplayMode::Home
    } else {
        RowDisplayMode::History
    };
    let model = build_transaction_row_model(&tx, &c_map, &w_map, row_mode, today.as_deref());
    serde_json::to_string(&model).map_err(to_js_err)
}

#[wasm_bindgen(js_name = "rankFavoriteCategoriesJson")]
pub fn wasm_rank_favorite_categories_json(
    categories_json: &str,
    transactions_json: &str,
    tx_type: &str,
) -> Result<String, JsValue> {
    let categories: Vec<Category> = serde_json::from_str(categories_json).map_err(to_js_err)?;
    let txs: Vec<Transaction> = serde_json::from_str(transactions_json).map_err(to_js_err)?;
    let t = if tx_type == "income" {
        TransactionType::Income
    } else {
        TransactionType::Expense
    };
    serde_json::to_string(&rank_favorite_categories(&categories, &txs, t)).map_err(to_js_err)
}

#[wasm_bindgen(js_name = "filterCategoriesJson")]
pub fn wasm_filter_categories_json(
    categories_json: &str,
    tx_type: &str,
    include_hidden: bool,
) -> Result<String, JsValue> {
    let categories: Vec<Category> = serde_json::from_str(categories_json).map_err(to_js_err)?;
    let t = if tx_type == "income" {
        TransactionType::Income
    } else {
        TransactionType::Expense
    };
    serde_json::to_string(&filter_categories_for_transaction(
        &categories,
        t,
        include_hidden,
    ))
    .map_err(to_js_err)
}

#[wasm_bindgen(js_name = "validateTransactionInputJson")]
pub fn wasm_validate_transaction_input_json(input_json: &str) -> Result<String, JsValue> {
    let input = serde_json::from_str(input_json).map_err(to_js_err)?;
    let valid = validate_transaction_input(&input).map_err(to_js_err)?;
    serde_json::to_string(&valid).map_err(to_js_err)
}

#[wasm_bindgen(js_name = "validateDebtInputJson")]
pub fn wasm_validate_debt_input_json(input_json: &str) -> Result<String, JsValue> {
    let input = serde_json::from_str(input_json).map_err(to_js_err)?;
    let valid = validate_debt_input(&input).map_err(to_js_err)?;
    serde_json::to_string(&valid).map_err(to_js_err)
}

#[wasm_bindgen(js_name = "validateRecurringInputJson")]
pub fn wasm_validate_recurring_input_json(input_json: &str) -> Result<String, JsValue> {
    let input = serde_json::from_str(input_json).map_err(to_js_err)?;
    let valid = validate_recurring_input(&input).map_err(to_js_err)?;
    serde_json::to_string(&valid).map_err(to_js_err)
}

#[wasm_bindgen(js_name = "validateSavingsGoalInputJson")]
pub fn wasm_validate_savings_goal_input_json(input_json: &str) -> Result<String, JsValue> {
    let input = serde_json::from_str(input_json).map_err(to_js_err)?;
    let valid = validate_savings_goal_input(&input).map_err(to_js_err)?;
    serde_json::to_string(&valid).map_err(to_js_err)
}

//! Export, backup JSON, shared wallet pack, and base64url serialization.
//! Ports `export.ts`, `sharedPack.ts`, and `vaultCrypto.ts` (base64url).

#![forbid(unsafe_code)]

use crate::core::{
    MAX_SAFE_INTEGER, assert_valid_rupiah_f64, format_iso_utc_from_ms, js_trim, parse_yyyy_mm,
    parse_yyyy_mm_dd, slice_utf16_lossy,
};
use crate::types::{
    Budget, Category, CategoryType, DebtDirection, DebtRecord, RecurringFrequency, RecurringRule,
    SavingsGoal, Transaction, TransactionBookmark, TransactionSplit, TransactionType, Wallet,
    WalletType,
};
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};
use std::collections::{HashMap, HashSet};

// ---------------------------------------------------------------------------
// CSV export
// ---------------------------------------------------------------------------

pub fn sanitize_csv_cell(raw: &str) -> String {
    let neutralized = match raw.chars().next() {
        Some('=' | '+' | '-' | '@' | '\t' | '\r') => format!("'{raw}"),
        _ => raw.to_string(),
    };
    if neutralized.contains(['"', ',', '\r', '\n']) {
        let escaped = neutralized.replace('"', "\"\"");
        format!("\"{escaped}\"")
    } else {
        neutralized
    }
}

pub fn export_transactions_to_csv(
    transactions: &[Transaction],
    categories_by_id: &HashMap<String, Category>,
    wallets_by_id: &HashMap<String, Wallet>,
) -> String {
    let mut lines: Vec<String> = Vec::with_capacity(transactions.len() + 1);
    lines.push("Tanggal,Jenis,Kategori,Dompet,Dompet Tujuan,Nominal,Catatan".to_string());

    for tx in transactions {
        let category_name = if tx.tx_type == TransactionType::Transfer {
            "Transfer"
        } else if let Some(ref cat_id) = tx.category_id {
            categories_by_id
                .get(cat_id)
                .map_or("", |c| c.name.as_str())
        } else {
            ""
        };
        let wallet_name = wallets_by_id
            .get(&tx.wallet_id)
            .map_or("", |w| w.name.as_str());
        let to_wallet_name = tx
            .to_wallet_id
            .as_ref()
            .and_then(|id| wallets_by_id.get(id))
            .map_or("", |w| w.name.as_str());
        let type_label = match tx.tx_type {
            TransactionType::Expense => "Pengeluaran",
            TransactionType::Income => "Pemasukan",
            TransactionType::Transfer => "Transfer",
        };
        let amount_str = tx.amount.to_string();

        lines.push(
            [
                sanitize_csv_cell(&tx.date),
                sanitize_csv_cell(type_label),
                sanitize_csv_cell(category_name),
                sanitize_csv_cell(wallet_name),
                sanitize_csv_cell(to_wallet_name),
                sanitize_csv_cell(&amount_str),
                sanitize_csv_cell(&tx.note),
            ]
            .join(","),
        );
    }

    format!("\u{FEFF}{}", lines.join("\r\n"))
}

// ---------------------------------------------------------------------------
// Backup JSON
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BackupData {
    pub wallets: Vec<Wallet>,
    pub categories: Vec<Category>,
    pub transactions: Vec<Transaction>,
    pub budgets: Vec<Budget>,
    #[serde(default)]
    pub recurring: Vec<RecurringRule>,
    #[serde(default)]
    pub savings_goals: Vec<SavingsGoal>,
    #[serde(default)]
    pub bookmarks: Vec<TransactionBookmark>,
    #[serde(default)]
    pub debts: Vec<DebtRecord>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BackupPayload {
    pub version: u32,
    pub exported_at: String,
    pub wallets: Vec<Wallet>,
    pub categories: Vec<Category>,
    pub transactions: Vec<Transaction>,
    pub budgets: Vec<Budget>,
    pub recurring: Vec<RecurringRule>,
    pub savings_goals: Vec<SavingsGoal>,
    pub bookmarks: Vec<TransactionBookmark>,
    pub debts: Vec<DebtRecord>,
}

pub fn serialize_backup_json(data: &BackupData, now_ms: i64) -> Result<String, String> {
    let payload = BackupPayload {
        version: 1,
        exported_at: format_iso_utc_from_ms(now_ms),
        wallets: data.wallets.clone(),
        categories: data.categories.clone(),
        transactions: data.transactions.clone(),
        budgets: data.budgets.clone(),
        recurring: data.recurring.clone(),
        savings_goals: data.savings_goals.clone(),
        bookmarks: data.bookmarks.clone(),
        debts: data.debts.clone(),
    };
    serde_json::to_string_pretty(&payload).map_err(|e| e.to_string())
}

fn assert_non_empty_str(val: Option<&Value>, field: &str) -> Result<String, String> {
    match val.and_then(Value::as_str) {
        Some(s) if !js_trim(s).is_empty() => Ok(s.to_string()),
        _ => Err(format!("Field {field} tidak valid")),
    }
}

fn assert_safe_timestamp(val: Option<&Value>, field: &str) -> Result<i64, String> {
    let Some(n) = val.and_then(Value::as_f64) else {
        return Err(format!("Timestamp {field} tidak valid"));
    };
    if !n.is_finite() || n.fract() != 0.0 || n < 0.0 || n > MAX_SAFE_INTEGER as f64 {
        return Err(format!("Timestamp {field} tidak valid"));
    }
    Ok(n as i64)
}

fn as_obj<'a>(v: &'a Value, err: &str) -> Result<&'a Map<String, Value>, String> {
    v.as_object().ok_or_else(|| err.to_string())
}

fn parse_wallet_type(v: Option<&Value>) -> Result<WalletType, String> {
    match v.and_then(Value::as_str) {
        Some("cash") => Ok(WalletType::Cash),
        Some("bank") => Ok(WalletType::Bank),
        Some("ewallet") => Ok(WalletType::Ewallet),
        _ => Err("Jenis dompet tidak valid".into()),
    }
}

fn parse_category_type(v: Option<&Value>) -> Result<CategoryType, String> {
    match v.and_then(Value::as_str) {
        Some("expense") => Ok(CategoryType::Expense),
        Some("income") => Ok(CategoryType::Income),
        Some("both") => Ok(CategoryType::Both),
        _ => Err("Jenis kategori tidak valid".into()),
    }
}

fn parse_tx_type(v: Option<&Value>, err: &str) -> Result<TransactionType, String> {
    match v.and_then(Value::as_str) {
        Some("expense") => Ok(TransactionType::Expense),
        Some("income") => Ok(TransactionType::Income),
        Some("transfer") => Ok(TransactionType::Transfer),
        _ => Err(err.to_string()),
    }
}

fn validate_wallet_val(raw: &Value) -> Result<Wallet, String> {
    let obj = as_obj(raw, "Data dompet tidak valid")?;
    let id = assert_non_empty_str(obj.get("id"), "wallet.id")?;
    let name = assert_non_empty_str(obj.get("name"), "wallet.name")?;
    let wallet_type = parse_wallet_type(obj.get("type"))?;
    let init_f = obj
        .get("initialBalance")
        .and_then(Value::as_f64)
        .unwrap_or(f64::NAN);
    let initial_balance = assert_valid_rupiah_f64(init_f, true, false)?;
    let created_at = assert_safe_timestamp(obj.get("createdAt"), "wallet.createdAt")?;
    Ok(Wallet {
        id,
        name,
        wallet_type,
        initial_balance,
        created_at,
    })
}

fn validate_category_val(raw: &Value) -> Result<Category, String> {
    let obj = as_obj(raw, "Data kategori tidak valid")?;
    let id = assert_non_empty_str(obj.get("id"), "category.id")?;
    let name = assert_non_empty_str(obj.get("name"), "category.name")?;
    let icon = obj
        .get("icon")
        .and_then(Value::as_str)
        .unwrap_or("")
        .to_string();
    let category_type = parse_category_type(obj.get("type"))?;
    let Some(is_default) = obj.get("isDefault").and_then(Value::as_bool) else {
        return Err("Status kategori tidak valid".into());
    };
    let Some(is_hidden) = obj.get("isHidden").and_then(Value::as_bool) else {
        return Err("Status kategori tidak valid".into());
    };
    let created_at = assert_safe_timestamp(obj.get("createdAt"), "category.createdAt")?;
    Ok(Category {
        id,
        name,
        icon,
        category_type,
        is_default,
        is_hidden,
        created_at,
    })
}

fn validate_transaction_val(raw: &Value) -> Result<Transaction, String> {
    let obj = as_obj(raw, "Data transaksi tidak valid")?;
    let id = assert_non_empty_str(obj.get("id"), "transaction.id")?;
    let tx_type = parse_tx_type(obj.get("type"), "Jenis transaksi tidak valid")?;
    let amount = assert_valid_rupiah_f64(
        obj.get("amount").and_then(Value::as_f64).unwrap_or(f64::NAN),
        false,
        false,
    )?;
    let wallet_id = assert_non_empty_str(obj.get("walletId"), "transaction.walletId")?;
    let category_id = match obj.get("categoryId") {
        Some(Value::Null) => None,
        other => Some(assert_non_empty_str(other, "transaction.categoryId")?),
    };
    let to_wallet_id = match obj.get("toWalletId") {
        Some(Value::Null) => None,
        other => Some(assert_non_empty_str(other, "transaction.toWalletId")?),
    };
    let Some(date) = obj.get("date").and_then(Value::as_str) else {
        return Err("Format tanggal transaksi tidak valid".into());
    };
    if parse_yyyy_mm_dd(date).is_none() {
        return Err("Format tanggal transaksi tidak valid".into());
    }
    let Some(note) = obj.get("note").and_then(Value::as_str) else {
        return Err("Catatan transaksi tidak valid".into());
    };
    let created_at = assert_safe_timestamp(obj.get("createdAt"), "transaction.createdAt")?;

    let splits = if let Some(splits_val) = obj.get("splits") {
        let Some(arr) = splits_val.as_array() else {
            return Err("Data split transaksi tidak valid".into());
        };
        if arr.is_empty() {
            return Err("Data split transaksi tidak valid".into());
        }
        if tx_type == TransactionType::Transfer {
            return Err("Transaksi transfer tidak mendukung split kategori".into());
        }
        let mut split_sum = 0_i64;
        let mut out = Vec::with_capacity(arr.len());
        for item in arr {
            let s_obj = as_obj(item, "Item split transaksi tidak valid")?;
            let s_cat = assert_non_empty_str(s_obj.get("categoryId"), "split.categoryId")?;
            let s_amt = assert_valid_rupiah_f64(
                s_obj.get("amount").and_then(Value::as_f64).unwrap_or(f64::NAN),
                false,
                false,
            )?;
            split_sum += s_amt;
            out.push(TransactionSplit {
                category_id: s_cat,
                amount: s_amt,
            });
        }
        if split_sum != amount {
            return Err("Jumlah split transaksi tidak sama dengan total nominal".into());
        }
        Some(out)
    } else {
        None
    };

    Ok(Transaction {
        id,
        tx_type,
        amount,
        category_id,
        wallet_id,
        to_wallet_id,
        date: date.to_string(),
        note: note.to_string(),
        created_at,
        splits,
    })
}

fn validate_budget_val(raw: &Value) -> Result<Budget, String> {
    let obj = as_obj(raw, "Data anggaran tidak valid")?;
    let id = assert_non_empty_str(obj.get("id"), "budget.id")?;
    let category_id = assert_non_empty_str(obj.get("categoryId"), "budget.categoryId")?;
    let Some(month) = obj.get("month").and_then(Value::as_str) else {
        return Err("Format bulan anggaran tidak valid".into());
    };
    if parse_yyyy_mm(month).is_none() {
        return Err("Format bulan anggaran tidak valid".into());
    }
    let limit_amount = assert_valid_rupiah_f64(
        obj.get("limitAmount")
            .and_then(Value::as_f64)
            .unwrap_or(f64::NAN),
        false,
        false,
    )?;
    Ok(Budget {
        id,
        category_id,
        month: month.to_string(),
        limit_amount,
    })
}

fn validate_recurring_val(raw: &Value) -> Result<RecurringRule, String> {
    let obj = as_obj(raw, "Data transaksi berulang tidak valid")?;
    let id = assert_non_empty_str(obj.get("id"), "recurring.id")?;
    let title = assert_non_empty_str(obj.get("title"), "recurring.title")?;
    let tx_type = match obj.get("type").and_then(Value::as_str) {
        Some("expense") => TransactionType::Expense,
        Some("income") => TransactionType::Income,
        _ => return Err("Jenis transaksi berulang tidak valid".into()),
    };
    let amount = assert_valid_rupiah_f64(
        obj.get("amount").and_then(Value::as_f64).unwrap_or(f64::NAN),
        false,
        false,
    )?;
    let category_id = assert_non_empty_str(obj.get("categoryId"), "recurring.categoryId")?;
    let wallet_id = assert_non_empty_str(obj.get("walletId"), "recurring.walletId")?;
    let frequency = match obj.get("frequency").and_then(Value::as_str) {
        Some("daily") => RecurringFrequency::Daily,
        Some("weekly") => RecurringFrequency::Weekly,
        Some("monthly") => RecurringFrequency::Monthly,
        _ => return Err("Frekuensi transaksi berulang tidak valid".into()),
    };
    let Some(next_date) = obj.get("nextDate").and_then(Value::as_str) else {
        return Err("Tanggal transaksi berulang tidak valid".into());
    };
    if parse_yyyy_mm_dd(next_date).is_none() {
        return Err("Tanggal transaksi berulang tidak valid".into());
    }
    let Some(note) = obj.get("note").and_then(Value::as_str) else {
        return Err("Status transaksi berulang tidak valid".into());
    };
    let Some(is_active) = obj.get("isActive").and_then(Value::as_bool) else {
        return Err("Status transaksi berulang tidak valid".into());
    };
    let created_at = assert_safe_timestamp(obj.get("createdAt"), "recurring.createdAt")?;
    Ok(RecurringRule {
        id,
        title,
        tx_type,
        amount,
        category_id,
        wallet_id,
        frequency,
        next_date: next_date.to_string(),
        note: note.to_string(),
        is_active,
        created_at,
    })
}

fn validate_savings_val(raw: &Value) -> Result<SavingsGoal, String> {
    let obj = as_obj(raw, "Data tujuan tabungan tidak valid")?;
    let id = assert_non_empty_str(obj.get("id"), "savingsGoal.id")?;
    let name = assert_non_empty_str(obj.get("name"), "savingsGoal.name")?;
    let target_amount = assert_valid_rupiah_f64(
        obj.get("targetAmount")
            .and_then(Value::as_f64)
            .unwrap_or(f64::NAN),
        false,
        false,
    )?;
    let current_amount = assert_valid_rupiah_f64(
        obj.get("currentAmount")
            .and_then(Value::as_f64)
            .unwrap_or(f64::NAN),
        true,
        false,
    )?;
    let Some(target_date) = obj.get("targetDate").and_then(Value::as_str) else {
        return Err("Tanggal target tabungan tidak valid".into());
    };
    if parse_yyyy_mm_dd(target_date).is_none() {
        return Err("Tanggal target tabungan tidak valid".into());
    }
    let created_at = assert_safe_timestamp(obj.get("createdAt"), "savingsGoal.createdAt")?;
    Ok(SavingsGoal {
        id,
        name,
        target_amount,
        current_amount,
        target_date: target_date.to_string(),
        created_at,
    })
}

fn validate_bookmark_val(raw: &Value) -> Result<TransactionBookmark, String> {
    let obj = as_obj(raw, "Data bookmark tidak valid")?;
    let id = assert_non_empty_str(obj.get("id"), "bookmark.id")?;
    let label = assert_non_empty_str(obj.get("label"), "bookmark.label")?;
    let tx_type = parse_tx_type(obj.get("type"), "Jenis transaksi bookmark tidak valid")?;
    let amount = assert_valid_rupiah_f64(
        obj.get("amount").and_then(Value::as_f64).unwrap_or(f64::NAN),
        false,
        false,
    )?;
    let category_id = match obj.get("categoryId") {
        Some(Value::Null) => None,
        other => Some(assert_non_empty_str(other, "bookmark.categoryId")?),
    };
    let wallet_id = assert_non_empty_str(obj.get("walletId"), "bookmark.walletId")?;
    let to_wallet_id = match obj.get("toWalletId") {
        Some(Value::Null) => None,
        other => Some(assert_non_empty_str(other, "bookmark.toWalletId")?),
    };
    let Some(note) = obj.get("note").and_then(Value::as_str) else {
        return Err("Catatan bookmark tidak valid".into());
    };
    let created_at = assert_safe_timestamp(obj.get("createdAt"), "bookmark.createdAt")?;
    Ok(TransactionBookmark {
        id,
        label,
        tx_type,
        amount,
        category_id,
        wallet_id,
        to_wallet_id,
        note: note.to_string(),
        created_at,
    })
}

fn validate_debt_val(raw: &Value) -> Result<DebtRecord, String> {
    let obj = as_obj(raw, "Data hutang tidak valid")?;
    let id = assert_non_empty_str(obj.get("id"), "debt.id")?;
    let person_name = assert_non_empty_str(obj.get("personName"), "debt.personName")?;
    let direction = match obj.get("direction").and_then(Value::as_str) {
        Some("lent") => DebtDirection::Lent,
        Some("borrowed") => DebtDirection::Borrowed,
        _ => return Err("Arah hutang tidak valid".into()),
    };
    let total_amount = assert_valid_rupiah_f64(
        obj.get("totalAmount")
            .and_then(Value::as_f64)
            .unwrap_or(f64::NAN),
        false,
        false,
    )?;
    let paid_amount = assert_valid_rupiah_f64(
        obj.get("paidAmount")
            .and_then(Value::as_f64)
            .unwrap_or(f64::NAN),
        true,
        false,
    )?;
    if paid_amount > total_amount {
        return Err("Nominal terbayar hutang melebihi total".into());
    }
    let Some(note) = obj.get("note").and_then(Value::as_str) else {
        return Err("Catatan hutang tidak valid".into());
    };
    let due_date = match obj.get("dueDate") {
        None | Some(Value::Null) => None,
        Some(Value::String(s)) if parse_yyyy_mm_dd(s).is_some() => Some(s.clone()),
        _ => return Err("Format jatuh tempo hutang tidak valid".into()),
    };
    let created_at = assert_safe_timestamp(obj.get("createdAt"), "debt.createdAt")?;
    Ok(DebtRecord {
        id,
        person_name,
        direction,
        total_amount,
        paid_amount,
        due_date,
        note: note.to_string(),
        created_at,
    })
}

pub fn parse_backup_json(raw_text: &str, now_ms: i64) -> Result<BackupPayload, String> {
    let parsed: Value = serde_json::from_str(raw_text)
        .map_err(|_| "File backup bukan JSON yang valid".to_string())?;
    let Some(obj) = parsed.as_object() else {
        return Err("Format atau versi backup tidak dikenali".into());
    };
    if obj.get("version").and_then(Value::as_u64) != Some(1) {
        return Err("Format atau versi backup tidak dikenali".into());
    }
    let (Some(w_arr), Some(c_arr), Some(t_arr), Some(b_arr)) = (
        obj.get("wallets").and_then(Value::as_array),
        obj.get("categories").and_then(Value::as_array),
        obj.get("transactions").and_then(Value::as_array),
        obj.get("budgets").and_then(Value::as_array),
    ) else {
        return Err("Struktur data backup tidak lengkap".into());
    };

    let wallets: Vec<Wallet> = w_arr
        .iter()
        .map(validate_wallet_val)
        .collect::<Result<_, _>>()?;
    let categories: Vec<Category> = c_arr
        .iter()
        .map(validate_category_val)
        .collect::<Result<_, _>>()?;
    let transactions: Vec<Transaction> = t_arr
        .iter()
        .map(validate_transaction_val)
        .collect::<Result<_, _>>()?;
    let budgets: Vec<Budget> = b_arr
        .iter()
        .map(validate_budget_val)
        .collect::<Result<_, _>>()?;
    let recurring: Vec<RecurringRule> = match obj.get("recurring").and_then(Value::as_array) {
        Some(arr) => arr
            .iter()
            .map(validate_recurring_val)
            .collect::<Result<_, _>>()?,
        None => Vec::new(),
    };
    let savings_goals: Vec<SavingsGoal> = match obj.get("savingsGoals").and_then(Value::as_array) {
        Some(arr) => arr
            .iter()
            .map(validate_savings_val)
            .collect::<Result<_, _>>()?,
        None => Vec::new(),
    };
    let bookmarks: Vec<TransactionBookmark> = match obj.get("bookmarks").and_then(Value::as_array) {
        Some(arr) => arr
            .iter()
            .map(validate_bookmark_val)
            .collect::<Result<_, _>>()?,
        None => Vec::new(),
    };
    let debts: Vec<DebtRecord> = match obj.get("debts").and_then(Value::as_array) {
        Some(arr) => arr
            .iter()
            .map(validate_debt_val)
            .collect::<Result<_, _>>()?,
        None => Vec::new(),
    };

    if wallets.is_empty() {
        return Err("Backup harus memiliki minimal 1 dompet".into());
    }

    let exported_at = obj
        .get("exportedAt")
        .and_then(Value::as_str)
        .map_or_else(|| format_iso_utc_from_ms(now_ms), str::to_string);

    Ok(BackupPayload {
        version: 1,
        exported_at,
        wallets,
        categories,
        transactions,
        budgets,
        recurring,
        savings_goals,
        bookmarks,
        debts,
    })
}

// ---------------------------------------------------------------------------
// Shared Wallet Pack (`sharedPack.ts`)
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SharedWalletPack {
    pub kind: String,
    pub version: u32,
    pub shared_by: String,
    pub exported_at: String,
    pub wallet: Wallet,
    pub categories: Vec<Category>,
    pub transactions: Vec<Transaction>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SharedWalletPackInput {
    pub shared_by: String,
    pub wallet: Wallet,
    pub categories: Vec<Category>,
    pub transactions: Vec<Transaction>,
}

pub fn serialize_shared_wallet_pack(
    input: &SharedWalletPackInput,
    now_ms: i64,
) -> Result<String, String> {
    let wallet_transactions: Vec<Transaction> = input
        .transactions
        .iter()
        .filter(|tx| tx.wallet_id == input.wallet.id && tx.tx_type != TransactionType::Transfer)
        .cloned()
        .collect();
    let used_cat_ids: HashSet<&str> = wallet_transactions
        .iter()
        .filter_map(|tx| tx.category_id.as_deref())
        .filter(|id| !id.is_empty())
        .collect();
    let used_categories: Vec<Category> = input
        .categories
        .iter()
        .filter(|c| used_cat_ids.contains(c.id.as_str()))
        .cloned()
        .collect();

    let trimmed_by = slice_utf16_lossy(js_trim(&input.shared_by), 40);
    let shared_by = if trimmed_by.is_empty() {
        "Pengguna Catatku".to_string()
    } else {
        trimmed_by
    };

    let payload = SharedWalletPack {
        kind: "catatku-shared-wallet".to_string(),
        version: 1,
        shared_by,
        exported_at: format_iso_utc_from_ms(now_ms),
        wallet: input.wallet.clone(),
        categories: used_categories,
        transactions: wallet_transactions,
    };

    serde_json::to_string_pretty(&payload).map_err(|e| e.to_string())
}

pub fn parse_shared_wallet_pack(raw_text: &str, now_ms: i64) -> Result<SharedWalletPack, String> {
    let parsed: Value = serde_json::from_str(raw_text)
        .map_err(|_| "File paket berbagi bukan JSON yang valid".to_string())?;
    let Some(obj) = parsed.as_object() else {
        return Err("File bukan paket Catatan Bersama Catatku yang valid".into());
    };
    if obj.get("kind").and_then(Value::as_str) != Some("catatku-shared-wallet")
        || obj.get("version").and_then(Value::as_u64) != Some(1)
    {
        return Err("File bukan paket Catatan Bersama Catatku yang valid".into());
    }
    let Some(wallet_val) = obj.get("wallet").filter(|v| v.is_object()) else {
        return Err("Data dompet berbagi tidak valid".into());
    };
    let wallet = validate_wallet_val(wallet_val)?;

    let (Some(cat_arr), Some(tx_arr)) = (
        obj.get("categories").and_then(Value::as_array),
        obj.get("transactions").and_then(Value::as_array),
    ) else {
        return Err("Struktur paket berbagi tidak lengkap".into());
    };

    let mut categories = Vec::with_capacity(cat_arr.len());
    for raw in cat_arr {
        let c_obj = as_obj(raw, "Data kategori berbagi tidak valid")?;
        let category_type = parse_category_type(c_obj.get("type"))?;
        let Some(is_default) = c_obj.get("isDefault").and_then(Value::as_bool) else {
            return Err("Status kategori tidak valid".into());
        };
        let Some(is_hidden) = c_obj.get("isHidden").and_then(Value::as_bool) else {
            return Err("Status kategori tidak valid".into());
        };
        categories.push(Category {
            id: assert_non_empty_str(c_obj.get("id"), "category.id")?,
            name: assert_non_empty_str(c_obj.get("name"), "category.name")?,
            icon: c_obj
                .get("icon")
                .and_then(Value::as_str)
                .unwrap_or("📌")
                .to_string(),
            category_type,
            is_default,
            is_hidden,
            created_at: assert_safe_timestamp(c_obj.get("createdAt"), "category.createdAt")?,
        });
    }

    let mut transactions = Vec::with_capacity(tx_arr.len());
    for raw in tx_arr {
        let t_obj = as_obj(raw, "Data transaksi berbagi tidak valid")?;
        let tx_type = match t_obj.get("type").and_then(Value::as_str) {
            Some("expense") => TransactionType::Expense,
            Some("income") => TransactionType::Income,
            _ => return Err("Paket berbagi hanya menerima pemasukan dan pengeluaran".into()),
        };
        let amount = assert_valid_rupiah_f64(
            t_obj.get("amount").and_then(Value::as_f64).unwrap_or(f64::NAN),
            false,
            false,
        )?;
        let Some(date) = t_obj.get("date").and_then(Value::as_str) else {
            return Err("Format tanggal transaksi berbagi tidak valid".into());
        };
        if parse_yyyy_mm_dd(date).is_none() {
            return Err("Format tanggal transaksi berbagi tidak valid".into());
        }
        let Some(note) = t_obj.get("note").and_then(Value::as_str) else {
            return Err("Catatan transaksi berbagi tidak valid".into());
        };
        let category_id = match t_obj.get("categoryId") {
            Some(Value::Null) => None,
            other => Some(assert_non_empty_str(other, "transaction.categoryId")?),
        };
        transactions.push(Transaction {
            id: assert_non_empty_str(t_obj.get("id"), "transaction.id")?,
            tx_type,
            amount,
            category_id,
            wallet_id: wallet.id.clone(),
            to_wallet_id: None,
            date: date.to_string(),
            note: note.to_string(),
            created_at: assert_safe_timestamp(t_obj.get("createdAt"), "transaction.createdAt")?,
            splits: None,
        });
    }

    let shared_by = obj
        .get("sharedBy")
        .and_then(Value::as_str)
        .map(js_trim)
        .filter(|s| !s.is_empty())
        .map_or_else(|| "Pengguna Catatku".to_string(), |s| slice_utf16_lossy(s, 40));
    let exported_at = obj
        .get("exportedAt")
        .and_then(Value::as_str)
        .map_or_else(|| format_iso_utc_from_ms(now_ms), str::to_string);

    Ok(SharedWalletPack {
        kind: "catatku-shared-wallet".to_string(),
        version: 1,
        shared_by,
        exported_at,
        wallet,
        categories,
        transactions,
    })
}

// ---------------------------------------------------------------------------
// base64url (`vaultCrypto.ts`)
// ---------------------------------------------------------------------------

const B64_URL_CHARS: &[u8; 64] =
    b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

pub fn bytes_to_base64_url(bytes: &[u8]) -> String {
    let mut out = String::with_capacity(bytes.len().div_ceil(3) * 4);
    let mut i = 0;
    while i + 3 <= bytes.len() {
        let n = (u32::from(bytes[i]) << 16)
            | (u32::from(bytes[i + 1]) << 8)
            | u32::from(bytes[i + 2]);
        out.push(B64_URL_CHARS[((n >> 18) & 0x3F) as usize] as char);
        out.push(B64_URL_CHARS[((n >> 12) & 0x3F) as usize] as char);
        out.push(B64_URL_CHARS[((n >> 6) & 0x3F) as usize] as char);
        out.push(B64_URL_CHARS[(n & 0x3F) as usize] as char);
        i += 3;
    }
    match bytes.len() - i {
        1 => {
            let n = u32::from(bytes[i]) << 16;
            out.push(B64_URL_CHARS[((n >> 18) & 0x3F) as usize] as char);
            out.push(B64_URL_CHARS[((n >> 12) & 0x3F) as usize] as char);
        }
        2 => {
            let n = (u32::from(bytes[i]) << 16) | (u32::from(bytes[i + 1]) << 8);
            out.push(B64_URL_CHARS[((n >> 18) & 0x3F) as usize] as char);
            out.push(B64_URL_CHARS[((n >> 12) & 0x3F) as usize] as char);
            out.push(B64_URL_CHARS[((n >> 6) & 0x3F) as usize] as char);
        }
        _ => {}
    }
    out
}

fn b64_val(b: u8) -> Option<u8> {
    match b {
        b'A'..=b'Z' => Some(b - b'A'),
        b'a'..=b'z' => Some(b - b'a' + 26),
        b'0'..=b'9' => Some(b - b'0' + 52),
        b'+' | b'-' => Some(62),
        b'/' | b'_' => Some(63),
        _ => None,
    }
}

pub fn base64_url_to_bytes(value: &str) -> Result<Vec<u8>, String> {
    let mut cleaned: Vec<u8> = Vec::with_capacity(value.len());
    for c in value.chars() {
        let cp = c as u32;
        if cp > 0xFF {
            return Err("InvalidCharacterError: Invalid character".into());
        }
        let b = cp as u8;
        if matches!(b, b'\t' | b'\n' | 0x0C | b'\r' | b' ') {
            continue;
        }
        cleaned.push(b);
    }
    while cleaned.ends_with(b"=") {
        cleaned.pop();
    }
    if cleaned.len() % 4 == 1 {
        return Err("InvalidCharacterError: Invalid character".into());
    }
    let mut out = Vec::with_capacity((cleaned.len() * 3) / 4);
    let mut buffer: u32 = 0;
    let mut bits: u32 = 0;
    for &b in &cleaned {
        let Some(val) = b64_val(b) else {
            return Err("InvalidCharacterError: Invalid character".into());
        };
        buffer = (buffer << 6) | u32::from(val);
        bits += 6;
        if bits >= 8 {
            bits -= 8;
            out.push(((buffer >> bits) & 0xFF) as u8);
        }
    }
    Ok(out)
}

//! Core pure domain functions: date, money, category, wallet, transaction,
//! recurring, savings, debt, pin, receipt, and recovery phrase.

#![forbid(unsafe_code)]

use crate::types::{
    Category, CategoryType, DebtDirection, DebtRecord, PinRecord, RecurringFrequency,
    RecurringRule, SavingsGoal, Transaction, TransactionSplit, TransactionType, Wallet,
};
use hmac::Hmac;
use indexmap::IndexMap;
use pbkdf2::pbkdf2;
use regex::Regex;
use serde::{Deserialize, Serialize};
use sha2::Sha256;
use std::collections::HashMap;
use std::sync::OnceLock;

pub const MAX_SAFE_INTEGER: i64 = 9_007_199_254_740_991;

pub const BULAN_ID: [&str; 12] = [
    "Januari",
    "Februari",
    "Maret",
    "April",
    "Mei",
    "Juni",
    "Juli",
    "Agustus",
    "September",
    "Oktober",
    "November",
    "Desember",
];

pub const SHORT_BULAN_ID: [&str; 12] = [
    "Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
];

pub const RECOVERY_WORDLIST: [&str; 256] = [
    "abadi", "abang", "abu", "acara", "adat", "adem", "adil", "aduk", "agama", "agar", "agen",
    "agung", "ahli", "air", "ajak", "ajar", "akal", "akar", "akhir", "akrab", "aksi", "aktif",
    "akun", "alam", "alami", "alang", "alap", "alas", "alat", "album", "alir", "alis", "alun",
    "alur", "aman", "ambil", "amis", "ampas", "ampuh", "anak", "anam", "andai", "aneh", "angin",
    "angka", "anglo", "angsa", "anting", "anyar", "apa", "apel", "api", "apik", "apung", "arah",
    "arang", "arca", "area", "aren", "aroma", "arus", "asah", "asal", "asam", "asap", "asar",
    "asli", "asri", "asuh", "atap", "atas", "atau", "atur", "aula", "aulia", "aur", "aura",
    "awal", "awan", "awas", "awet", "ayah", "ayam", "ayat", "ayo", "azab", "azan", "bab", "baca",
    "badai", "badan", "bagai", "bagan", "bagi", "bagus", "bahan", "bahu", "baik", "baja", "bajak",
    "baju", "bakal", "bakar", "bakat", "bakmi", "bakso", "bakti", "balai", "balap", "balas",
    "balik", "balok", "balon", "bambu", "ban", "bantu", "bapak", "bara", "barat", "baris", "baru",
    "basah", "basi", "basis", "bata", "batas", "batik", "batu", "bau", "bawa", "bawah", "bayam",
    "bayar", "bayi", "bebas", "bebek", "becek", "beda", "bedak", "bedil", "bekal", "bekas", "beku",
    "bela", "belah", "belas", "beli", "belok", "belum", "benah", "benar", "benci", "benda",
    "benih", "benua", "beras", "berat", "beri", "berkah", "bersih", "besar", "besi", "besok",
    "betah", "betul", "biar", "biasa", "biaya", "bibir", "bibit", "bicara", "bidan", "bidik",
    "biji", "bikin", "bilah", "bilas", "bilik", "bina", "bintang", "biru", "bisa", "bisik", "bisu",
    "blok", "bobot", "bocah", "bocor", "bodoh", "bohong", "bola", "boleh", "bolu", "bom", "bon",
    "boneka", "bongkar", "boros", "bosan", "botak", "botol", "buah", "buang", "buat", "buaya",
    "bubar", "bubuk", "bubur", "budak", "budi", "bugar", "buih", "bujur", "buka", "bukan", "bukit",
    "bukti", "buku", "bulan", "bulat", "bulu", "bumbu", "bumi", "buncis", "bunda", "bunga",
    "bungkus", "bunuh", "bunyi", "buram", "buruh", "buruk", "burung", "busa", "busuk", "busur",
    "buta", "butir", "butuh", "buyar", "cabai", "cabang", "cabut", "cacat", "cadang", "cagar",
    "cahaya", "cair", "cakap", "cakrawala", "calon", "camar", "camat", "campur", "canda", "candi",
];

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

pub(crate) fn is_js_ws(c: char) -> bool {
    matches!(
        c,
        '\u{0009}'..='\u{000D}'
            | '\u{0020}'
            | '\u{00A0}'
            | '\u{1680}'
            | '\u{2000}'..='\u{200A}'
            | '\u{2028}'
            | '\u{2029}'
            | '\u{202F}'
            | '\u{205F}'
            | '\u{3000}'
            | '\u{FEFF}'
    )
}

pub(crate) fn js_trim(s: &str) -> &str {
    s.trim_matches(is_js_ws)
}

pub(crate) fn utf16_len(s: &str) -> usize {
    s.encode_utf16().count()
}

pub(crate) fn slice_utf16_lossy(s: &str, max_units: usize) -> String {
    let units: Vec<u16> = s.encode_utf16().take(max_units).collect();
    String::from_utf16_lossy(&units)
}

pub(crate) fn is_ascii_digits(s: &str) -> bool {
    !s.is_empty() && s.bytes().all(|b| b.is_ascii_digit())
}

pub(crate) fn parse_yyyy_mm_dd(s: &str) -> Option<(i32, u32, u32)> {
    let b = s.as_bytes();
    if b.len() != 10 || b[4] != b'-' || b[7] != b'-' {
        return None;
    }
    if !is_ascii_digits(&s[0..4]) || !is_ascii_digits(&s[5..7]) || !is_ascii_digits(&s[8..10]) {
        return None;
    }
    Some((
        s[0..4].parse().ok()?,
        s[5..7].parse().ok()?,
        s[8..10].parse().ok()?,
    ))
}

pub(crate) fn parse_yyyy_mm(s: &str) -> Option<(i32, u32)> {
    let b = s.as_bytes();
    if b.len() != 7 || b[4] != b'-' {
        return None;
    }
    if !is_ascii_digits(&s[0..4]) || !is_ascii_digits(&s[5..7]) {
        return None;
    }
    Some((s[0..4].parse().ok()?, s[5..7].parse().ok()?))
}

pub(crate) fn civil_from_days(z: i64) -> (i64, u32, u32) {
    let z = z + 719_468;
    let era = if z >= 0 { z } else { z - 146_096 } / 146_097;
    let doe = (z - era * 146_097) as u64;
    let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146_096) / 365;
    let y = (yoe as i64) + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    let y = if m <= 2 { y + 1 } else { y };
    (y, m as u32, d as u32)
}

pub(crate) fn days_from_civil(y: i64, m: i64, d: i64) -> i64 {
    let y = if m <= 2 { y - 1 } else { y };
    let era = if y >= 0 { y } else { y - 399 } / 400;
    let yoe = (y - era * 400) as u64;
    let m_adj = if m > 2 { m - 3 } else { m + 9 } as u64;
    let doy = (153 * m_adj + 2) / 5 + (d as u64) - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    era * 146_097 + (doe as i64) - 719_468
}

fn is_leap_year(year: i64) -> bool {
    (year % 4 == 0 && year % 100 != 0) || (year % 400 == 0)
}

fn days_in_month(year: i64, month: u32) -> u32 {
    let full_year = if (0..=99).contains(&year) {
        1900 + year
    } else {
        year
    };
    match month {
        1 | 3 | 5 | 7 | 8 | 10 | 12 => 31,
        4 | 6 | 9 | 11 => 30,
        2 => if is_leap_year(full_year) { 29 } else { 28 },
        _ => 30,
    }
}

fn js_make_date_parts(year: i64, month0: i64, day: i64) -> (i64, u32, u32) {
    let full_year = if (0..=99).contains(&year) {
        1900 + year
    } else {
        year
    };
    let y = full_year + month0.div_euclid(12);
    let m = month0.rem_euclid(12) + 1;
    let first_of_month = days_from_civil(y, m, 1);
    civil_from_days(first_of_month + day - 1)
}

pub fn format_iso_utc_from_ms(epoch_ms: i64) -> String {
    let secs = epoch_ms.div_euclid(1000);
    let ms = epoch_ms.rem_euclid(1000);
    let days = secs.div_euclid(86_400);
    let sec_of_day = secs.rem_euclid(86_400);
    let hour = sec_of_day / 3600;
    let min = (sec_of_day % 3600) / 60;
    let sec = sec_of_day % 60;
    let (y, m, d) = civil_from_days(days);
    format!("{y:04}-{m:02}-{d:02}T{hour:02}:{min:02}:{sec:02}.{ms:03}Z")
}

// ---------------------------------------------------------------------------
// date.ts
// ---------------------------------------------------------------------------

pub fn to_local_date_string_from_ms(epoch_ms: i64) -> String {
    let days = epoch_ms.div_euclid(86_400_000);
    let (y, m, d) = civil_from_days(days);
    format!("{y}-{m:02}-{d:02}")
}

pub fn to_month_key(date_str: &str) -> Result<String, String> {
    if parse_yyyy_mm_dd(date_str).is_none() {
        return Err(format!("Format tanggal tidak valid: {date_str}"));
    }
    Ok(date_str[0..7].to_string())
}

pub fn get_previous_month_key(month: &str) -> Result<String, String> {
    let Some((year, m)) = parse_yyyy_mm(month) else {
        return Err(format!("Format bulan tidak valid: {month}"));
    };
    if m == 1 {
        Ok(format!("{}-12", year - 1))
    } else if m == 0 {
        Ok(format!("{year}--1"))
    } else {
        Ok(format!("{year}-{:02}", m - 1))
    }
}

pub fn get_next_month_key(month: &str) -> Result<String, String> {
    let Some((year, m)) = parse_yyyy_mm(month) else {
        return Err(format!("Format bulan tidak valid: {month}"));
    };
    if m == 12 {
        Ok(format!("{}-01", year + 1))
    } else {
        Ok(format!("{year}-{:02}", m + 1))
    }
}

pub fn format_month_label(month: &str) -> String {
    let Some((_, m)) = parse_yyyy_mm(month) else {
        return month.to_string();
    };
    let year_str = &month[0..4];
    let month_str = &month[5..7];
    let label = m
        .checked_sub(1)
        .and_then(|i| BULAN_ID.get(i as usize).copied())
        .unwrap_or(month_str);
    format!("{label} {year_str}")
}

pub fn clamp_cycle_start_day(day: i32) -> i32 {
    day.clamp(1, 28)
}

pub fn get_cycle_month_key(date_str: &str, start_day: i32) -> Result<String, String> {
    let month_key = to_month_key(date_str)?;
    let safe_start = clamp_cycle_start_day(start_day);
    if safe_start <= 1 {
        return Ok(month_key);
    }
    let day = date_str[8..10].parse::<i32>().unwrap_or(0);
    if day >= safe_start {
        Ok(month_key)
    } else {
        get_previous_month_key(&month_key)
    }
}

pub fn format_cycle_label(cycle_month: &str, start_day: i32) -> Result<String, String> {
    let safe_start = clamp_cycle_start_day(start_day);
    if safe_start <= 1 {
        return Ok(format_month_label(cycle_month));
    }
    let Some((_, m)) = parse_yyyy_mm(cycle_month) else {
        return Ok(cycle_month.to_string());
    };
    let next_month = get_next_month_key(cycle_month)?;
    let start_year = &cycle_month[0..4];
    let start_m_str = &cycle_month[5..7];
    let start_bulan = m
        .checked_sub(1)
        .and_then(|i| SHORT_BULAN_ID.get(i as usize).copied())
        .unwrap_or(start_m_str);
    let end_year = &next_month[0..4];
    let end_m_str = &next_month[5..7];
    let end_m = end_m_str.parse::<u32>().ok();
    let end_bulan = end_m
        .and_then(|v| v.checked_sub(1))
        .and_then(|i| SHORT_BULAN_ID.get(i as usize).copied())
        .unwrap_or(end_m_str);
    let end_day = safe_start - 1;
    if start_year == end_year {
        Ok(format!(
            "{safe_start} {start_bulan} – {end_day} {end_bulan} {end_year}"
        ))
    } else {
        Ok(format!(
            "{safe_start} {start_bulan} {start_year} – {end_day} {end_bulan} {end_year}"
        ))
    }
}

pub fn format_day_label(date_str: &str, today: Option<&str>) -> String {
    if let Some(t) = today
        && !t.is_empty()
        && date_str == t
    {
        return "Hari ini".into();
    }
    let Some((_, m, d)) = parse_yyyy_mm_dd(date_str) else {
        return date_str.to_string();
    };
    let year_str = &date_str[0..4];
    let month_str = &date_str[5..7];
    let label = m
        .checked_sub(1)
        .and_then(|i| BULAN_ID.get(i as usize).copied())
        .unwrap_or(month_str);
    format!("{d} {label} {year_str}")
}

// ---------------------------------------------------------------------------
// money.ts
// ---------------------------------------------------------------------------

pub fn assert_valid_rupiah(amount: i64, allow_zero: bool, allow_negative: bool) -> Result<i64, String> {
    if amount.abs() > MAX_SAFE_INTEGER {
        return Err("Nominal harus berupa bilangan bulat rupiah yang valid.".into());
    }
    if !allow_negative && amount < 0 {
        return Err("Nominal tidak boleh negatif.".into());
    }
    if !allow_zero && amount == 0 {
        return Err("Nominal harus lebih dari 0.".into());
    }
    Ok(amount)
}

pub fn assert_valid_rupiah_f64(
    amount: f64,
    allow_zero: bool,
    allow_negative: bool,
) -> Result<i64, String> {
    if !amount.is_finite() || amount.fract() != 0.0 || amount.abs() > MAX_SAFE_INTEGER as f64 {
        return Err("Nominal harus berupa bilangan bulat rupiah yang valid.".into());
    }
    assert_valid_rupiah(amount as i64, allow_zero, allow_negative)
}

pub fn format_rupiah(amount: i64, signed: bool) -> String {
    let raw = amount.unsigned_abs().to_string();
    let bytes = raw.as_bytes();
    let mut digits = String::with_capacity(raw.len() + raw.len() / 3);
    for (i, &b) in bytes.iter().enumerate() {
        let rem = bytes.len() - i;
        if i > 0 && rem.is_multiple_of(3) {
            digits.push('.');
        }
        digits.push(b as char);
    }
    if amount < 0 {
        format!("-Rp {digits}")
    } else if signed && amount > 0 {
        format!("+Rp {digits}")
    } else {
        format!("Rp {digits}")
    }
}

pub fn parse_rupiah_digits(raw: &str) -> i64 {
    let cleaned: String = raw.chars().filter(|c| c.is_ascii_digit()).collect();
    if cleaned.is_empty() {
        return 0;
    }
    match cleaned.parse::<i64>() {
        Ok(v) if v <= MAX_SAFE_INTEGER => v,
        _ => 0,
    }
}

// ---------------------------------------------------------------------------
// category.ts
// ---------------------------------------------------------------------------

pub fn filter_categories_for_transaction(
    categories: &[Category],
    tx_type: TransactionType,
    include_hidden: bool,
) -> Vec<Category> {
    let target = match tx_type {
        TransactionType::Expense => CategoryType::Expense,
        TransactionType::Income => CategoryType::Income,
        TransactionType::Transfer => return Vec::new(),
    };
    categories
        .iter()
        .filter(|c| {
            if !include_hidden && c.is_hidden {
                return false;
            }
            c.category_type == target || c.category_type == CategoryType::Both
        })
        .cloned()
        .collect()
}

pub fn filter_expense_categories(categories: &[Category], include_hidden: bool) -> Vec<Category> {
    filter_categories_for_transaction(categories, TransactionType::Expense, include_hidden)
}

// ---------------------------------------------------------------------------
// wallet.ts
// ---------------------------------------------------------------------------

pub fn compute_wallet_balance(wallet: &Wallet, transactions: &[Transaction]) -> i64 {
    let mut balance = wallet.initial_balance;
    for tx in transactions {
        match tx.tx_type {
            TransactionType::Income if tx.wallet_id == wallet.id => balance += tx.amount,
            TransactionType::Expense if tx.wallet_id == wallet.id => balance -= tx.amount,
            TransactionType::Transfer => {
                if tx.wallet_id == wallet.id {
                    balance -= tx.amount;
                }
                if tx.to_wallet_id.as_deref() == Some(wallet.id.as_str()) {
                    balance += tx.amount;
                }
            }
            _ => {}
        }
    }
    balance
}

pub fn compute_all_wallet_balances(
    wallets: &[Wallet],
    transactions: &[Transaction],
) -> IndexMap<String, i64> {
    let mut balances = IndexMap::with_capacity(wallets.len());
    for wallet in wallets {
        balances.insert(wallet.id.clone(), compute_wallet_balance(wallet, transactions));
    }
    balances
}

// ---------------------------------------------------------------------------
// transaction.ts
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NewTransactionInput {
    #[serde(rename = "type")]
    pub tx_type: TransactionType,
    pub amount: i64,
    pub category_id: Option<String>,
    pub wallet_id: String,
    pub to_wallet_id: Option<String>,
    pub date: String,
    pub note: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub splits: Option<Vec<TransactionSplit>>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MonthlySummary {
    pub total_income: i64,
    pub total_expense: i64,
    pub today_expense: i64,
}

pub fn validate_transaction_input(input: &NewTransactionInput) -> Result<NewTransactionInput, String> {
    let amount = assert_valid_rupiah(input.amount, false, false)?;
    let wallet_id = js_trim(&input.wallet_id).to_string();
    if wallet_id.is_empty() {
        return Err("Dompet wajib dipilih.".into());
    }
    if parse_yyyy_mm_dd(&input.date).is_none() {
        return Err("Format tanggal tidak valid.".into());
    }
    if input.tx_type == TransactionType::Transfer {
        let to_wallet_id = input
            .to_wallet_id
            .as_deref()
            .map(js_trim)
            .unwrap_or("")
            .to_string();
        if to_wallet_id.is_empty() {
            return Err("Dompet tujuan wajib dipilih untuk transfer.".into());
        }
        if to_wallet_id == wallet_id {
            return Err("Dompet asal dan tujuan tidak boleh sama.".into());
        }
        return Ok(NewTransactionInput {
            tx_type: TransactionType::Transfer,
            amount,
            category_id: None,
            wallet_id,
            to_wallet_id: Some(to_wallet_id),
            date: input.date.clone(),
            note: js_trim(&input.note).to_string(),
            splits: input.splits.clone(),
        });
    }

    let category_id = input
        .category_id
        .as_deref()
        .map(js_trim)
        .unwrap_or("")
        .to_string();
    if category_id.is_empty() {
        return Err("Kategori wajib dipilih.".into());
    }

    let validated_splits = if let Some(ref splits) = input.splits
        && !splits.is_empty()
    {
        let mut split_sum = 0_i64;
        let mut out_splits = Vec::with_capacity(splits.len());
        for s in splits {
            let s_cat = js_trim(&s.category_id).to_string();
            if s_cat.is_empty() {
                return Err("Kategori pada setiap bagian split wajib dipilih.".into());
            }
            let s_amt = assert_valid_rupiah(s.amount, false, false)?;
            split_sum += s_amt;
            out_splits.push(TransactionSplit {
                category_id: s_cat,
                amount: s_amt,
            });
        }
        if split_sum != amount {
            return Err("Total pembagian kategori harus sama dengan nominal transaksi.".into());
        }
        Some(out_splits)
    } else {
        None
    };

    Ok(NewTransactionInput {
        tx_type: input.tx_type,
        amount,
        category_id: Some(category_id),
        wallet_id,
        to_wallet_id: None,
        date: input.date.clone(),
        note: js_trim(&input.note).to_string(),
        splits: validated_splits,
    })
}

pub fn rank_favorite_categories(
    categories: &[Category],
    transactions: &[Transaction],
    tx_type: TransactionType,
) -> Vec<Category> {
    let mut eligible = filter_categories_for_transaction(categories, tx_type, false);
    let mut usage: HashMap<&str, usize> = HashMap::new();
    for tx in transactions {
        if tx.tx_type == tx_type
            && let Some(ref cat_id) = tx.category_id
        {
            *usage.entry(cat_id.as_str()).or_insert(0) += 1;
        }
    }
    eligible.sort_by(|a, b| {
        let count_a = usage.get(a.id.as_str()).copied().unwrap_or(0);
        let count_b = usage.get(b.id.as_str()).copied().unwrap_or(0);
        count_b
            .cmp(&count_a)
            .then_with(|| a.created_at.cmp(&b.created_at))
    });
    eligible
}

pub fn compute_monthly_summary(
    transactions: &[Transaction],
    month: &str,
    today: &str,
    cycle_start_day: i32,
) -> Result<MonthlySummary, String> {
    let mut total_income = 0_i64;
    let mut total_expense = 0_i64;
    let mut today_expense = 0_i64;

    for tx in transactions {
        if tx.tx_type == TransactionType::Transfer {
            continue;
        }
        if get_cycle_month_key(&tx.date, cycle_start_day)? == month {
            match tx.tx_type {
                TransactionType::Income => total_income += tx.amount,
                TransactionType::Expense => total_expense += tx.amount,
                TransactionType::Transfer => {}
            }
        }
        if tx.tx_type == TransactionType::Expense && tx.date == today {
            today_expense += tx.amount;
        }
    }

    Ok(MonthlySummary {
        total_income,
        total_expense,
        today_expense,
    })
}

// ---------------------------------------------------------------------------
// recurring.ts
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RecurringInput {
    pub title: String,
    #[serde(rename = "type")]
    pub tx_type: TransactionType,
    pub amount: i64,
    pub category_id: String,
    pub wallet_id: String,
    pub frequency: RecurringFrequency,
    pub next_date: String,
    #[serde(default)]
    pub note: String,
}

pub fn advance_next_date(date_str: &str, frequency: RecurringFrequency) -> Result<String, String> {
    let Some((year, month, day)) = parse_yyyy_mm_dd(date_str) else {
        return Err(format!("Format tanggal tidak valid: {date_str}"));
    };
    let year64 = i64::from(year);
    match frequency {
        RecurringFrequency::Daily | RecurringFrequency::Weekly => {
            let delta = if frequency == RecurringFrequency::Daily { 1 } else { 7 };
            let (ny, nm, nd) = js_make_date_parts(year64, i64::from(month) - 1, i64::from(day) + delta);
            Ok(format!("{ny}-{nm:02}-{nd:02}"))
        }
        RecurringFrequency::Monthly => {
            let (next_year, next_month) = if month == 12 {
                (year64 + 1, 1)
            } else {
                (year64, month + 1)
            };
            let clamped_day = day.min(days_in_month(next_year, next_month));
            Ok(format!("{next_year}-{next_month:02}-{clamped_day:02}"))
        }
    }
}

pub fn find_due_recurring_rules(rules: &[RecurringRule], today: &str) -> Vec<RecurringRule> {
    let mut due: Vec<RecurringRule> = rules
        .iter()
        .filter(|r| r.is_active && r.next_date.as_str() <= today)
        .cloned()
        .collect();
    due.sort_by(|a, b| a.next_date.cmp(&b.next_date));
    due
}

pub fn validate_recurring_input(input: &RecurringInput) -> Result<RecurringInput, String> {
    let title = js_trim(&input.title);
    let len = utf16_len(title);
    if len == 0 || len > 60 {
        return Err("Nama transaksi berulang harus 1–60 karakter".into());
    }
    if input.tx_type != TransactionType::Expense && input.tx_type != TransactionType::Income {
        return Err("Jenis transaksi berulang harus pengeluaran atau pemasukan".into());
    }
    let amount = assert_valid_rupiah(input.amount, false, false)?;
    if js_trim(&input.category_id).is_empty() {
        return Err("Kategori wajib dipilih".into());
    }
    if js_trim(&input.wallet_id).is_empty() {
        return Err("Dompet wajib dipilih".into());
    }
    if parse_yyyy_mm_dd(&input.next_date).is_none() {
        return Err(format!("Format tanggal tidak valid: {}", input.next_date));
    }
    Ok(RecurringInput {
        title: title.to_string(),
        tx_type: input.tx_type,
        amount,
        category_id: input.category_id.clone(),
        wallet_id: input.wallet_id.clone(),
        frequency: input.frequency,
        next_date: input.next_date.clone(),
        note: slice_utf16_lossy(js_trim(&input.note), 120),
    })
}

// ---------------------------------------------------------------------------
// savings.ts
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SavingsGoalInput {
    pub name: String,
    pub target_amount: i64,
    #[serde(default)]
    pub current_amount: i64,
    pub target_date: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SavingsProgress {
    pub goal: SavingsGoal,
    pub percent: i64,
    pub remaining: i64,
    pub is_completed: bool,
    pub days_left: i64,
}

fn to_utc_day_number(date_str: &str) -> Result<i64, String> {
    let Some((y, m, d)) = parse_yyyy_mm_dd(date_str) else {
        return Err(format!("Format tanggal tidak valid: {date_str}"));
    };
    Ok(days_from_civil(i64::from(y), i64::from(m), i64::from(d)))
}

pub fn validate_savings_goal_input(input: &SavingsGoalInput) -> Result<SavingsGoalInput, String> {
    let name = js_trim(&input.name);
    let len = utf16_len(name);
    if len == 0 || len > 60 {
        return Err("Nama tujuan tabungan harus 1–60 karakter".into());
    }
    let target_amount = assert_valid_rupiah(input.target_amount, false, false)?;
    let current_amount = assert_valid_rupiah(input.current_amount, true, false)?;
    to_utc_day_number(&input.target_date)?;
    Ok(SavingsGoalInput {
        name: name.to_string(),
        target_amount,
        current_amount,
        target_date: input.target_date.clone(),
    })
}

pub fn compute_savings_progress(goal: &SavingsGoal, today: &str) -> Result<SavingsProgress, String> {
    let percent = if goal.target_amount > 0 {
        ((goal.current_amount as i128 * 100) / goal.target_amount as i128)
            .min(100) as i64
    } else {
        0
    };
    let remaining = (goal.target_amount - goal.current_amount).max(0);
    let is_completed = goal.current_amount >= goal.target_amount;
    let days_left = to_utc_day_number(&goal.target_date)? - to_utc_day_number(today)?;
    Ok(SavingsProgress {
        goal: goal.clone(),
        percent,
        remaining,
        is_completed,
        days_left,
    })
}

// ---------------------------------------------------------------------------
// debt.ts
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DebtInput {
    pub person_name: String,
    pub direction: DebtDirection,
    pub total_amount: i64,
    pub due_date: Option<String>,
    #[serde(default)]
    pub note: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DebtSummary {
    pub total_lent_remaining: i64,
    pub total_borrowed_remaining: i64,
    pub active_count: usize,
}

pub fn validate_debt_input(input: &DebtInput) -> Result<DebtInput, String> {
    let person_name = js_trim(&input.person_name);
    let len = utf16_len(person_name);
    if len == 0 || len > 60 {
        return Err("Nama orang/pihak harus 1–60 karakter.".into());
    }
    let total_amount = assert_valid_rupiah(input.total_amount, false, false)?;
    let due_date = input
        .due_date
        .as_deref()
        .map(js_trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string);
    if let Some(ref d) = due_date
        && parse_yyyy_mm_dd(d).is_none()
    {
        return Err("Format tanggal jatuh tempo tidak valid.".into());
    }
    Ok(DebtInput {
        person_name: person_name.to_string(),
        direction: input.direction,
        total_amount,
        due_date,
        note: slice_utf16_lossy(js_trim(&input.note), 120),
    })
}

pub fn compute_debt_summary(debts: &[DebtRecord]) -> DebtSummary {
    let mut total_lent_remaining = 0_i64;
    let mut total_borrowed_remaining = 0_i64;
    let mut active_count = 0_usize;

    for debt in debts {
        let remaining = (debt.total_amount - debt.paid_amount).max(0);
        if remaining > 0 {
            active_count += 1;
            match debt.direction {
                DebtDirection::Lent => total_lent_remaining += remaining,
                DebtDirection::Borrowed => total_borrowed_remaining += remaining,
            }
        }
    }
    DebtSummary {
        total_lent_remaining,
        total_borrowed_remaining,
        active_count,
    }
}

// ---------------------------------------------------------------------------
// pin.ts
// ---------------------------------------------------------------------------

pub fn assert_valid_pin(pin: &str) -> Result<String, String> {
    if pin.len() != 6 || !is_ascii_digits(pin) {
        return Err("PIN harus terdiri dari tepat 6 digit angka".into());
    }
    Ok(pin.to_string())
}

fn hex_to_bytes(hex: &str) -> Result<Vec<u8>, String> {
    if hex.is_empty() || !hex.len().is_multiple_of(2) || !hex.bytes().all(|b| b.is_ascii_hexdigit())
    {
        return Err("Format hex tidak valid".into());
    }
    let mut out = Vec::with_capacity(hex.len() / 2);
    for i in (0..hex.len()).step_by(2) {
        let byte = u8::from_str_radix(&hex[i..i + 2], 16)
            .map_err(|_| "Format hex tidak valid".to_string())?;
        out.push(byte);
    }
    Ok(out)
}

fn constant_time_equal(a: &[u8], b: &[u8]) -> bool {
    if a.len() != b.len() {
        return false;
    }
    let mut diff = 0u8;
    for (&x, &y) in a.iter().zip(b.iter()) {
        diff |= x ^ y;
    }
    diff == 0
}

pub fn verify_pin(pin: &str, record: &PinRecord) -> bool {
    if pin.len() != 6 || !is_ascii_digits(pin) {
        return false;
    }
    if record.algorithm != "PBKDF2-SHA256" || record.iterations < 10_000 {
        return false;
    }
    let Ok(salt) = hex_to_bytes(&record.salt_hex) else {
        return false;
    };
    let Ok(expected) = hex_to_bytes(&record.hash_hex) else {
        return false;
    };
    let mut actual = [0u8; 32];
    let _ = pbkdf2::<Hmac<Sha256>>(pin.as_bytes(), &salt, record.iterations, &mut actual);
    constant_time_equal(&actual, &expected)
}

// ---------------------------------------------------------------------------
// recoveryPhrase.ts
// ---------------------------------------------------------------------------

pub fn normalize_recovery_phrase(raw: &str) -> String {
    let trimmed = js_trim(raw).to_lowercase();
    let mut out = String::with_capacity(trimmed.len());
    let mut in_ws = false;
    for c in trimmed.chars() {
        if is_js_ws(c) {
            if !in_ws {
                out.push(' ');
                in_ws = true;
            }
        } else {
            out.push(c);
            in_ws = false;
        }
    }
    out
}

pub fn validate_recovery_phrase(raw: &str) -> bool {
    let normalized = normalize_recovery_phrase(raw);
    if normalized.is_empty() {
        return false;
    }
    let words: Vec<&str> = normalized.split(' ').collect();
    words.len() == 12
        && words
            .iter()
            .all(|w| RECOVERY_WORDLIST.binary_search(w).is_ok())
}

// ---------------------------------------------------------------------------
// receipt.ts
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ParsedReceipt {
    pub amount: Option<i64>,
    pub date: Option<String>,
    pub merchant: String,
}

fn is_valid_calendar_date(year: i64, month: u32, day: u32) -> bool {
    if !(2000..=2100).contains(&year) || !(1..=12).contains(&month) || !(1..=31).contains(&day) {
        return false;
    }
    day <= days_in_month(year, month)
}

fn receipt_month(name: &str) -> Option<u32> {
    match name.to_ascii_lowercase().as_str() {
        "jan" | "januari" | "january" => Some(1),
        "feb" | "februari" | "february" => Some(2),
        "mar" | "maret" | "march" => Some(3),
        "apr" | "april" => Some(4),
        "mei" | "may" => Some(5),
        "jun" | "juni" | "june" => Some(6),
        "jul" | "juli" | "july" => Some(7),
        "agu" | "agt" | "agustus" | "aug" | "august" => Some(8),
        "sep" | "sept" | "september" => Some(9),
        "okt" | "oktober" | "oct" | "october" => Some(10),
        "nov" | "november" => Some(11),
        "des" | "desember" | "dec" | "december" => Some(12),
        _ => None,
    }
}

fn compile_static_regex(cell: &'static OnceLock<Regex>, pattern: &str) -> &'static Regex {
    cell.get_or_init(|| {
        // INFALLIBLE: compile-time constant regex pattern
        Regex::new(pattern).expect("valid static regex")
    })
}

fn is_ascii_word_byte(b: u8) -> bool {
    b.is_ascii_alphanumeric() || b == b'_'
}

fn has_ascii_word_boundaries(text: &str, start: usize, end: usize) -> bool {
    let bytes = text.as_bytes();
    let left_ok = start == 0 || !is_ascii_word_byte(bytes[start - 1]);
    let right_ok = end == bytes.len() || !is_ascii_word_byte(bytes[end]);
    left_ok && right_ok
}

fn has_ascii_word_match(re: &Regex, line: &str) -> bool {
    re.find_iter(line)
        .any(|m| has_ascii_word_boundaries(line, m.start(), m.end()))
}

fn extract_receipt_date(text: &str) -> Option<String> {
    static ISO_RE: OnceLock<Regex> = OnceLock::new();
    static DMY_RE: OnceLock<Regex> = OnceLock::new();
    static NAMED_RE: OnceLock<Regex> = OnceLock::new();

    let iso_re = compile_static_regex(&ISO_RE, r"(20[0-9]{2})-([0-9]{2})-([0-9]{2})");
    for caps in iso_re.captures_iter(text) {
        let Some(m) = caps.get(0) else { continue };
        if !has_ascii_word_boundaries(text, m.start(), m.end()) {
            continue;
        }
        let y: i64 = caps[1].parse().ok()?;
        let mo: u32 = caps[2].parse().ok()?;
        let d: u32 = caps[3].parse().ok()?;
        if is_valid_calendar_date(y, mo, d) {
            return Some(format!("{y}-{mo:02}-{d:02}"));
        }
        break;
    }

    let dmy_re = compile_static_regex(&DMY_RE, r"([0-9]{1,2})[/-]([0-9]{1,2})[/-](20[0-9]{2})");
    for caps in dmy_re.captures_iter(text) {
        let Some(m) = caps.get(0) else { continue };
        if !has_ascii_word_boundaries(text, m.start(), m.end()) {
            continue;
        }
        let d: u32 = caps[1].parse().ok()?;
        let mo: u32 = caps[2].parse().ok()?;
        let y: i64 = caps[3].parse().ok()?;
        if is_valid_calendar_date(y, mo, d) {
            return Some(format!("{y}-{mo:02}-{d:02}"));
        }
        break;
    }

    let named_re = compile_static_regex(
        &NAMED_RE,
        r"([0-9]{1,2})[ \t\n\x0b\x0c\r\u{00a0}\u{1680}\u{2000}-\u{200a}\u{2028}\u{2029}\u{202f}\u{205f}\u{3000}\u{feff}]+([A-Za-z]{3,9})[ \t\n\x0b\x0c\r\u{00a0}\u{1680}\u{2000}-\u{200a}\u{2028}\u{2029}\u{202f}\u{205f}\u{3000}\u{feff}]+(20[0-9]{2})",
    );
    for caps in named_re.captures_iter(text) {
        let Some(m) = caps.get(0) else { continue };
        if !has_ascii_word_boundaries(text, m.start(), m.end()) {
            continue;
        }
        let d: u32 = caps[1].parse().ok()?;
        let mo = receipt_month(&caps[2]);
        let y: i64 = caps[3].parse().ok()?;
        if let Some(mo) = mo
            && is_valid_calendar_date(y, mo, d)
        {
            return Some(format!("{y}-{mo:02}-{d:02}"));
        }
        break;
    }
    None
}

fn extract_amounts_from_line(line: &str) -> Vec<i64> {
    static AMOUNT_RE: OnceLock<Regex> = OnceLock::new();
    static RP_PREFIX_RE: OnceLock<Regex> = OnceLock::new();

    let amount_re = compile_static_regex(
        &AMOUNT_RE,
        r"(?:[Rr][Pp]\.?[ \t\n\x0b\x0c\r\u{00a0}\u{feff}]*)?[0-9]{1,3}(?:[.,][0-9]{3})+(?:[.,]00)?|(?:[Rr][Pp]\.?[ \t\n\x0b\x0c\r\u{00a0}\u{feff}]*)[0-9]{3,}",
    );
    let rp_re = compile_static_regex(
        &RP_PREFIX_RE,
        r"[Rr][Pp]\.?[ \t\n\x0b\x0c\r\u{00a0}\u{feff}]*",
    );

    let mut values = Vec::new();
    for m in amount_re.find_iter(line) {
        let no_rp = rp_re.replace_all(m.as_str(), "");
        let no_cents = if no_rp.ends_with(".00") || no_rp.ends_with(",00") {
            &no_rp[..no_rp.len() - 3]
        } else {
            &no_rp
        };
        let cleaned: String = no_cents.chars().filter(|c| c.is_ascii_digit()).collect();
        if let Ok(value) = cleaned.parse::<i64>()
            && (100..=999_999_999_999).contains(&value)
        {
            values.push(value);
        }
    }
    values
}

pub fn parse_receipt_text(raw_text: &str) -> ParsedReceipt {
    static TOTAL_RE: OnceLock<Regex> = OnceLock::new();
    static SUBTOTAL_RE: OnceLock<Regex> = OnceLock::new();
    static IGNORE_RE: OnceLock<Regex> = OnceLock::new();
    static HEADER_LINE_RE: OnceLock<Regex> = OnceLock::new();

    let lines: Vec<&str> = raw_text
        .split('\n')
        .map(|l| l.strip_suffix('\r').unwrap_or(l))
        .map(js_trim)
        .filter(|l| !l.is_empty())
        .collect();

    if lines.is_empty() {
        return ParsedReceipt {
            amount: None,
            date: None,
            merchant: String::new(),
        };
    }

    let total_re = compile_static_regex(
        &TOTAL_RE,
        r"(?i-u:grand)[ \t\n\x0b\x0c\r\u{00a0}\u{feff}]*(?i-u:total)|(?i-u:total)[ \t\n\x0b\x0c\r\u{00a0}\u{feff}]*(?i-u:bayar)|(?i-u:total)[ \t\n\x0b\x0c\r\u{00a0}\u{feff}]*(?i-u:belanja)|(?i-u:total|jumlah|tagihan)",
    );
    let subtotal_re = compile_static_regex(
        &SUBTOTAL_RE,
        r"(?i-u:sub)[ \t\n\x0b\x0c\r\u{00a0}\u{feff}]*(?i-u:total)",
    );
    let ignore_re = compile_static_regex(
        &IGNORE_RE,
        r"(?i-u:tunai|cash|kembali|kembalian|change|subtotal|ppn|pb1|pajak|tax|diskon|discount)|(?i-u:sub)[ \t\n\x0b\x0c\r\u{00a0}\u{feff}]*(?i-u:total)",
    );

    let mut total_candidate: Option<i64> = None;
    let mut fallback_candidate: Option<i64> = None;
    for &line in &lines {
        let amounts = extract_amounts_from_line(line);
        let Some(&line_max) = amounts.iter().max() else {
            continue;
        };
        if has_ascii_word_match(total_re, line) && !has_ascii_word_match(subtotal_re, line) {
            total_candidate = Some(line_max);
        } else if !has_ascii_word_match(ignore_re, line) {
            fallback_candidate = Some(fallback_candidate.map_or(line_max, |p| p.max(line_max)));
        }
    }

    let header_re = compile_static_regex(
        &HEADER_LINE_RE,
        r"^(?i-u:tanggal|date|nota|struk|receipt|kasir|no\.?)",
    );
    let mut merchant = String::new();
    for &line in &lines {
        let trimmed = js_trim(line);
        if utf16_len(trimmed) < 2 {
            continue;
        }
        if trimmed
            .chars()
            .all(|c| c.is_ascii_digit() || is_js_ws(c) || matches!(c, '/' | '.' | ',' | ':' | '-'))
        {
            continue;
        }
        if header_re.is_match(trimmed) {
            continue;
        }
        merchant = slice_utf16_lossy(trimmed, 60);
        break;
    }

    ParsedReceipt {
        amount: total_candidate.or(fallback_candidate),
        date: extract_receipt_date(raw_text),
        merchant,
    }
}

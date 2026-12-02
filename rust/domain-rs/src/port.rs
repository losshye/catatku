//! The Rust port of `src/domain/`.

#![forbid(unsafe_code)]

mod pinned;

use crate::{js, utf16};
use hmac::Hmac;
use pbkdf2::pbkdf2;
use regex::Regex;
use serde_json::{Map, Value, json};
use sha2::Sha256;
use std::sync::OnceLock;

const BULAN_ID: [&str; 12] = [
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

const SHORT_BULAN_ID: [&str; 12] = [
    "Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
];

const RECOVERY_WORDLIST: [&str; 256] = [
    "abadi",
    "abang",
    "abu",
    "acara",
    "adat",
    "adem",
    "adil",
    "aduk",
    "agama",
    "agar",
    "agen",
    "agung",
    "ahli",
    "air",
    "ajak",
    "ajar",
    "akal",
    "akar",
    "akhir",
    "akrab",
    "aksi",
    "aktif",
    "akun",
    "alam",
    "alami",
    "alang",
    "alap",
    "alas",
    "alat",
    "album",
    "alir",
    "alis",
    "alun",
    "alur",
    "aman",
    "ambil",
    "amis",
    "ampas",
    "ampuh",
    "anak",
    "anam",
    "andai",
    "aneh",
    "angin",
    "angka",
    "anglo",
    "angsa",
    "anting",
    "anyar",
    "apa",
    "apel",
    "api",
    "apik",
    "apung",
    "arah",
    "arang",
    "arca",
    "area",
    "aren",
    "aroma",
    "arus",
    "asah",
    "asal",
    "asam",
    "asap",
    "asar",
    "asli",
    "asri",
    "asuh",
    "atap",
    "atas",
    "atau",
    "atur",
    "aula",
    "aulia",
    "aur",
    "aura",
    "awal",
    "awan",
    "awas",
    "awet",
    "ayah",
    "ayam",
    "ayat",
    "ayo",
    "azab",
    "azan",
    "bab",
    "baca",
    "badai",
    "badan",
    "bagai",
    "bagan",
    "bagi",
    "bagus",
    "bahan",
    "bahu",
    "baik",
    "baja",
    "bajak",
    "baju",
    "bakal",
    "bakar",
    "bakat",
    "bakmi",
    "bakso",
    "bakti",
    "balai",
    "balap",
    "balas",
    "balik",
    "balok",
    "balon",
    "bambu",
    "ban",
    "bantu",
    "bapak",
    "bara",
    "barat",
    "baris",
    "baru",
    "basah",
    "basi",
    "basis",
    "bata",
    "batas",
    "batik",
    "batu",
    "bau",
    "bawa",
    "bawah",
    "bayam",
    "bayar",
    "bayi",
    "bebas",
    "bebek",
    "becek",
    "beda",
    "bedak",
    "bedil",
    "bekal",
    "bekas",
    "beku",
    "bela",
    "belah",
    "belas",
    "beli",
    "belok",
    "belum",
    "benah",
    "benar",
    "benci",
    "benda",
    "benih",
    "benua",
    "beras",
    "berat",
    "beri",
    "berkah",
    "bersih",
    "besar",
    "besi",
    "besok",
    "betah",
    "betul",
    "biar",
    "biasa",
    "biaya",
    "bibir",
    "bibit",
    "bicara",
    "bidan",
    "bidik",
    "biji",
    "bikin",
    "bilah",
    "bilas",
    "bilik",
    "bina",
    "bintang",
    "biru",
    "bisa",
    "bisik",
    "bisu",
    "blok",
    "bobot",
    "bocah",
    "bocor",
    "bodoh",
    "bohong",
    "bola",
    "boleh",
    "bolu",
    "bom",
    "bon",
    "boneka",
    "bongkar",
    "boros",
    "bosan",
    "botak",
    "botol",
    "buah",
    "buang",
    "buat",
    "buaya",
    "bubar",
    "bubuk",
    "bubur",
    "budak",
    "budi",
    "bugar",
    "buih",
    "bujur",
    "buka",
    "bukan",
    "bukit",
    "bukti",
    "buku",
    "bulan",
    "bulat",
    "bulu",
    "bumbu",
    "bumi",
    "buncis",
    "bunda",
    "bunga",
    "bungkus",
    "bunuh",
    "bunyi",
    "buram",
    "buruh",
    "buruk",
    "burung",
    "busa",
    "busuk",
    "busur",
    "buta",
    "butir",
    "butuh",
    "buyar",
    "cabai",
    "cabang",
    "cabut",
    "cacat",
    "cadang",
    "cagar",
    "cahaya",
    "cair",
    "cakap",
    "cakrawala",
    "calon",
    "camar",
    "camat",
    "campur",
    "canda",
    "candi",
];

// ---------------------------------------------------------------------------
// Shared JS-semantics helpers
// ---------------------------------------------------------------------------

fn is_js_ws(c: char) -> bool {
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

fn js_trim(s: &str) -> &str {
    s.trim_matches(is_js_ws)
}

fn is_truthy(v: &Value) -> bool {
    match v {
        Value::Null => false,
        Value::Bool(b) => *b,
        Value::Number(n) => n.as_f64().is_some_and(|f| f != 0.0 && !f.is_nan()),
        Value::String(s) => !s.is_empty(),
        Value::Object(o) => {
            if js::is_undefined(v) {
                return false;
            }
            if let Some(n) = js::as_number(v) {
                return n != 0.0 && !n.is_nan();
            }
            let _ = o;
            true
        }
        Value::Array(_) => true,
    }
}

fn js_to_string(v: &Value) -> String {
    match v {
        Value::String(s) => s.clone(),
        Value::Null => "null".into(),
        Value::Bool(b) => if *b { "true" } else { "false" }.into(),
        Value::Number(n) => js::number_to_string(n.as_f64().unwrap_or(0.0)),
        Value::Array(items) => items
            .iter()
            .map(|item| {
                if item.is_null() || js::is_undefined(item) {
                    String::new()
                } else {
                    js_to_string(item)
                }
            })
            .collect::<Vec<_>>()
            .join(","),
        Value::Object(o) => {
            if js::is_undefined(v) {
                return "undefined".into();
            }
            if let Some(n) = js::as_number(v) {
                return js::number_to_string(n);
            }
            if let Some(s) = o.get("$bigint").and_then(Value::as_str) {
                return s.to_string();
            }
            if let Some(bytes) = o.get("$bytes").and_then(Value::as_array) {
                return bytes
                    .iter()
                    .map(|b| b.as_u64().unwrap_or(0).to_string())
                    .collect::<Vec<_>>()
                    .join(",");
            }
            format!("[{} Object]", "object")
        }
    }
}

fn js_to_number(v: &Value) -> f64 {
    match v {
        Value::Null => 0.0,
        Value::Bool(b) => {
            if *b {
                1.0
            } else {
                0.0
            }
        }
        Value::Number(n) => n.as_f64().unwrap_or(f64::NAN),
        Value::String(s) => {
            let t = js_trim(s);
            if t.is_empty() {
                0.0
            } else if t
                .strip_prefix(['+', '-'])
                .unwrap_or(t)
                .eq_ignore_ascii_case("inf")
            {
                f64::NAN
            } else {
                t.parse::<f64>().unwrap_or(f64::NAN)
            }
        }
        Value::Array(items) => {
            if items.is_empty() {
                0.0
            } else if items.len() == 1 {
                js_to_number(&items[0])
            } else {
                f64::NAN
            }
        }
        Value::Object(_) => {
            if let Some(n) = js::as_number(v) {
                return n;
            }
            f64::NAN
        }
    }
}

fn check_non_nullish(v: &Value) -> Result<Option<&Map<String, Value>>, String> {
    if v.is_null() || js::is_undefined(v) {
        return Err("TypeError: Cannot read properties of null/undefined".into());
    }
    Ok(v.as_object())
}

fn get_prop<'a>(obj: Option<&'a Map<String, Value>>, key: &str) -> Option<&'a Value> {
    obj.and_then(|o| o.get(key))
}

fn expect_string_field<'a>(
    obj: Option<&'a Map<String, Value>>,
    key: &str,
) -> Result<&'a str, String> {
    match get_prop(obj, key) {
        Some(Value::String(s)) => Ok(s.as_str()),
        _ => Err(format!("TypeError: Cannot read string property '{key}'")),
    }
}

fn slice_utf16_value(s: &str, start: usize, end: usize) -> Value {
    let units = utf16::units(s);
    js::utf16_string(utf16::slice_units(&units, start, end))
}

fn is_ascii_digits(s: &str) -> bool {
    !s.is_empty() && s.bytes().all(|b| b.is_ascii_digit())
}

fn parse_yyyy_mm_dd(s: &str) -> Option<(i32, u32, u32)> {
    let b = s.as_bytes();
    if b.len() != 10 || b[4] != b'-' || b[7] != b'-' {
        return None;
    }
    if !is_ascii_digits(&s[0..4]) || !is_ascii_digits(&s[5..7]) || !is_ascii_digits(&s[8..10]) {
        return None;
    }
    let y = s[0..4].parse::<i32>().ok()?;
    let m = s[5..7].parse::<u32>().ok()?;
    let d = s[8..10].parse::<u32>().ok()?;
    Some((y, m, d))
}

fn parse_yyyy_mm(s: &str) -> Option<(i32, u32)> {
    let b = s.as_bytes();
    if b.len() != 7 || b[4] != b'-' {
        return None;
    }
    if !is_ascii_digits(&s[0..4]) || !is_ascii_digits(&s[5..7]) {
        return None;
    }
    let y = s[0..4].parse::<i32>().ok()?;
    let m = s[5..7].parse::<u32>().ok()?;
    Some((y, m))
}

/// Howard Hinnant's civil-from-days algorithm (proleptic Gregorian calendar).
fn civil_from_days(z: i64) -> (i64, u32, u32) {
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

/// Howard Hinnant's days-from-civil algorithm (proleptic Gregorian calendar).
fn days_from_civil(y: i64, m: i64, d: i64) -> i64 {
    let y = if m <= 2 { y - 1 } else { y };
    let era = if y >= 0 { y } else { y - 399 } / 400;
    let yoe = (y - era * 400) as u64;
    let m_adj = if m > 2 { m - 3 } else { m + 9 } as u64;
    let doy = (153 * m_adj + 2) / 5 + (d as u64) - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    era * 146_097 + (doe as i64) - 719_468
}

/// Normalize (year, month_zero_based, day_one_based) like JS `new Date(year, month0, day)`
/// (with 0..=99 year mapping to 1900..=1999).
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
        2 => {
            if is_leap_year(full_year) {
                29
            } else {
                28
            }
        }
        _ => {
            let (_, _, d) = js_make_date_parts(year, i64::from(month), 0);
            d
        }
    }
}

fn is_valid_calendar_date(year: i64, month: u32, day: u32) -> bool {
    if !(2000..=2100).contains(&year) || !(1..=12).contains(&month) || !(1..=31).contains(&day) {
        return false;
    }
    day <= days_in_month(year, month)
}

// ---------------------------------------------------------------------------
// category.ts
// ---------------------------------------------------------------------------

/// Port of `filterCategoriesForTransaction` (`src/domain/category.ts:7`).
pub fn filter_categories_for_transaction(
    categories: Vec<serde_json::Value>,
    tx_type: String,
    opts: serde_json::Value,
) -> Result<Vec<serde_json::Value>, String> {
    let include_hidden = match &opts {
        Value::Null => {
            return Err(
                "TypeError: Cannot read properties of null (reading 'includeHidden')".into(),
            );
        }
        v if js::is_undefined(v) => false,
        Value::Object(o) => o.get("includeHidden").is_some_and(is_truthy),
        _ => false,
    };

    let mut out = Vec::with_capacity(categories.len());
    for c in categories {
        let obj = check_non_nullish(&c)?;
        let is_hidden = get_prop(obj, "isHidden").is_some_and(is_truthy);
        if !include_hidden && is_hidden {
            continue;
        }
        let c_type = get_prop(obj, "type").and_then(Value::as_str);
        if c_type == Some(tx_type.as_str()) || c_type == Some("both") {
            out.push(c);
        }
    }
    Ok(out)
}

/// Port of `filterExpenseCategories` (`src/domain/category.ts:19`).
pub fn filter_expense_categories(
    categories: Vec<serde_json::Value>,
    opts: serde_json::Value,
) -> Result<Vec<serde_json::Value>, String> {
    filter_categories_for_transaction(categories, "expense".into(), opts)
}

// ---------------------------------------------------------------------------
// date.ts
// ---------------------------------------------------------------------------

/// Port of `toLocalDateString` (`src/domain/date.ts:1`).
pub fn to_local_date_string(date: serde_json::Value) -> Result<String, String> {
    let (year, month, day) = match &date {
        Value::Null => {
            return Err("TypeError: Cannot read properties of null (reading 'getFullYear')".into());
        }
        v if js::is_undefined(v) => {
            let ms = pinned::now_ms();
            let days = (ms / 86_400_000.0).floor() as i64;
            civil_from_days(days)
        }
        Value::Object(o) if o.len() == 1 && o.contains_key("$date") => {
            let iso = o
                .get("$date")
                .and_then(Value::as_str)
                .ok_or_else(|| "TypeError: date.getFullYear is not a function".to_string())?;
            if iso == "Invalid" {
                return Ok("NaN-NaN-NaN".into());
            }
            // ISO string like "2026-11-29T18:15:00.000Z" or "+010000-01-01T00:00:00.000Z"
            let date_part = iso.split('T').next().unwrap_or("");
            let (neg, rest) = match date_part.strip_prefix('-') {
                Some(r) => (true, r),
                None => (false, date_part.strip_prefix('+').unwrap_or(date_part)),
            };
            let mut parts = rest.split('-');
            let y: i64 = parts
                .next()
                .and_then(|s| s.parse().ok())
                .ok_or_else(|| "TypeError: invalid date".to_string())?;
            let m: u32 = parts
                .next()
                .and_then(|s| s.parse().ok())
                .ok_or_else(|| "TypeError: invalid date".to_string())?;
            let d: u32 = parts
                .next()
                .and_then(|s| s.parse().ok())
                .ok_or_else(|| "TypeError: invalid date".to_string())?;
            (if neg { -y } else { y }, m, d)
        }
        _ => {
            return Err("TypeError: date.getFullYear is not a function".into());
        }
    };
    Ok(format!("{year}-{month:02}-{day:02}"))
}

/// Port of `toMonthKey` (`src/domain/date.ts:8`).
pub fn to_month_key(date_str: String) -> Result<String, String> {
    if parse_yyyy_mm_dd(&date_str).is_none() {
        return Err(format!("Format tanggal tidak valid: {date_str}"));
    }
    Ok(date_str[0..7].to_string())
}

/// Port of `getPreviousMonthKey` (`src/domain/date.ts:15`).
pub fn get_previous_month_key(month: String) -> Result<String, String> {
    let Some((year, m)) = parse_yyyy_mm(&month) else {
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

/// Port of `getNextMonthKey` (`src/domain/date.ts:28`).
pub fn get_next_month_key(month: String) -> Result<String, String> {
    let Some((year, m)) = parse_yyyy_mm(&month) else {
        return Err(format!("Format bulan tidak valid: {month}"));
    };
    if m == 12 {
        Ok(format!("{}-01", year + 1))
    } else {
        Ok(format!("{year}-{:02}", m + 1))
    }
}

/// Port of `formatMonthLabel` (`src/domain/date.ts:56`).
pub fn format_month_label(month: String) -> Result<String, String> {
    let Some((_, m)) = parse_yyyy_mm(&month) else {
        return Ok(month);
    };
    let year_str = &month[0..4];
    let month_str = &month[5..7];
    let label = m
        .checked_sub(1)
        .and_then(|idx| BULAN_ID.get(idx as usize).copied())
        .unwrap_or(month_str);
    Ok(format!("{label} {year_str}"))
}

/// Port of `clampCycleStartDay` (`src/domain/date.ts:78`).
pub fn clamp_cycle_start_day(day: f64) -> Result<f64, String> {
    if !day.is_finite() {
        return Ok(1.0);
    }
    Ok(day.trunc().clamp(1.0, 28.0))
}

/// Port of `getCycleMonthKey` (`src/domain/date.ts:83`).
pub fn get_cycle_month_key(date_str: String, start_day: Option<f64>) -> Result<String, String> {
    let month_key = to_month_key(date_str.clone())?;
    let safe_start = clamp_cycle_start_day(start_day.unwrap_or(1.0))?;
    if safe_start <= 1.0 {
        return Ok(month_key);
    }
    let day = date_str[8..10].parse::<f64>().unwrap_or(0.0);
    if day >= safe_start {
        Ok(month_key)
    } else {
        get_previous_month_key(month_key)
    }
}

/// Port of `formatCycleLabel` (`src/domain/date.ts:91`).
pub fn format_cycle_label(cycle_month: String, start_day: Option<f64>) -> Result<String, String> {
    let safe_start = clamp_cycle_start_day(start_day.unwrap_or(1.0))?;
    if safe_start <= 1.0 {
        return format_month_label(cycle_month);
    }
    let Some((_, m)) = parse_yyyy_mm(&cycle_month) else {
        return Ok(cycle_month);
    };
    let next_month = get_next_month_key(cycle_month.clone())?;
    let start_year = &cycle_month[0..4];
    let start_m_str = &cycle_month[5..7];
    let start_bulan = m
        .checked_sub(1)
        .and_then(|i| SHORT_BULAN_ID.get(i as usize).copied())
        .unwrap_or(start_m_str);

    let next_units = utf16::units(&next_month);
    let end_year = utf16::slice(&next_units, 0, 4);
    let end_m_str = utf16::slice(&next_units, 5, 7);
    let end_m = end_m_str.parse::<u32>().ok();
    let end_bulan = end_m
        .and_then(|v| v.checked_sub(1))
        .and_then(|i| SHORT_BULAN_ID.get(i as usize).copied())
        .unwrap_or(end_m_str.as_str());
    let safe_start_i = safe_start as i64;
    let end_day = safe_start_i - 1;

    if start_year == end_year {
        Ok(format!(
            "{safe_start_i} {start_bulan} – {end_day} {end_bulan} {end_year}"
        ))
    } else {
        Ok(format!(
            "{safe_start_i} {start_bulan} {start_year} – {end_day} {end_bulan} {end_year}"
        ))
    }
}

/// Port of `formatDayLabel` (`src/domain/date.ts:111`).
pub fn format_day_label(date_str: String, today: Option<String>) -> Result<String, String> {
    if let Some(ref t) = today
        && !t.is_empty()
        && date_str == *t
    {
        return Ok("Hari ini".into());
    }
    let Some((_, m, d)) = parse_yyyy_mm_dd(&date_str) else {
        return Ok(date_str);
    };
    let year_str = &date_str[0..4];
    let month_str = &date_str[5..7];
    let label = m
        .checked_sub(1)
        .and_then(|i| BULAN_ID.get(i as usize).copied())
        .unwrap_or(month_str);
    Ok(format!("{d} {label} {year_str}"))
}

// ---------------------------------------------------------------------------
// money.ts
// ---------------------------------------------------------------------------

/// Port of `assertValidRupiah` (`src/domain/money.ts:6`).
pub fn assert_valid_rupiah(amount: f64, opts: serde_json::Value) -> Result<f64, String> {
    let (allow_zero, allow_negative) = match &opts {
        Value::Null => {
            return Err("TypeError: Cannot read properties of null (reading 'allowZero')".into());
        }
        v if js::is_undefined(v) => (false, false),
        Value::Object(o) => (
            o.get("allowZero").is_some_and(is_truthy),
            o.get("allowNegative").is_some_and(is_truthy),
        ),
        _ => (false, false),
    };

    if !amount.is_finite() || amount.fract() != 0.0 || amount.abs() > 9_007_199_254_740_991.0 {
        return Err("Nominal harus berupa bilangan bulat rupiah yang valid.".into());
    }
    if !allow_negative && amount < 0.0 {
        return Err("Nominal tidak boleh negatif.".into());
    }
    if !allow_zero && amount == 0.0 {
        return Err("Nominal harus lebih dari 0.".into());
    }
    Ok(amount)
}

/// Port of `formatRupiah` (`src/domain/money.ts:31`).
pub fn format_rupiah(amount: f64, opts: serde_json::Value) -> Result<String, String> {
    let signed = match &opts {
        Value::Null => {
            return Err("TypeError: Cannot read properties of null (reading 'signed')".into());
        }
        v if js::is_undefined(v) => false,
        Value::Object(o) => o.get("signed").is_some_and(is_truthy),
        _ => false,
    };

    let safe = if amount.is_finite() {
        amount.trunc()
    } else {
        0.0
    };
    let abs = safe.abs();
    let raw = js::number_to_string(abs);
    // Apply JS /\B(?=(\d{3})+(?!\d))/g
    let bytes = raw.as_bytes();
    let mut digits = String::with_capacity(raw.len() + raw.len() / 3);
    for (i, &b) in bytes.iter().enumerate() {
        if i > 0 {
            let prev_word = bytes[i - 1].is_ascii_alphanumeric() || bytes[i - 1] == b'_';
            let curr_word = b.is_ascii_alphanumeric() || b == b'_';
            if prev_word == curr_word {
                // Count contiguous ASCII digits starting at i
                let mut run = 0usize;
                while i + run < bytes.len() && bytes[i + run].is_ascii_digit() {
                    run += 1;
                }
                if run > 0 && run.is_multiple_of(3) {
                    digits.push('.');
                }
            }
        }
        digits.push(b as char);
    }

    if safe < 0.0 {
        Ok(format!("-Rp {digits}"))
    } else if signed && safe > 0.0 {
        Ok(format!("+Rp {digits}"))
    } else {
        Ok(format!("Rp {digits}"))
    }
}

/// Port of `parseRupiahDigits` (`src/domain/money.ts:49`).
pub fn parse_rupiah_digits(raw: String) -> Result<f64, String> {
    let cleaned: String = raw.chars().filter(|c| c.is_ascii_digit()).collect();
    if cleaned.is_empty() {
        return Ok(0.0);
    }
    let parsed = cleaned.parse::<f64>().unwrap_or(f64::INFINITY);
    if parsed.is_finite() && parsed.fract() == 0.0 && parsed <= 9_007_199_254_740_991.0 {
        Ok(parsed)
    } else {
        Ok(0.0)
    }
}

// ---------------------------------------------------------------------------
// debt.ts
// ---------------------------------------------------------------------------

/// Port of `validateDebtInput` (`src/domain/debt.ts:20`).
pub fn validate_debt_input(input: serde_json::Value) -> Result<serde_json::Value, String> {
    let obj = check_non_nullish(&input)?;
    let person_name = js_trim(expect_string_field(obj, "personName")?);
    let person_len = utf16::units(person_name).len();
    if person_len == 0 || person_len > 60 {
        return Err("Nama orang/pihak harus 1–60 karakter.".into());
    }
    let direction = get_prop(obj, "direction")
        .and_then(Value::as_str)
        .unwrap_or("");
    if direction != "lent" && direction != "borrowed" {
        return Err("Jenis catatan harus piutang atau hutang.".into());
    }
    let total_raw = get_prop(obj, "totalAmount")
        .and_then(js::as_number)
        .unwrap_or(f64::NAN);
    let total_amount = assert_valid_rupiah(total_raw, json!({ "allowZero": false }))?;

    let due_date: Option<String> = match get_prop(obj, "dueDate") {
        None | Some(Value::Null) => None,
        Some(v) if js::is_undefined(v) => None,
        Some(Value::String(s)) => {
            let trimmed = js_trim(s);
            if trimmed.is_empty() {
                None
            } else {
                Some(trimmed.to_string())
            }
        }
        Some(_) => return Err("TypeError: input.dueDate.trim is not a function".into()),
    };
    if let Some(ref d) = due_date
        && parse_yyyy_mm_dd(d).is_none()
    {
        return Err("Format tanggal jatuh tempo tidak valid.".into());
    }

    let note_raw = match get_prop(obj, "note") {
        None | Some(Value::Null) => "",
        Some(v) if js::is_undefined(v) => "",
        Some(Value::String(s)) => s.as_str(),
        Some(_) => return Err("TypeError: note.trim is not a function".into()),
    };
    let note = slice_utf16_value(js_trim(note_raw), 0, 120);

    Ok(json!({
        "personName": person_name,
        "direction": direction,
        "totalAmount": js::number(total_amount),
        "dueDate": due_date,
        "note": note,
    }))
}

/// Port of `computeDebtSummary` (`src/domain/debt.ts:50`).
pub fn compute_debt_summary(debts: serde_json::Value) -> Result<serde_json::Value, String> {
    let mut total_lent_remaining = 0.0_f64;
    let mut total_borrowed_remaining = 0.0_f64;
    let mut active_count = 0_i64;

    let items: Vec<Value> = match debts {
        Value::Array(arr) => arr,
        Value::String(s) => s.chars().map(|c| Value::String(c.to_string())).collect(),
        _ => return Err("TypeError: debts is not iterable".into()),
    };

    for debt in items {
        let obj = check_non_nullish(&debt)?;
        let total = get_prop(obj, "totalAmount").map_or(f64::NAN, js_to_number);
        let paid = get_prop(obj, "paidAmount").map_or(f64::NAN, js_to_number);
        let diff = total - paid;
        // JS Math.max(0, diff): NaN propagates as NaN!
        let remaining = if diff.is_nan() {
            f64::NAN
        } else if diff > 0.0 {
            diff
        } else {
            0.0
        };
        if remaining > 0.0 {
            active_count += 1;
            if get_prop(obj, "direction").and_then(Value::as_str) == Some("lent") {
                total_lent_remaining += remaining;
            } else {
                total_borrowed_remaining += remaining;
            }
        }
    }

    Ok(json!({
        "totalLentRemaining": js::number(total_lent_remaining),
        "totalBorrowedRemaining": js::number(total_borrowed_remaining),
        "activeCount": active_count,
    }))
}

// ---------------------------------------------------------------------------
// export.ts
// ---------------------------------------------------------------------------

/// Port of `sanitizeCsvCell` (`src/domain/export.ts:62`).
pub fn sanitize_csv_cell(value: serde_json::Value) -> Result<String, String> {
    let raw = js_to_string(&value);
    let neutralized = match raw.chars().next() {
        Some('=' | '+' | '-' | '@' | '\t' | '\r') => format!("'{raw}"),
        _ => raw,
    };
    if neutralized.contains(['"', ',', '\r', '\n']) {
        let escaped = neutralized.replace('"', "\"\"");
        Ok(format!("\"{escaped}\""))
    } else {
        Ok(neutralized)
    }
}

// ---------------------------------------------------------------------------
// pin.ts
// ---------------------------------------------------------------------------

/// Port of `assertValidPin` (`src/domain/pin.ts:14`).
pub fn assert_valid_pin(pin: String) -> Result<String, String> {
    if pin.len() != 6 || !is_ascii_digits(&pin) {
        return Err("PIN harus terdiri dari tepat 6 digit angka".into());
    }
    Ok(pin)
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

/// Port of `verifyPin` (`src/domain/pin.ts:99`).
pub async fn verify_pin(pin: String, record: serde_json::Value) -> Result<bool, String> {
    if pin.len() != 6 || !is_ascii_digits(&pin) {
        return Ok(false);
    }
    let obj = check_non_nullish(&record)?;
    let alg = get_prop(obj, "algorithm").and_then(Value::as_str);
    let iterations = get_prop(obj, "iterations").map_or(f64::NAN, js_to_number);
    if alg != Some("PBKDF2-SHA256") || iterations < 10_000.0 {
        return Ok(false);
    }
    if !iterations.is_finite() || iterations > f64::from(u32::MAX) {
        return Ok(false);
    }
    let Some(salt_hex) = get_prop(obj, "saltHex").and_then(Value::as_str) else {
        return Ok(false);
    };
    let Some(hash_hex) = get_prop(obj, "hashHex").and_then(Value::as_str) else {
        return Ok(false);
    };
    let Ok(salt) = hex_to_bytes(salt_hex) else {
        return Ok(false);
    };
    let Ok(expected) = hex_to_bytes(hash_hex) else {
        return Ok(false);
    };
    let mut actual = [0u8; 32];
    let iter_u32 = iterations.trunc() as u32;
    let _ = pbkdf2::<Hmac<Sha256>>(pin.as_bytes(), &salt, iter_u32, &mut actual);
    Ok(constant_time_equal(&actual, &expected))
}

// ---------------------------------------------------------------------------
// receipt.ts
// ---------------------------------------------------------------------------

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
        if cleaned.is_empty() {
            continue;
        }
        if let Ok(value) = cleaned.parse::<i64>()
            && (100..=999_999_999_999).contains(&value)
        {
            values.push(value);
        }
    }
    values
}

fn has_ascii_word_match(re: &Regex, line: &str) -> bool {
    re.find_iter(line)
        .any(|m| has_ascii_word_boundaries(line, m.start(), m.end()))
}

/// Port of `parseReceiptText` (`src/domain/receipt.ts:135`).
pub fn parse_receipt_text(raw_text: String) -> Result<serde_json::Value, String> {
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
        return Ok(json!({ "amount": null, "date": null, "merchant": "" }));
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
            fallback_candidate = Some(match fallback_candidate {
                None => line_max,
                Some(prev) => prev.max(line_max),
            });
        }
    }

    let header_re = compile_static_regex(
        &HEADER_LINE_RE,
        r"^(?i-u:tanggal|date|nota|struk|receipt|kasir|no\.?)",
    );

    let mut merchant = Value::String(String::new());
    for &line in &lines {
        let trimmed = js_trim(line);
        if utf16::units(trimmed).len() < 2 {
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
        merchant = slice_utf16_value(trimmed, 0, 60);
        break;
    }

    Ok(json!({
        "amount": total_candidate.or(fallback_candidate),
        "date": extract_receipt_date(&raw_text),
        "merchant": merchant,
    }))
}

// ---------------------------------------------------------------------------
// recoveryPhrase.ts
// ---------------------------------------------------------------------------

/// Port of `normalizeRecoveryPhrase` (`src/domain/recoveryPhrase.ts:39`).
pub fn normalize_recovery_phrase(raw: String) -> Result<String, String> {
    let trimmed = js_trim(&raw).to_lowercase();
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
    Ok(out)
}

/// Port of `validateRecoveryPhrase` (`src/domain/recoveryPhrase.ts:43`).
pub fn validate_recovery_phrase(raw: String) -> Result<bool, String> {
    let normalized = normalize_recovery_phrase(raw)?;
    if normalized.is_empty() {
        return Ok(false);
    }
    let words: Vec<&str> = normalized.split(' ').collect();
    Ok(words.len() == 12
        && words
            .iter()
            .all(|w| RECOVERY_WORDLIST.binary_search(w).is_ok()))
}

// ---------------------------------------------------------------------------
// recurring.ts
// ---------------------------------------------------------------------------

/// Port of `advanceNextDate` (`src/domain/recurring.ts:43`).
pub fn advance_next_date(date_str: String, frequency: String) -> Result<String, String> {
    let Some((year, month, day)) = parse_yyyy_mm_dd(&date_str) else {
        return Err(format!("Format tanggal tidak valid: {date_str}"));
    };
    let year64 = i64::from(year);
    if frequency == "daily" || frequency == "weekly" {
        let delta = if frequency == "daily" { 1 } else { 7 };
        let (ny, nm, nd) = js_make_date_parts(year64, i64::from(month) - 1, i64::from(day) + delta);
        return Ok(format!("{ny}-{nm:02}-{nd:02}"));
    }
    let (next_year, next_month) = if month == 12 {
        (year64 + 1, 1)
    } else {
        (year64, month + 1)
    };
    let clamped_day = day.min(days_in_month(next_year, next_month));
    Ok(format!("{next_year}-{next_month:02}-{clamped_day:02}"))
}

/// Port of `validateRecurringInput` (`src/domain/recurring.ts:64`).
pub fn validate_recurring_input(input: serde_json::Value) -> Result<serde_json::Value, String> {
    let obj = check_non_nullish(&input)?;
    let title = js_trim(expect_string_field(obj, "title")?);
    let title_len = utf16::units(title).len();
    if title_len == 0 || title_len > 60 {
        return Err("Nama transaksi berulang harus 1–60 karakter".into());
    }
    let tx_type = get_prop(obj, "type").and_then(Value::as_str).unwrap_or("");
    if tx_type != "expense" && tx_type != "income" {
        return Err("Jenis transaksi berulang harus pengeluaran atau pemasukan".into());
    }
    let amount_raw = get_prop(obj, "amount")
        .and_then(js::as_number)
        .unwrap_or(f64::NAN);
    let amount = assert_valid_rupiah(amount_raw, json!({ "allowZero": false }))?;

    let category_id = expect_string_field(obj, "categoryId")?;
    if js_trim(category_id).is_empty() {
        return Err("Kategori wajib dipilih".into());
    }
    let wallet_id = expect_string_field(obj, "walletId")?;
    if js_trim(wallet_id).is_empty() {
        return Err("Dompet wajib dipilih".into());
    }
    let next_date = expect_string_field(obj, "nextDate")?;
    if parse_yyyy_mm_dd(next_date).is_none() {
        return Err(format!("Format tanggal tidak valid: {next_date}"));
    }
    let note_raw = match get_prop(obj, "note") {
        None | Some(Value::Null) => "",
        Some(v) if js::is_undefined(v) => "",
        Some(Value::String(s)) => s.as_str(),
        Some(_) => return Err("TypeError: note.trim is not a function".into()),
    };
    let note = slice_utf16_value(js_trim(note_raw), 0, 120);
    let frequency = get_prop(obj, "frequency")
        .cloned()
        .unwrap_or_else(js::undefined);

    Ok(json!({
        "title": title,
        "type": tx_type,
        "amount": js::number(amount),
        "categoryId": category_id,
        "walletId": wallet_id,
        "frequency": frequency,
        "nextDate": next_date,
        "note": note,
    }))
}

// ---------------------------------------------------------------------------
// savings.ts
// ---------------------------------------------------------------------------

/// Port of `validateSavingsGoalInput` (`src/domain/savings.ts:32`).
pub fn validate_savings_goal_input(input: serde_json::Value) -> Result<serde_json::Value, String> {
    let obj = check_non_nullish(&input)?;
    let name = js_trim(expect_string_field(obj, "name")?);
    let name_len = utf16::units(name).len();
    if name_len == 0 || name_len > 60 {
        return Err("Nama tujuan tabungan harus 1–60 karakter".into());
    }
    let target_raw = get_prop(obj, "targetAmount")
        .and_then(js::as_number)
        .unwrap_or(f64::NAN);
    let target_amount = assert_valid_rupiah(target_raw, json!({ "allowZero": false }))?;

    let current_raw = match get_prop(obj, "currentAmount") {
        None | Some(Value::Null) => 0.0,
        Some(v) if js::is_undefined(v) => 0.0,
        Some(v) => js::as_number(v).unwrap_or(f64::NAN),
    };
    let current_amount = assert_valid_rupiah(current_raw, json!({ "allowZero": true }))?;

    let target_date = expect_string_field(obj, "targetDate")?;
    if parse_yyyy_mm_dd(target_date).is_none() {
        return Err(format!("Format tanggal tidak valid: {target_date}"));
    }

    Ok(json!({
        "name": name,
        "targetAmount": js::number(target_amount),
        "currentAmount": js::number(current_amount),
        "targetDate": target_date,
    }))
}

// ---------------------------------------------------------------------------
// transaction.ts
// ---------------------------------------------------------------------------

/// Port of `validateTransactionInput` (`src/domain/transaction.ts:17`).
pub fn validate_transaction_input(input: serde_json::Value) -> Result<serde_json::Value, String> {
    let obj = check_non_nullish(&input)?;
    let amount_raw = get_prop(obj, "amount")
        .and_then(js::as_number)
        .unwrap_or(f64::NAN);
    let amount = assert_valid_rupiah(amount_raw, js::undefined())?;

    let wallet_id = js_trim(expect_string_field(obj, "walletId")?).to_string();
    if wallet_id.is_empty() {
        return Err("Dompet wajib dipilih.".into());
    }

    let date = expect_string_field(obj, "date")?;
    if parse_yyyy_mm_dd(date).is_none() {
        return Err("Format tanggal tidak valid.".into());
    }

    let tx_type = get_prop(obj, "type").and_then(Value::as_str).unwrap_or("");
    if tx_type == "transfer" {
        let to_wallet_id = match get_prop(obj, "toWalletId") {
            None | Some(Value::Null) => String::new(),
            Some(v) if js::is_undefined(v) => String::new(),
            Some(Value::String(s)) => js_trim(s).to_string(),
            Some(_) => return Err("TypeError: input.toWalletId.trim is not a function".into()),
        };
        if to_wallet_id.is_empty() {
            return Err("Dompet tujuan wajib dipilih untuk transfer.".into());
        }
        if to_wallet_id == wallet_id {
            return Err("Dompet asal dan tujuan tidak boleh sama.".into());
        }
        let note = js_trim(expect_string_field(obj, "note")?).to_string();
        let mut out = obj.cloned().unwrap_or_default();
        out.insert("amount".into(), js::number(amount));
        out.insert("walletId".into(), Value::String(wallet_id));
        out.insert("toWalletId".into(), Value::String(to_wallet_id));
        out.insert("categoryId".into(), Value::Null);
        out.insert("note".into(), Value::String(note));
        return Ok(Value::Object(out));
    }

    let category_id = match get_prop(obj, "categoryId") {
        None | Some(Value::Null) => String::new(),
        Some(v) if js::is_undefined(v) => String::new(),
        Some(Value::String(s)) => js_trim(s).to_string(),
        Some(_) => return Err("TypeError: input.categoryId.trim is not a function".into()),
    };
    if category_id.is_empty() {
        return Err("Kategori wajib dipilih.".into());
    }

    let mut validated_splits: Option<Vec<Value>> = None;
    if let Some(splits_val) = get_prop(obj, "splits")
        && !splits_val.is_null()
        && !js::is_undefined(splits_val)
        && let Some(arr) = splits_val.as_array()
        && !arr.is_empty()
    {
        let mut split_sum = 0.0_f64;
        let mut out_splits = Vec::with_capacity(arr.len());
        for s in arr {
            let s_obj = check_non_nullish(s)?;
            let s_cat = js_trim(expect_string_field(s_obj, "categoryId")?).to_string();
            if s_cat.is_empty() {
                return Err("Kategori pada setiap bagian split wajib dipilih.".into());
            }
            let s_amt_raw = get_prop(s_obj, "amount")
                .and_then(js::as_number)
                .unwrap_or(f64::NAN);
            let s_amt = assert_valid_rupiah(s_amt_raw, json!({ "allowZero": false }))?;
            split_sum += s_amt;
            out_splits.push(json!({
                "categoryId": s_cat,
                "amount": js::number(s_amt),
            }));
        }
        if split_sum != amount {
            return Err("Total pembagian kategori harus sama dengan nominal transaksi.".into());
        }
        validated_splits = Some(out_splits);
    }

    let note = js_trim(expect_string_field(obj, "note")?).to_string();
    let mut out = obj.cloned().unwrap_or_default();
    out.insert("amount".into(), js::number(amount));
    out.insert("walletId".into(), Value::String(wallet_id));
    out.insert("toWalletId".into(), Value::Null);
    out.insert("categoryId".into(), Value::String(category_id));
    out.insert("note".into(), Value::String(note));
    if let Some(splits) = validated_splits {
        out.insert("splits".into(), Value::Array(splits));
    }
    Ok(Value::Object(out))
}

// ---------------------------------------------------------------------------
// vaultCrypto.ts (base64url helpers)
// ---------------------------------------------------------------------------

const B64_URL_CHARS: &[u8; 64] =
    b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

fn encode_base64url(bytes: &[u8]) -> String {
    let mut out = String::with_capacity(bytes.len().div_ceil(3) * 4);
    let mut i = 0;
    while i + 3 <= bytes.len() {
        let n =
            (u32::from(bytes[i]) << 16) | (u32::from(bytes[i + 1]) << 8) | u32::from(bytes[i + 2]);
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

fn to_uint16(n: f64) -> u16 {
    if !n.is_finite() || n == 0.0 {
        return 0;
    }
    let int = n.trunc();
    (int.rem_euclid(65536.0)) as u16
}

/// Port of `bytesToBase64Url` (`src/domain/vaultCrypto.ts:1`).
pub fn bytes_to_base64_url(bytes: serde_json::Value) -> Result<String, String> {
    let mut raw_bytes: Vec<u8> = Vec::new();
    match &bytes {
        Value::Object(o) if o.len() == 1 && o.contains_key("$bytes") => {
            let arr = o
                .get("$bytes")
                .and_then(Value::as_array)
                .ok_or_else(|| "TypeError: bytes is not iterable".to_string())?;
            raw_bytes.reserve(arr.len());
            for v in arr {
                raw_bytes.push(v.as_u64().unwrap_or(0) as u8);
            }
        }
        Value::Array(arr) => {
            raw_bytes.reserve(arr.len());
            for elem in arr {
                let code_unit = to_uint16(js_to_number(elem));
                if code_unit > 0xFF {
                    return Err("InvalidCharacterError: The string to be encoded contains characters outside of the Latin1 range.".into());
                }
                raw_bytes.push(code_unit as u8);
            }
        }
        Value::String(s) => {
            for ch in s.chars() {
                let mut buf = [0u8; 4];
                let sub = ch.encode_utf8(&mut buf);
                let code_unit = to_uint16(js_to_number(&Value::String(sub.to_string())));
                if code_unit > 0xFF {
                    return Err("InvalidCharacterError: The string to be encoded contains characters outside of the Latin1 range.".into());
                }
                raw_bytes.push(code_unit as u8);
            }
        }
        _ => {
            return Err("TypeError: bytes is not iterable".into());
        }
    }
    Ok(encode_base64url(&raw_bytes))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn money_and_date_basics() {
        assert_eq!(
            format_rupiah(25_000.0, js::undefined()).unwrap(),
            "Rp 25.000"
        );
        assert_eq!(
            format_rupiah(1500.0, json!({ "signed": true })).unwrap(),
            "+Rp 1.500"
        );
        assert_eq!(
            format_rupiah(-5000.0, js::undefined()).unwrap(),
            "-Rp 5.000"
        );
        assert_eq!(parse_rupiah_digits("Rp 12.500".into()).unwrap(), 12500.0);
        assert_eq!(to_month_key("2026-11-30".into()).unwrap(), "2026-11");
        assert_eq!(get_previous_month_key("2026-01".into()).unwrap(), "2025-12");
        assert_eq!(get_next_month_key("2026-12".into()).unwrap(), "2027-01");
        assert_eq!(
            advance_next_date("2026-01-31".into(), "monthly".into()).unwrap(),
            "2026-02-28"
        );
    }

    #[test]
    fn base64url_encoding() {
        let encoded = bytes_to_base64_url(json!({ "$bytes": [1, 2, 254, 255] })).unwrap();
        assert_eq!(encoded, "AQL-_w");
    }

    #[test]
    fn csv_and_recovery_basics() {
        assert_eq!(sanitize_csv_cell(json!("=SUM(A1)")).unwrap(), "'=SUM(A1)");
        assert_eq!(
            normalize_recovery_phrase("  Abadi   ABANG\tAbu ".into()).unwrap(),
            "abadi abang abu"
        );
        assert!(
            validate_recovery_phrase(
                "abadi abang abu acara adat adem adil aduk agama agar agen agung".into()
            )
            .unwrap()
        );
    }
}

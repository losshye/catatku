//! Analytics, budget, history grouping, reporting, and transaction row formatting.
//! Ports `budget.ts`, `history.ts`, `report.ts`, and `transactionRow.ts`.

#![forbid(unsafe_code)]

use crate::core::{
    format_day_label, format_rupiah, get_cycle_month_key, get_previous_month_key, js_trim,
};
use crate::types::{Budget, Category, Transaction, TransactionType, Wallet};
use indexmap::IndexMap;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

// ---------------------------------------------------------------------------
// budget.ts
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum BudgetStatus {
    Normal,
    Warning,
    Exceeded,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BudgetProgress {
    pub budget: Budget,
    pub spent: i64,
    pub remaining: i64,
    pub percent: i64,
    pub status: BudgetStatus,
}

pub fn compute_budget_progress(
    budget: &Budget,
    transactions: &[Transaction],
    cycle_start_day: i32,
) -> Result<BudgetProgress, String> {
    let mut spent = 0_i64;
    for tx in transactions {
        if tx.tx_type != TransactionType::Expense
            || get_cycle_month_key(&tx.date, cycle_start_day)? != budget.month
        {
            continue;
        }
        if let Some(ref splits) = tx.splits
            && !splits.is_empty()
        {
            for s in splits {
                if s.category_id == budget.category_id {
                    spent += s.amount;
                }
            }
        } else if tx.category_id.as_deref() == Some(budget.category_id.as_str()) {
            spent += tx.amount;
        }
    }

    let remaining = budget.limit_amount - spent;
    let percent = if budget.limit_amount > 0 {
        ((spent as i128 * 100) / budget.limit_amount as i128) as i64
    } else {
        0
    };
    let status = if spent >= budget.limit_amount {
        BudgetStatus::Exceeded
    } else if (spent as i128) * 100 >= (budget.limit_amount as i128) * 80 {
        BudgetStatus::Warning
    } else {
        BudgetStatus::Normal
    };

    Ok(BudgetProgress {
        budget: budget.clone(),
        spent,
        remaining,
        percent,
        status,
    })
}

pub fn compute_total_remaining_budget(progress_list: &[BudgetProgress]) -> i64 {
    progress_list.iter().map(|item| item.remaining).sum()
}

// ---------------------------------------------------------------------------
// history.ts
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HistoryFilter {
    #[serde(default)]
    pub query: Option<String>,
    #[serde(default)]
    pub start_date: Option<String>,
    #[serde(default)]
    pub end_date: Option<String>,
    #[serde(default)]
    pub category_id: Option<String>,
    #[serde(default)]
    pub wallet_id: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DayGroup {
    pub date: String,
    pub total_expense: i64,
    pub total_income: i64,
    pub items: Vec<Transaction>,
}

pub fn filter_and_group_transactions(
    transactions: &[Transaction],
    filter: &HistoryFilter,
    categories_by_id: &HashMap<String, Category>,
) -> Vec<DayGroup> {
    let query = filter
        .query
        .as_deref()
        .map(|q| js_trim(q).to_lowercase())
        .unwrap_or_default();

    let mut filtered: Vec<Transaction> = transactions
        .iter()
        .filter(|tx| {
            if let Some(ref start) = filter.start_date
                && !start.is_empty()
                && tx.date < *start
            {
                return false;
            }
            if let Some(ref end) = filter.end_date
                && !end.is_empty()
                && tx.date > *end
            {
                return false;
            }
            if let Some(ref cat_id) = filter.category_id
                && !cat_id.is_empty()
            {
                let direct_match = tx.category_id.as_deref() == Some(cat_id.as_str());
                let split_match = tx
                    .splits
                    .as_ref()
                    .is_some_and(|splits| splits.iter().any(|s| s.category_id == *cat_id));
                if !direct_match && !split_match {
                    return false;
                }
            }
            if let Some(ref w_id) = filter.wallet_id
                && !w_id.is_empty()
                && tx.wallet_id != *w_id
                && tx.to_wallet_id.as_deref() != Some(w_id.as_str())
            {
                return false;
            }
            if !query.is_empty() {
                let cat_names = if let Some(ref splits) = tx.splits
                    && !splits.is_empty()
                {
                    splits
                        .iter()
                        .map(|s| {
                            categories_by_id
                                .get(&s.category_id)
                                .map_or("", |c| c.name.as_str())
                        })
                        .collect::<Vec<_>>()
                        .join(" ")
                } else if let Some(ref cat_id) = tx.category_id {
                    categories_by_id
                        .get(cat_id)
                        .map_or("", |c| c.name.as_str())
                        .to_string()
                } else {
                    "transfer".to_string()
                };
                let haystack = format!("{} {cat_names}", tx.note).to_lowercase();
                if !haystack.contains(&query) {
                    return false;
                }
            }
            true
        })
        .cloned()
        .collect();

    filtered.sort_by(|a, b| {
        b.date
            .cmp(&a.date)
            .then_with(|| b.created_at.cmp(&a.created_at))
    });

    let mut groups: IndexMap<String, DayGroup> = IndexMap::new();
    for tx in filtered {
        let entry = groups.entry(tx.date.clone()).or_insert_with(|| DayGroup {
            date: tx.date.clone(),
            total_expense: 0,
            total_income: 0,
            items: Vec::new(),
        });
        match tx.tx_type {
            TransactionType::Expense => entry.total_expense += tx.amount,
            TransactionType::Income => entry.total_income += tx.amount,
            TransactionType::Transfer => {}
        }
        entry.items.push(tx);
    }

    groups.into_values().collect()
}

// ---------------------------------------------------------------------------
// report.ts
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CategoryBreakdownItem {
    pub category_id: String,
    pub category_name: String,
    pub total: i64,
    pub share_percent: i64,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MonthlyTrendPoint {
    pub month: String,
    pub income: i64,
    pub expense: i64,
    pub net: i64,
}

fn js_math_round_non_negative(num: i64, den: i64) -> i64 {
    // Equivalent to Math.round((num * 100) / den) for non-negative integers (half-up).
    let scaled = (num as f64 * 100.0) / den as f64;
    (scaled + 0.5).floor() as i64
}

pub fn compute_category_breakdown(
    transactions: &[Transaction],
    categories_by_id: &HashMap<String, Category>,
    month: &str,
    cycle_start_day: i32,
) -> Result<Vec<CategoryBreakdownItem>, String> {
    let mut totals: IndexMap<String, i64> = IndexMap::new();
    let mut grand_total = 0_i64;

    for tx in transactions {
        if tx.tx_type != TransactionType::Expense {
            continue;
        }
        if get_cycle_month_key(&tx.date, cycle_start_day)? != month {
            continue;
        }
        if let Some(ref splits) = tx.splits
            && !splits.is_empty()
        {
            for s in splits {
                *totals.entry(s.category_id.clone()).or_insert(0) += s.amount;
                grand_total += s.amount;
            }
        } else {
            let cat_id = tx
                .category_id
                .clone()
                .unwrap_or_else(|| "cat-lainnya".to_string());
            *totals.entry(cat_id).or_insert(0) += tx.amount;
            grand_total += tx.amount;
        }
    }

    if grand_total == 0 {
        return Ok(Vec::new());
    }

    let mut items: Vec<CategoryBreakdownItem> = totals
        .into_iter()
        .map(|(category_id, total)| {
            let category_name = categories_by_id
                .get(&category_id)
                .map_or_else(|| "Lainnya".to_string(), |c| c.name.clone());
            CategoryBreakdownItem {
                category_id,
                category_name,
                total,
                share_percent: js_math_round_non_negative(total, grand_total),
            }
        })
        .collect();
    items.sort_by_key(|a| std::cmp::Reverse(a.total));
    Ok(items)
}

pub fn compute_six_month_trend(
    transactions: &[Transaction],
    end_month: &str,
    cycle_start_day: i32,
) -> Result<Vec<MonthlyTrendPoint>, String> {
    let mut months: Vec<String> = Vec::with_capacity(6);
    let mut cursor = end_month.to_string();
    for _ in 0..6 {
        months.insert(0, cursor.clone());
        cursor = get_previous_month_key(&cursor)?;
    }

    let mut by_month: IndexMap<String, MonthlyTrendPoint> = months
        .iter()
        .map(|m| {
            (
                m.clone(),
                MonthlyTrendPoint {
                    month: m.clone(),
                    income: 0,
                    expense: 0,
                    net: 0,
                },
            )
        })
        .collect();

    for tx in transactions {
        if tx.tx_type == TransactionType::Transfer {
            continue;
        }
        let key = get_cycle_month_key(&tx.date, cycle_start_day)?;
        let Some(bucket) = by_month.get_mut(&key) else {
            continue;
        };
        match tx.tx_type {
            TransactionType::Income => bucket.income += tx.amount,
            TransactionType::Expense => bucket.expense += tx.amount,
            TransactionType::Transfer => {}
        }
        bucket.net = bucket.income - bucket.expense;
    }

    Ok(by_month.into_values().collect())
}

// ---------------------------------------------------------------------------
// transactionRow.ts
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum TransactionTone {
    Income,
    Expense,
    Neutral,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum RowIconType {
    Transfer,
    Category,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum RowDisplayMode {
    Home,
    History,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TransactionRowModel {
    pub title: String,
    pub subtitle: String,
    pub amount_text: String,
    pub tone: TransactionTone,
    pub icon_type: RowIconType,
    pub icon: String,
}

pub fn build_transaction_row_model(
    tx: &Transaction,
    categories_by_id: &HashMap<String, Category>,
    wallets_by_id: &HashMap<String, Wallet>,
    mode: RowDisplayMode,
    today: Option<&str>,
) -> TransactionRowModel {
    let cat = tx
        .category_id
        .as_ref()
        .and_then(|id| categories_by_id.get(id));
    let from_wallet_name = wallets_by_id
        .get(&tx.wallet_id)
        .map_or("Dompet", |w| w.name.as_str());
    let to_wallet_name = tx
        .to_wallet_id
        .as_ref()
        .and_then(|id| wallets_by_id.get(id))
        .map_or("Dompet", |w| w.name.as_str());

    let is_transfer = tx.tx_type == TransactionType::Transfer;
    let title = if is_transfer {
        format!("Transfer {from_wallet_name} → {to_wallet_name}")
    } else {
        cat.map_or("Kategori", |c| c.name.as_str()).to_string()
    };

    let subtitle = match mode {
        RowDisplayMode::Home => {
            let day_label = format_day_label(&tx.date, today);
            if tx.note.is_empty() {
                day_label
            } else {
                format!("{day_label} · {}", tx.note)
            }
        }
        RowDisplayMode::History if is_transfer => {
            if tx.note.is_empty() {
                "Antar dompet".to_string()
            } else {
                tx.note.clone()
            }
        }
        RowDisplayMode::History => {
            if tx.note.is_empty() {
                from_wallet_name.to_string()
            } else {
                format!("{from_wallet_name} · {}", tx.note)
            }
        }
    };

    let amount_text = match tx.tx_type {
        TransactionType::Income => format_rupiah(tx.amount, true),
        TransactionType::Expense => format_rupiah(-tx.amount, true),
        TransactionType::Transfer => format_rupiah(tx.amount, false),
    };

    let tone = match tx.tx_type {
        TransactionType::Income => TransactionTone::Income,
        TransactionType::Expense => TransactionTone::Expense,
        TransactionType::Transfer => TransactionTone::Neutral,
    };

    TransactionRowModel {
        title,
        subtitle,
        amount_text,
        tone,
        icon_type: if is_transfer {
            RowIconType::Transfer
        } else {
            RowIconType::Category
        },
        icon: cat.map_or_else(|| "🏷️".to_string(), |c| c.icon.clone()),
    }
}

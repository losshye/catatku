//! Catatku repositories and ledger read models, parameterized over `StorageBackend`.
//!
//! Ports `database.ts` (seed), `ledger.ts`, `wallets.repo.ts`, `categories.repo.ts`,
//! `transactions.repo.ts`, `budgets.repo.ts`, `recurring.repo.ts`, `savings.repo.ts`,
//! `bookmarks.repo.ts`, `debts.repo.ts`, `backup.repo.ts`, and `sharedPack.repo.ts`.

#![forbid(unsafe_code)]

use crate::storage::{
    StorageBackend, StorageError, StorageTx, StoreName, tx_add, tx_bulk_put, tx_get, tx_get_all,
    tx_put,
};
use catatku_domain::{
    BackupPayload, Budget, BudgetProgress, BudgetStatus, Category, CategoryType, DayGroup,
    DebtInput, DebtRecord, HistoryFilter, MonthlySummary, NewTransactionInput, RecurringInput,
    RecurringRule, SavingsGoal, SavingsGoalInput, SharedWalletPack, Transaction,
    TransactionBookmark, TransactionType, Wallet, WalletType, advance_next_date,
    assert_valid_rupiah, clamp_cycle_start_day, compute_all_wallet_balances,
    compute_budget_progress, compute_monthly_summary, compute_total_remaining_budget,
    filter_and_group_transactions, filter_expense_categories, find_due_recurring_rules,
    get_cycle_month_key, get_previous_month_key, validate_debt_input, validate_recurring_input,
    validate_savings_goal_input, validate_transaction_input,
};
use indexmap::IndexMap;
use serde::{Deserialize, Serialize};
use std::cell::Cell;
use std::collections::{HashMap, HashSet};

pub const DEFAULT_WALLET_ID: &str = "wallet-tunai";

pub fn default_category_seed(base_time: i64) -> Vec<Category> {
    const SEEDS: [(&str, &str, &str, CategoryType); 9] = [
        ("cat-makan", "Makan", "🍽️", CategoryType::Expense),
        ("cat-transportasi", "Transportasi", "🚌", CategoryType::Expense),
        ("cat-belanja", "Belanja", "🛍️", CategoryType::Expense),
        ("cat-tagihan", "Tagihan", "🧾", CategoryType::Expense),
        ("cat-hiburan", "Hiburan", "🎬", CategoryType::Expense),
        ("cat-kesehatan", "Kesehatan", "🩺", CategoryType::Expense),
        ("cat-pendidikan", "Pendidikan", "📚", CategoryType::Expense),
        ("cat-gaji", "Gaji", "💼", CategoryType::Income),
        ("cat-lainnya", "Lainnya", "📌", CategoryType::Both),
    ];
    SEEDS
        .into_iter()
        .enumerate()
        .map(|(idx, (id, name, icon, category_type))| Category {
            id: id.into(),
            name: name.into(),
            icon: icon.into(),
            category_type,
            is_default: true,
            is_hidden: false,
            created_at: base_time + idx as i64,
        })
        .collect()
}

// ---------------------------------------------------------------------------
// Input / Output DTOs
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateWalletInput {
    pub name: String,
    #[serde(rename = "type")]
    pub wallet_type: WalletType,
    pub initial_balance: i64,
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateWalletPatch {
    pub name: Option<String>,
    #[serde(rename = "type")]
    pub wallet_type: Option<WalletType>,
    pub initial_balance: Option<i64>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateCategoryInput {
    pub name: String,
    pub icon: String,
    #[serde(rename = "type")]
    pub category_type: CategoryType,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BudgetAlert {
    pub category_name: String,
    pub percent: i64,
    pub status: BudgetStatus,
}

pub fn format_budget_alert_message(alert: &BudgetAlert) -> String {
    if alert.status == BudgetStatus::Exceeded {
        format!(
            "Peringatan: anggaran {} sudah mencapai {}% (melebihi batas).",
            alert.category_name, alert.percent
        )
    } else {
        format!(
            "Peringatan: anggaran {} sudah terpakai {}%.",
            alert.category_name, alert.percent
        )
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AddTransactionInput {
    #[serde(flatten)]
    pub base: NewTransactionInput,
    #[serde(default)]
    pub admin_fee: Option<i64>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TransactionWriteResult {
    pub transaction: Transaction,
    pub budget_alert: Option<BudgetAlert>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpsertBudgetInput {
    pub category_id: String,
    pub month: String,
    pub limit_amount: i64,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RecordRecurringResult {
    pub transaction: Transaction,
    pub rule: RecurringRule,
    pub budget_alert: Option<BudgetAlert>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateBookmarkInput {
    pub label: String,
    #[serde(rename = "type")]
    pub tx_type: TransactionType,
    pub amount: i64,
    pub category_id: Option<String>,
    pub wallet_id: String,
    pub to_wallet_id: Option<String>,
    #[serde(default)]
    pub note: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MergeSharedPackResult {
    pub wallet_added: bool,
    pub added_transactions: usize,
    pub skipped_transactions: usize,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LedgerSnapshot {
    pub wallets: Vec<Wallet>,
    pub categories: Vec<Category>,
    pub transactions: Vec<Transaction>,
    pub budgets: Vec<Budget>,
    pub recurring: Vec<RecurringRule>,
    pub savings_goals: Vec<SavingsGoal>,
    pub bookmarks: Vec<TransactionBookmark>,
    pub debts: Vec<DebtRecord>,
    pub wallets_by_id: HashMap<String, Wallet>,
    pub categories_by_id: HashMap<String, Category>,
    pub balances: IndexMap<String, i64>,
    pub total_balance: i64,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HomeReadModel {
    pub current_month: String,
    pub summary: MonthlySummary,
    pub budget_progress: Vec<BudgetProgress>,
    pub total_remaining_budget: i64,
    pub recent_five: Vec<Transaction>,
    pub due_recurring: Vec<RecurringRule>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BudgetReadModel {
    pub progress_list: Vec<BudgetProgress>,
    pub has_previous_month_budgets: bool,
    pub expense_categories: Vec<Category>,
}

// ---------------------------------------------------------------------------
// Pure read-model derivations (`ledger.ts`)
// ---------------------------------------------------------------------------

pub fn sort_transactions_newest_first(transactions: &[Transaction]) -> Vec<Transaction> {
    let mut out = transactions.to_vec();
    out.sort_by(|a, b| {
        b.date
            .cmp(&a.date)
            .then_with(|| b.created_at.cmp(&a.created_at))
    });
    out
}

pub fn derive_home_read_model(
    snapshot: &LedgerSnapshot,
    today: &str,
    cycle_start_day: i32,
) -> Result<HomeReadModel, String> {
    let current_month = get_cycle_month_key(today, cycle_start_day)?;
    let summary =
        compute_monthly_summary(&snapshot.transactions, &current_month, today, cycle_start_day)?;
    let budget_progress: Vec<BudgetProgress> = snapshot
        .budgets
        .iter()
        .filter(|b| b.month == current_month)
        .map(|b| compute_budget_progress(b, &snapshot.transactions, cycle_start_day))
        .collect::<Result<_, _>>()?;
    let total_remaining_budget = compute_total_remaining_budget(&budget_progress);
    let recent_five = snapshot.transactions.iter().take(5).cloned().collect();
    let due_recurring = find_due_recurring_rules(&snapshot.recurring, today);

    Ok(HomeReadModel {
        current_month,
        summary,
        budget_progress,
        total_remaining_budget,
        recent_five,
        due_recurring,
    })
}

pub fn derive_budget_read_model(
    snapshot: &LedgerSnapshot,
    month: &str,
    cycle_start_day: i32,
) -> Result<BudgetReadModel, String> {
    let prev_month = get_previous_month_key(month)?;
    let has_previous_month_budgets = snapshot.budgets.iter().any(|b| b.month == prev_month);
    let progress_list: Vec<BudgetProgress> = snapshot
        .budgets
        .iter()
        .filter(|b| b.month == month)
        .map(|b| compute_budget_progress(b, &snapshot.transactions, cycle_start_day))
        .collect::<Result<_, _>>()?;
    let expense_categories = filter_expense_categories(&snapshot.categories, false);

    Ok(BudgetReadModel {
        progress_list,
        has_previous_month_budgets,
        expense_categories,
    })
}

pub fn derive_history_groups(snapshot: &LedgerSnapshot, filter: &HistoryFilter) -> Vec<DayGroup> {
    filter_and_group_transactions(&snapshot.transactions, filter, &snapshot.categories_by_id)
}

// ---------------------------------------------------------------------------
// Store facade
// ---------------------------------------------------------------------------

pub struct CatatkuStore<B: StorageBackend> {
    backend: B,
    cycle_start_day: Cell<i32>,
    id_seq: Cell<u64>,
    clock_ms: Cell<i64>,
}

impl<B: StorageBackend> CatatkuStore<B> {
    pub fn new(backend: B) -> Self {
        Self {
            backend,
            cycle_start_day: Cell::new(1),
            id_seq: Cell::new(1),
            clock_ms: Cell::new(1_700_000_000_000),
        }
    }

    pub fn backend(&self) -> &B {
        &self.backend
    }

    pub fn revision(&self) -> u64 {
        self.backend.revision()
    }

    pub fn cycle_start_day(&self) -> i32 {
        self.cycle_start_day.get()
    }

    pub fn set_cycle_start_day(&self, day: i32) {
        self.cycle_start_day.set(clamp_cycle_start_day(day));
    }

    pub fn set_clock_ms(&self, now_ms: i64) {
        self.clock_ms.set(now_ms);
    }

    fn next_now_ms(&self) -> i64 {
        let now = self.clock_ms.get();
        self.clock_ms.set(now + 1);
        now
    }

    fn next_id(&self, prefix: &str) -> String {
        let seq = self.id_seq.get();
        self.id_seq.set(seq + 1);
        format!("{prefix}-{seq:08x}")
    }

    // ---- seed (`database.ts`) ----

    pub async fn seed_initial_data(&self) -> Result<(), StorageError> {
        let now = self.next_now_ms();
        self.backend
            .write_tx(
                &[StoreName::Security, StoreName::Wallets, StoreName::Categories],
                async |tx| {
                    if tx.get_raw(StoreName::Security, "vault").await?.is_some() {
                        return Ok(());
                    }
                    if tx.count_store(StoreName::Wallets).await? == 0 {
                        let w = Wallet {
                            id: DEFAULT_WALLET_ID.into(),
                            name: "Tunai".into(),
                            wallet_type: WalletType::Cash,
                            initial_balance: 0,
                            created_at: now,
                        };
                        tx_put(tx, StoreName::Wallets, &w.id, &w).await?;
                    }
                    if tx.count_store(StoreName::Categories).await? == 0 {
                        let seeds: Vec<(String, Category)> = default_category_seed(now)
                            .into_iter()
                            .map(|c| (c.id.clone(), c))
                            .collect();
                        tx_bulk_put(tx, StoreName::Categories, &seeds).await?;
                    }
                    Ok(())
                },
            )
            .await
    }

    // ---- snapshot (`ledger.ts`) ----

    pub async fn load_ledger_snapshot(&self) -> Result<LedgerSnapshot, StorageError> {
        self.backend
            .read_tx(&StoreName::ALL_LEDGER, async |tx| {
                let mut wallets: Vec<Wallet> = tx_get_all(tx, StoreName::Wallets).await?;
                wallets.sort_by_key(|w| w.created_at);
                let mut categories: Vec<Category> = tx_get_all(tx, StoreName::Categories).await?;
                categories.sort_by_key(|c| c.created_at);
                let raw_txs: Vec<Transaction> = tx_get_all(tx, StoreName::Transactions).await?;
                let budgets: Vec<Budget> = tx_get_all(tx, StoreName::Budgets).await?;
                let mut recurring: Vec<RecurringRule> =
                    tx_get_all(tx, StoreName::Recurring).await?;
                recurring.sort_by_key(|r| r.created_at);
                let mut savings_goals: Vec<SavingsGoal> =
                    tx_get_all(tx, StoreName::SavingsGoals).await?;
                savings_goals.sort_by(|a, b| a.target_date.cmp(&b.target_date));
                let mut bookmarks: Vec<TransactionBookmark> =
                    tx_get_all(tx, StoreName::Bookmarks).await?;
                bookmarks.sort_by_key(|b| b.created_at);
                let mut debts: Vec<DebtRecord> = tx_get_all(tx, StoreName::Debts).await?;
                debts.sort_by_key(|d| d.created_at);

                let transactions = sort_transactions_newest_first(&raw_txs);
                let wallets_by_id: HashMap<String, Wallet> =
                    wallets.iter().map(|w| (w.id.clone(), w.clone())).collect();
                let categories_by_id: HashMap<String, Category> = categories
                    .iter()
                    .map(|c| (c.id.clone(), c.clone()))
                    .collect();
                let balances = compute_all_wallet_balances(&wallets, &transactions);
                let total_balance = wallets
                    .iter()
                    .map(|w| balances.get(&w.id).copied().unwrap_or(w.initial_balance))
                    .sum();

                Ok(LedgerSnapshot {
                    wallets,
                    categories,
                    transactions,
                    budgets,
                    recurring,
                    savings_goals,
                    bookmarks,
                    debts,
                    wallets_by_id,
                    categories_by_id,
                    balances,
                    total_balance,
                })
            })
            .await
    }

    // ---- wallets (`wallets.repo.ts`) ----

    pub async fn create_wallet(&self, input: CreateWalletInput) -> Result<Wallet, StorageError> {
        let name = input.name.trim().to_string();
        if name.is_empty() {
            return Err(StorageError::Domain("Nama dompet tidak boleh kosong.".into()));
        }
        let initial_balance = assert_valid_rupiah(input.initial_balance, true, false)?;
        let wallet = Wallet {
            id: self.next_id("wallet"),
            name,
            wallet_type: input.wallet_type,
            initial_balance,
            created_at: self.next_now_ms(),
        };
        let to_store = wallet.clone();
        self.backend
            .write_tx(&[StoreName::Wallets], async |tx| {
                tx_put(tx, StoreName::Wallets, &to_store.id, &to_store).await
            })
            .await?;
        Ok(wallet)
    }

    pub async fn update_wallet(
        &self,
        id: &str,
        patch: UpdateWalletPatch,
    ) -> Result<Wallet, StorageError> {
        self.backend
            .write_tx(&[StoreName::Wallets], async |tx| {
                let existing: Wallet = tx_get(tx, StoreName::Wallets, id)
                    .await?
                    .ok_or_else(|| StorageError::Domain("Dompet tidak ditemukan.".into()))?;
                let next_name = match patch.name {
                    Some(ref n) => {
                        let trimmed = n.trim().to_string();
                        if trimmed.is_empty() {
                            return Err(StorageError::Domain(
                                "Nama dompet tidak boleh kosong.".into(),
                            ));
                        }
                        trimmed
                    }
                    None => existing.name,
                };
                let next_initial = match patch.initial_balance {
                    Some(b) => assert_valid_rupiah(b, true, false)?,
                    None => existing.initial_balance,
                };
                let updated = Wallet {
                    id: existing.id,
                    name: next_name,
                    wallet_type: patch.wallet_type.unwrap_or(existing.wallet_type),
                    initial_balance: next_initial,
                    created_at: existing.created_at,
                };
                tx_put(tx, StoreName::Wallets, &updated.id, &updated).await?;
                Ok(updated)
            })
            .await
    }

    // ---- categories (`categories.repo.ts`) ----

    pub async fn create_category(
        &self,
        input: CreateCategoryInput,
    ) -> Result<Category, StorageError> {
        let name = input.name.trim().to_string();
        if name.is_empty() {
            return Err(StorageError::Domain(
                "Nama kategori tidak boleh kosong.".into(),
            ));
        }
        let icon = input.icon.trim();
        let category = Category {
            id: self.next_id("cat"),
            name,
            icon: if icon.is_empty() {
                "🏷️".into()
            } else {
                icon.into()
            },
            category_type: input.category_type,
            is_default: false,
            is_hidden: false,
            created_at: self.next_now_ms(),
        };
        let to_store = category.clone();
        self.backend
            .write_tx(&[StoreName::Categories], async |tx| {
                tx_put(tx, StoreName::Categories, &to_store.id, &to_store).await
            })
            .await?;
        Ok(category)
    }

    pub async fn rename_category(
        &self,
        id: &str,
        new_name: &str,
    ) -> Result<Category, StorageError> {
        let name = new_name.trim().to_string();
        if name.is_empty() {
            return Err(StorageError::Domain(
                "Nama kategori tidak boleh kosong.".into(),
            ));
        }
        self.backend
            .write_tx(&[StoreName::Categories], async |tx| {
                let mut existing: Category = tx_get(tx, StoreName::Categories, id)
                    .await?
                    .ok_or_else(|| StorageError::Domain("Kategori tidak ditemukan.".into()))?;
                existing.name = name;
                tx_put(tx, StoreName::Categories, &existing.id, &existing).await?;
                Ok(existing)
            })
            .await
    }

    pub async fn set_category_hidden(
        &self,
        id: &str,
        is_hidden: bool,
    ) -> Result<Category, StorageError> {
        self.backend
            .write_tx(&[StoreName::Categories], async |tx| {
                let mut existing: Category = tx_get(tx, StoreName::Categories, id)
                    .await?
                    .ok_or_else(|| StorageError::Domain("Kategori tidak ditemukan.".into()))?;
                existing.is_hidden = is_hidden;
                tx_put(tx, StoreName::Categories, &existing.id, &existing).await?;
                Ok(existing)
            })
            .await
    }

    pub async fn delete_category_if_unused(&self, id: &str) -> Result<(), StorageError> {
        self.backend
            .write_tx(
                &[StoreName::Categories, StoreName::Transactions, StoreName::Budgets],
                async |tx| {
                    let existing: Category = tx_get(tx, StoreName::Categories, id)
                        .await?
                        .ok_or_else(|| StorageError::Domain("Kategori tidak ditemukan.".into()))?;
                    let txs: Vec<Transaction> = tx_get_all(tx, StoreName::Transactions).await?;
                    let budgets: Vec<Budget> = tx_get_all(tx, StoreName::Budgets).await?;
                    let used_in_tx = txs.iter().any(|t| t.category_id.as_deref() == Some(id));
                    let used_in_budget = budgets.iter().any(|b| b.category_id == id);
                    if used_in_tx || used_in_budget {
                        return Err(StorageError::Domain(
                            "Kategori sudah dipakai sehingga tidak bisa dihapus. Sembunyikan saja."
                                .into(),
                        ));
                    }
                    if existing.is_default {
                        return Err(StorageError::Domain(
                            "Kategori bawaan tidak bisa dihapus. Sembunyikan saja.".into(),
                        ));
                    }
                    tx.delete_raw(StoreName::Categories, id).await
                },
            )
            .await
    }

    // ---- transactions (`transactions.repo.ts`) ----

    pub async fn add_transaction(
        &self,
        input: AddTransactionInput,
    ) -> Result<TransactionWriteResult, StorageError> {
        let valid = validate_transaction_input(&input.base)?;
        let fee_amount = match (input.base.tx_type, input.admin_fee) {
            (TransactionType::Transfer, Some(fee)) if fee > 0 => {
                assert_valid_rupiah(fee, false, false)?
            }
            _ => 0,
        };
        let now = self.next_now_ms();
        let tx_rec = Transaction {
            id: self.next_id("tx"),
            tx_type: valid.tx_type,
            amount: valid.amount,
            category_id: valid.category_id,
            wallet_id: valid.wallet_id,
            to_wallet_id: valid.to_wallet_id,
            date: valid.date,
            note: valid.note,
            created_at: now,
            splits: valid.splits,
        };
        let fee_id = if fee_amount > 0 {
            Some(self.next_id("tx"))
        } else {
            None
        };
        let cycle_start = self.cycle_start_day();

        let tx_clone = tx_rec.clone();
        let budget_alert = self
            .backend
            .write_tx(
                &[StoreName::Transactions, StoreName::Budgets, StoreName::Categories],
                async |tx| {
                    tx_put(tx, StoreName::Transactions, &tx_clone.id, &tx_clone).await?;
                    if let Some(fid) = fee_id {
                        let has_tagihan = tx
                            .get_raw(StoreName::Categories, "cat-tagihan")
                            .await?
                            .is_some();
                        let has_lainnya = tx
                            .get_raw(StoreName::Categories, "cat-lainnya")
                            .await?
                            .is_some();
                        let fee_tx = Transaction {
                            id: fid,
                            tx_type: TransactionType::Expense,
                            amount: fee_amount,
                            category_id: if has_tagihan {
                                Some("cat-tagihan".into())
                            } else if has_lainnya {
                                Some("cat-lainnya".into())
                            } else {
                                None
                            },
                            wallet_id: tx_clone.wallet_id.clone(),
                            to_wallet_id: None,
                            date: tx_clone.date.clone(),
                            note: "Biaya admin transfer".into(),
                            created_at: now + 1,
                            splits: None,
                        };
                        tx_put(tx, StoreName::Transactions, &fee_tx.id, &fee_tx).await?;
                        return evaluate_budget_alert_in_tx(tx, &fee_tx, cycle_start).await;
                    }
                    evaluate_budget_alert_in_tx(tx, &tx_clone, cycle_start).await
                },
            )
            .await?;

        Ok(TransactionWriteResult {
            transaction: tx_rec,
            budget_alert,
        })
    }

    pub async fn update_transaction(
        &self,
        id: &str,
        patch: NewTransactionInput,
    ) -> Result<TransactionWriteResult, StorageError> {
        let valid = validate_transaction_input(&patch)?;
        let cycle_start = self.cycle_start_day();
        self.backend
            .write_tx(
                &[StoreName::Transactions, StoreName::Budgets, StoreName::Categories],
                async |tx| {
                    let existing: Transaction = tx_get(tx, StoreName::Transactions, id)
                        .await?
                        .ok_or_else(|| StorageError::Domain("Transaksi tidak ditemukan.".into()))?;
                    let updated = Transaction {
                        id: existing.id,
                        tx_type: valid.tx_type,
                        amount: valid.amount,
                        category_id: valid.category_id,
                        wallet_id: valid.wallet_id,
                        to_wallet_id: valid.to_wallet_id,
                        date: valid.date,
                        note: valid.note,
                        created_at: existing.created_at,
                        splits: valid.splits,
                    };
                    tx_put(tx, StoreName::Transactions, &updated.id, &updated).await?;
                    let budget_alert = evaluate_budget_alert_in_tx(tx, &updated, cycle_start).await?;
                    Ok(TransactionWriteResult {
                        transaction: updated,
                        budget_alert,
                    })
                },
            )
            .await
    }

    pub async fn delete_transaction(&self, id: &str) -> Result<Option<Transaction>, StorageError> {
        self.backend
            .write_tx(&[StoreName::Transactions], async |tx| {
                let existing: Option<Transaction> = tx_get(tx, StoreName::Transactions, id).await?;
                if existing.is_some() {
                    tx.delete_raw(StoreName::Transactions, id).await?;
                }
                Ok(existing)
            })
            .await
    }

    pub async fn restore_transaction(
        &self,
        tx_rec: &Transaction,
    ) -> Result<Transaction, StorageError> {
        let valid = validate_transaction_input(&NewTransactionInput {
            tx_type: tx_rec.tx_type,
            amount: tx_rec.amount,
            category_id: tx_rec.category_id.clone(),
            wallet_id: tx_rec.wallet_id.clone(),
            to_wallet_id: tx_rec.to_wallet_id.clone(),
            date: tx_rec.date.clone(),
            note: tx_rec.note.clone(),
            splits: tx_rec.splits.clone(),
        })?;
        let restored = Transaction {
            id: tx_rec.id.clone(),
            tx_type: valid.tx_type,
            amount: valid.amount,
            category_id: valid.category_id,
            wallet_id: valid.wallet_id,
            to_wallet_id: valid.to_wallet_id,
            date: valid.date,
            note: valid.note,
            created_at: tx_rec.created_at,
            splits: valid.splits,
        };
        let to_store = restored.clone();
        self.backend
            .write_tx(&[StoreName::Transactions], async |tx| {
                tx_put(tx, StoreName::Transactions, &to_store.id, &to_store).await
            })
            .await?;
        Ok(restored)
    }

    // ---- budgets (`budgets.repo.ts`) ----

    pub async fn upsert_budget(&self, input: UpsertBudgetInput) -> Result<Budget, StorageError> {
        // Validate YYYY-MM via get_previous_month_key check
        get_previous_month_key(&input.month)
            .map_err(|_| StorageError::Domain("Format bulan anggaran tidak valid.".into()))?;
        let limit_amount = assert_valid_rupiah(input.limit_amount, false, false)?;
        let new_id = self.next_id("budget");

        self.backend
            .write_tx(&[StoreName::Categories, StoreName::Budgets], async |tx| {
                let category: Category = tx_get(tx, StoreName::Categories, &input.category_id)
                    .await?
                    .ok_or_else(|| StorageError::Domain("Kategori tidak ditemukan.".into()))?;
                if category.category_type == CategoryType::Income {
                    return Err(StorageError::Domain(
                        "Anggaran hanya bisa dibuat untuk kategori pengeluaran.".into(),
                    ));
                }
                let budgets: Vec<Budget> = tx_get_all(tx, StoreName::Budgets).await?;
                let existing = budgets
                    .into_iter()
                    .find(|b| b.category_id == input.category_id && b.month == input.month);
                let budget = match existing {
                    Some(mut b) => {
                        b.limit_amount = limit_amount;
                        b
                    }
                    None => Budget {
                        id: new_id,
                        category_id: input.category_id,
                        month: input.month,
                        limit_amount,
                    },
                };
                tx_put(tx, StoreName::Budgets, &budget.id, &budget).await?;
                Ok(budget)
            })
            .await
    }

    pub async fn delete_budget(&self, id: &str) -> Result<(), StorageError> {
        self.backend
            .write_tx(&[StoreName::Budgets], async |tx| {
                tx.delete_raw(StoreName::Budgets, id).await
            })
            .await
    }

    pub async fn copy_budgets_from_previous_month(
        &self,
        target_month: &str,
    ) -> Result<Vec<Budget>, StorageError> {
        let prev_month = get_previous_month_key(target_month)?;
        // Pre-allocate ID generator via local counter inside closure? Use self.id_seq after reading.
        let existing_all: Vec<Budget> = self
            .backend
            .read_tx(&[StoreName::Budgets], async |tx| {
                tx_get_all(tx, StoreName::Budgets).await
            })
            .await?;
        let existing_target: Vec<Budget> = existing_all
            .iter()
            .filter(|b| b.month == target_month)
            .cloned()
            .collect();
        if !existing_target.is_empty() {
            return Ok(existing_target);
        }
        let prev_budgets: Vec<Budget> = existing_all
            .into_iter()
            .filter(|b| b.month == prev_month)
            .collect();
        if prev_budgets.is_empty() {
            return Ok(Vec::new());
        }
        let copied: Vec<Budget> = prev_budgets
            .into_iter()
            .map(|b| Budget {
                id: self.next_id("budget"),
                category_id: b.category_id,
                month: target_month.to_string(),
                limit_amount: b.limit_amount,
            })
            .collect();
        let pairs: Vec<(String, Budget)> = copied
            .iter()
            .map(|b| (b.id.clone(), b.clone()))
            .collect();
        self.backend
            .write_tx(&[StoreName::Budgets], async |tx| {
                tx_bulk_put(tx, StoreName::Budgets, &pairs).await
            })
            .await?;
        Ok(copied)
    }

    // ---- recurring (`recurring.repo.ts`) ----

    pub async fn create_recurring_rule(
        &self,
        input: &RecurringInput,
    ) -> Result<RecurringRule, StorageError> {
        let valid = validate_recurring_input(input)?;
        let rule = RecurringRule {
            id: self.next_id("rec"),
            title: valid.title,
            tx_type: valid.tx_type,
            amount: valid.amount,
            category_id: valid.category_id,
            wallet_id: valid.wallet_id,
            frequency: valid.frequency,
            next_date: valid.next_date,
            note: valid.note,
            is_active: true,
            created_at: self.next_now_ms(),
        };
        let to_store = rule.clone();
        self.backend
            .write_tx(&[StoreName::Recurring], async |tx| {
                tx_add(tx, StoreName::Recurring, &to_store.id, &to_store).await
            })
            .await?;
        Ok(rule)
    }

    pub async fn delete_recurring_rule(&self, id: &str) -> Result<(), StorageError> {
        self.backend
            .write_tx(&[StoreName::Recurring], async |tx| {
                tx.delete_raw(StoreName::Recurring, id).await
            })
            .await
    }

    pub async fn record_due_recurring_rule(
        &self,
        rule_id: &str,
        record_date: &str,
    ) -> Result<RecordRecurringResult, StorageError> {
        let rule: RecurringRule = self
            .backend
            .read_tx(&[StoreName::Recurring], async |tx| {
                tx_get(tx, StoreName::Recurring, rule_id).await
            })
            .await?
            .ok_or_else(|| {
                StorageError::Domain("Aturan transaksi berulang tidak ditemukan".into())
            })?;

        let write_res = self
            .add_transaction(AddTransactionInput {
                base: NewTransactionInput {
                    tx_type: rule.tx_type,
                    amount: rule.amount,
                    category_id: Some(rule.category_id.clone()),
                    wallet_id: rule.wallet_id.clone(),
                    to_wallet_id: None,
                    date: record_date.to_string(),
                    note: if rule.note.is_empty() {
                        rule.title.clone()
                    } else {
                        rule.note.clone()
                    },
                    splits: None,
                },
                admin_fee: None,
            })
            .await?;

        let next_date = advance_next_date(&rule.next_date, rule.frequency)?;
        let updated_rule = RecurringRule { next_date, ..rule };
        let to_store = updated_rule.clone();
        self.backend
            .write_tx(&[StoreName::Recurring], async |tx| {
                tx_put(tx, StoreName::Recurring, &to_store.id, &to_store).await
            })
            .await?;

        Ok(RecordRecurringResult {
            transaction: write_res.transaction,
            rule: updated_rule,
            budget_alert: write_res.budget_alert,
        })
    }

    // ---- savings (`savings.repo.ts`) ----

    pub async fn create_savings_goal(
        &self,
        input: &SavingsGoalInput,
    ) -> Result<SavingsGoal, StorageError> {
        let valid = validate_savings_goal_input(input)?;
        let goal = SavingsGoal {
            id: self.next_id("sg"),
            name: valid.name,
            target_amount: valid.target_amount,
            current_amount: valid.current_amount,
            target_date: valid.target_date,
            created_at: self.next_now_ms(),
        };
        let to_store = goal.clone();
        self.backend
            .write_tx(&[StoreName::SavingsGoals], async |tx| {
                tx_add(tx, StoreName::SavingsGoals, &to_store.id, &to_store).await
            })
            .await?;
        Ok(goal)
    }

    pub async fn contribute_savings_goal(
        &self,
        goal_id: &str,
        delta_amount: i64,
    ) -> Result<SavingsGoal, StorageError> {
        if delta_amount == 0 {
            return Err(StorageError::Domain(
                "Nominal perubahan tabungan harus bilangan bulat selain 0".into(),
            ));
        }
        assert_valid_rupiah(delta_amount.abs(), false, false)?;
        self.backend
            .write_tx(&[StoreName::SavingsGoals], async |tx| {
                let mut existing: SavingsGoal = tx_get(tx, StoreName::SavingsGoals, goal_id)
                    .await?
                    .ok_or_else(|| StorageError::Domain("Tujuan tabungan tidak ditemukan".into()))?;
                existing.current_amount = (existing.current_amount + delta_amount).max(0);
                tx_put(tx, StoreName::SavingsGoals, &existing.id, &existing).await?;
                Ok(existing)
            })
            .await
    }

    pub async fn delete_savings_goal(&self, goal_id: &str) -> Result<(), StorageError> {
        self.backend
            .write_tx(&[StoreName::SavingsGoals], async |tx| {
                tx.delete_raw(StoreName::SavingsGoals, goal_id).await
            })
            .await
    }

    // ---- bookmarks (`bookmarks.repo.ts`) ----

    pub async fn create_bookmark(
        &self,
        input: CreateBookmarkInput,
    ) -> Result<TransactionBookmark, StorageError> {
        let label = input.label.trim().to_string();
        let len = label.encode_utf16().count();
        if len == 0 || len > 40 {
            return Err(StorageError::Domain(
                "Nama bookmark harus 1–40 karakter.".into(),
            ));
        }
        let valid = validate_transaction_input(&NewTransactionInput {
            tx_type: input.tx_type,
            amount: input.amount,
            category_id: input.category_id,
            wallet_id: input.wallet_id,
            to_wallet_id: input.to_wallet_id,
            date: "2026-01-01".into(),
            note: input.note,
            splits: None,
        })?;
        let bookmark = TransactionBookmark {
            id: self.next_id("bm"),
            label,
            tx_type: valid.tx_type,
            amount: valid.amount,
            category_id: valid.category_id,
            wallet_id: valid.wallet_id,
            to_wallet_id: valid.to_wallet_id,
            note: valid.note,
            created_at: self.next_now_ms(),
        };
        let to_store = bookmark.clone();
        self.backend
            .write_tx(&[StoreName::Bookmarks], async |tx| {
                tx_add(tx, StoreName::Bookmarks, &to_store.id, &to_store).await
            })
            .await?;
        Ok(bookmark)
    }

    pub async fn delete_bookmark(&self, id: &str) -> Result<(), StorageError> {
        self.backend
            .write_tx(&[StoreName::Bookmarks], async |tx| {
                tx.delete_raw(StoreName::Bookmarks, id).await
            })
            .await
    }

    // ---- debts (`debts.repo.ts`) ----

    pub async fn create_debt(&self, input: &DebtInput) -> Result<DebtRecord, StorageError> {
        let valid = validate_debt_input(input)?;
        let debt = DebtRecord {
            id: self.next_id("debt"),
            person_name: valid.person_name,
            direction: valid.direction,
            total_amount: valid.total_amount,
            paid_amount: 0,
            due_date: valid.due_date,
            note: valid.note,
            created_at: self.next_now_ms(),
        };
        let to_store = debt.clone();
        self.backend
            .write_tx(&[StoreName::Debts], async |tx| {
                tx_add(tx, StoreName::Debts, &to_store.id, &to_store).await
            })
            .await?;
        Ok(debt)
    }

    pub async fn record_debt_payment(
        &self,
        debt_id: &str,
        amount: i64,
    ) -> Result<DebtRecord, StorageError> {
        let valid_amount = assert_valid_rupiah(amount, false, false)?;
        self.backend
            .write_tx(&[StoreName::Debts], async |tx| {
                let mut existing: DebtRecord = tx_get(tx, StoreName::Debts, debt_id)
                    .await?
                    .ok_or_else(|| {
                        StorageError::Domain("Catatan hutang/piutang tidak ditemukan.".into())
                    })?;
                existing.paid_amount = existing.total_amount.min(existing.paid_amount + valid_amount);
                tx_put(tx, StoreName::Debts, &existing.id, &existing).await?;
                Ok(existing)
            })
            .await
    }

    pub async fn delete_debt(&self, debt_id: &str) -> Result<(), StorageError> {
        self.backend
            .write_tx(&[StoreName::Debts], async |tx| {
                tx.delete_raw(StoreName::Debts, debt_id).await
            })
            .await
    }

    // ---- backup (`backup.repo.ts`) ----

    pub async fn restore_backup_snapshot(
        &self,
        payload: &BackupPayload,
    ) -> Result<(), StorageError> {
        self.backend
            .write_tx(&StoreName::ALL_LEDGER, async |tx| {
                for store in StoreName::ALL_LEDGER {
                    tx.clear_store(store).await?;
                }
                let wallets: Vec<(String, Wallet)> = payload
                    .wallets
                    .iter()
                    .map(|x| (x.id.clone(), x.clone()))
                    .collect();
                let categories: Vec<(String, Category)> = payload
                    .categories
                    .iter()
                    .map(|x| (x.id.clone(), x.clone()))
                    .collect();
                let transactions: Vec<(String, Transaction)> = payload
                    .transactions
                    .iter()
                    .map(|x| (x.id.clone(), x.clone()))
                    .collect();
                let budgets: Vec<(String, Budget)> = payload
                    .budgets
                    .iter()
                    .map(|x| (x.id.clone(), x.clone()))
                    .collect();
                let recurring: Vec<(String, RecurringRule)> = payload
                    .recurring
                    .iter()
                    .map(|x| (x.id.clone(), x.clone()))
                    .collect();
                let savings: Vec<(String, SavingsGoal)> = payload
                    .savings_goals
                    .iter()
                    .map(|x| (x.id.clone(), x.clone()))
                    .collect();
                let bookmarks: Vec<(String, TransactionBookmark)> = payload
                    .bookmarks
                    .iter()
                    .map(|x| (x.id.clone(), x.clone()))
                    .collect();
                let debts: Vec<(String, DebtRecord)> = payload
                    .debts
                    .iter()
                    .map(|x| (x.id.clone(), x.clone()))
                    .collect();

                tx_bulk_put(tx, StoreName::Wallets, &wallets).await?;
                tx_bulk_put(tx, StoreName::Categories, &categories).await?;
                tx_bulk_put(tx, StoreName::Transactions, &transactions).await?;
                tx_bulk_put(tx, StoreName::Budgets, &budgets).await?;
                tx_bulk_put(tx, StoreName::Recurring, &recurring).await?;
                tx_bulk_put(tx, StoreName::SavingsGoals, &savings).await?;
                tx_bulk_put(tx, StoreName::Bookmarks, &bookmarks).await?;
                tx_bulk_put(tx, StoreName::Debts, &debts).await?;
                Ok(())
            })
            .await
    }

    // ---- shared pack (`sharedPack.repo.ts`) ----

    pub async fn merge_shared_wallet_pack(
        &self,
        pack: &SharedWalletPack,
    ) -> Result<MergeSharedPackResult, StorageError> {
        self.backend
            .write_tx(
                &[StoreName::Wallets, StoreName::Categories, StoreName::Transactions],
                async |tx| {
                    let mut wallet_added = false;
                    if tx
                        .get_raw(StoreName::Wallets, &pack.wallet.id)
                        .await?
                        .is_none()
                    {
                        tx_add(tx, StoreName::Wallets, &pack.wallet.id, &pack.wallet).await?;
                        wallet_added = true;
                    }
                    for cat in &pack.categories {
                        if tx.get_raw(StoreName::Categories, &cat.id).await?.is_none() {
                            tx_add(tx, StoreName::Categories, &cat.id, cat).await?;
                        }
                    }
                    let mut added_transactions = 0_usize;
                    let mut skipped_transactions = 0_usize;
                    for item in &pack.transactions {
                        if tx
                            .get_raw(StoreName::Transactions, &item.id)
                            .await?
                            .is_some()
                        {
                            skipped_transactions += 1;
                        } else {
                            tx_add(tx, StoreName::Transactions, &item.id, item).await?;
                            added_transactions += 1;
                        }
                    }
                    Ok(MergeSharedPackResult {
                        wallet_added,
                        added_transactions,
                        skipped_transactions,
                    })
                },
            )
            .await
    }
}

async fn evaluate_budget_alert_in_tx(
    tx: &dyn StorageTx,
    tx_rec: &Transaction,
    cycle_start_day: i32,
) -> Result<Option<BudgetAlert>, StorageError> {
    if tx_rec.tx_type != TransactionType::Expense {
        return Ok(None);
    }
    let Some(ref primary_cat) = tx_rec.category_id else {
        return Ok(None);
    };
    let tx_month = get_cycle_month_key(&tx_rec.date, cycle_start_day)?;
    let cat_ids: Vec<String> = if let Some(ref splits) = tx_rec.splits
        && !splits.is_empty()
    {
        let mut seen = HashSet::new();
        splits
            .iter()
            .filter(|s| seen.insert(s.category_id.clone()))
            .map(|s| s.category_id.clone())
            .collect()
    } else {
        vec![primary_cat.clone()]
    };

    let all_budgets: Vec<Budget> = tx_get_all(tx, StoreName::Budgets).await?;
    let all_txs: Vec<Transaction> = tx_get_all(tx, StoreName::Transactions).await?;
    let all_cats: Vec<Category> = tx_get_all(tx, StoreName::Categories).await?;

    let mut best: Option<BudgetAlert> = None;
    for cat_id in &cat_ids {
        let Some(budget) = all_budgets
            .iter()
            .find(|b| b.category_id == *cat_id && b.month == tx_month)
        else {
            continue;
        };
        let progress = compute_budget_progress(budget, &all_txs, cycle_start_day)?;
        if progress.status == BudgetStatus::Normal {
            continue;
        }
        let cat_name = all_cats
            .iter()
            .find(|c| c.id == *cat_id)
            .map_or_else(|| "Kategori".to_string(), |c| c.name.clone());
        let candidate = BudgetAlert {
            category_name: cat_name,
            percent: progress.percent,
            status: progress.status,
        };
        if candidate.status == BudgetStatus::Exceeded {
            return Ok(Some(candidate));
        }
        if best.as_ref().is_none_or(|b| candidate.percent > b.percent) {
            best = Some(candidate);
        }
    }
    Ok(best)
}

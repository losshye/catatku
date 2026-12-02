//! Wave 1 Rust port of Catatku `src/db/` built on a `StorageBackend` trait.

#![forbid(unsafe_code)]

pub mod dev_dataset;
#[cfg(all(target_arch = "wasm32", feature = "wasm"))]
pub mod indexed_db;
pub mod memory;
pub mod repos;
pub mod storage;
#[cfg(all(target_arch = "wasm32", feature = "wasm"))]
pub mod wasm;

pub use dev_dataset::{DevDatasetMode, get_dev_dataset_snapshot};
#[cfg(all(target_arch = "wasm32", feature = "wasm"))]
pub use indexed_db::{CATATKU_NATIVE_IDB_VERSION, IndexedDbBackend};
pub use memory::MemoryBackend;
pub use repos::*;
pub use storage::{StorageBackend, StorageError, StorageTx, StoreName};

#[cfg(test)]
mod tests {
    use super::*;
    use catatku_domain::{
        BackupData, CategoryType, DebtDirection, DebtInput, NewTransactionInput,
        RecurringFrequency, RecurringInput, SavingsGoalInput, SharedWalletPackInput,
        TransactionType, WalletType, parse_backup_json, parse_shared_wallet_pack,
        serialize_backup_json, serialize_shared_wallet_pack,
    };
    use futures::executor::block_on;

    #[test]
    fn seed_wallets_categories_transactions_and_budget_alerts() {
        block_on(async {
            let store = CatatkuStore::new(MemoryBackend::new());
            assert_eq!(store.revision(), 0);

            store.seed_initial_data().await.unwrap();
            assert_eq!(store.revision(), 1);
            let snap = store.load_ledger_snapshot().await.unwrap();
            assert_eq!(snap.wallets.len(), 1);
            assert_eq!(snap.wallets[0].id, DEFAULT_WALLET_ID);
            assert_eq!(snap.categories.len(), 9);

            // Create a bank wallet and transfer with admin fee
            let bank = store
                .create_wallet(CreateWalletInput {
                    name: "BCA".into(),
                    wallet_type: WalletType::Bank,
                    initial_balance: 500_000,
                })
                .await
                .unwrap();

            // Set budget on Makan (100_000) and spend 85_000 -> warning alert
            store
                .upsert_budget(UpsertBudgetInput {
                    category_id: "cat-makan".into(),
                    month: "2026-11".into(),
                    limit_amount: 100_000,
                })
                .await
                .unwrap();

            let res = store
                .add_transaction(AddTransactionInput {
                    base: NewTransactionInput {
                        tx_type: TransactionType::Expense,
                        amount: 85_000,
                        category_id: Some("cat-makan".into()),
                        wallet_id: bank.id.clone(),
                        to_wallet_id: None,
                        date: "2026-11-15".into(),
                        note: "Makan siang".into(),
                        splits: None,
                    },
                    admin_fee: None,
                })
                .await
                .unwrap();
            let alert = res.budget_alert.unwrap();
            assert_eq!(alert.status, catatku_domain::BudgetStatus::Warning);
            assert_eq!(alert.percent, 85);

            // Transfer 50_000 with 2_500 admin fee
            store
                .add_transaction(AddTransactionInput {
                    base: NewTransactionInput {
                        tx_type: TransactionType::Transfer,
                        amount: 50_000,
                        category_id: None,
                        wallet_id: bank.id.clone(),
                        to_wallet_id: Some(DEFAULT_WALLET_ID.into()),
                        date: "2026-11-16".into(),
                        note: "Tarik tunai".into(),
                        splits: None,
                    },
                    admin_fee: Some(2_500),
                })
                .await
                .unwrap();

            let snap2 = store.load_ledger_snapshot().await.unwrap();
            // Bank: 500_000 - 85_000 - 50_000 - 2_500 = 362_500; Tunai: 0 + 50_000 = 50_000
            assert_eq!(snap2.balances.get(&bank.id), Some(&362_500));
            assert_eq!(snap2.balances.get(DEFAULT_WALLET_ID), Some(&50_000));
            assert_eq!(snap2.total_balance, 412_500);

            // Category used in tx cannot be deleted
            assert!(store.delete_category_if_unused("cat-makan").await.is_err());

            // Custom unused category can be created, renamed, hidden, and deleted
            let custom = store
                .create_category(CreateCategoryInput {
                    name: "Kopi".into(),
                    icon: "☕".into(),
                    category_type: CategoryType::Expense,
                })
                .await
                .unwrap();
            let renamed = store.rename_category(&custom.id, "Kopi Susu").await.unwrap();
            assert_eq!(renamed.name, "Kopi Susu");
            store.delete_category_if_unused(&custom.id).await.unwrap();
        });
    }

    #[test]
    fn recurring_savings_bookmarks_debts_backup_and_shared_pack() {
        block_on(async {
            let store = CatatkuStore::new(MemoryBackend::new());
            store.seed_initial_data().await.unwrap();

            // Recurring
            let rule = store
                .create_recurring_rule(&RecurringInput {
                    title: "Kos".into(),
                    tx_type: TransactionType::Expense,
                    amount: 1_500_000,
                    category_id: "cat-tagihan".into(),
                    wallet_id: DEFAULT_WALLET_ID.into(),
                    frequency: RecurringFrequency::Monthly,
                    next_date: "2026-01-31".into(),
                    note: String::new(),
                })
                .await
                .unwrap();
            let rec_res = store
                .record_due_recurring_rule(&rule.id, "2026-01-31")
                .await
                .unwrap();
            assert_eq!(rec_res.rule.next_date, "2026-02-28");
            assert_eq!(rec_res.transaction.amount, 1_500_000);

            // Savings
            let goal = store
                .create_savings_goal(&SavingsGoalInput {
                    name: "Laptop".into(),
                    target_amount: 15_000_000,
                    current_amount: 1_000_000,
                    target_date: "2026-12-31".into(),
                })
                .await
                .unwrap();
            let updated_goal = store.contribute_savings_goal(&goal.id, 500_000).await.unwrap();
            assert_eq!(updated_goal.current_amount, 1_500_000);

            // Bookmark
            let bm = store
                .create_bookmark(CreateBookmarkInput {
                    label: "Sarapan".into(),
                    tx_type: TransactionType::Expense,
                    amount: 15_000,
                    category_id: Some("cat-makan".into()),
                    wallet_id: DEFAULT_WALLET_ID.into(),
                    to_wallet_id: None,
                    note: "Bubur".into(),
                })
                .await
                .unwrap();
            assert_eq!(bm.label, "Sarapan");

            // Debt
            let debt = store
                .create_debt(&DebtInput {
                    person_name: "Budi".into(),
                    direction: DebtDirection::Lent,
                    total_amount: 200_000,
                    due_date: Some("2026-12-15".into()),
                    note: "Pinjam".into(),
                })
                .await
                .unwrap();
            let paid = store.record_debt_payment(&debt.id, 250_000).await.unwrap();
            assert_eq!(paid.paid_amount, 200_000); // clamped to total_amount

            // Backup round-trip into a fresh store
            let snap = store.load_ledger_snapshot().await.unwrap();
            let raw_backup = serialize_backup_json(
                &BackupData {
                    wallets: snap.wallets.clone(),
                    categories: snap.categories.clone(),
                    transactions: snap.transactions.clone(),
                    budgets: snap.budgets.clone(),
                    recurring: snap.recurring.clone(),
                    savings_goals: snap.savings_goals.clone(),
                    bookmarks: snap.bookmarks.clone(),
                    debts: snap.debts.clone(),
                },
                1_700_000_000_000,
            )
            .unwrap();
            let parsed = parse_backup_json(&raw_backup, 1_700_000_000_000).unwrap();

            let store2 = CatatkuStore::new(MemoryBackend::new());
            store2.restore_backup_snapshot(&parsed).await.unwrap();
            let snap2 = store2.load_ledger_snapshot().await.unwrap();
            assert_eq!(snap2.transactions.len(), 1);
            assert_eq!(snap2.debts[0].paid_amount, 200_000);

            // Shared pack merge idempotency
            let pack_raw = serialize_shared_wallet_pack(
                &SharedWalletPackInput {
                    shared_by: "Naufal".into(),
                    wallet: snap.wallets[0].clone(),
                    categories: snap.categories.clone(),
                    transactions: snap.transactions.clone(),
                },
                1_700_000_000_000,
            )
            .unwrap();
            let pack = parse_shared_wallet_pack(&pack_raw, 1_700_000_000_000).unwrap();
            let merge_res = store2.merge_shared_wallet_pack(&pack).await.unwrap();
            assert!(!merge_res.wallet_added);
            assert_eq!(merge_res.added_transactions, 0);
            assert_eq!(merge_res.skipped_transactions, 1);
        });
    }

    #[test]
    fn write_tx_rolls_back_on_error() {
        block_on(async {
            let backend = MemoryBackend::new();
            let before_rev = backend.revision();
            let err: Result<(), StorageError> = backend
                .write_tx(&[StoreName::Wallets], async |tx| {
                    tx.put_raw(StoreName::Wallets, "w1", serde_json::json!({"id": "w1"}))
                        .await?;
                    Err(StorageError::Domain("forced failure".into()))
                })
                .await;
            assert!(err.is_err());
            assert_eq!(backend.revision(), before_rev);
            let count = backend
                .read_tx(&[StoreName::Wallets], async |tx| {
                    tx.count_store(StoreName::Wallets).await
                })
                .await
                .unwrap();
            assert_eq!(count, 0);
        });
    }

    #[test]
    fn dev_dataset_modes_match_spec() {
        let now_ms = 1_795_996_800_000;
        let empty = get_dev_dataset_snapshot(DevDatasetMode::Empty, now_ms);
        assert_eq!(empty.wallets.len(), 1);
        assert!(empty.transactions.is_empty());
        assert_eq!(empty.total_balance, 0);

        let one = get_dev_dataset_snapshot(DevDatasetMode::One, now_ms);
        assert_eq!(one.transactions.len(), 1);
        assert_eq!(one.total_balance, 85_000);

        let many = get_dev_dataset_snapshot(DevDatasetMode::Many, now_ms);
        assert_eq!(many.transactions.len(), 1000);
        assert_eq!(many.wallets.len(), 2);

        let worst = get_dev_dataset_snapshot(DevDatasetMode::Worst, now_ms);
        assert_eq!(worst.wallets.len(), 3);
        assert_eq!(worst.transactions.len(), 3);
        assert_eq!(worst.balances.get("w-minus"), Some(&-45_000));
        assert_eq!(worst.balances.get("w-short"), Some(&1));
    }
}

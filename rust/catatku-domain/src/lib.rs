//! Pure-Rust, WASM-compatible domain crate for Catatku.
//!
//! Contains all 44 pure domain functions (the 27 gate-verified functions from
//! `rust/domain-rs` plus the 17 remaining strongly-typed analytics, backup,
//! shared-pack, and wallet/budget functions).

#![forbid(unsafe_code)]

pub mod analytics;
pub mod core;
pub mod serialization;
pub mod types;

#[cfg(feature = "wasm")]
pub mod wasm;

pub use analytics::*;
pub use core::*;
pub use serialization::*;
pub use types::*;

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashMap;

    fn sample_wallet(id: &str, name: &str, init: i64) -> Wallet {
        Wallet {
            id: id.into(),
            name: name.into(),
            wallet_type: WalletType::Cash,
            initial_balance: init,
            created_at: 1000,
        }
    }

    fn sample_cat(id: &str, name: &str, cat_type: CategoryType) -> Category {
        Category {
            id: id.into(),
            name: name.into(),
            icon: "🍔".into(),
            category_type: cat_type,
            is_default: true,
            is_hidden: false,
            created_at: 1000,
        }
    }

    fn sample_tx(
        id: &str,
        tx_type: TransactionType,
        amount: i64,
        cat: Option<&str>,
        wallet: &str,
        to_wallet: Option<&str>,
        date: &str,
    ) -> Transaction {
        Transaction {
            id: id.into(),
            tx_type,
            amount,
            category_id: cat.map(str::to_string),
            wallet_id: wallet.into(),
            to_wallet_id: to_wallet.map(str::to_string),
            date: date.into(),
            note: "catatan".into(),
            created_at: 2000,
            splits: None,
        }
    }

    #[test]
    fn wallet_balances_and_transfers() {
        let w1 = sample_wallet("w1", "Tunai", 100_000);
        let w2 = sample_wallet("w2", "Bank", 500_000);
        let txs = vec![
            sample_tx("t1", TransactionType::Income, 50_000, Some("c-gaji"), "w1", None, "2026-11-01"),
            sample_tx("t2", TransactionType::Expense, 20_000, Some("c-makan"), "w1", None, "2026-11-02"),
            sample_tx("t3", TransactionType::Transfer, 30_000, None, "w1", Some("w2"), "2026-11-03"),
        ];
        let balances = compute_all_wallet_balances(&[w1, w2], &txs);
        assert_eq!(balances.get("w1"), Some(&100_000));
        assert_eq!(balances.get("w2"), Some(&530_000));
    }

    #[test]
    fn budget_progress_and_splits() {
        let budget = Budget {
            id: "b1".into(),
            category_id: "c-makan".into(),
            month: "2026-11".into(),
            limit_amount: 100_000,
        };
        let mut split_tx = sample_tx("t1", TransactionType::Expense, 100_000, Some("c-makan"), "w1", None, "2026-11-10");
        split_tx.splits = Some(vec![
            TransactionSplit { category_id: "c-makan".into(), amount: 80_000 },
            TransactionSplit { category_id: "c-lain".into(), amount: 20_000 },
        ]);
        let prog = compute_budget_progress(&budget, &[split_tx], 1).unwrap();
        assert_eq!(prog.spent, 80_000);
        assert_eq!(prog.remaining, 20_000);
        assert_eq!(prog.percent, 80);
        assert_eq!(prog.status, BudgetStatus::Warning);
        assert_eq!(compute_total_remaining_budget(&[prog]), 20_000);
    }

    #[test]
    fn history_grouping_and_report_trend() {
        let c1 = sample_cat("c-makan", "Makan", CategoryType::Expense);
        let mut c_map = HashMap::new();
        c_map.insert(c1.id.clone(), c1);

        let txs = vec![
            sample_tx("t1", TransactionType::Expense, 25_000, Some("c-makan"), "w1", None, "2026-11-29"),
            sample_tx("t2", TransactionType::Income, 100_000, Some("c-gaji"), "w1", None, "2026-11-30"),
        ];
        let groups = filter_and_group_transactions(&txs, &HistoryFilter::default(), &c_map);
        assert_eq!(groups.len(), 2);
        assert_eq!(groups[0].date, "2026-11-30");
        assert_eq!(groups[0].total_income, 100_000);

        let breakdown = compute_category_breakdown(&txs, &c_map, "2026-11", 1).unwrap();
        assert_eq!(breakdown.len(), 1);
        assert_eq!(breakdown[0].share_percent, 100);

        let trend = compute_six_month_trend(&txs, "2026-11", 1).unwrap();
        assert_eq!(trend.len(), 6);
        assert_eq!(trend[5].month, "2026-11");
        assert_eq!(trend[5].net, 75_000);
    }

    #[test]
    fn backup_and_shared_pack_roundtrip() {
        let w = sample_wallet("w1", "Tunai", 50_000);
        let c = sample_cat("c-makan", "Makan", CategoryType::Expense);
        let tx = sample_tx("t1", TransactionType::Expense, 15_000, Some("c-makan"), "w1", None, "2026-11-30");
        let data = BackupData {
            wallets: vec![w.clone()],
            categories: vec![c.clone()],
            transactions: vec![tx.clone()],
            budgets: vec![],
            recurring: vec![],
            savings_goals: vec![],
            bookmarks: vec![],
            debts: vec![],
        };
        let raw = serialize_backup_json(&data, 1_700_000_000_000).unwrap();
        let parsed = parse_backup_json(&raw, 1_700_000_000_000).unwrap();
        assert_eq!(parsed.wallets.len(), 1);
        assert_eq!(parsed.transactions[0].amount, 15_000);

        let pack_raw = serialize_shared_wallet_pack(
            &SharedWalletPackInput {
                shared_by: "  Naufal  ".into(),
                wallet: w,
                categories: vec![c],
                transactions: vec![tx],
            },
            1_700_000_000_000,
        )
        .unwrap();
        let pack = parse_shared_wallet_pack(&pack_raw, 1_700_000_000_000).unwrap();
        assert_eq!(pack.shared_by, "Naufal");
        assert_eq!(pack.transactions.len(), 1);
    }

    #[test]
    fn csv_row_model_savings_and_recurring() {
        let w = sample_wallet("w1", "Tunai", 50_000);
        let c = sample_cat("c-makan", "Makan", CategoryType::Expense);
        let mut c_map = HashMap::new();
        c_map.insert(c.id.clone(), c);
        let mut w_map = HashMap::new();
        w_map.insert(w.id.clone(), w);
        let tx = sample_tx("t1", TransactionType::Expense, 15_000, Some("c-makan"), "w1", None, "2026-11-30");

        let csv = export_transactions_to_csv(std::slice::from_ref(&tx), &c_map, &w_map);
        assert!(csv.starts_with('\u{FEFF}'));
        assert!(csv.contains("Pengeluaran,Makan,Tunai,,15000,catatan"));

        let row = build_transaction_row_model(&tx, &c_map, &w_map, RowDisplayMode::Home, Some("2026-11-30"));
        assert_eq!(row.title, "Makan");
        assert_eq!(row.subtitle, "Hari ini · catatan");
        assert_eq!(row.amount_text, "-Rp 15.000");

        let goal = SavingsGoal {
            id: "g1".into(),
            name: "Dana Darurat".into(),
            target_amount: 10_000_000,
            current_amount: 2_500_000,
            target_date: "2026-12-10".into(),
            created_at: 1000,
        };
        let sp = compute_savings_progress(&goal, "2026-12-01").unwrap();
        assert_eq!(sp.percent, 25);
        assert_eq!(sp.days_left, 9);
        assert!(!sp.is_completed);
    }
}

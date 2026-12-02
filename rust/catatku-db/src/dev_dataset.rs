//! Wave 2 Rust port of `src/dev/worstCaseLedger.ts`.
//!
//! Generates deterministic dev/stress-test `LedgerSnapshot` fixtures (`empty`,
//! `one`, `many`, `worst`) using `catatku-domain` and `catatku-db` types.

#![forbid(unsafe_code)]

use crate::repos::LedgerSnapshot;
use catatku_domain::{
    Budget, Category, CategoryType, DebtDirection, DebtRecord, RecurringRule, SavingsGoal,
    Transaction, TransactionBookmark, TransactionSplit, TransactionType, Wallet, WalletType,
    compute_all_wallet_balances, to_local_date_string_from_ms,
};
use std::collections::HashMap;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum DevDatasetMode {
    Empty,
    One,
    Many,
    Worst,
}

impl DevDatasetMode {
    pub fn parse(s: &str) -> Option<Self> {
        match s {
            "empty" => Some(Self::Empty),
            "one" => Some(Self::One),
            "many" => Some(Self::Many),
            "worst" => Some(Self::Worst),
            _ => None,
        }
    }
}

fn base_categories() -> Vec<Category> {
    vec![
        Category {
            id: "cat-makan".into(),
            name: "Makan".into(),
            icon: "utensils".into(),
            category_type: CategoryType::Expense,
            is_default: true,
            is_hidden: false,
            created_at: 1,
        },
        Category {
            id: "cat-transport".into(),
            name: "Transportasi & Parkir Bandara Internasional".into(),
            icon: "car".into(),
            category_type: CategoryType::Expense,
            is_default: true,
            is_hidden: false,
            created_at: 2,
        },
        Category {
            id: "cat-belanja".into(),
            name: "Belanja Bulanan Rumah Tangga".into(),
            icon: "shopping-bag".into(),
            category_type: CategoryType::Expense,
            is_default: true,
            is_hidden: false,
            created_at: 3,
        },
        Category {
            id: "cat-gaji".into(),
            name: "Gaji".into(),
            icon: "briefcase".into(),
            category_type: CategoryType::Income,
            is_default: true,
            is_hidden: false,
            created_at: 4,
        },
    ]
}

#[allow(clippy::too_many_arguments)]
fn build_snapshot(
    wallets: Vec<Wallet>,
    categories: Vec<Category>,
    transactions: Vec<Transaction>,
    budgets: Vec<Budget>,
    recurring: Vec<RecurringRule>,
    savings_goals: Vec<SavingsGoal>,
    bookmarks: Vec<TransactionBookmark>,
    debts: Vec<DebtRecord>,
) -> LedgerSnapshot {
    let wallets_by_id: HashMap<String, Wallet> =
        wallets.iter().map(|w| (w.id.clone(), w.clone())).collect();
    let categories_by_id: HashMap<String, Category> = categories
        .iter()
        .map(|c| (c.id.clone(), c.clone()))
        .collect();
    let balances = compute_all_wallet_balances(&wallets, &transactions);
    let total_balance: i64 = balances.values().copied().sum();

    LedgerSnapshot {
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
    }
}

pub fn get_dev_dataset_snapshot(mode: DevDatasetMode, now_ms: i64) -> LedgerSnapshot {
    let today = to_local_date_string_from_ms(now_ms);
    let month = today[0..7].to_string();
    let categories = base_categories();

    match mode {
        DevDatasetMode::Empty => build_snapshot(
            vec![Wallet {
                id: "w-1".into(),
                name: "Tunai".into(),
                wallet_type: WalletType::Cash,
                initial_balance: 0,
                created_at: 1,
            }],
            categories,
            vec![],
            vec![],
            vec![],
            vec![],
            vec![],
            vec![],
        ),
        DevDatasetMode::One => build_snapshot(
            vec![Wallet {
                id: "w-1".into(),
                name: "Tunai".into(),
                wallet_type: WalletType::Cash,
                initial_balance: 100_000,
                created_at: 1,
            }],
            categories,
            vec![Transaction {
                id: "tx-1".into(),
                tx_type: TransactionType::Expense,
                amount: 15_000,
                category_id: Some("cat-makan".into()),
                wallet_id: "w-1".into(),
                to_wallet_id: None,
                date: today,
                note: "Sarapan".into(),
                created_at: now_ms,
                splits: None,
            }],
            vec![Budget {
                id: "b-1".into(),
                category_id: "cat-makan".into(),
                month,
                limit_amount: 500_000,
            }],
            vec![],
            vec![],
            vec![TransactionBookmark {
                id: "bm-1".into(),
                label: "Kopi".into(),
                tx_type: TransactionType::Expense,
                amount: 18_000,
                category_id: Some("cat-makan".into()),
                wallet_id: "w-1".into(),
                to_wallet_id: None,
                note: "Kopi pagi".into(),
                created_at: now_ms,
            }],
            vec![DebtRecord {
                id: "d-1".into(),
                person_name: "Budi".into(),
                direction: DebtDirection::Lent,
                total_amount: 50_000,
                paid_amount: 0,
                due_date: None,
                note: "Patungan makan".into(),
                created_at: now_ms,
            }],
        ),
        DevDatasetMode::Many => {
            let wallets = vec![
                Wallet {
                    id: "w-1".into(),
                    name: "BCA".into(),
                    wallet_type: WalletType::Bank,
                    initial_balance: 25_000_000,
                    created_at: 1,
                },
                Wallet {
                    id: "w-2".into(),
                    name: "Tunai".into(),
                    wallet_type: WalletType::Cash,
                    initial_balance: 1_500_000,
                    created_at: 2,
                },
            ];
            let mut transactions = Vec::with_capacity(1000);
            for i in 0..1000_usize {
                let day_offset = (i / 18) as i64;
                let tx_ms = now_ms - day_offset * 86_400_000;
                let is_income = i.is_multiple_of(10);
                transactions.push(Transaction {
                    id: format!("tx-many-{i}"),
                    tx_type: if is_income {
                        TransactionType::Income
                    } else {
                        TransactionType::Expense
                    },
                    amount: 12_500 + ((i % 50) as i64) * 1_000,
                    category_id: Some(if is_income {
                        "cat-gaji".into()
                    } else {
                        categories[i % 3].id.clone()
                    }),
                    wallet_id: if i.is_multiple_of(2) {
                        "w-1".into()
                    } else {
                        "w-2".into()
                    },
                    to_wallet_id: None,
                    date: to_local_date_string_from_ms(tx_ms),
                    note: format!("Transaksi uji performa #{}", i + 1),
                    created_at: now_ms - (i as i64) * 1000,
                    splits: None,
                });
            }
            build_snapshot(
                wallets,
                categories,
                transactions,
                vec![Budget {
                    id: "b-1".into(),
                    category_id: "cat-makan".into(),
                    month,
                    limit_amount: 2_000_000,
                }],
                vec![],
                vec![],
                vec![],
                vec![],
            )
        }
        DevDatasetMode::Worst => {
            let wallets = vec![
                Wallet {
                    id: "w-long".into(),
                    name: "Rekening Tabungan Bersama Pendidikan Anak (BCA)".into(),
                    wallet_type: WalletType::Bank,
                    initial_balance: 1_250_450_000,
                    created_at: 1,
                },
                Wallet {
                    id: "w-minus".into(),
                    name: "Dompet Harian Tunai & Receh".into(),
                    wallet_type: WalletType::Cash,
                    initial_balance: 5_000,
                    created_at: 2,
                },
                Wallet {
                    id: "w-short".into(),
                    name: "J".into(),
                    wallet_type: WalletType::Ewallet,
                    initial_balance: 0,
                    created_at: 3,
                },
            ];
            let transactions = vec![
                Transaction {
                    id: "tx-w1".into(),
                    tx_type: TransactionType::Expense,
                    amount: 99_999_999,
                    category_id: Some("cat-transport".into()),
                    wallet_id: "w-long".into(),
                    to_wallet_id: None,
                    date: today.clone(),
                    note: "Aleksandra Wiśniewska-Kowalczyk — Pembayaran Konsultasi & Reimburse Tiket Pesawat Pulang Pergi".into(),
                    created_at: now_ms,
                    splits: None,
                },
                Transaction {
                    id: "tx-w2".into(),
                    tx_type: TransactionType::Expense,
                    amount: 50_000,
                    category_id: Some("cat-makan".into()),
                    wallet_id: "w-minus".into(),
                    to_wallet_id: None,
                    date: today.clone(),
                    note: "Đặng Thị Ngọc Hân · <script>alert(1)</script> &amp; **bold**".into(),
                    created_at: now_ms - 1000,
                    splits: Some(vec![
                        TransactionSplit { category_id: "cat-makan".into(), amount: 30_000 },
                        TransactionSplit { category_id: "cat-belanja".into(), amount: 20_000 },
                    ]),
                },
                Transaction {
                    id: "tx-w3".into(),
                    tx_type: TransactionType::Income,
                    amount: 1,
                    category_id: Some("cat-gaji".into()),
                    wallet_id: "w-short".into(),
                    to_wallet_id: None,
                    date: today,
                    note: "👩🏽‍💻 Priya".into(),
                    created_at: now_ms - 2000,
                    splits: None,
                },
            ];
            build_snapshot(
                wallets,
                categories,
                transactions,
                vec![
                    Budget {
                        id: "b-w1".into(),
                        category_id: "cat-transport".into(),
                        month: month.clone(),
                        limit_amount: 10_000_000,
                    },
                    Budget {
                        id: "b-w2".into(),
                        category_id: "cat-makan".into(),
                        month: month.clone(),
                        limit_amount: 35_000,
                    },
                    Budget {
                        id: "b-w3".into(),
                        category_id: "cat-belanja".into(),
                        month,
                        limit_amount: 5_000_000,
                    },
                ],
                vec![],
                vec![],
                vec![
                    TransactionBookmark {
                        id: "bm-w1".into(),
                        label: "Kopi Susu Gula Aren Oatmilk Extra Shot".into(),
                        tx_type: TransactionType::Expense,
                        amount: 42_000,
                        category_id: Some("cat-makan".into()),
                        wallet_id: "w-long".into(),
                        to_wallet_id: None,
                        note: "Kopi harian".into(),
                        created_at: now_ms,
                    },
                    TransactionBookmark {
                        id: "bm-w2".into(),
                        label: "Tagihan Internet Fiber Optik 100Mbps".into(),
                        tx_type: TransactionType::Expense,
                        amount: 450_000,
                        category_id: Some("cat-belanja".into()),
                        wallet_id: "w-long".into(),
                        to_wallet_id: None,
                        note: "Internet bulanan".into(),
                        created_at: now_ms - 1000,
                    },
                ],
                vec![
                    DebtRecord {
                        id: "d-w1".into(),
                        person_name: "Aleksandra Wiśniewska-Kowalczyk".into(),
                        direction: DebtDirection::Lent,
                        total_amount: 15_750_000,
                        paid_amount: 3_250_000,
                        due_date: None,
                        note: "Patungan sewa villa liburan akhir tahun bersama 12 orang & biaya katering".into(),
                        created_at: now_ms,
                    },
                    DebtRecord {
                        id: "d-w2".into(),
                        person_name: "Đặng Thị Ngọc Hân".into(),
                        direction: DebtDirection::Borrowed,
                        total_amount: 250_000,
                        paid_amount: 250_000,
                        due_date: None,
                        note: "Talangan parkir bandara".into(),
                        created_at: now_ms - 1000,
                    },
                    DebtRecord {
                        id: "d-w3".into(),
                        person_name: "J".into(),
                        direction: DebtDirection::Lent,
                        total_amount: 10_000,
                        paid_amount: 0,
                        due_date: None,
                        note: String::new(),
                        created_at: now_ms - 2000,
                    },
                ],
            )
        }
    }
}

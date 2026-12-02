# Catatku Rust Port Glossary

Derived from [../GLOSSARY.md](../GLOSSARY.md). Use these exact domain terms and Rust names across all ported units.

| Domain Term (ID / EN) | Meaning | TS Type / Module | Rust Name (TBD / Planned) |
| --- | --- | --- | --- |
| Dompet / Wallet | User money store (`cash`, `bank`, `ewallet`) with `initialBalance` (integer Rupiah) | `Wallet` (`src/domain/wallet.ts`) | `Wallet`, `WalletType` |
| Saldo Berjalan / Running Balance | `initialBalance + income - expense + transfer_in - transfer_out`, derived from transactions | `computeWalletBalance` (`src/domain/wallet.ts`) | `compute_wallet_balance` |
| Kategori / Category | Transaction label (`expense`, `income`, `both`), 9 built-in + custom; hidden instead of deleted when used | `Category` (`src/domain/category.ts`) | `Category`, `CategoryKind` |
| Transaksi / Transaction | Local-date (`YYYY-MM-DD`) money record with positive integer Rupiah amount (`expense`, `income`, `transfer`) | `Transaction` (`src/domain/transaction.ts`) | `Transaction`, `TransactionType` |
| Transfer | Move between two distinct wallets (`walletId !== toWalletId`, `categoryId === null`); excluded from income/expense/budget | `Transaction` (`type: 'transfer'`) | `TransactionType::Transfer` |
| Anggaran / Budget | Monthly (`YYYY-MM`) expense cap per category; `warning` at >= 80%, `exceeded` at >= 100% | `Budget` (`src/domain/budget.ts`) | `Budget`, `BudgetStatus` |
| Transaksi Berulang / Recurring Rule | Template (`expense`/`income`) with `daily`/`weekly`/`monthly` frequency and `nextDate` | `RecurringRule` (`src/domain/recurring.ts`) | `RecurringRule`, `RecurringFrequency` |
| Kunci PIN / PIN Lock | 6-digit local app lock stored as PBKDF2-SHA256 hash + 16-byte random salt | `src/domain/pin.ts` | `pin` module |
| Tujuan Tabungan / Savings Goal | Target Rupiah amount, `targetDate`, and `currentAmount` tracked separately from wallet balances | `SavingsGoal` (`src/domain/savings.ts`) | `SavingsGoal` |
| Scan Struk / Receipt Parser | Local extraction of total amount, date, and merchant name from receipt text | `src/domain/receipt.ts` | `receipt` module |
| Paket Berbagi / Shared Ledger Pack | JSON pack of one wallet + its transactions & categories for safe ID-based merge | `src/domain/sharedPack.ts` | `shared_pack` module |

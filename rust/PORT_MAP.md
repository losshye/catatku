# Port map: gbut

1 of 8 units have a Rust port; no original changed since it was recorded.

## Ports

| Unit | Crate | In Rust | Kept in the original | Cases | Last diff | Original | Last change |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| `src/domain/` | `rust/domain-rs` | `filterCategoriesForTransaction`, `filterExpenseCategories`, `toLocalDateString`, `toMonthKey`, `getPreviousMonthKey`, `getNextMonthKey`, `formatMonthLabel`, `clampCycleStartDay`, `getCycleMonthKey`, `formatCycleLabel`, `formatDayLabel`, `validateDebtInput`, `computeDebtSummary`, `sanitizeCsvCell`, `assertValidRupiah`, `formatRupiah`, `parseRupiahDigits`, `assertValidPin`, `verifyPin`, `parseReceiptText`, `normalizeRecoveryPhrase`, `validateRecoveryPhrase`, `advanceNextDate`, `validateRecurringInput`, `validateSavingsGoalInput`, `validateTransactionInput`, `bytesToBase64Url` | `isBiometricSupported`, `registerLocalBiometricCredential`, `verifyLocalBiometricCredential`, `computeBudgetProgress`, `computeTotalRemainingBudget`, `exportTransactionsToCsv`, `serializeBackupJson`, `parseBackupJson`, `filterAndGroupTransactions`, `hashPin`, `generateRecoveryPhrase`, `findDueRecurringRules`, `computeCategoryBreakdown`, `computeSixMonthTrend`, `computeSavingsProgress`, `serializeSharedWalletPack`, `parseSharedWalletPack`, `rankFavoriteCategories`, `computeMonthlySummary`, `buildTransactionRowModel`, `base64UrlToBytes`, `generateMasterKey`, `deriveVaultKey`, `deriveWrappingKey`, `wrapMasterKey`, `unwrapMasterKey`, `encryptVaultData`, `decryptVaultData`, `computeWalletBalance`, `computeAllWalletBalances` | 5442 | 5442/5442 | unchanged | none |

## Not ported yet

In the order `analyze` suggests.

| Unit | Status | Lines | Exports | Readiness |
| --- | --- | ---: | ---: | ---: |
| `src/dev/` | ready | 288 | 3 | 73 |
| `src/db/` | caution | 1974 | 64 | 0 |
| `src/App.tsx` | keep | 185 | 1 | 100 |
| `src/main.tsx` | keep | 48 | 0 | 98 |
| `src/hooks/` | keep | 49 | 2 | 93 |
| `src/screens/` | keep | 1980 | 5 | 19 |
| `src/components/` | keep | 2361 | 14 | 0 |

5 of these units have no port on purpose (0 blocked, 5 kept in the original), so 2 units are left to port:

- `src/App.tsx`: keep, UI code: keep in the original language
- `src/main.tsx`: keep, UI code: keep in the original language
- `src/hooks/`: keep, UI code: keep in the original language
- `src/screens/`: keep, UI code: keep in the original language
- `src/components/`: keep, UI code: keep in the original language

Regenerate with `rust-anything map --write`. Commit this file: when the original changes upstream, the next map marks every port whose recording it outdated.

# Comparative Research: Personal Finance Apps vs. Catatku

> **Scope:** Primary-source feature analysis of **YNAB**, **Money Manager (Realbyte)**, **Wallet by BudgetBakers**, and **Actual Budget** against Catatku's current specification ([PRD.md](file:///home/naufal/Projects/gbut/docs/PRD.md), [GLOSSARY.md](file:///home/naufal/Projects/gbut/GLOSSARY.md)).  
> **Constraints:** Catatku is an offline-first, Rupiah-only, mobile-first PWA with no bank/e-wallet API sync, no payment processing, and no business accounting.

---

## 1. Primary-Source App Findings

### 1.1 YNAB (You Need A Budget)
- **Ready to Assign (Zero-Based Budgeting):** Incoming money lands in *Ready to Assign* and is distributed across categories until it reaches zero, with *Auto-Assign* funding categories based on configured targets ([YNAB Support — Assigning Money](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGUFMix-shFp2_C04UvlF_qZAMl15MvPz8lWoOVlRt9RswiS7uaYy3A4eqhx8hxBY0lH9sjKZYEGbVSuLQdegPSmRYvdHLFIZK_yjXBiLwc-tc20XGdfRq8pc9mHpXdddhNDqKnFm0W5uxm67vAYwKEvkQiz840SUbILP4=), [YNAB Support — Getting Started](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQF2iajvMPe9QS-eVjRCTlfEBAtsLjdSNGvLQfI1fvzEuNyg-cMBTOxMt4yviexdwACiGuieLGAFsR99GeqlVpGDR0-70CusXvbc5IgM9vV1mUJNCThj_kBq9nfUdgjfCieWBjj_GJhI9WeKJKfly0XZewiRTYruhBqjXTimRMnddHZLyHLkyWHCczLERA==), [YNAB Support — Auto-Assign](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQEQmAeU4KTlRFF1hisd7ZJ61Owo7myjWRLGXQKEQQZZgoiNK1_1qJ3XeYtoatgK0Y6mE8GJ6qdPiEFMos9I5eemTh3B7EVhgejfqtb9kRqPRw4HGdHBbS2t8r6320nawkMFJ0UVdMGPGS3sCjpeFrPWRmiVyQ==)).
- **Targets:** Category-level targets plan for recurring bills or savings goals without forecasting unreceived income ([YNAB Support — Targets](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGULguRmgslxfq9mwWh81sQL3SNM7h3uJss7G2HvvIp3Vlh8Xx56PdWrB5uc_HIabW5PaTyj97Be8b3mlMBLoJhR-s_DtLMpSwKTaAwBbTE9EmPP3NmxUZq7eqMqDmUTke2Ri2J0blquhXp-rjIY_qQIOONCdyTONrIgC03YHbzLgTK)).
- **Age of Money:** Measures the average number of days between receiving money and spending it across the last 10 cash outflow transactions (excluding transfers and starting balances) to track breaking the paycheck-to-paycheck cycle ([YNAB Support — Age of Money](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFCEJWzP7id8DzhWDZqorYFkwtJ_HgssvSiza80Bw8Df5wJ60sK9dxx0LyOM1YvSNgz--wiM-N12mpmVflxUpmMpVuK4lL8iPRLo836Rahwg4ATrOtvgN2kKmv45nQmQ585E1QFDga04-4Ymw==), [YNAB — Age of Money Guide](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQEp68rlrjWm69ods3c9p6KK-l5bhLxQNPPVWatfy_N6PwlLIb2VMNxMTHv90J8IHnpdi5Tq3ZtmbFJnP59QcNY679kFcORz_Lv23FaqX5xbBeqqdMTusLYzUdZEQRKSc1FPvrh52yUXzPr89M8VsblayRF9CQ==)).
- **Split Transactions:** Allows dividing a single payment across multiple budget categories so each split line updates its own category activity without creating separate transactions.

### 1.2 Money Manager (Realbyte)
- **Custom Start Date of the Month:** Aligns monthly statistics, calendar views, and budget cycles with a user's payday or billing cycle instead of strictly starting on the 1st.
- **Transfer Fees:** Dedicated **Fees** button on the Transfer form automatically records bank/admin charges as an expense deducted from the source account ([Realbyte Help — Transfer](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQG3iA8_zhwohtSllX-VRXhEVyPya_B5Id5ljleEc0fe-eAtkKJxM-E0rFvLqgV6ulX0adTurF9DgmCgCreCiEe1yKlvWekCm67vnIxSXDrhK9vfVu_ny_FMkTDfhioCmhhz_nMt8xJgkAWOjStb3YE2y3vwzWTtt2463jOqkwVs3EGLx02_-vZ460aC), [Realbyte Help — Transfer Fees](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHi5to_9tTnNchTBa9ep49VwBiUIPbcKKkhYaNtRhuZGOYmXZEKKYmxgvYKpLjYrF76wfKJ_bMKSvKv7aOWuzm7pgHQlPhSJJhEi9pZdEw0IHNrnhVtGmr8gWSo0_X0amuyiY11NhlfzZILrd5HURYlnBKNaep-MgXEGs0hQxRPgS7lTjvjlUYbXe6P)).
- **Sub-Categories:** Optional toggle under category management to break main income/expense categories into granular sub-items ([Realbyte Help — Sub-Categories](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQEYJ-bDOoxNDhTlo8mUU9XJqo74ldwlDF1irEJWVwrU3PPAxf9P1n6ZlmwZ7xnZATozWdx5SOgIVKgsCIxP-2VZrupwIihaOiDCdfm6uaP5u_C1uQVXje2j973OfyD8cF1GskSB2spUhABZ8TQuIxrZCW-A971eRzAqsKDf49BdGYhWg3M-79YBwN4X3d8=)).
- **Bookmarks (Quick Templates):** Saves frequent transaction details (income, expense, or transfer) for 1-tap auto-fill with the current date/time, plus drag-to-reorder and swipe-to-delete ([Realbyte Help — Bookmarks](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQF5FfwKX8OeQDBWPTDc-7xPGvYsv8KI94MIMummQQn8lHmY1n3TIXrHJOBsUh-RzURMfHNNF377Lo6DmxC6JPPA7Vq86fJGdm0iVhXZQ5EHbcJ2VH09yVO6j_kIb2DtW9MLcIgprIHMhF0ifIVojK9XQQ270gc9IP0WyjeHZnuc5eZL7okETCZ5nw==), [Realbyte Help — Edit Bookmarks](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHJ7VFFEz87xneDrRzwxW_UBYyQ2aZ_Jav8m3RpYL-Ij3lS0wX1TQ96GuA-t1kcQI-Me0KDk1pOsFHeJoEx5_bt8ZGVzKpdlopjufFZOa5NNMEhBoD1fN00xXlgUhSUfYJX-O4mTuFKP15CBiWq3esv_x-61X58y3TqoVMGIWzEZsHZlVLsdXViBA==)).
- **Assets, Liabilities & Net Worth:** Tracks loans/debt using negative balances (`-`) in dedicated Loan accounts; principal repayments are logged as transfers and interest as expenses, dynamically computing net worth ([Realbyte Help — Assets & Net Worth](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQG1u1qRZnHfeQcyOmhulrv0s76qxMe8VUDHqBbGiRuH7xoeHYQ88AJntqdn0NHvhQ1gX3TuWYcDUcMQYvxKeF54vnjRlpWdlQqCuAu-2tZf4h9a2A==), [Realbyte Help — Loans & Liabilities](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHJfZK5CpYclquUszKgFwoQlDy_c7NEU83KUbeI4jF459qr3mV-uIe3VCYcxOyWp0ZLyg-YXwCJ8QivV1qoy3NujGYMdWjdeXpYwk3lKq-71Sj3YAf3SRUheQ6b7ZmSVRGLM-4LljKTGKNdA-XLiqULsT1M0P-S0VIh_-Q5O5tMFkvm1i1yqgmxmfah7Ydw)).

### 1.3 Wallet by BudgetBakers
- **Planned Payments:** Recurring transaction templates with configurable reminders (e.g., due day or 3 days prior) and manual confirmation or auto-execution; subtracts upcoming commitments from projected balances ([BudgetBakers — Planned Payments Overview](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGgdmlMAs2tBJwJuZEV_A80ZEq8onlhOE7h7d2xsWV85rHKRntcawntP1VN5JntkjLPfOAmhMuOxaUQmVzeIQPpydpyKlMN2IsUtQg6Nt021j_ZvgB-82nVCp315TXS53AI_Y-s48bDVZqokyApKopH6FICR0p8m_a4WIjF), [BudgetBakers — Setting Up Planned Payments](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFjYF9waZ8hiQeoyU1V93__mgl0lh5uhfBrDO-fpXI0mfrVHU3_T_LPMEcWemClW9JMMnUyXnvQ9pykd6ymhNZvKcuoJLnRNrX0MELHBhI9-1kxOjV51LSA4R87MOqWDKaDzzGuxQLA8FYuqAQAlm8H4oqnswbGxKi3f_bQv0V1GSS0-P3UhBmdafXCSsQ=)).
- **Debts & Loans (Lent/Borrowed):** Dedicated debt entities (*Lent* or *Borrowed*) linked to payment records that automatically decrement the remaining balance ([BudgetBakers — Debts](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGh_lpmmEcKRQyV34LsCImbXh8Ws408xAVmb5Bb_OTMi7vNhIGNqG9DrYO35v264FdbYGo48nFcdSlfKyGaPvBYieouz5xC1LKOfi6kX3xB9-3_-v-apiA2Uy_KR4BXqvuRaAX6zmsNdUyhdP4KogPlnoLfKynSqOzdBpY3FKfWP4SU0DDR7z4YbQ==), [BudgetBakers — Tracking Lent/Borrowed](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGRRIBU-nLLgpK1wm_Dh2YhH7FPE7oKmh8YnXDd9P7Elrxevl1UODEKSYFY06tQ3l1lGVLP_-Ao3jpmwAJrMr34lxWshRJy1YvjEcrSY51Jz7-YZRGqmcYi0mRQaQYaGxIpW12XI8V_g3DJ7__qVEphN_TmC0HtSfFEMU93kAGvsfHYqpbYValRRAZHj1PqB7zr)).
- **Shared Wallets (Group Sharing):** Shares specific accounts with up to 10 members with role-based permissions (*Admin*, *Track & Read*, *Read-Only*) and optional labels for personal vs. joint tracking ([BudgetBakers — Group Sharing](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHgbanbg4iJrqpz0tB7cqUuZUWrLiU7OY93SjdhxUxdfYvGVYAAbHvOa0uxCTYYULFfPaXnvqgdf0RLRcMqxQm9y2QQTfopxP82n0k3RitDi9jsfSf8uoctt_gsU9tNAFjAaIdx0SuFgm5bA44edRUR6DDe1kv0BKxKM53iWpI=), [BudgetBakers — Sharing Limits](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHYGXFoURObqPiVha4Nfus1t3x8lXcGtQjX_EWcbTc95bjYcKOYBu2bcY0WQN-BatXuIZipbSwJN_N1N2wwbR0_hhsZjVhcbCjZuNfqZ4OirTK93-dFR1la_gEwYOIieCqTabWrodeUBxA4jgBhbKIFVV2hKay-e6GYiv8pIQSwgKvowlG1caKateuR6hZTZWXxRDSawg==)).
- **Cashflow Insights & Projections:** Separates Income, Expenses, and Transfers, projects future balance timelines from Planned Payments, and shows period-over-period percentage changes ([BudgetBakers — Cash Flow](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHq_7xCX0P5wio5MKejt0uHWfjlEGV7VWvTSN03NuC8INS9G0G8EXipQfWyypVn_7rkR3Fy-E9ZC9UnuH2EVMt1vUFLVNSBZZ5MeEGscZjUGt2KQ8f8Zj9_3OHoGOlYEWNn9tywl8gC64-ikiZICnDj7fjvzJYBly7kWYlThW-FRjW8fYKTKHI0irUDgaMxrkX_EcaMUq51gB1ddww=), [BudgetBakers — Period Comparison](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHIyfB9qnzYUwyXWdqXAcM3ocIan0EbM7zcWvt3LCEBj7N23135R2e_-CJx_Tjk6aI61pxbeZ_c9avS1t1fyjNX_mK2kgLWAZfR06iTKXrfBxvPlyp2rGTU-8M88BY43LqgIZOkvyGQhldPoSBIqnrCVrUOqi2_-dgBMols8LxrQNRjCzFzvQ8naIJkIk8vZKzcFbl1r9WeSOCzmKFFjlZCpkexW71sYwj9SvqcDA==)).

### 1.4 Actual Budget (Open-Source Local-First)
- **Local-First Architecture:** Stores data locally in IndexedDB in the browser for instant offline use, with optional E2EE sync ([Actual Budget — Overview](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQEpFb7-umhUU5PI5aPRr5RPYul5BVFkXKoFeOIEz3hxWZ-RyPcVYLdLVGMo_SE4v7xpiD0c4gP56lrB3Pw5U9knCzdE8QA-XRKub872MVWX)).
- **Payees & Category Learning:** Tracks payees (merchants/sources), cleans/merges duplicates, and learns default category mappings per payee ([Actual Budget — Payees](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQG6Sk0CcFw6meQi8pWYCEhsXTkOa4G4U-y3aChrrG_E7Rt9ylX6ZWwLq0ZOAOo_TeEciJK1K99sAWTM5w14P3b1OkYmxILjntof8dlnk7nsm9rFi2Ri-KtHNbmzBHq6idKi4rulL7P2sQ==)).
- **Schedules:** Tracks recurring or one-time upcoming transactions, supports approximate amounts (`~`) for variable bills like utilities, and auto-links manual entries to avoid duplicates ([Actual Budget — Schedules](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQG5hvMZBItzjNk5t63m-LV0IIUxt9x4Is4-ygUj8nlPEK-y7-Y7Wt74jOIHMkO_4zfEELkowr7m7W3PGSxJGREFn4T62gNQqqVW2QH85d6jKJHFiV6oTdakmRWNkRBK)).
- **Budget Templates & Multi-Month Rollover:** Automates monthly budget allocation via `#template` rules (fixed, *up to*, percentage of income, or schedule-backed) with priority ordering; unspent category balances roll over month-to-month ([Actual Budget — Templates](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFcRLZeIGsiLhZRo6umcnq-JOC3XHUyrokNTlbB_t3X1_DShsWDQ03tlInpezflthH8YoboBvQ0YKN_K3fmv_Ed8vZAog-vProXRxFHAmDyeRr2cDyLyd2fxgmgNnfeNDnwPB1V8rVXOrKpx28JA1QUUxOCrb8QgwTCuwv4Rl7rql_PewywF_gz)).

---

## 2. Gap Matrix: Real Apps vs. Catatku

| Capability | YNAB | Money Manager | Wallet (BudgetBakers) | Actual Budget | Catatku (Current F1–F14) |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **Offline-first local storage** | No (cloud-first) | Yes (local DB) | Partial (sync-oriented) | Yes (IndexedDB) | **Yes** (PWA, no account in MVP) |
| **10-second quick entry** | Moderate | High (keypad + bookmarks) | Moderate | Moderate | **Yes** (F2 large keypad + defaults) |
| **Custom payday / budget cycle** | No (calendar month) | **Yes** (custom start day) | Custom periods | No (calendar month) | **Gap** (fixed `YYYY-MM` only) |
| **Transfer admin fee handling** | Manual split | **Yes** (1-tap Fees button) | Manual | Manual | **Gap** (transfer has no fee field) |
| **Bookmarks / 1-tap templates** | Scheduled only | **Yes** (Bookmarks) | Planned templates | Schedules + Payees | **Gap** (F8 is calendar-recurring only) |
| **Split transactions** | **Yes** | Yes | Yes | Yes | **Gap** (1 category per transaction) |
| **Debts / IOUs / Patungan** | Via tracking accts | **Yes** (negative Loan accts) | **Yes** (Lent / Borrowed) | Via tracking accts | **Gap** (no IOU/patungan tracking) |
| **Sub-categories** | Category groups | **Yes** (optional toggle) | Yes | Category groups | Flat categories (F3) |
| **Budget rollover / Zero-based** | **Yes** (envelope) | Monthly reset | Monthly/period | **Yes** (envelope) | Monthly reset + Copy last month (F5) |
| **Recurring / Planned bills** | Scheduled | Repeat | **Yes** (Planned Payments) | **Yes** (Schedules + `~`) | **Yes** (F8 Recurring Rule) |
| **Savings goals** | **Yes** (Targets) | Via accounts | Yes | Via rollover/templates | **Yes** (F12 Tujuan Tabungan) |
| **Receipt OCR / Scan** | No | No | No | No | **Yes** (F13 local Scan Struk) |
| **Family / Shared ledger** | YNAB Together | No | **Yes** (Group Sharing) | Multi-device sync | **Yes** (F14 JSON Shared Ledger Pack) |

---

## 3. Top 5 Recommended Features for Catatku

Ranked by **User Value vs. Implementation Complexity**, tailored to **Rina** (new employee), **Dedi** (household head), **Maya** (student), and Catatku's offline-first IndexedDB architecture:

### 1. Custom Payday / Budget Cycle Start Date (*Siklus Anggaran Kustom*)
- **Rank:** #1 — **Very High Value / Low Complexity**
- **Target Users:** Rina (gajian tanggal 25/28), Dedi (gaji bulanan + tanggal jatuh tempo cicilan), Maya (uang saku tanggal tertentu).
- **Why:** Indonesian workers rarely get paid on the 1st. A rigid `YYYY-MM` budget makes users feel "over-budget" or "reset" mid-paycheck.
- **Offline-First Design Notes:**
  - Add `cycleStartDay: number` (`1..28`, default `1`) to local user settings.
  - Keep transaction dates as `YYYY-MM-DD` and compute the active cycle range `[startDate, endDate]` via a pure date helper.
  - Key budgets by cycle identifier (e.g., `2026-11-25` or cycle month) so changing `cycleStartDay` doesn't corrupt historical transactions.

### 2. Transfer Admin Fee Support (*Biaya Admin Transfer*)
- **Rank:** #2 — **High Value / Very Low Complexity**
- **Target Users:** Rina, Dedi, Maya (frequent BI-FAST Rp 2.500, ATM Rp 6.500, and e-wallet top-up fees Rp 1.000–Rp 2.000).
- **Why:** Currently, Catatku's `Transfer` (`categoryId === null`) forces users to log a second manual `expense` for admin fees, breaking the **≤ 10-second** target.
- **Offline-First Design Notes:**
  - Add an optional `Biaya Admin` field on the Transfer form with 1-tap Rupiah preset chips (`1.000`, `2.500`, `6.500`).
  - On save, atomically write the `transfer` record plus a linked `expense` record (`walletId` = source wallet, category = `Tagihan` or `Lainnya`, note = `Biaya admin transfer`) in one IndexedDB transaction so `Saldo Berjalan` and budgets stay exact.

### 3. Quick Bookmarks / 1-Tap Templates (*Bookmark Transaksi Cepat*)
- **Rank:** #3 — **High Value / Low Complexity**
- **Target Users:** Rina (daily coffee/GoRide), Maya (warteg/parkir), Dedi (token listrik/bensin).
- **Why:** F8 (`Transaksi Berulang`) only solves fixed-date bills. Most daily Indonesian micro-transactions happen irregularly but with identical nominal, category, and wallet.
- **Offline-First Design Notes:**
  - Add a `bookmarks` object store (`id`, `label`, `type`, `amount`, `categoryId`, `walletId`, `note`, `sortOrder`).
  - Allow saving any transaction as a bookmark from its detail/edit sheet, and render top 3–4 bookmark chips above the F2 keypad. Tapping a chip pre-fills the form with today's date (`YYYY-MM-DD`) for 1-tap save.

### 4. Simple Debts & Patungan Tracker (*Catatan Hutang & Patungan*)
- **Rank:** #4 — **High Value / Medium Complexity**
- **Target Users:** Maya (frequent *patungan* with friends), Dedi (tracking *cicilan* or family loans).
- **Why:** Without IOU tracking, paying a friend's share on QRIS inflates Maya's `Makan` budget, and getting paid back looks like `income`.
- **Offline-First Design Notes:**
  - Add a local `debts` store (`id`, `personName`, `direction: 'lent' | 'borrowed'`, `totalAmount`, `paidAmount`, `dueDate?`, `note`, `status`).
  - Follow F12's (`Tujuan Tabungan`) non-double-counting pattern: debt balances live in `debts`, while actual cash movements optionally link a `walletId` settlement record marked as debt repayment so `Saldo Berjalan` stays accurate without distorting monthly income/expense charts.

### 5. Split Transactions Across Categories (*Transaksi Campuran / Split*)
- **Rank:** #5 — **Medium-High Value / Medium Complexity**
- **Target Users:** Dedi (supermarket/Indomaret runs mixing groceries, household, and bills), Rina (marketplace checkouts), Maya (splitting *patungan* vs. personal share).
- **Why:** Minimarket and e-commerce receipts routinely span `Makan`, `Belanja`, and `Tagihan` in a single QRIS payment.
- **Offline-First Design Notes:**
  - Add an optional `splits?: Array<{ categoryId: string; amount: number; note?: string }>` on `Transaction` with invariant `sum(splits.amount) === transaction.amount`.
  - Keep the default F2 flow single-category (zero extra taps); expose `+ Bagi Kategori` as a secondary action. `Saldo Berjalan` reads the parent `amount`, while F5 (`Anggaran`) and F7 (`Laporan`) aggregate `splits` when present.

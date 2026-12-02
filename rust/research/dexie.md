# Replacing `dexie` (IndexedDB) in `src/db/` with a Rust Storage Layer

**Date:** 2026-12-02  
**Scope:** Replace `dexie` (`^4.0.11`) and `dexie-react-hooks` (`^4.2.0`) in `src/db/` with a storage-agnostic Rust repository layer (`wasm32-unknown-unknown` IndexedDB backend in browser; in-memory or SQLite backend in native/Node tests).

---

## 1. Exact Dexie Features Used in `src/db/`

An exhaustive scan of `src/db/` and `src/` shows a small, well-bounded surface:

### 1.1 Schema & Versioning (`src/db/database.ts`)
- **Database name:** `'catatku-db'` (`src/db/database.ts:39`), Dexie schema versions `1..=5` (`src/db/database.ts:41-81`). No custom `.upgrade()` callbacks are used; every version is purely additive object stores.
- **9 Object Stores** (all use string primary key `keyPath: "id"`, no `autoIncrement`):
  1. `wallets` — indexes: `type`, `createdAt` (`:72`)
  2. `categories` — indexes: `type`, `isHidden`, `createdAt` (`:73`)
  3. `transactions` — indexes: `type`, `categoryId`, `walletId`, `toWalletId`, `date`, `createdAt` (`:74`)
  4. `budgets` — indexes: unique compound `&[categoryId+month]`, `month`, `categoryId` (`:75`)
  5. `recurring` — indexes: `nextDate`, `isActive`, `createdAt` (`:76`)
  6. `savingsGoals` — indexes: `targetDate`, `createdAt` (`:77`)
  7. `security` — primary key `id` only (`'vault'`, `'pin'`, `'lockout'`, `'biometric'`) (`:78`)
  8. `bookmarks` — index: `createdAt` (`:79`)
  9. `debts` — indexes: `direction`, `createdAt` (`:80`)

### 1.2 Table Operations Actually Called
| Operation | Sites (`file:line`) |
|---|---|
| `get(id)` | `database.ts:88`, `vault.ts:125,129,314,357,409`, `transactions.repo.ts:177-178,223,255`, `budgets.repo.ts:50`, `categories.repo.ts:59,83,114`, `wallets.repo.ts:74`, `recurring.repo.ts:67`, `savings.repo.ts:56`, `debts.repo.ts:55`, `sharedPack.repo.ts:51,59,69`, `security.repo.ts:105,223,264` |
| `put(item)` | `database.ts:96`, `vault.ts:234,272,301,382,456`, `transactions.repo.ts:174,181,233,294`, `budgets.repo.ts:72`, `categories.repo.ts:37,65,89`, `wallets.repo.ts:43,96`, `recurring.repo.ts:94`, `savings.repo.ts:63`, `debts.repo.ts:64`, `security.repo.ts:124,146,169,249,272,287` |
| `add(item)` | `debts.repo.ts:30`, `bookmarks.repo.ts:54`, `recurring.repo.ts:37`, `savings.repo.ts:28`, `sharedPack.repo.ts:54,61,73` |
| `delete(id)` | `vault.ts:401`, `transactions.repo.ts:257`, `budgets.repo.ts:83`, `categories.repo.ts:129`, `bookmarks.repo.ts:68`, `recurring.repo.ts:51`, `savings.repo.ts:77`, `debts.repo.ts:75`, `security.repo.ts:151,174,258,296` |
| `bulkPut(items)` | `database.ts:108`, `vault.ts:201-208`, `backup.repo.ts:48-55`, `budgets.repo.ts:125` |
| `bulkDelete(ids)` | `security.repo.ts:216` (`['pin', 'biometric', 'lockout']`) |
| `clear()` | `vault.ts:163-170,191-198`, `backup.repo.ts:37-44`, `security.repo.ts:303` |
| `count()` | `database.ts:94,105` (full table), `categories.repo.ts:119-120` (by `categoryId` index) |
| `toArray()` | `vault.ts:138-139`, `transactions.repo.ts:107-108` |
| `orderBy(idx).toArray()` | `vault.ts:136-137,140-143` (`createdAt`, `targetDate`) |
| `where(idx).equals(val)` | `budgets.repo.ts:107,113` (`month` -> `toArray()`), `categories.repo.ts:119-120` (`categoryId` -> `count()`) |
| Compound `where('[categoryId+month]').equals([a, b]).first()` | `budgets.repo.ts:58-61`, `transactions.repo.ts:97` |
| Multi-store `transaction('rw', [...], fn)` | `database.ts:93` (2 stores), `transactions.repo.ts:168,217` (3 stores), `sharedPack.repo.ts:47` (3 stores), `vault.ts:149,177` (8 stores), `backup.repo.ts:23` (8 stores) |

### 1.3 Reactivity (`useLiveQuery`) & Encrypted Vault
- **`useLiveQuery` has exactly ONE call site in the entire app:** `src/hooks/useLedger.ts:28` (`useLiveQuery(() => loadLedgerSnapshot(), [])`), which loads all 8 domain tables (or decrypts the vault blob) into a `LedgerSnapshot` (`src/db/ledger.ts:46-83`). There are no fine-grained per-row Dexie live queries.
- **Encrypted Vault (`src/db/vault.ts`):** When enabled, all 8 plaintext tables are cleared (`:148-174`) and the entire `VaultData` struct is encrypted into a single row `security['vault']` (`:272-276`). Every repo branches on `getActiveVaultKey(database)` and serializes mutations through an in-memory promise queue (`vaultMutationQueue`, `:433-468`), operating directly on in-memory arrays before re-encrypting and calling `security.put(...)`.
- **Note:** `src/db/settings.repo.ts` and `src/db/transactions.repo.ts:23-42` use `window.localStorage` (not Dexie).

---

## 2. Proposed Rust Storage Trait Boundary

Because IndexedDB in browsers is **strictly asynchronous** (and single-threaded `!Send` on `wasm32-unknown-unknown`), the storage trait must be **async** and **not require `Send + Sync`** on WASM (use `#[async_trait(?Send)]` or RPITIT/associated futures gated on `wasm32`).

### 2.1 Why a Domain-Level Store Trait Beats a Generic ORM/Query Trait
Looking at Section 1.2, every single query in `src/db/` falls into just 4 patterns:
1. Full-table read (`read_all` / `read_all_ordered_by`) and `count`
2. Primary-key CRUD (`get`, `put`, `add`, `delete`, `bulk_put`, `clear`)
3. 3 tiny index lookups: `budgets` by `(categoryId, month)` or `month`, and `transactions`/`budgets` count by `categoryId`
4. Atomic multi-table read-modify-write (6 call sites total)

Additionally, when the encrypted vault is active, `VaultData` is already a full in-memory snapshot. Exposing a **typed `StorageBackend` trait** (with an explicit `StoreName` enum and typed/batch transaction closure) avoids building a generic SQL/IDB query AST while remaining trivially implementable for IndexedDB, `BTreeMap`, and SQLite:

```rust
#[derive(Clone, Copy, Debug, Eq, PartialEq, Hash)]
pub enum StoreName {
    Wallets, Categories, Transactions, Budgets,
    Recurring, SavingsGoals, Security, Bookmarks, Debts,
}

#[async_trait::async_trait(?Send)]
pub trait StorageTx {
    async fn get_json(&self, store: StoreName, id: &str) -> Result<Option<String>, StorageError>;
    async fn get_all_json(&self, store: StoreName, order_by: Option<&str>) -> Result<Vec<String>, StorageError>;
    async fn put_json(&self, store: StoreName, json: &str) -> Result<(), StorageError>;
    async fn add_json(&self, store: StoreName, json: &str) -> Result<(), StorageError>;
    async fn bulk_put_json(&self, store: StoreName, items: &[String]) -> Result<(), StorageError>;
    async fn delete(&self, store: StoreName, id: &str) -> Result<(), StorageError>;
    async fn clear(&self, store: StoreName) -> Result<(), StorageError>;
    async fn count(&self, store: StoreName) -> Result<usize, StorageError>;

    // Only 3 index queries needed across all repos:
    async fn find_budget_by_category_month(&self, category_id: &str, month: &str) -> Result<Option<String>, StorageError>;
    async fn find_budgets_by_month(&self, month: &str) -> Result<Vec<String>, StorageError>;
    async fn count_by_category_id(&self, store: StoreName, category_id: &str) -> Result<usize, StorageError>;
}

#[async_trait::async_trait(?Send)]
pub trait StorageBackend {
    type Tx<'a>: StorageTx where Self: 'a;

    async fn read_tx<R, F>(&self, stores: &[StoreName], f: F) -> Result<R, StorageError>
    where
        F: for<'a> FnOnce(&'a Self::Tx<'a>) -> Pin<Box<dyn Future<Output = Result<R, StorageError>> + 'a>>;

    async fn write_tx<R, F>(&self, stores: &[StoreName], f: F) -> Result<R, StorageError>
    where
        F: for<'a> FnOnce(&'a Self::Tx<'a>) -> Pin<Box<dyn Future<Output = Result<R, StorageError>> + 'a>>;
}
```
*(In practice, typed helper methods on a thin `Repository<B: StorageBackend>` wrapper serialize/deserialize domain structs via `serde`, and the `IndexedDbBackend` can serialize directly with `serde-wasm-bindgen` to JS objects so IndexedDB `keyPath`s and indexes continue to work natively on stored objects.)*

### 2.2 Transaction & Reactivity Design
- **Closure-scoped transactions (`read_tx` / `write_tx`):** Prevents callers from holding an `IDBTransaction` across arbitrary non-IDB `.await` points (such as WebCrypto PBKDF2/AES-GCM in `vault.ts`), eliminating `TransactionInactiveError`.
- **Explicit write notifications instead of `useLiveQuery`:** Since `src/hooks/useLedger.ts:28` is the *only* reactive subscriber, emitting a lightweight change signal (e.g., an event callback / version counter incremented after every successful `write_tx` commit or vault mutation) replaces `dexie-react-hooks` cleanly and works identically for both plaintext and encrypted vault modes (note: `useLiveQuery` already only re-fired in vault mode because `security.put('vault')` touched the `security` table).

---

## 3. WASM IndexedDB Crate Comparison (`wasm32-unknown-unknown`)

| Crate | Latest Version | Primary Sources | Maintenance Status | Transaction Semantics | Serde / Structured Clone |
|---|---|---|---|---|---|
| **`idb`** | `0.6.5` | [docs.rs/idb](https://docs.rs/idb), [crates.io/crates/idb](https://crates.io/crates/idb), [github.com/devashishdxt/idb](https://github.com/devashishdxt/idb) | **Active.** Explicitly recommended by the author of `rexie` as its successor for new projects. | Wraps native `IDBTransaction` with futures (or optional callbacks via `--no-default-features`). Supports `transaction.await` / `commit()`. | Manual `JsValue` conversion via `serde-wasm-bindgen` (gives full control over `Serializer` flags). Supports compound `KeyPath` arrays and `IndexParams::unique(true)`. |
| **`indexed_db_futures`** | `0.6.4` (ecosystem forks like `matrix_indexed_db_futures` at `0.7.x`) | [docs.rs/indexed_db_futures](https://docs.rs/indexed_db_futures), [crates.io/crates/indexed_db_futures](https://crates.io/crates/indexed_db_futures), [github.com/Alorel/rust-indexed-db](https://github.com/Alorel/rust-indexed-db) | **Maintained.** Widely used; `IntoFuture` + `Stream` cursors. | **Rolls back by default on drop** unless `.commit().await?` is explicitly called — very idiomatic for Rust `?` error propagation. | Optional built-in `serde` feature (uses `serde-wasm-bindgen` under the hood). |
| **`rexie`** | `0.6.2` | [docs.rs/rexie](https://docs.rs/rexie), [crates.io/crates/rexie](https://crates.io/crates/rexie), [github.com/devashishdxt/rexie](https://github.com/devashishdxt/rexie) | **Bug-fix only.** Author's README states no new features planned and recommends `idb` instead. | `transaction.done().await?`; prone to `TransactionInactiveError` if awaits are spaced across non-IDB tasks. | Manual `JsValue` via `serde-wasm-bindgen`. Builder-style schema setup is less flexible for incremental `old_version` migrations. |
| Raw `web-sys` | `0.3.x` | [docs.rs/web-sys](https://docs.rs/web-sys) | Official wasm-bindgen bindings. | Raw `IDBRequest` / `Closure` callbacks; high boilerplate and easy to leak `Closure`s. | Manual `JsValue`. |

### Critical Semantic Traps to Guard Against

1. **Dexie Version Multiplier (`version * 10`) — Schema Compatibility Trap:**  
   Dexie multiplies declared version numbers by 10 in native IndexedDB (`this.version(5)` in `src/db/database.ts:71` creates native IndexedDB version **`50`**). Opening an existing `'catatku-db'` at native version `5` will throw `VersionError: requested version (5) is less than existing version (50)`.  
   - **Mitigation:** Open `'catatku-db'` at native version `50` (and handle `old_version` thresholds `0`, `10`, `20`, `30`, `40` in `on_upgrade_needed`), creating the exact same store names, `keyPath: "id"`, and compound index name `"[categoryId+month]"` with keyPath `["categoryId", "month"]` and `unique: true`.

2. **Transaction Auto-Commit Across Microtasks / `await`:**  
   Per the W3C IndexedDB spec, a transaction auto-commits as soon as the event loop turns with no pending `IDBRequest` on that transaction.
   - Never `.await` non-IDB futures (crypto, timers, `fetch`, JS promises) inside a `read_tx` / `write_tx`. In `vault.ts`, PBKDF2/AES-GCM already runs *outside* IndexedDB transactions — keep that invariant strict.
   - Prefer firing independent requests in a batch (or `futures::future::try_join_all`) inside a single transaction, matching `Promise.all(...)` in `vault.ts:162,200` and `backup.repo.ts:36,47`.
   - Under `#[cfg(target_feature = "atomics")]` (multi-threaded WASM), event-loop interleaving is stricter; closure-scoped transactions + avoiding multi-threaded IDB access keeps behavior deterministic.

3. **Structured Clone vs. `serde-wasm-bindgen` Quirks:**  
   - By default, `serde-wasm-bindgen` serializes Rust `HashMap`/`BTreeMap` as ES6 `Map`, which breaks IndexedDB `keyPath` lookups and JSON compatibility. Always use `serde_wasm_bindgen::Serializer::new().serialize_maps_as_objects(true)` (or `.json_compatible()`).
   - `serialize_large_number_types_as_bigints(false)` (the default) keeps `i64`/`u64` timestamps (`createdAt`) and Rupiah `amount` as JS `Number` (matching existing Dexie records and numeric `createdAt` index ordering), provided values stay within `Number.MAX_SAFE_INTEGER` ($2^{53}-1$). Enabling `BigInt` would break numeric index ordering against existing `Number` records.
   - `Option::None` fields: `json_compatible()` serializes `None` as `null` (matching TypeScript `categoryId: string | null`, `toWalletId: string | null`), whereas default `Serializer::new()` serializes `None` as `undefined` (which IndexedDB silently drops from indexes).

4. **IndexedDB Key Ordering:**  
   - IndexedDB orders keys by type precedence (`number < Date < string < binary < array`). String dates (`YYYY-MM-DD`, `YYYY-MM`) sort lexicographically, matching `localeCompare` in `src/db/ledger.ts:42` and `savingsGoals.orderBy('targetDate')` (`vault.ts:141`).
   - Records where an indexed property is `null` or `undefined` are **excluded** from that IndexedDB index (e.g., `toWalletId: null` on expenses). Native/in-memory test backends must replicate this exclusion when querying by index.

5. **No Built-in `liveQuery`:**  
   Neither `idb` nor `indexed_db_futures` provides Dexie-style cross-call reactive queries. Because `src/hooks/useLedger.ts:28` is the sole `useLiveQuery` consumer, a simple pub/sub revision counter on the Rust/TS boundary (triggered on commit + `BroadcastChannel` if multi-tab sync is desired later) is simpler and removes `dexie-react-hooks` entirely.

---

## 4. Native / Test Backends Comparison

Currently, unit tests use `fake-indexeddb` (`package.json:34`). With a Rust `StorageBackend` trait, native `cargo test` can run repository tests directly without Node/jsdom:

| Backend | Pros | Cons | Best Fit |
|---|---|---|---|
| **In-memory `BTreeMap` (`MemoryBackend`)** | Zero external dependencies; microsecond test runs; deterministic key ordering; trivial atomic rollback via snapshot clone on `write_tx` error; compiles on both native and `wasm32`. | Does not test real SQL/IDB persistence across process restarts. | **Primary test backend** for all unit & repository tests (`cargo test`). |
| **`rusqlite` (bundled SQLite)** | Real ACID transactions, unique constraints (`UNIQUE(category_id, month)`), persistent file or `:memory:` mode, future-proof if a desktop/CLI binary is ever built. | C compilation (`libsqlite3-sys`), slower builds, does not target `wasm32-unknown-unknown` without custom VFS. | **Optional native persistence backend** (behind a Cargo feature flag) if CLI/desktop support or SQLite integration tests are needed later. |

---

## 5. Recommendation for Wave 1 (`src/db/`)

1. **Define the `StorageBackend` + `StorageTx` trait boundary** in a dedicated Rust crate/module (e.g., `catatku-storage` or `db::storage`) using `#[async_trait(?Send)]` and closure-scoped `read_tx` / `write_tx`.
2. **Implement `MemoryBackend` first** (backed by `RefCell<HashMap<StoreName, BTreeMap<String, serde_json::Value>>>` with clone-on-write rollback in `write_tx`) so 100% of Wave 1 repository logic (`wallets`, `categories`, `transactions`, `budgets`, `recurring`, `savings`, `bookmarks`, `debts`, `backup`, `sharedPack`, `security`, `vault`, `ledger`) can be ported and verified with fast native `cargo test` without `fake-indexeddb`.
3. **Choose `idb` (`0.6.5`) for the `wasm32-unknown-unknown` `IndexedDbBackend`** (over `rexie` which is in maintenance mode, and slightly ahead of `indexed_db_futures` because `idb` is actively maintained by the same author as `rexie`, supports `KeyPath` arrays cleanly, and exposes explicit `Serializer::json_compatible()` control). *Alternative:* `indexed_db_futures` (`0.6.4`) is a strong second choice if you prefer built-in rollback-on-drop transactions; however, our closure-scoped `write_tx` wrapper already enforces explicit abort-on-`Err` in one place regardless of the underlying crate.
4. **Preserve zero-migration browser compatibility:** Open `'catatku-db'` at native IndexedDB version `50` with the exact 9 store names, `keyPath: "id"`, and compound unique index `"[categoryId+month]"` (`["categoryId", "month"]`) so existing Dexie users upgrade seamlessly without data loss.
5. **Replace `useLiveQuery` (`src/hooks/useLedger.ts:28`)** with a single `onLedgerChanged` subscription / revision signal emitted by the Rust storage facade after every committed write or vault mutation.

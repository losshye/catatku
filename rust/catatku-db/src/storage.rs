//! Storage trait boundary decoupling Catatku repositories from IndexedDB/Dexie.
//!
//! Designed per `rust/research/dexie.md` (ADR-004 / ADR-006):
//! - `#[async_trait(?Send)]` for browser WASM single-threaded compatibility.
//! - Closure-scoped transactions (`read_tx` / `write_tx`) so no `IDBTransaction`
//!   can accidentally outlive a non-IDB `.await` point.
//! - Monotonic write-commit `revision()` counter replacing `dexie-react-hooks`'s
//!   single `useLiveQuery` call in `src/hooks/useLedger.ts`.

#![forbid(unsafe_code)]

use async_trait::async_trait;
use serde::{Serialize, de::DeserializeOwned};
use serde_json::Value;
use std::fmt;

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum StoreName {
    Wallets,
    Categories,
    Transactions,
    Budgets,
    Recurring,
    SavingsGoals,
    Security,
    Bookmarks,
    Debts,
}

impl StoreName {
    pub const ALL_LEDGER: [StoreName; 8] = [
        StoreName::Wallets,
        StoreName::Categories,
        StoreName::Transactions,
        StoreName::Budgets,
        StoreName::Recurring,
        StoreName::SavingsGoals,
        StoreName::Bookmarks,
        StoreName::Debts,
    ];

    pub const fn as_str(self) -> &'static str {
        match self {
            StoreName::Wallets => "wallets",
            StoreName::Categories => "categories",
            StoreName::Transactions => "transactions",
            StoreName::Budgets => "budgets",
            StoreName::Recurring => "recurring",
            StoreName::SavingsGoals => "savingsGoals",
            StoreName::Security => "security",
            StoreName::Bookmarks => "bookmarks",
            StoreName::Debts => "debts",
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum StorageError {
    Domain(String),
    Constraint(String),
    Backend(String),
    Serialization(String),
}

impl fmt::Display for StorageError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            StorageError::Domain(msg)
            | StorageError::Constraint(msg)
            | StorageError::Backend(msg)
            | StorageError::Serialization(msg) => f.write_str(msg),
        }
    }
}

impl std::error::Error for StorageError {}

impl From<String> for StorageError {
    fn from(value: String) -> Self {
        StorageError::Domain(value)
    }
}

/// A single-transaction handle inside `read_tx` or `write_tx`.
#[async_trait(?Send)]
pub trait StorageTx {
    async fn get_raw(&self, store: StoreName, id: &str) -> Result<Option<Value>, StorageError>;
    async fn get_all_raw(&self, store: StoreName) -> Result<Vec<Value>, StorageError>;
    async fn count_store(&self, store: StoreName) -> Result<usize, StorageError>;
    async fn put_raw(&mut self, store: StoreName, id: &str, value: Value) -> Result<(), StorageError>;
    async fn add_raw(&mut self, store: StoreName, id: &str, value: Value) -> Result<(), StorageError>;
    async fn bulk_put_raw(
        &mut self,
        store: StoreName,
        items: Vec<(String, Value)>,
    ) -> Result<(), StorageError>;
    async fn delete_raw(&mut self, store: StoreName, id: &str) -> Result<(), StorageError>;
    async fn clear_store(&mut self, store: StoreName) -> Result<(), StorageError>;
}

pub async fn tx_get<T: DeserializeOwned>(
    tx: &dyn StorageTx,
    store: StoreName,
    id: &str,
) -> Result<Option<T>, StorageError> {
    match tx.get_raw(store, id).await? {
        None => Ok(None),
        Some(v) => serde_json::from_value(v)
            .map(Some)
            .map_err(|e| StorageError::Serialization(e.to_string())),
    }
}

pub async fn tx_get_all<T: DeserializeOwned>(
    tx: &dyn StorageTx,
    store: StoreName,
) -> Result<Vec<T>, StorageError> {
    let raw = tx.get_all_raw(store).await?;
    raw.into_iter()
        .map(|v| serde_json::from_value(v).map_err(|e| StorageError::Serialization(e.to_string())))
        .collect()
}

pub async fn tx_put<T: Serialize>(
    tx: &mut dyn StorageTx,
    store: StoreName,
    id: &str,
    item: &T,
) -> Result<(), StorageError> {
    let val = serde_json::to_value(item).map_err(|e| StorageError::Serialization(e.to_string()))?;
    tx.put_raw(store, id, val).await
}

pub async fn tx_add<T: Serialize>(
    tx: &mut dyn StorageTx,
    store: StoreName,
    id: &str,
    item: &T,
) -> Result<(), StorageError> {
    let val = serde_json::to_value(item).map_err(|e| StorageError::Serialization(e.to_string()))?;
    tx.add_raw(store, id, val).await
}

pub async fn tx_bulk_put<T: Serialize>(
    tx: &mut dyn StorageTx,
    store: StoreName,
    items: &[(String, T)],
) -> Result<(), StorageError> {
    let mut encoded = Vec::with_capacity(items.len());
    for (id, item) in items {
        let val =
            serde_json::to_value(item).map_err(|e| StorageError::Serialization(e.to_string()))?;
        encoded.push((id.clone(), val));
    }
    tx.bulk_put_raw(store, encoded).await
}

/// Closure-scoped transactional storage backend.
#[async_trait(?Send)]
pub trait StorageBackend {
    type Tx<'a>: StorageTx + 'a
    where
        Self: 'a;

    async fn read_tx<F, R>(&self, stores: &[StoreName], f: F) -> Result<R, StorageError>
    where
        F: for<'a> AsyncFnOnce(&'a Self::Tx<'a>) -> Result<R, StorageError>;

    async fn write_tx<F, R>(&self, stores: &[StoreName], f: F) -> Result<R, StorageError>
    where
        F: for<'a> AsyncFnOnce(&'a mut Self::Tx<'a>) -> Result<R, StorageError>;

    /// Monotonically incremented on every committed `write_tx`.
    fn revision(&self) -> u64;
}

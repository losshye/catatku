//! In-memory `StorageBackend` with atomic snapshot rollback on `write_tx` error.

#![forbid(unsafe_code)]

use crate::storage::{StorageBackend, StorageError, StorageTx, StoreName};
use async_trait::async_trait;
use serde_json::Value;
use std::cell::{Cell, RefCell};
use std::collections::BTreeMap;

type StoreMap = BTreeMap<StoreName, BTreeMap<String, Value>>;

#[derive(Debug, Default)]
pub struct MemoryBackend {
    data: RefCell<StoreMap>,
    revision: Cell<u64>,
}

impl MemoryBackend {
    pub fn new() -> Self {
        Self::default()
    }
}

pub struct MemoryTx {
    snapshot: StoreMap,
    writable: bool,
}

#[async_trait(?Send)]
impl StorageTx for MemoryTx {
    async fn get_raw(&self, store: StoreName, id: &str) -> Result<Option<Value>, StorageError> {
        Ok(self.snapshot.get(&store).and_then(|m| m.get(id)).cloned())
    }

    async fn get_all_raw(&self, store: StoreName) -> Result<Vec<Value>, StorageError> {
        Ok(self
            .snapshot
            .get(&store)
            .map(|m| m.values().cloned().collect())
            .unwrap_or_default())
    }

    async fn count_store(&self, store: StoreName) -> Result<usize, StorageError> {
        Ok(self.snapshot.get(&store).map_or(0, BTreeMap::len))
    }

    async fn put_raw(
        &mut self,
        store: StoreName,
        id: &str,
        value: Value,
    ) -> Result<(), StorageError> {
        if !self.writable {
            return Err(StorageError::Backend(
                "Attempted write inside read-only transaction".into(),
            ));
        }
        self.snapshot
            .entry(store)
            .or_default()
            .insert(id.to_string(), value);
        Ok(())
    }

    async fn add_raw(
        &mut self,
        store: StoreName,
        id: &str,
        value: Value,
    ) -> Result<(), StorageError> {
        if !self.writable {
            return Err(StorageError::Backend(
                "Attempted write inside read-only transaction".into(),
            ));
        }
        let table = self.snapshot.entry(store).or_default();
        if table.contains_key(id) {
            return Err(StorageError::Constraint(format!(
                "Key '{id}' already exists in store '{}'",
                store.as_str()
            )));
        }
        table.insert(id.to_string(), value);
        Ok(())
    }

    async fn bulk_put_raw(
        &mut self,
        store: StoreName,
        items: Vec<(String, Value)>,
    ) -> Result<(), StorageError> {
        if !self.writable {
            return Err(StorageError::Backend(
                "Attempted write inside read-only transaction".into(),
            ));
        }
        let table = self.snapshot.entry(store).or_default();
        for (id, value) in items {
            table.insert(id, value);
        }
        Ok(())
    }

    async fn delete_raw(&mut self, store: StoreName, id: &str) -> Result<(), StorageError> {
        if !self.writable {
            return Err(StorageError::Backend(
                "Attempted write inside read-only transaction".into(),
            ));
        }
        if let Some(table) = self.snapshot.get_mut(&store) {
            table.remove(id);
        }
        Ok(())
    }

    async fn clear_store(&mut self, store: StoreName) -> Result<(), StorageError> {
        if !self.writable {
            return Err(StorageError::Backend(
                "Attempted write inside read-only transaction".into(),
            ));
        }
        if let Some(table) = self.snapshot.get_mut(&store) {
            table.clear();
        }
        Ok(())
    }
}

#[async_trait(?Send)]
impl StorageBackend for MemoryBackend {
    type Tx<'a> = MemoryTx;

    async fn read_tx<F, R>(&self, _stores: &[StoreName], f: F) -> Result<R, StorageError>
    where
        F: for<'a> AsyncFnOnce(&'a Self::Tx<'a>) -> Result<R, StorageError>,
    {
        let tx = MemoryTx {
            snapshot: self.data.borrow().clone(),
            writable: false,
        };
        f(&tx).await
    }

    async fn write_tx<F, R>(&self, _stores: &[StoreName], f: F) -> Result<R, StorageError>
    where
        F: for<'a> AsyncFnOnce(&'a mut Self::Tx<'a>) -> Result<R, StorageError>,
    {
        let mut tx = MemoryTx {
            snapshot: self.data.borrow().clone(),
            writable: true,
        };
        let result = f(&mut tx).await;
        if result.is_ok() {
            *self.data.borrow_mut() = tx.snapshot;
            self.revision.set(self.revision.get().wrapping_add(1));
        }
        result
    }

    fn revision(&self) -> u64 {
        self.revision.get()
    }
}

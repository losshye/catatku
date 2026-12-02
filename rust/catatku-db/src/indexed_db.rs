//! Browser IndexedDB `StorageBackend` built on `idb 0.6.5` (wasm32 only).
//!
//! Opens `'catatku-db'` at native IndexedDB version **50** to remain 100%
//! schema-compatible with Dexie `version(5)` (`version * 10`), preserving all
//! 9 object stores and the literal compound index `"[categoryId+month]"`.

#![forbid(unsafe_code)]

use crate::storage::{StorageBackend, StorageError, StorageTx, StoreName};
use async_trait::async_trait;
use idb::{
    Database, DatabaseEvent, Factory, IndexParams, KeyPath, ObjectStoreParams, Transaction,
    TransactionMode,
};
use serde::Serialize;
use serde_json::Value;
use std::cell::Cell;
use wasm_bindgen::JsValue;

/// Dexie `version(5)` writes native IndexedDB version `5 * 10 = 50`.
pub const CATATKU_NATIVE_IDB_VERSION: u32 = 50;

pub struct IndexedDbBackend {
    db: Database,
    revision: Cell<u64>,
}

fn idb_err(e: impl std::fmt::Display) -> StorageError {
    StorageError::Backend(e.to_string())
}

fn create_index_if_missing(
    store: &idb::ObjectStore,
    name: &str,
    key_path: KeyPath,
    unique: bool,
) -> Result<(), idb::Error> {
    if !store.index_names().iter().any(|n| n == name) {
        let mut params = IndexParams::new();
        params.unique(unique);
        store.create_index(name, key_path, Some(params))?;
    }
    Ok(())
}

fn ensure_store<'a>(
    db: &'a Database,
    name: &str,
) -> Result<idb::ObjectStore, idb::Error> {
    let mut params = ObjectStoreParams::new();
    params.key_path(Some(KeyPath::new_single("id")));
    db.create_object_store(name, params)
}

impl IndexedDbBackend {
    pub async fn open(db_name: &str) -> Result<Self, StorageError> {
        let factory = Factory::new().map_err(idb_err)?;
        let mut open_req = factory
            .open(db_name, Some(CATATKU_NATIVE_IDB_VERSION))
            .map_err(idb_err)?;

        open_req.on_upgrade_needed(|event| {
            let db = match event.database() {
                Ok(db) => db,
                Err(_) => return,
            };
            let existing = db.store_names();
            let has = |n: &str| existing.iter().any(|s| s == n);

            if !has("wallets") {
                if let Ok(s) = ensure_store(&db, "wallets") {
                    let _ = create_index_if_missing(&s, "type", KeyPath::new_single("type"), false);
                    let _ = create_index_if_missing(
                        &s,
                        "createdAt",
                        KeyPath::new_single("createdAt"),
                        false,
                    );
                }
            }
            if !has("categories") {
                if let Ok(s) = ensure_store(&db, "categories") {
                    let _ = create_index_if_missing(&s, "type", KeyPath::new_single("type"), false);
                    let _ = create_index_if_missing(
                        &s,
                        "isHidden",
                        KeyPath::new_single("isHidden"),
                        false,
                    );
                    let _ = create_index_if_missing(
                        &s,
                        "createdAt",
                        KeyPath::new_single("createdAt"),
                        false,
                    );
                }
            }
            if !has("transactions") {
                if let Ok(s) = ensure_store(&db, "transactions") {
                    for idx in ["type", "categoryId", "walletId", "toWalletId", "date", "createdAt"]
                    {
                        let _ = create_index_if_missing(&s, idx, KeyPath::new_single(idx), false);
                    }
                }
            }
            if !has("budgets") {
                if let Ok(s) = ensure_store(&db, "budgets") {
                    let _ = create_index_if_missing(
                        &s,
                        "[categoryId+month]",
                        KeyPath::new_array(["categoryId", "month"]),
                        true,
                    );
                    let _ =
                        create_index_if_missing(&s, "month", KeyPath::new_single("month"), false);
                    let _ = create_index_if_missing(
                        &s,
                        "categoryId",
                        KeyPath::new_single("categoryId"),
                        false,
                    );
                }
            }
            if !has("recurring") {
                if let Ok(s) = ensure_store(&db, "recurring") {
                    for idx in ["nextDate", "isActive", "createdAt"] {
                        let _ = create_index_if_missing(&s, idx, KeyPath::new_single(idx), false);
                    }
                }
            }
            if !has("savingsGoals") {
                if let Ok(s) = ensure_store(&db, "savingsGoals") {
                    for idx in ["targetDate", "createdAt"] {
                        let _ = create_index_if_missing(&s, idx, KeyPath::new_single(idx), false);
                    }
                }
            }
            if !has("security") {
                let _ = ensure_store(&db, "security");
            }
            if !has("bookmarks") {
                if let Ok(s) = ensure_store(&db, "bookmarks") {
                    let _ = create_index_if_missing(
                        &s,
                        "createdAt",
                        KeyPath::new_single("createdAt"),
                        false,
                    );
                }
            }
            if !has("debts") {
                if let Ok(s) = ensure_store(&db, "debts") {
                    for idx in ["direction", "createdAt"] {
                        let _ = create_index_if_missing(&s, idx, KeyPath::new_single(idx), false);
                    }
                }
            }
        });

        let db = open_req.await.map_err(idb_err)?;
        Ok(Self {
            db,
            revision: Cell::new(0),
        })
    }
}

fn to_js_json_compatible(value: &Value) -> Result<JsValue, StorageError> {
    let serializer = serde_wasm_bindgen::Serializer::json_compatible();
    value
        .serialize(&serializer)
        .map_err(|e| StorageError::Serialization(e.to_string()))
}

fn from_js_value(js: JsValue) -> Result<Value, StorageError> {
    serde_wasm_bindgen::from_value(js).map_err(|e| StorageError::Serialization(e.to_string()))
}

pub struct IdbTx {
    tx: Transaction,
}

#[async_trait(?Send)]
impl StorageTx for IdbTx {
    async fn get_raw(&self, store: StoreName, id: &str) -> Result<Option<Value>, StorageError> {
        let os = self.tx.object_store(store.as_str()).map_err(idb_err)?;
        let val = os
            .get(JsValue::from_str(id))
            .map_err(idb_err)?
            .await
            .map_err(idb_err)?;
        match val {
            None => Ok(None),
            Some(js) => Ok(Some(from_js_value(js)?)),
        }
    }

    async fn get_all_raw(&self, store: StoreName) -> Result<Vec<Value>, StorageError> {
        let os = self.tx.object_store(store.as_str()).map_err(idb_err)?;
        let items = os
            .get_all(None, None)
            .map_err(idb_err)?
            .await
            .map_err(idb_err)?;
        items.into_iter().map(from_js_value).collect()
    }

    async fn count_store(&self, store: StoreName) -> Result<usize, StorageError> {
        let os = self.tx.object_store(store.as_str()).map_err(idb_err)?;
        let count = os.count(None).map_err(idb_err)?.await.map_err(idb_err)?;
        Ok(count as usize)
    }

    async fn put_raw(
        &mut self,
        store: StoreName,
        _id: &str,
        value: Value,
    ) -> Result<(), StorageError> {
        let os = self.tx.object_store(store.as_str()).map_err(idb_err)?;
        let js_val = to_js_json_compatible(&value)?;
        os.put(&js_val, None)
            .map_err(idb_err)?
            .await
            .map_err(idb_err)?;
        Ok(())
    }

    async fn add_raw(
        &mut self,
        store: StoreName,
        _id: &str,
        value: Value,
    ) -> Result<(), StorageError> {
        let os = self.tx.object_store(store.as_str()).map_err(idb_err)?;
        let js_val = to_js_json_compatible(&value)?;
        os.add(&js_val, None)
            .map_err(idb_err)?
            .await
            .map_err(idb_err)?;
        Ok(())
    }

    async fn bulk_put_raw(
        &mut self,
        store: StoreName,
        items: Vec<(String, Value)>,
    ) -> Result<(), StorageError> {
        let os = self.tx.object_store(store.as_str()).map_err(idb_err)?;
        for (_id, value) in items {
            let js_val = to_js_json_compatible(&value)?;
            os.put(&js_val, None)
                .map_err(idb_err)?
                .await
                .map_err(idb_err)?;
        }
        Ok(())
    }

    async fn delete_raw(&mut self, store: StoreName, id: &str) -> Result<(), StorageError> {
        let os = self.tx.object_store(store.as_str()).map_err(idb_err)?;
        os.delete(JsValue::from_str(id))
            .map_err(idb_err)?
            .await
            .map_err(idb_err)?;
        Ok(())
    }

    async fn clear_store(&mut self, store: StoreName) -> Result<(), StorageError> {
        let os = self.tx.object_store(store.as_str()).map_err(idb_err)?;
        os.clear().map_err(idb_err)?.await.map_err(idb_err)?;
        Ok(())
    }
}

#[async_trait(?Send)]
impl StorageBackend for IndexedDbBackend {
    type Tx<'a> = IdbTx;

    async fn read_tx<F, R>(&self, stores: &[StoreName], f: F) -> Result<R, StorageError>
    where
        F: for<'a> AsyncFnOnce(&'a Self::Tx<'a>) -> Result<R, StorageError>,
    {
        let names: Vec<&str> = stores.iter().map(|s| s.as_str()).collect();
        let tx = self
            .db
            .transaction(&names, TransactionMode::ReadOnly)
            .map_err(idb_err)?;
        let wrapper = IdbTx { tx };
        let res = f(&wrapper).await;
        let _ = wrapper.tx.await;
        res
    }

    async fn write_tx<F, R>(&self, stores: &[StoreName], f: F) -> Result<R, StorageError>
    where
        F: for<'a> AsyncFnOnce(&'a mut Self::Tx<'a>) -> Result<R, StorageError>,
    {
        let names: Vec<&str> = stores.iter().map(|s| s.as_str()).collect();
        let tx = self
            .db
            .transaction(&names, TransactionMode::ReadWrite)
            .map_err(idb_err)?;
        let mut wrapper = IdbTx { tx };
        let res = f(&mut wrapper).await;
        match res {
            Ok(val) => {
                wrapper.tx.commit().map_err(idb_err)?.await.map_err(idb_err)?;
                self.revision.set(self.revision.get().wrapping_add(1));
                Ok(val)
            }
            Err(err) => {
                let _ = wrapper.tx.abort();
                Err(err)
            }
        }
    }

    fn revision(&self) -> u64 {
        self.revision.get()
    }
}

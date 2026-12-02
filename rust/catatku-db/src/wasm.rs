//! `wasm-bindgen` facade exposing `CatatkuWasmDb` (backed by `IndexedDbBackend`)
//! and Wave 2 dev dataset generator to the Vite/React frontend.

#![forbid(unsafe_code)]

use crate::dev_dataset::{DevDatasetMode, get_dev_dataset_snapshot};
use crate::indexed_db::IndexedDbBackend;
use crate::repos::{
    AddTransactionInput, CatatkuStore, CreateBookmarkInput, CreateCategoryInput,
    CreateWalletInput, UpdateWalletPatch, UpsertBudgetInput,
};
use catatku_domain::{
    BackupPayload, DebtInput, NewTransactionInput, RecurringInput, SavingsGoalInput,
    SharedWalletPack, Transaction,
};
use wasm_bindgen::prelude::*;

fn to_js_err(e: impl std::fmt::Display) -> JsValue {
    JsValue::from_str(&e.to_string())
}

#[wasm_bindgen]
pub struct CatatkuWasmDb {
    store: CatatkuStore<IndexedDbBackend>,
}

#[wasm_bindgen]
impl CatatkuWasmDb {
    #[wasm_bindgen(js_name = "open")]
    pub async fn open(db_name: &str) -> Result<CatatkuWasmDb, JsValue> {
        let backend = IndexedDbBackend::open(db_name).await.map_err(to_js_err)?;
        Ok(Self {
            store: CatatkuStore::new(backend),
        })
    }

    #[wasm_bindgen(js_name = "revision")]
    pub fn revision(&self) -> f64 {
        self.store.revision() as f64
    }

    #[wasm_bindgen(js_name = "setCycleStartDay")]
    pub fn set_cycle_start_day(&self, day: i32) {
        self.store.set_cycle_start_day(day);
    }

    #[wasm_bindgen(js_name = "seedInitialData")]
    pub async fn seed_initial_data(&self) -> Result<(), JsValue> {
        self.store.seed_initial_data().await.map_err(to_js_err)
    }

    #[wasm_bindgen(js_name = "loadLedgerSnapshotJson")]
    pub async fn load_ledger_snapshot_json(&self) -> Result<String, JsValue> {
        let snap = self.store.load_ledger_snapshot().await.map_err(to_js_err)?;
        serde_json::to_string(&snap).map_err(to_js_err)
    }

    #[wasm_bindgen(js_name = "createWalletJson")]
    pub async fn create_wallet_json(&self, input_json: &str) -> Result<String, JsValue> {
        let input: CreateWalletInput = serde_json::from_str(input_json).map_err(to_js_err)?;
        let out = self.store.create_wallet(input).await.map_err(to_js_err)?;
        serde_json::to_string(&out).map_err(to_js_err)
    }

    #[wasm_bindgen(js_name = "updateWalletJson")]
    pub async fn update_wallet_json(
        &self,
        id: &str,
        patch_json: &str,
    ) -> Result<String, JsValue> {
        let patch: UpdateWalletPatch = serde_json::from_str(patch_json).map_err(to_js_err)?;
        let out = self
            .store
            .update_wallet(id, patch)
            .await
            .map_err(to_js_err)?;
        serde_json::to_string(&out).map_err(to_js_err)
    }

    #[wasm_bindgen(js_name = "createCategoryJson")]
    pub async fn create_category_json(&self, input_json: &str) -> Result<String, JsValue> {
        let input: CreateCategoryInput = serde_json::from_str(input_json).map_err(to_js_err)?;
        let out = self.store.create_category(input).await.map_err(to_js_err)?;
        serde_json::to_string(&out).map_err(to_js_err)
    }

    #[wasm_bindgen(js_name = "renameCategoryJson")]
    pub async fn rename_category_json(&self, id: &str, new_name: &str) -> Result<String, JsValue> {
        let out = self
            .store
            .rename_category(id, new_name)
            .await
            .map_err(to_js_err)?;
        serde_json::to_string(&out).map_err(to_js_err)
    }

    #[wasm_bindgen(js_name = "setCategoryHiddenJson")]
    pub async fn set_category_hidden_json(
        &self,
        id: &str,
        is_hidden: bool,
    ) -> Result<String, JsValue> {
        let out = self
            .store
            .set_category_hidden(id, is_hidden)
            .await
            .map_err(to_js_err)?;
        serde_json::to_string(&out).map_err(to_js_err)
    }

    #[wasm_bindgen(js_name = "deleteCategoryIfUnused")]
    pub async fn delete_category_if_unused(&self, id: &str) -> Result<(), JsValue> {
        self.store
            .delete_category_if_unused(id)
            .await
            .map_err(to_js_err)
    }

    #[wasm_bindgen(js_name = "addTransactionJson")]
    pub async fn add_transaction_json(&self, input_json: &str) -> Result<String, JsValue> {
        let input: AddTransactionInput = serde_json::from_str(input_json).map_err(to_js_err)?;
        let out = self.store.add_transaction(input).await.map_err(to_js_err)?;
        serde_json::to_string(&out).map_err(to_js_err)
    }

    #[wasm_bindgen(js_name = "updateTransactionJson")]
    pub async fn update_transaction_json(
        &self,
        id: &str,
        patch_json: &str,
    ) -> Result<String, JsValue> {
        let patch: NewTransactionInput = serde_json::from_str(patch_json).map_err(to_js_err)?;
        let out = self
            .store
            .update_transaction(id, patch)
            .await
            .map_err(to_js_err)?;
        serde_json::to_string(&out).map_err(to_js_err)
    }

    #[wasm_bindgen(js_name = "deleteTransactionJson")]
    pub async fn delete_transaction_json(&self, id: &str) -> Result<String, JsValue> {
        let out = self.store.delete_transaction(id).await.map_err(to_js_err)?;
        serde_json::to_string(&out).map_err(to_js_err)
    }

    #[wasm_bindgen(js_name = "restoreTransactionJson")]
    pub async fn restore_transaction_json(&self, tx_json: &str) -> Result<String, JsValue> {
        let tx: Transaction = serde_json::from_str(tx_json).map_err(to_js_err)?;
        let out = self
            .store
            .restore_transaction(&tx)
            .await
            .map_err(to_js_err)?;
        serde_json::to_string(&out).map_err(to_js_err)
    }

    #[wasm_bindgen(js_name = "upsertBudgetJson")]
    pub async fn upsert_budget_json(&self, input_json: &str) -> Result<String, JsValue> {
        let input: UpsertBudgetInput = serde_json::from_str(input_json).map_err(to_js_err)?;
        let out = self.store.upsert_budget(input).await.map_err(to_js_err)?;
        serde_json::to_string(&out).map_err(to_js_err)
    }

    #[wasm_bindgen(js_name = "deleteBudget")]
    pub async fn delete_budget(&self, id: &str) -> Result<(), JsValue> {
        self.store.delete_budget(id).await.map_err(to_js_err)
    }

    #[wasm_bindgen(js_name = "copyBudgetsFromPreviousMonthJson")]
    pub async fn copy_budgets_from_previous_month_json(
        &self,
        target_month: &str,
    ) -> Result<String, JsValue> {
        let out = self
            .store
            .copy_budgets_from_previous_month(target_month)
            .await
            .map_err(to_js_err)?;
        serde_json::to_string(&out).map_err(to_js_err)
    }

    #[wasm_bindgen(js_name = "createRecurringRuleJson")]
    pub async fn create_recurring_rule_json(&self, input_json: &str) -> Result<String, JsValue> {
        let input: RecurringInput = serde_json::from_str(input_json).map_err(to_js_err)?;
        let out = self
            .store
            .create_recurring_rule(&input)
            .await
            .map_err(to_js_err)?;
        serde_json::to_string(&out).map_err(to_js_err)
    }

    #[wasm_bindgen(js_name = "deleteRecurringRule")]
    pub async fn delete_recurring_rule(&self, id: &str) -> Result<(), JsValue> {
        self.store.delete_recurring_rule(id).await.map_err(to_js_err)
    }

    #[wasm_bindgen(js_name = "recordDueRecurringRuleJson")]
    pub async fn record_due_recurring_rule_json(
        &self,
        rule_id: &str,
        record_date: &str,
    ) -> Result<String, JsValue> {
        let out = self
            .store
            .record_due_recurring_rule(rule_id, record_date)
            .await
            .map_err(to_js_err)?;
        serde_json::to_string(&out).map_err(to_js_err)
    }

    #[wasm_bindgen(js_name = "createSavingsGoalJson")]
    pub async fn create_savings_goal_json(&self, input_json: &str) -> Result<String, JsValue> {
        let input: SavingsGoalInput = serde_json::from_str(input_json).map_err(to_js_err)?;
        let out = self
            .store
            .create_savings_goal(&input)
            .await
            .map_err(to_js_err)?;
        serde_json::to_string(&out).map_err(to_js_err)
    }

    #[wasm_bindgen(js_name = "contributeSavingsGoalJson")]
    pub async fn contribute_savings_goal_json(
        &self,
        goal_id: &str,
        delta_amount: f64,
    ) -> Result<String, JsValue> {
        let out = self
            .store
            .contribute_savings_goal(goal_id, delta_amount as i64)
            .await
            .map_err(to_js_err)?;
        serde_json::to_string(&out).map_err(to_js_err)
    }

    #[wasm_bindgen(js_name = "deleteSavingsGoal")]
    pub async fn delete_savings_goal(&self, goal_id: &str) -> Result<(), JsValue> {
        self.store
            .delete_savings_goal(goal_id)
            .await
            .map_err(to_js_err)
    }

    #[wasm_bindgen(js_name = "createBookmarkJson")]
    pub async fn create_bookmark_json(&self, input_json: &str) -> Result<String, JsValue> {
        let input: CreateBookmarkInput = serde_json::from_str(input_json).map_err(to_js_err)?;
        let out = self.store.create_bookmark(input).await.map_err(to_js_err)?;
        serde_json::to_string(&out).map_err(to_js_err)
    }

    #[wasm_bindgen(js_name = "deleteBookmark")]
    pub async fn delete_bookmark(&self, id: &str) -> Result<(), JsValue> {
        self.store.delete_bookmark(id).await.map_err(to_js_err)
    }

    #[wasm_bindgen(js_name = "createDebtJson")]
    pub async fn create_debt_json(&self, input_json: &str) -> Result<String, JsValue> {
        let input: DebtInput = serde_json::from_str(input_json).map_err(to_js_err)?;
        let out = self.store.create_debt(&input).await.map_err(to_js_err)?;
        serde_json::to_string(&out).map_err(to_js_err)
    }

    #[wasm_bindgen(js_name = "recordDebtPaymentJson")]
    pub async fn record_debt_payment_json(
        &self,
        debt_id: &str,
        amount: f64,
    ) -> Result<String, JsValue> {
        let out = self
            .store
            .record_debt_payment(debt_id, amount as i64)
            .await
            .map_err(to_js_err)?;
        serde_json::to_string(&out).map_err(to_js_err)
    }

    #[wasm_bindgen(js_name = "deleteDebt")]
    pub async fn delete_debt(&self, debt_id: &str) -> Result<(), JsValue> {
        self.store.delete_debt(debt_id).await.map_err(to_js_err)
    }

    #[wasm_bindgen(js_name = "restoreBackupSnapshotJson")]
    pub async fn restore_backup_snapshot_json(&self, payload_json: &str) -> Result<(), JsValue> {
        let payload: BackupPayload = serde_json::from_str(payload_json).map_err(to_js_err)?;
        self.store
            .restore_backup_snapshot(&payload)
            .await
            .map_err(to_js_err)
    }

    #[wasm_bindgen(js_name = "mergeSharedWalletPackJson")]
    pub async fn merge_shared_wallet_pack_json(&self, pack_json: &str) -> Result<String, JsValue> {
        let pack: SharedWalletPack = serde_json::from_str(pack_json).map_err(to_js_err)?;
        let out = self
            .store
            .merge_shared_wallet_pack(&pack)
            .await
            .map_err(to_js_err)?;
        serde_json::to_string(&out).map_err(to_js_err)
    }
}

#[wasm_bindgen(js_name = "getDevDatasetSnapshotJson")]
pub fn wasm_get_dev_dataset_snapshot_json(mode: &str, now_ms: f64) -> Result<String, JsValue> {
    let parsed = DevDatasetMode::parse(mode).unwrap_or(DevDatasetMode::Worst);
    let snap = get_dev_dataset_snapshot(parsed, now_ms as i64);
    serde_json::to_string(&snap).map_err(to_js_err)
}

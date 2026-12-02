# Catatku Rust Migration Map

## Goal
Port all portable core units of `catatku` (`src/domain/`, `src/db/`, `src/dev/`) to Rust with exact behavioral equivalence, verified via `napi` (`rust-anything gate`) and targeting WASM (`wasm-bindgen`) for browser delivery while keeping the React UI in TypeScript.

## Decisions Index
See [DECISIONS.md](DECISIONS.md):
- **ADR-001**: Keep React UI in TypeScript; port `src/domain/`, `src/db/`, `src/dev/` to Rust.
- **ADR-002**: Verify with `napi`; install `rustup` + `wasm32-unknown-unknown` + `wasm-bindgen-cli` and target WASM for delivery.
- **ADR-003**: `--end-state bindings` for all ported units.
- **ADR-004**: Storage trait research for `dexie` (`rust/research/dexie.md`) before Wave 1.
- **ADR-005**: Exact equivalence, zero loosened gate flags, checkpoint after each wave.
- **ADR-006**: Pure-Rust `catatku-domain` (all 44 functions + WASM bundle) and `catatku-db` (`StorageBackend` trait + `idb 0.6.5` / `MemoryBackend`).

## Units

| Wave | Unit | Lines | State | Crate | Notes |
| ---: | --- | ---: | --- | --- | --- |
| 0 | `src/domain/` | 1,912 | **done** (2026-12-02) | `rust/domain-rs` + `rust/catatku-domain` | `domain-rs` passed `rust-anything gate` (`5442/5442` exact + `591/819` held-out). `catatku-domain` ports all 44 pure functions + builds WASM bundle (`rust/catatku-domain/pkg/`). |
| 1 | `src/db/` | 1,974 | **done** (2026-12-02) | `rust/catatku-db` | `StorageBackend` + closure-scoped `StorageTx`, `MemoryBackend`, `IndexedDbBackend` (`idb 0.6.5`, native IDB v50), all 10 repos + `ledger` read models + `CatatkuWasmDb` (`rust/catatku-db/pkg/`). |
| 2 | `src/dev/` | 288 | **done** (2026-12-02) | `rust/catatku-db` (`dev_dataset.rs`) | `get_dev_dataset_snapshot` (`empty`, `one`, `many`, `worst`) ported + exposed via `getDevDatasetSnapshotJson` in WASM. |

## Frontend WASM Integration
- [src/wasm/catatkuWasm.ts](../src/wasm/catatkuWasm.ts): Lazy WASM loader + `CatatkuWasmDb` + `LedgerSnapshot` hydrator + change subscription.
- [src/main.tsx](../src/main.tsx): Initializes WASM on browser boot (`initCatatkuWasm()`).
- [vite.config.ts](../vite.config.ts): Bundles and PWA-caches `*.wasm`.

## Out of Scope (Keep in TypeScript per ADR-001)
- `src/App.tsx`, `src/main.tsx`, `src/components/`, `src/hooks/`, `src/screens/` (React UI)
- Browser-boundary WebAuthn/WebCrypto/localStorage adapters (`biometric.ts`, `vaultCrypto.ts` `CryptoKey` ops, `vault.ts`, `security.repo.ts`, `settings.repo.ts`).

## Research & Port Map
- [research/dexie.md](research/dexie.md)
- [PORT_MAP.md](PORT_MAP.md)

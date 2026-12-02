# Handoff — All Core Waves (0, 1, 2) + WASM Delivery Complete

- **Wave 0 (`src/domain/`)**:
  - `rust/domain-rs`: `rust-anything gate` **PASSED** (`5442/5442` exact, `591/819` held-out fuzz, 0 loosened flags).
  - `rust/catatku-domain`: All 44 pure domain functions, `cargo test` (5/5), `clippy -D warnings` clean, WASM bundle at `rust/catatku-domain/pkg/`.
- **Wave 1 (`src/db/`) & Wave 2 (`src/dev/`)**:
  - `rust/catatku-db`: `StorageBackend` trait + `MemoryBackend` + `IndexedDbBackend` (`idb 0.6.5`, native IDB v50) + all 10 repos + `ledger` read models + `dev_dataset` (`empty`, `one`, `many`, `worst`) + `CatatkuWasmDb` (`wasm-bindgen`).
  - `cargo test` (4/4), `clippy -D warnings` clean, WASM bundle at `rust/catatku-db/pkg/`.
- **Frontend Wiring**:
  - `src/wasm/catatkuWasm.ts` + `src/main.tsx` + `vite.config.ts` (PWA caches `.wasm`).
- **Key Files**: [MAP.md](MAP.md), [DECISIONS.md](DECISIONS.md), [PORT_MAP.md](PORT_MAP.md), [research/dexie.md](research/dexie.md).

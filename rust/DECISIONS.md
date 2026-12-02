# Architectural Decisions

## ADR-001: Keep React UI in TypeScript; port core units to Rust
Status: accepted (2026-12-02)
Context: `catatku` is a React 19 + Vite + Tailwind + Dexie PWA (8,797 lines across 37 source files). `rust-anything analyze --whole-app` classifies the 5 UI units (`src/App.tsx`, `src/main.tsx`, `src/components/`, `src/hooks/`, `src/screens/` — 4,623 lines) as `keep` and the 3 core units (`src/domain/`, `src/db/`, `src/dev/` — 4,174 lines) as portable.
Decision: Keep the React UI in TypeScript behind the Rust bridge. Port all portable units in wave order: Wave 0 (`src/domain/`), Wave 1 (`src/db/`), Wave 2 (`src/dev/`). Re-evaluate a Rust UI replacement only after the core is in Rust.
Consequences: TypeScript/React remains the presentation layer; all ported Rust units expose stable JS/TS bindings.

## ADR-002: Verify with napi; deliver WASM via rustup + wasm-bindgen
Status: accepted (2026-12-02)
Context: The host currently has Arch Linux system `cargo` 1.100.0 + `node` v26.13.1 + `gcc`, without `rustup`, `wasm32-unknown-unknown`, or `wasm-bindgen-cli`. Because `catatku` is a browser PWA, production delivery requires WebAssembly (`wasm-bindgen`), while Node/Vitest verification runs fast and cleanly via `napi`.
Decision: Use `--kind napi` for Node/Vitest verification (`build`, `diff`, `bench`, `gate`), and install `rustup`, the `wasm32-unknown-unknown` target, and `wasm-bindgen-cli` now so WASM is the planned browser delivery target.
Consequences: Every unit crate is kept WASM-compatible (no OS-only dependencies in `src/port.rs`, pure-Rust crypto/date/regex crates) while verified against Node via `napi`.

## ADR-003: Permanent bindings end state
Status: accepted (2026-12-02)
Context: Because the React UI remains in TypeScript (ADR-001), TypeScript callers will continue importing the Rust units indefinitely.
Decision: Pass `--end-state bindings` to `rust-anything bridge` for every ported unit.
Consequences: The binding surface is public API and must preserve exact TypeScript signatures and semantics.

## ADR-004: Abstract storage behind a trait for src/db/
Status: accepted (2026-12-02)
Context: `src/db/` (1,974 lines) depends on `dexie` (IndexedDB, 228 async calls), which has no direct 1:1 crate in `rust-anything`'s table.
Decision: Research `dexie` alternatives into `rust/research/dexie.md` assuming a Rust storage trait (allowing IndexedDB via WASM in the browser and an in-memory or native store in tests/Node) in parallel while porting Wave 0 (`src/domain/`). Decide on the concrete backend crate(s) before starting Wave 1.
Consequences: Wave 0 (`src/domain/`) proceeds immediately without blocking on storage decisions; Wave 1 (`src/db/`) will be designed around a clean storage trait.

## ADR-005: Exact behavioral equivalence and wave checkpoints
Status: accepted (2026-12-02)
Context: Porting and bug-fixing simultaneously makes regressions indistinguishable from intended changes.
Decision: Require exact behavioral equivalence (`diff` N/N, `gate` passing with zero loosened flags: no `--accept-known-diffs`, no `--float-tolerance`, no `--accept-dropped`, no `--ignore-key-order`). Stop and report to the user after each wave (Wave 0: `src/domain/`, Wave 1: `src/db/`, Wave 2: `src/dev/`).
Consequences: Known bugs in the original are preserved verbatim until after `gate` passes; any unavoidable platform difference (e.g., lone UTF-16 surrogates) is reported explicitly to the user.

## ADR-006: Pure-Rust `catatku-domain` (44 functions + WASM) and `catatku-db` (`StorageBackend` trait + `idb` / `MemoryBackend`)
Status: accepted (2026-12-02)
Context: `rust/domain-rs` passed `rust-anything gate` (`5442/5442` exact) for 27 functions over `napi`, while 17 pure domain functions were auto-kept by `rust-anything bridge` due to `// YYYY-MM-DD` comments in `src/domain/types.ts`. Additionally, `napi` crates cannot target `wasm32-unknown-unknown`, and Wave 1 (`src/db/`) needs a WASM-compatible domain crate plus a trait-abstracted storage layer (see `rust/research/dexie.md`).
Decision:
1. Keep `rust/domain-rs` intact as the `rust-anything gate`-verified napi crate.
2. Create `rust/catatku-domain` (pure Rust, `#![forbid(unsafe_code)]`, optional `wasm-bindgen` feature) containing strongly-typed domain models and all 44 pure domain functions (the 27 gate-verified functions + the 17 remaining functions), compiled to `wasm32-unknown-unknown` + `wasm-bindgen` for browser delivery.
3. Create `rust/catatku-db` (Wave 1, `#![forbid(unsafe_code)]`) built on an `#[async_trait(?Send)] StorageBackend` + closure-scoped `StorageTx` trait, with `MemoryBackend` (native/WASM tests with snapshot rollback) and `IndexedDbBackend` (`idb 0.6.5` on `wasm32`, opening `'catatku-db'` at native version `50` to match Dexie `version(5) * 10` and preserving index `"[categoryId+month]"`).
Consequences: Both native `cargo test` and browser WASM (`wasm32-unknown-unknown`) share the exact same domain and repository logic with zero FFI overhead between `db` and `domain`.


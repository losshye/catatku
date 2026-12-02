# Rust migration plan: gbut (TypeScript/JavaScript)

1 package, 37 source files (8797 lines), 40 test files, 19 UI files, grouped into 8 units.

| Ready | Caution | Blocked | Keep in source language |
| ---: | ---: | ---: | ---: |
| 1 | 2 | 0 | 5 |

## Start here

Best first ports: safe to port (readiness) and worth porting (loops and string work, tests, size).

| # | Unit | Lines | Priority | Readiness | Tests | Bridge | Main risks |
| ---: | --- | ---: | ---: | ---: | ---: | --- | --- |
| 1 | `src/dev/` | 288 | 55 | 73 | 0 | wasm-bindgen | Date parsing (2); String offsets and slicing (1); Insertion-ordered maps and object keys (3) |
| 2 | `src/domain/` | 1912 | 22 | 0 | 24 | wasm-bindgen | String offsets and slicing (38); Regex features the `regex` crate lacks (28); Date parsing (13) |
| 3 | `src/db/` | 1974 | 21 | 0 | 22 | wasm-bindgen | String offsets and slicing (17); Regex features the `regex` crate lacks (1); Intl and locale-aware strings (1) |

### `src/dev/`

288 lines in 1 file, wave 2, priority 55, readiness 73, bridge **wasm-bindgen**.

- Imports `src/db/`, `src/domain/`: port them first, or port them together.
- Portable code: wasm-bindgen keeps it running in browsers and Node. It needs the wasm32-unknown-unknown target and wasm-bindgen; `bridge --kind napi` runs with what Node already has.
- Date parsing x2: `src/dev/worstCaseLedger.ts:159`
- String offsets and slicing x1: `src/dev/worstCaseLedger.ts:94`
- Insertion-ordered maps and object keys x3: `src/dev/worstCaseLedger.ts:49`, `src/dev/worstCaseLedger.ts:50`, `src/dev/worstCaseLedger.ts:51`
- URL and encoding APIs x2: `src/dev/worstCaseLedger.ts:20`, `src/dev/worstCaseLedger.ts:29`
- Clock and random numbers x13: `src/dev/worstCaseLedger.ts:119`, `src/dev/worstCaseLedger.ts:133`, `src/dev/worstCaseLedger.ts:145`

### `src/domain/`

1912 lines in 20 files, wave 0, priority 22, readiness 0, bridge **wasm-bindgen**.

- Leaf: imports no other unit.
- 24 test files import it directly.
- Portable code: wasm-bindgen keeps it running in browsers and Node. It needs the wasm32-unknown-unknown target and wasm-bindgen; `bridge --kind napi` runs with what Node already has.
- Status caution: listed under start here only because fewer than three units are ready. Read its risks before you pick it.
- String offsets and slicing x38: `src/domain/biometric.ts:11`, `src/domain/biometric.ts:16`, `src/domain/date.ts:3`
- Regex features the `regex` crate lacks x28: `src/domain/date.ts:9`, `src/domain/date.ts:16`, `src/domain/date.ts:29`
- Date parsing x13: `src/domain/date.ts:2`, `src/domain/date.ts:3`, `src/domain/date.ts:4`
- Intl and locale-aware strings x2: `src/domain/history.ts:57`, `src/domain/recurring.ts:61`
- Async and promises x27: `src/domain/biometric.ts:28`, `src/domain/biometric.ts:39`, `src/domain/biometric.ts:47`
- Insertion-ordered maps and object keys x14: `src/domain/export.ts:22`, `src/domain/export.ts:23`, `src/domain/export.ts:24`
- URL and encoding APIs x9: `src/domain/biometric.ts:7`, `src/domain/biometric.ts:12`, `src/domain/pin.ts:56`
- Exceptions x92: `src/domain/biometric.ts:37`, `src/domain/biometric.ts:50`, `src/domain/biometric.ts:75`
- Number semantics x6: `src/domain/pin.ts:22`, `src/domain/pin.ts:32`, `src/domain/pin.ts:41`
- JSON round-trips x6: `src/domain/export.ts:114`, `src/domain/export.ts:336`, `src/domain/sharedPack.ts:44`
- Clock and random numbers x6: `src/domain/date.ts:1`, `src/domain/export.ts:104`, `src/domain/export.ts:376`

### `src/db/`

1974 lines in 15 files, wave 1, priority 21, readiness 0, bridge **wasm-bindgen**.

- 1 npm dependency not in the crate table: check it by hand.
- Imports `src/domain/`: port it first, or port them together.
- 22 test files import it directly.
- Portable code: wasm-bindgen keeps it running in browsers and Node. It needs the wasm32-unknown-unknown target and wasm-bindgen; `bridge --kind napi` runs with what Node already has.
- Status caution: listed under start here only because fewer than three units are ready. Read its risks before you pick it.
- String offsets and slicing x17: `src/db/ledger.ts:106`, `src/db/security.repo.ts:48`, `src/db/security.repo.ts:55`
- Regex features the `regex` crate lacks x1: `src/db/budgets.repo.ts:17`
- Intl and locale-aware strings x1: `src/db/ledger.ts:42`
- Async and promises x228: `src/db/backup.repo.ts:5`, `src/db/backup.repo.ts:10`, `src/db/backup.repo.ts:23`
- Insertion-ordered maps and object keys x5: `src/db/ledger.ts:61`, `src/db/ledger.ts:62`, `src/db/sharedPack.repo.ts:31`
- URL and encoding APIs x4: `src/db/security.repo.ts:44`, `src/db/security.repo.ts:52`, `src/db/vault.ts:73`
- Callback-shaped APIs x2: `src/db/vault.ts:437`, `src/db/vault.ts:440`
- Class inheritance x1: `src/db/database.ts:28`
- Exceptions x49: `src/db/bookmarks.repo.ts:22`, `src/db/budgets.repo.ts:18`, `src/db/budgets.repo.ts:25`
- Clock and random numbers x30: `src/db/bookmarks.repo.ts:36`, `src/db/bookmarks.repo.ts:44`, `src/db/budgets.repo.ts:36`
- JSON round-trips x5: `src/db/security.repo.ts:115`, `src/db/security.repo.ts:226`, `src/db/security.repo.ts:251`
- Number semantics x3: `src/db/security.repo.ts:63`, `src/db/security.repo.ts:69`, `src/db/settings.repo.ts:11`

## Order by package

Packages come after the workspace packages they use. Inside a package, port by wave: a unit's imports are in earlier waves.

### 1. catatku (`.`, portable, 40 test files)

| Wave | Unit | Status | Lines | Readiness | Bridge | Main risks |
| ---: | --- | --- | ---: | ---: | --- | --- |
| 0 | `src/domain/` | caution | 1912 | 0 | wasm-bindgen | String offsets and slicing (38); Regex features the `regex` crate lacks (28) |
| 1 | `src/db/` | caution | 1974 | 0 | wasm-bindgen | String offsets and slicing (17); Regex features the `regex` crate lacks (1) |
| 2 | `src/dev/` | ready | 288 | 73 | wasm-bindgen | Date parsing (2); String offsets and slicing (1) |
| 2 | `src/components/` | keep | 2361 | 0 | keep | Regex features the `regex` crate lacks (11); String offsets and slicing (9) |
| 3 | `src/hooks/` | keep | 49 | 93 | keep | Insertion-ordered maps and object keys (3) |
| 4 | `src/screens/` | keep | 1980 | 19 | keep | Regex features the `regex` crate lacks (8); String offsets and slicing (5) |
| 5 | `src/App.tsx` | keep | 185 | 100 | keep | Async and promises (1) |
| 6 | `src/main.tsx` | keep | 48 | 98 | keep | Exceptions (1) |

## npm dependencies

| Package | Units | Rust | Fit | Note |
| --- | ---: | --- | --- | --- |
| `dexie` | 1 | ? | unknown |  |

## Risk guide

- **String offsets and slicing** (High): Rust slices strings at UTF-8 byte offsets that fall on character boundaries. Convert offsets from the source's indexing units as needed and test with non-ASCII text.
- **Regex features the `regex` crate lacks** (High): Lookaround, backreferences and the `y` flag are not in the `regex` crate. Use `fancy-regex` for those patterns, or rewrite them, and test them on non-ASCII text: `\w`, `\b` and case-insensitive matching differ between engines even where a pattern compiles. JS `/i` without `u` never matches a non-ASCII letter to an ASCII one, Rust `(?i)` does (`ſ` matches `s`, the Kelvin sign `K` matches `k`): write `(?i-u)` or compare with `eq_ignore_ascii_case`.
- **Dynamic typing** (Medium): Values whose shape is checked at runtime need an explicit Rust enum or `serde_json::Value`.
- **Insertion-ordered maps and object keys** (Medium): JS Map, Set and object keys keep insertion order. `HashMap` does not: use `indexmap` wherever order reaches output. With serde_json's `preserve_order`, `Map::remove` swaps the last key into the hole: use `shift_remove` for JS `delete`. Sort with `js::sort` when a comparator can return NaN: the order then depends on V8's algorithm.
- **Exceptions** (Low): Represent source exceptions with `Result`. Preserve the original exception type and message when errors cross the bridge.
- **Async and promises** (Medium): Promises become futures. Bridge with napi-rs `async fn` or `wasm-bindgen-futures`, or keep the async shell in JS and port the sync core.
- **Class inheritance** (Medium): Class hierarchies become traits plus composition; `instanceof` checks become enums.
- **Callback-shaped APIs** (Medium): Function-typed parameters and methods cross the bridge on every call. Keep boundaries coarse: pass data in, get data out.
- **Number semantics** (Low): JS numbers are f64; bitwise ops truncate to i32; parseInt is lenient. Pick Rust integer types deliberately. Printing differs: `${n}` gives `1e+21`, `1e-7` and `0` for -0 where Rust's `{}` does not, so use `js::number_to_string`. `Math.round` rounds halves up (-2.5 gives -2), Rust's `round` away from zero: use `js::math_round`. `toFixed` rounds exact halves up ((2.5).toFixed(0) is "3"), Rust's `{:.0}` to even.
- **JSON round-trips** (Low): JSON.stringify key order and number formatting must match `serde_json` output if the result is user-visible.
- **Clock and random numbers** (Low): Results that depend on the time or on random numbers differ on every run, so a plain recording cannot pin them down. Record with `record --pin-clock` (TS/JS with the napi bridge, Python): `Date.now()`, `new Date()` and `Math.random` (`time.time`, `datetime.now` and `random`) then return fixed values during record, diff and gate, and the port reads the same ones from `src/port/pinned.rs` (`now_ms()`, `random()`, a documented mulberry32). Or pass the time and the seed in as parameters.
- **Intl and locale-aware strings** (High): `Intl.Segmenter`, `Intl.Collator`, `normalize` and the `toLocale*` methods run on the engine's ICU data. ICU4X (`icu_segmenter`, `icu_collator`, `icu_normalizer`) covers them, but engines still differ at the edges: V8 splits a katakana compound such as "ドラゴンクエスト" with its CJK dictionary where ICU4X keeps it whole. Record CJK, Thai and accented inputs, and list a difference you accept in `known-diffs.jsonl`.
- **Date parsing** (High): `Date.parse` and `new Date(string)` accept implementation-defined formats: V8 takes `Wed, 25 Nov 2026 10:00:00 GMT`, `May 1, 21` and `Wed Sep 1 2021 08:43:51 (Coordinated Universal Time)`, rolls `2026-02-30` over to 2 March, and reads a date-time without a zone in local time. No crate parses the same set. Port the formats the data really holds, and test them with a generator of date strings, not only the recorded cases: dates inside other encodings rarely come out of `record` or `fuzz`.
- **URL and encoding APIs** (Medium): `new URL` and `URLSearchParams` follow the WHATWG URL standard: the `url` crate does too (`host` with a default port dropped, IDNA to Punycode, `query_pairs` for `searchParams`). `atob` validates its input before decoding, `TextDecoder` replaces bad UTF-8 and drops a leading BOM, `btoa` takes Latin-1: port each exactly, and record malformed inputs.

## Whole app

Shape: **library**.

| Entry point | Kind | Found from |
| --- | --- | --- |
| catatku: `.` | library | no main and no server: the package's public API |

### Every dependency

| Dependency | Declared | Used by | Rust | Fit | Note |
| --- | --- | --- | --- | --- | --- |
| `dexie` | yes | 1 | ? | unknown |  |
| `dexie-react-hooks` | yes | 1 | ? | unknown |  |
| `react-dom` | yes | 1 | ? | unknown |  |
| `react` | yes | 0 | ? | unknown |  |

### Pieces, in port order

- wave 0: `src/domain/` (1912 lines)
- wave 1: `src/db/` (1974 lines)
- wave 2: `src/dev/` (288 lines)

### Decisions for the user

**D1** (shape): The app is a library, entered through catatku (.). Port every entry point, in that shape?

> Yes: the Rust crate's public API becomes the library's front door

**D2** (keep src/App.tsx): src/App.tsx stays in the source language (UI code: keep in the original language). What replaces it in the Rust app, or does it stay outside?

> Keep it outside the Rust app, behind the front door, and decide its replacement once the rest is Rust

**D3** (keep src/components/): src/components/ stays in the source language (UI code: keep in the original language). What replaces it in the Rust app, or does it stay outside?

> Keep it outside the Rust app, behind the front door, and decide its replacement once the rest is Rust

**D4** (keep src/hooks/): src/hooks/ stays in the source language (UI code: keep in the original language). What replaces it in the Rust app, or does it stay outside?

> Keep it outside the Rust app, behind the front door, and decide its replacement once the rest is Rust

**D5** (keep src/main.tsx): src/main.tsx stays in the source language (UI code: keep in the original language). What replaces it in the Rust app, or does it stay outside?

> Keep it outside the Rust app, behind the front door, and decide its replacement once the rest is Rust

**D6** (keep src/screens/): src/screens/ stays in the source language (UI code: keep in the original language). What replaces it in the Rust app, or does it stay outside?

> Keep it outside the Rust app, behind the front door, and decide its replacement once the rest is Rust

**D7** (dependency dexie): Which crate replaces dexie (used by 1 unit)?

> Research it against primary sources into rust/research/dexie.md before porting what uses it

**D8** (dependency dexie-react-hooks): Which crate replaces dexie-react-hooks (used by 1 unit)?

> Research it against primary sources into rust/research/dexie-react-hooks.md before porting what uses it

**D9** (dependency react-dom): Which crate replaces react-dom (used by 1 unit)?

> Research it against primary sources into rust/research/react-dom.md before porting what uses it

**D10** (dependency react): Which crate replaces react (declared, no unit imports it)?

> Research it against primary sources into rust/research/react.md before porting what uses it


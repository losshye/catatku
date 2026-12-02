//! JS bindings for `src/domain/`: generated from the signatures in `port.rs` by rust-anything.
//! Regenerate with `rust-anything refresh` after changing them.

use napi_derive::napi;

pub mod js;
pub mod port;
pub mod wire;

#[allow(unused_imports)]
use serde_json::Value;
pub mod utf16;

fn panic_message(payload: &(dyn std::any::Any + Send)) -> String {
    payload
        .downcast_ref::<&str>()
        .map(|s| (*s).to_string())
        .or_else(|| payload.downcast_ref::<String>().cloned())
        .unwrap_or_else(|| "unknown panic".into())
}

#[allow(dead_code)]
fn run<T>(f: impl FnOnce() -> Result<T, String>) -> napi::Result<T> {
    match std::panic::catch_unwind(std::panic::AssertUnwindSafe(f)) {
        Ok(result) => result.map_err(napi::Error::from_reason),
        Err(payload) => Err(napi::Error::from_reason(format!(
            "Rust panic: {}",
            panic_message(&*payload)
        ))),
    }
}

#[allow(dead_code)]
async fn run_async<T>(f: impl std::future::Future<Output = Result<T, String>>) -> napi::Result<T> {
    use futures::FutureExt as _;
    match std::panic::AssertUnwindSafe(f).catch_unwind().await {
        Ok(result) => result.map_err(napi::Error::from_reason),
        Err(payload) => Err(napi::Error::from_reason(format!(
            "Rust panic: {}",
            panic_message(&*payload)
        ))),
    }
}

/// `filterCategoriesForTransaction`.
#[napi(js_name = "filterCategoriesForTransaction")]
pub fn filter_categories_for_transaction(
    categories: String,
    tx_type: String,
    opts: String,
) -> napi::Result<String> {
    run(move || {
        let categories = crate::js::from_json(&categories)?;
        let opts = crate::js::from_json(&opts)?;
        let out = port::filter_categories_for_transaction(categories, tx_type, opts)?;
        crate::js::to_json(&out)
    })
}

/// `filterExpenseCategories`.
#[napi(js_name = "filterExpenseCategories")]
pub fn filter_expense_categories(categories: String, opts: String) -> napi::Result<String> {
    run(move || {
        let categories = crate::js::from_json(&categories)?;
        let opts = crate::js::from_json(&opts)?;
        let out = port::filter_expense_categories(categories, opts)?;
        crate::js::to_json(&out)
    })
}

/// `toLocalDateString`.
#[napi(js_name = "toLocalDateString")]
pub fn to_local_date_string(date: String) -> napi::Result<String> {
    run(move || {
        let date = crate::js::from_json(&date)?;
        let out = port::to_local_date_string(date)?;
        Ok(out)
    })
}

/// `toMonthKey`.
#[napi(js_name = "toMonthKey")]
pub fn to_month_key(date_str: String) -> napi::Result<String> {
    run(move || {
        let out = port::to_month_key(date_str)?;
        Ok(out)
    })
}

/// `getPreviousMonthKey`.
#[napi(js_name = "getPreviousMonthKey")]
pub fn get_previous_month_key(month: String) -> napi::Result<String> {
    run(move || {
        let out = port::get_previous_month_key(month)?;
        Ok(out)
    })
}

/// `getNextMonthKey`.
#[napi(js_name = "getNextMonthKey")]
pub fn get_next_month_key(month: String) -> napi::Result<String> {
    run(move || {
        let out = port::get_next_month_key(month)?;
        Ok(out)
    })
}

/// `formatMonthLabel`.
#[napi(js_name = "formatMonthLabel")]
pub fn format_month_label(month: String) -> napi::Result<String> {
    run(move || {
        let out = port::format_month_label(month)?;
        Ok(out)
    })
}

/// `clampCycleStartDay`.
#[napi(js_name = "clampCycleStartDay")]
pub fn clamp_cycle_start_day(day: f64) -> napi::Result<f64> {
    run(move || {
        let out = port::clamp_cycle_start_day(day)?;
        Ok(out)
    })
}

/// `getCycleMonthKey`.
#[napi(js_name = "getCycleMonthKey")]
pub fn get_cycle_month_key(date_str: String, start_day: Option<f64>) -> napi::Result<String> {
    run(move || {
        let out = port::get_cycle_month_key(date_str, start_day)?;
        Ok(out)
    })
}

/// `formatCycleLabel`.
#[napi(js_name = "formatCycleLabel")]
pub fn format_cycle_label(cycle_month: String, start_day: Option<f64>) -> napi::Result<String> {
    run(move || {
        let out = port::format_cycle_label(cycle_month, start_day)?;
        Ok(out)
    })
}

/// `formatDayLabel`.
#[napi(js_name = "formatDayLabel")]
pub fn format_day_label(date_str: String, today: Option<String>) -> napi::Result<String> {
    run(move || {
        let out = port::format_day_label(date_str, today)?;
        Ok(out)
    })
}

/// `assertValidRupiah`.
#[napi(js_name = "assertValidRupiah")]
pub fn assert_valid_rupiah(amount: f64, opts: String) -> napi::Result<f64> {
    run(move || {
        let opts = crate::js::from_json(&opts)?;
        let out = port::assert_valid_rupiah(amount, opts)?;
        Ok(out)
    })
}

/// `formatRupiah`.
#[napi(js_name = "formatRupiah")]
pub fn format_rupiah(amount: f64, opts: String) -> napi::Result<String> {
    run(move || {
        let opts = crate::js::from_json(&opts)?;
        let out = port::format_rupiah(amount, opts)?;
        Ok(out)
    })
}

/// `parseRupiahDigits`.
#[napi(js_name = "parseRupiahDigits")]
pub fn parse_rupiah_digits(raw: String) -> napi::Result<f64> {
    run(move || {
        let out = port::parse_rupiah_digits(raw)?;
        Ok(out)
    })
}

/// `validateDebtInput`.
#[napi(js_name = "validateDebtInput")]
pub fn validate_debt_input(input: String) -> napi::Result<String> {
    run(move || {
        let input = crate::js::from_json(&input)?;
        let out = port::validate_debt_input(input)?;
        crate::js::to_json(&out)
    })
}

/// `computeDebtSummary`.
#[napi(js_name = "computeDebtSummary")]
pub fn compute_debt_summary(debts: String) -> napi::Result<String> {
    run(move || {
        let debts = crate::js::from_json(&debts)?;
        let out = port::compute_debt_summary(debts)?;
        crate::js::to_json(&out)
    })
}

/// `sanitizeCsvCell`.
#[napi(js_name = "sanitizeCsvCell")]
pub fn sanitize_csv_cell(value: String) -> napi::Result<String> {
    run(move || {
        let value = crate::js::from_json(&value)?;
        let out = port::sanitize_csv_cell(value)?;
        Ok(out)
    })
}

/// `assertValidPin`.
#[napi(js_name = "assertValidPin")]
pub fn assert_valid_pin(pin: String) -> napi::Result<String> {
    run(move || {
        let out = port::assert_valid_pin(pin)?;
        Ok(out)
    })
}

/// `verifyPin`.
#[napi(js_name = "verifyPin")]
pub async fn verify_pin(pin: String, record: String) -> napi::Result<bool> {
    run_async(async move {
        let record = crate::js::from_json(&record)?;
        let out = port::verify_pin(pin, record).await?;
        Ok(out)
    })
    .await
}

/// `parseReceiptText`.
#[napi(js_name = "parseReceiptText")]
pub fn parse_receipt_text(raw_text: String) -> napi::Result<String> {
    run(move || {
        let out = port::parse_receipt_text(raw_text)?;
        crate::js::to_json(&out)
    })
}

/// `normalizeRecoveryPhrase`.
#[napi(js_name = "normalizeRecoveryPhrase")]
pub fn normalize_recovery_phrase(raw: String) -> napi::Result<String> {
    run(move || {
        let out = port::normalize_recovery_phrase(raw)?;
        Ok(out)
    })
}

/// `validateRecoveryPhrase`.
#[napi(js_name = "validateRecoveryPhrase")]
pub fn validate_recovery_phrase(raw: String) -> napi::Result<bool> {
    run(move || {
        let out = port::validate_recovery_phrase(raw)?;
        Ok(out)
    })
}

/// `advanceNextDate`.
#[napi(js_name = "advanceNextDate")]
pub fn advance_next_date(date_str: String, frequency: String) -> napi::Result<String> {
    run(move || {
        let out = port::advance_next_date(date_str, frequency)?;
        Ok(out)
    })
}

/// `validateRecurringInput`.
#[napi(js_name = "validateRecurringInput")]
pub fn validate_recurring_input(input: String) -> napi::Result<String> {
    run(move || {
        let input = crate::js::from_json(&input)?;
        let out = port::validate_recurring_input(input)?;
        crate::js::to_json(&out)
    })
}

/// `validateSavingsGoalInput`.
#[napi(js_name = "validateSavingsGoalInput")]
pub fn validate_savings_goal_input(input: String) -> napi::Result<String> {
    run(move || {
        let input = crate::js::from_json(&input)?;
        let out = port::validate_savings_goal_input(input)?;
        crate::js::to_json(&out)
    })
}

/// `validateTransactionInput`.
#[napi(js_name = "validateTransactionInput")]
pub fn validate_transaction_input(input: String) -> napi::Result<String> {
    run(move || {
        let input = crate::js::from_json(&input)?;
        let out = port::validate_transaction_input(input)?;
        crate::js::to_json(&out)
    })
}

/// `bytesToBase64Url`.
#[napi(js_name = "bytesToBase64Url")]
pub fn bytes_to_base64_url(bytes: String) -> napi::Result<String> {
    run(move || {
        let bytes = crate::js::from_json(&bytes)?;
        let out = port::bytes_to_base64_url(bytes)?;
        Ok(out)
    })
}

// ---- the binary wire ------------------------------------------------------------------------

type WireBuffers = (
    napi::bindgen_prelude::Uint8Array,
    napi::bindgen_prelude::Uint8Array,
    napi::bindgen_prelude::Uint32Array,
);

thread_local! {
    static WIRE: std::cell::RefCell<Option<WireBuffers>> = const { std::cell::RefCell::new(None) };
    static PENDING: std::cell::RefCell<Vec<u8>> = const { std::cell::RefCell::new(Vec::new()) };
    static SCRATCH: std::cell::RefCell<Vec<u8>> = const { std::cell::RefCell::new(Vec::new()) };
}

/// Registers the argument, result and argument-length buffers `index.cjs` uses.
#[napi(js_name = "rustAnythingWireInit")]
pub fn rust_anything_wire_init(
    input: napi::bindgen_prelude::Uint8Array,
    output: napi::bindgen_prelude::Uint8Array,
    len: napi::bindgen_prelude::Uint32Array,
) {
    WIRE.with(|w| *w.borrow_mut() = Some((input, output, len)));
}

/// Copies a result that did not fit into the (now larger) result buffer.
#[napi(js_name = "rustAnythingWireFlush")]
pub fn rust_anything_wire_flush() -> f64 {
    let bytes = PENDING.with(|p| std::mem::take(&mut *p.borrow_mut()));
    WIRE.with(|w| {
        let mut w = w.borrow_mut();
        let Some((_, output, _)) = w.as_mut() else {
            return -1.0;
        };
        // SAFETY: the call is synchronous; JS does not touch `output` until it returns.
        let out = unsafe { output.as_mut() };
        let n = bytes.len().min(out.len());
        out[..n].copy_from_slice(&bytes[..n]);
        n as f64
    })
}

/// Reads the argument bytes (`wLen[0]` of them), runs `f`, and writes its result; a negative
/// return is the size of a result that did not fit, kept for `rustAnythingWireFlush`.
fn wire_io(
    f: impl FnOnce(&mut wire::Reader, &mut wire::Writer) -> Result<(), String>,
) -> napi::Result<f64> {
    WIRE.with(|cell| {
        let mut guard = cell.borrow_mut();
        let Some((input, output, len)) = guard.as_mut() else {
            return Err(napi::Error::from_reason(
                "rust-anything: the wire buffers are not registered",
            ));
        };
        let len = (len.first().copied().unwrap_or(0) as usize).min(input.len());
        let mut w = wire::Writer(SCRATCH.with(|s| std::mem::take(&mut *s.borrow_mut())));
        w.0.clear();
        let result = run(|| f(&mut wire::Reader::new(&input[..len]), &mut w));
        let keep = |w: wire::Writer| SCRATCH.with(|s| *s.borrow_mut() = w.0);
        match result {
            // A result of another shape than the TS type: JS runs the call through JSON.
            Err(e) if e.reason.starts_with(wire::MISMATCH) => {
                keep(w);
                return Ok(f64::NAN);
            }
            Err(e) => {
                keep(w);
                let mut m = wire::Writer::default();
                m.string16(&e.reason);
                // SAFETY: the call is synchronous; JS does not touch `output` until it returns.
                let out = unsafe { output.as_mut() };
                if m.0.len() > out.len() {
                    return Err(e);
                }
                out[..m.0.len()].copy_from_slice(&m.0);
                return Ok(f64::INFINITY);
            }
            Ok(()) => {}
        }
        // SAFETY: the call is synchronous; JS does not touch `output` until it returns.
        let out = unsafe { output.as_mut() };
        let n = w.0.len();
        if n > out.len() {
            PENDING.with(|p| *p.borrow_mut() = w.0);
            return Ok(-(n as f64));
        }
        out[..n].copy_from_slice(&w.0);
        keep(w);
        Ok(n as f64)
    })
}

static S_FILTER_CATEGORIES_FOR_TRANSACTION_0: wire::Schema =
    wire::Schema::List(&wire::Schema::Obj(&[
        ("id", wire::Schema::Str16),
        ("name", wire::Schema::Str16),
        ("icon", wire::Schema::Str16),
        ("type", wire::Schema::Str16),
        ("isDefault", wire::Schema::Bool),
        ("isHidden", wire::Schema::Bool),
        ("createdAt", wire::Schema::Num),
    ]));
static S_FILTER_CATEGORIES_FOR_TRANSACTION_2: wire::Schema = wire::Schema::Dyn;
static S_FILTER_CATEGORIES_FOR_TRANSACTION_OUT: wire::Schema =
    wire::Schema::List(&wire::Schema::Obj(&[
        ("id", wire::Schema::Str16),
        ("name", wire::Schema::Str16),
        ("icon", wire::Schema::Str16),
        ("type", wire::Schema::Str16),
        ("isDefault", wire::Schema::Bool),
        ("isHidden", wire::Schema::Bool),
        ("createdAt", wire::Schema::Num),
    ]));

/// `filterCategoriesForTransaction` over the binary wire.
#[napi(js_name = "filterCategoriesForTransactionWire")]
pub fn filter_categories_for_transaction_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let categories: Vec<serde_json::Value> =
            r.list(|r| wire::read_value(r, S_FILTER_CATEGORIES_FOR_TRANSACTION_0.inner()))?;
        let tx_type: String = r.string16()?;
        let opts: serde_json::Value = wire::read_value(r, &S_FILTER_CATEGORIES_FOR_TRANSACTION_2)?;
        let out = &port::filter_categories_for_transaction(categories, tx_type, opts)?;
        w.tag(1);
        w.count(out.len());
        for x0 in out.iter() {
            wire::write_value(w, x0, S_FILTER_CATEGORIES_FOR_TRANSACTION_OUT.inner())?;
        }
        Ok(())
    })
}

static S_FILTER_EXPENSE_CATEGORIES_0: wire::Schema = wire::Schema::List(&wire::Schema::Obj(&[
    ("id", wire::Schema::Str16),
    ("name", wire::Schema::Str16),
    ("icon", wire::Schema::Str16),
    ("type", wire::Schema::Str16),
    ("isDefault", wire::Schema::Bool),
    ("isHidden", wire::Schema::Bool),
    ("createdAt", wire::Schema::Num),
]));
static S_FILTER_EXPENSE_CATEGORIES_1: wire::Schema = wire::Schema::Dyn;
static S_FILTER_EXPENSE_CATEGORIES_OUT: wire::Schema = wire::Schema::List(&wire::Schema::Obj(&[
    ("id", wire::Schema::Str16),
    ("name", wire::Schema::Str16),
    ("icon", wire::Schema::Str16),
    ("type", wire::Schema::Str16),
    ("isDefault", wire::Schema::Bool),
    ("isHidden", wire::Schema::Bool),
    ("createdAt", wire::Schema::Num),
]));

/// `filterExpenseCategories` over the binary wire.
#[napi(js_name = "filterExpenseCategoriesWire")]
pub fn filter_expense_categories_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let categories: Vec<serde_json::Value> =
            r.list(|r| wire::read_value(r, S_FILTER_EXPENSE_CATEGORIES_0.inner()))?;
        let opts: serde_json::Value = wire::read_value(r, &S_FILTER_EXPENSE_CATEGORIES_1)?;
        let out = &port::filter_expense_categories(categories, opts)?;
        w.tag(1);
        w.count(out.len());
        for x0 in out.iter() {
            wire::write_value(w, x0, S_FILTER_EXPENSE_CATEGORIES_OUT.inner())?;
        }
        Ok(())
    })
}

static S_TO_LOCAL_DATE_STRING_0: wire::Schema = wire::Schema::Dyn;

/// `toLocalDateString` over the binary wire.
#[napi(js_name = "toLocalDateStringWire")]
pub fn to_local_date_string_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let date: serde_json::Value = wire::read_value(r, &S_TO_LOCAL_DATE_STRING_0)?;
        let out = &port::to_local_date_string(date)?;
        w.string16(out);
        Ok(())
    })
}

/// `toMonthKey` over the binary wire.
#[napi(js_name = "toMonthKeyWire")]
pub fn to_month_key_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let date_str: String = r.string16()?;
        let out = &port::to_month_key(date_str)?;
        w.string16(out);
        Ok(())
    })
}

/// `getPreviousMonthKey` over the binary wire.
#[napi(js_name = "getPreviousMonthKeyWire")]
pub fn get_previous_month_key_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let month: String = r.string16()?;
        let out = &port::get_previous_month_key(month)?;
        w.string16(out);
        Ok(())
    })
}

/// `getNextMonthKey` over the binary wire.
#[napi(js_name = "getNextMonthKeyWire")]
pub fn get_next_month_key_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let month: String = r.string16()?;
        let out = &port::get_next_month_key(month)?;
        w.string16(out);
        Ok(())
    })
}

/// `formatMonthLabel` over the binary wire.
#[napi(js_name = "formatMonthLabelWire")]
pub fn format_month_label_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let month: String = r.string16()?;
        let out = &port::format_month_label(month)?;
        w.string16(out);
        Ok(())
    })
}

/// `clampCycleStartDay` over the binary wire.
#[napi(js_name = "clampCycleStartDayWire")]
pub fn clamp_cycle_start_day_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let day: f64 = r.f64()?;
        let out = &port::clamp_cycle_start_day(day)?;
        w.f64(*out);
        Ok(())
    })
}

/// `getCycleMonthKey` over the binary wire.
#[napi(js_name = "getCycleMonthKeyWire")]
pub fn get_cycle_month_key_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let date_str: String = r.string16()?;
        let start_day: Option<f64> = r.opt_js(|r| r.f64())?;
        let out = &port::get_cycle_month_key(date_str, start_day)?;
        w.string16(out);
        Ok(())
    })
}

/// `formatCycleLabel` over the binary wire.
#[napi(js_name = "formatCycleLabelWire")]
pub fn format_cycle_label_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let cycle_month: String = r.string16()?;
        let start_day: Option<f64> = r.opt_js(|r| r.f64())?;
        let out = &port::format_cycle_label(cycle_month, start_day)?;
        w.string16(out);
        Ok(())
    })
}

/// `formatDayLabel` over the binary wire.
#[napi(js_name = "formatDayLabelWire")]
pub fn format_day_label_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let date_str: String = r.string16()?;
        let today: Option<String> = r.opt_js(|r| r.string16())?;
        let out = &port::format_day_label(date_str, today)?;
        w.string16(out);
        Ok(())
    })
}

static S_ASSERT_VALID_RUPIAH_1: wire::Schema = wire::Schema::Dyn;

/// `assertValidRupiah` over the binary wire.
#[napi(js_name = "assertValidRupiahWire")]
pub fn assert_valid_rupiah_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let amount: f64 = r.f64()?;
        let opts: serde_json::Value = wire::read_value(r, &S_ASSERT_VALID_RUPIAH_1)?;
        let out = &port::assert_valid_rupiah(amount, opts)?;
        w.f64(*out);
        Ok(())
    })
}

static S_FORMAT_RUPIAH_1: wire::Schema = wire::Schema::Dyn;

/// `formatRupiah` over the binary wire.
#[napi(js_name = "formatRupiahWire")]
pub fn format_rupiah_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let amount: f64 = r.f64()?;
        let opts: serde_json::Value = wire::read_value(r, &S_FORMAT_RUPIAH_1)?;
        let out = &port::format_rupiah(amount, opts)?;
        w.string16(out);
        Ok(())
    })
}

/// `parseRupiahDigits` over the binary wire.
#[napi(js_name = "parseRupiahDigitsWire")]
pub fn parse_rupiah_digits_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let raw: String = r.string16()?;
        let out = &port::parse_rupiah_digits(raw)?;
        w.f64(*out);
        Ok(())
    })
}

static S_VALIDATE_DEBT_INPUT_0: wire::Schema = wire::Schema::Dyn;
static S_VALIDATE_DEBT_INPUT_OUT: wire::Schema = wire::Schema::Obj(&[
    ("personName", wire::Schema::Str16),
    ("direction", wire::Schema::Str16),
    ("totalAmount", wire::Schema::Num),
    ("dueDate", wire::Schema::OptJs(&wire::Schema::Str16)),
    ("note", wire::Schema::Str16),
]);

/// `validateDebtInput` over the binary wire.
#[napi(js_name = "validateDebtInputWire")]
pub fn validate_debt_input_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let input: serde_json::Value = wire::read_value(r, &S_VALIDATE_DEBT_INPUT_0)?;
        let out = &port::validate_debt_input(input)?;
        wire::write_value(w, out, &S_VALIDATE_DEBT_INPUT_OUT)?;
        Ok(())
    })
}

static S_COMPUTE_DEBT_SUMMARY_0: wire::Schema = wire::Schema::Dyn;
static S_COMPUTE_DEBT_SUMMARY_OUT: wire::Schema = wire::Schema::Obj(&[
    ("totalLentRemaining", wire::Schema::Num),
    ("totalBorrowedRemaining", wire::Schema::Num),
    ("activeCount", wire::Schema::Num),
]);

/// `computeDebtSummary` over the binary wire.
#[napi(js_name = "computeDebtSummaryWire")]
pub fn compute_debt_summary_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let debts: serde_json::Value = wire::read_value(r, &S_COMPUTE_DEBT_SUMMARY_0)?;
        let out = &port::compute_debt_summary(debts)?;
        wire::write_value(w, out, &S_COMPUTE_DEBT_SUMMARY_OUT)?;
        Ok(())
    })
}

static S_SANITIZE_CSV_CELL_0: wire::Schema = wire::Schema::Dyn;

/// `sanitizeCsvCell` over the binary wire.
#[napi(js_name = "sanitizeCsvCellWire")]
pub fn sanitize_csv_cell_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let value: serde_json::Value = wire::read_value(r, &S_SANITIZE_CSV_CELL_0)?;
        let out = &port::sanitize_csv_cell(value)?;
        w.string16(out);
        Ok(())
    })
}

/// `assertValidPin` over the binary wire.
#[napi(js_name = "assertValidPinWire")]
pub fn assert_valid_pin_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let pin: String = r.string16()?;
        let out = &port::assert_valid_pin(pin)?;
        w.string16(out);
        Ok(())
    })
}

static S_PARSE_RECEIPT_TEXT_OUT: wire::Schema = wire::Schema::Obj(&[
    ("amount", wire::Schema::OptJs(&wire::Schema::Num)),
    ("date", wire::Schema::OptJs(&wire::Schema::Str16)),
    ("merchant", wire::Schema::Str16),
]);

/// `parseReceiptText` over the binary wire.
#[napi(js_name = "parseReceiptTextWire")]
pub fn parse_receipt_text_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let raw_text: String = r.string16()?;
        let out = &port::parse_receipt_text(raw_text)?;
        wire::write_value(w, out, &S_PARSE_RECEIPT_TEXT_OUT)?;
        Ok(())
    })
}

/// `normalizeRecoveryPhrase` over the binary wire.
#[napi(js_name = "normalizeRecoveryPhraseWire")]
pub fn normalize_recovery_phrase_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let raw: String = r.string16()?;
        let out = &port::normalize_recovery_phrase(raw)?;
        w.string16(out);
        Ok(())
    })
}

/// `validateRecoveryPhrase` over the binary wire.
#[napi(js_name = "validateRecoveryPhraseWire")]
pub fn validate_recovery_phrase_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let raw: String = r.string16()?;
        let out = &port::validate_recovery_phrase(raw)?;
        w.bool(*out);
        Ok(())
    })
}

/// `advanceNextDate` over the binary wire.
#[napi(js_name = "advanceNextDateWire")]
pub fn advance_next_date_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let date_str: String = r.string16()?;
        let frequency: String = r.string16()?;
        let out = &port::advance_next_date(date_str, frequency)?;
        w.string16(out);
        Ok(())
    })
}

static S_VALIDATE_RECURRING_INPUT_0: wire::Schema = wire::Schema::Dyn;
static S_VALIDATE_RECURRING_INPUT_OUT: wire::Schema = wire::Schema::Obj(&[
    ("title", wire::Schema::Str16),
    ("type", wire::Schema::Str16),
    ("amount", wire::Schema::Num),
    ("categoryId", wire::Schema::Str16),
    ("walletId", wire::Schema::Str16),
    ("frequency", wire::Schema::Str16),
    ("nextDate", wire::Schema::Str16),
    ("note", wire::Schema::OptJs(&wire::Schema::Str16)),
]);

/// `validateRecurringInput` over the binary wire.
#[napi(js_name = "validateRecurringInputWire")]
pub fn validate_recurring_input_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let input: serde_json::Value = wire::read_value(r, &S_VALIDATE_RECURRING_INPUT_0)?;
        let out = &port::validate_recurring_input(input)?;
        wire::write_value(w, out, &S_VALIDATE_RECURRING_INPUT_OUT)?;
        Ok(())
    })
}

static S_VALIDATE_SAVINGS_GOAL_INPUT_0: wire::Schema = wire::Schema::Dyn;
static S_VALIDATE_SAVINGS_GOAL_INPUT_OUT: wire::Schema = wire::Schema::Dyn;

/// `validateSavingsGoalInput` over the binary wire.
#[napi(js_name = "validateSavingsGoalInputWire")]
pub fn validate_savings_goal_input_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let input: serde_json::Value = wire::read_value(r, &S_VALIDATE_SAVINGS_GOAL_INPUT_0)?;
        let out = &port::validate_savings_goal_input(input)?;
        wire::write_value(w, out, &S_VALIDATE_SAVINGS_GOAL_INPUT_OUT)?;
        Ok(())
    })
}

static S_VALIDATE_TRANSACTION_INPUT_0: wire::Schema = wire::Schema::Dyn;
static S_VALIDATE_TRANSACTION_INPUT_OUT: wire::Schema = wire::Schema::Obj(&[
    ("type", wire::Schema::Str16),
    ("amount", wire::Schema::Num),
    ("categoryId", wire::Schema::OptJs(&wire::Schema::Str16)),
    ("walletId", wire::Schema::Str16),
    ("toWalletId", wire::Schema::OptJs(&wire::Schema::Str16)),
    ("date", wire::Schema::Str16),
    ("note", wire::Schema::Str16),
    (
        "splits",
        wire::Schema::OptJs(&wire::Schema::List(&wire::Schema::Obj(&[
            ("categoryId", wire::Schema::Str16),
            ("amount", wire::Schema::Num),
        ]))),
    ),
]);

/// `validateTransactionInput` over the binary wire.
#[napi(js_name = "validateTransactionInputWire")]
pub fn validate_transaction_input_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let input: serde_json::Value = wire::read_value(r, &S_VALIDATE_TRANSACTION_INPUT_0)?;
        let out = &port::validate_transaction_input(input)?;
        wire::write_value(w, out, &S_VALIDATE_TRANSACTION_INPUT_OUT)?;
        Ok(())
    })
}

static S_BYTES_TO_BASE64_URL_0: wire::Schema = wire::Schema::Dyn;

/// `bytesToBase64Url` over the binary wire.
#[napi(js_name = "bytesToBase64UrlWire")]
pub fn bytes_to_base64_url_wire() -> napi::Result<f64> {
    wire_io(|r, w| {
        let bytes: serde_json::Value = wire::read_value(r, &S_BYTES_TO_BASE64_URL_0)?;
        let out = &port::bytes_to_base64_url(bytes)?;
        w.string16(out);
        Ok(())
    })
}

# 001 — Add @starting-style entry transitions to status banners and split category panel

- **Status**: DONE
- **Commit**: b76e053
- **Severity**: MEDIUM
- **Category**: Missed opportunities / Preventing a jarring change
- **Estimated scope**: 4 files (`src/index.css`, `src/screens/HistoryScreen.tsx`, `src/screens/InputScreen.tsx`, `src/screens/HomeScreen.tsx`), ~25 lines CSS + 4 class additions

## Problem

Status feedback banners (`lastDeleted` undo bar, `budgetAlertMessage`, `recurringFeedback`, save confirmation) and the `+ Bagi Kategori` split panel appear instantly with zero entry transition when their React state flips to truthy, causing an abrupt visual pop:

```tsx
/* src/screens/HistoryScreen.tsx:201-204 — current */
{lastDeleted && (
  <div
    role="status"
    className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--accent)] bg-[var(--accent-soft)] px-3.5 py-2 text-sm"
  >
```

```tsx
/* src/screens/HomeScreen.tsx:114-119 — current */
{recurringFeedback && (
  <p
    role="status"
    className="rounded-xl bg-[var(--accent-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--accent)]"
  >
```

## Target

Use a CSS `@starting-style` transition utility `.status-enter` and `.panel-enter` in `src/index.css` using the repo's `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)` token, GPU-only `opacity` and `transform`, and opacity-only fallback under `@media (prefers-reduced-motion: reduce)`:

```css
/* src/index.css — target */
.status-enter {
  opacity: 1;
  transform: translateY(0) scale(1);
  transition: opacity 180ms var(--ease-out), transform 180ms var(--ease-out);

  @starting-style {
    opacity: 0;
    transform: translateY(-6px) scale(0.98);
  }
}

.panel-enter {
  opacity: 1;
  transform: translateY(0);
  transition: opacity 160ms var(--ease-out), transform 160ms var(--ease-out);

  @starting-style {
    opacity: 0;
    transform: translateY(-4px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .status-enter,
  .panel-enter {
    transform: none;
    transition: opacity 120ms ease;
  }

  @starting-style {
    .status-enter,
    .panel-enter {
      transform: none;
    }
  }
}
```

## Repo conventions to follow

- Easing tokens live in `src/index.css:25-27`: `--ease-out: cubic-bezier(0.23, 1, 0.32, 1);` and `--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);`.
- Exemplar for `@starting-style` + `prefers-reduced-motion`: `dialog.bottom-sheet` in `src/index.css:202-273`.
- Reduced-motion rule (`src/index.css:259-273`): drop `transform` movement, keep `opacity` transition.

## Steps

1. In `src/index.css` (right after `.sheet-enter`), add `.status-enter` and `.panel-enter` with `@starting-style` and update `@media (prefers-reduced-motion: reduce)` as shown in **Target**.
2. In `src/screens/HistoryScreen.tsx` (`budgetAlertMessage` at line 187 and `lastDeleted` at line 203), add `status-enter` to the `role="status"` container `className`.
3. In `src/screens/HomeScreen.tsx` (`recurringFeedback` at line 118), add `status-enter` to the `role="status"` `<p>` `className`.
4. In `src/screens/InputScreen.tsx` (`role="status"` banner at line 507 and the `+ Bagi Kategori` split container around line 68/split panel), add `status-enter` and `panel-enter` respectively.

## Boundaries

- Do NOT modify `src/components/BottomNav.tsx`, `src/screens/BudgetScreen.tsx`, or any domain/db files.
- Do NOT add new dependencies (no Motion/Framer Motion).
- Do NOT add animations to keypad buttons or tab switches.
- If a line number has shifted since commit `b76e053`, locate the `role="status"` or `splitMode` element by symbol before editing; if behavior differs, STOP and report.

## Verification

- **Mechanical**: Run `npm test && npm run lint && npm run typecheck && npm run build && npm run test:e2e`. Expect 37/37 test files (84/84 tests), 0 lint/type errors, clean Vite PWA build, and 1/1 E2E pass.
- **Feel check**:
  - Trigger deleting a transaction in `Riwayat` and confirm the Undo banner enters smoothly from `-6px` / `scale(0.98)` in 180ms without shifting layout abruptly.
  - Toggle `+ Bagi Kategori` rapidly in `Catat` and confirm the CSS transition retargets smoothly without restarting from zero.
  - In Chrome DevTools Rendering panel, toggle `prefers-reduced-motion: reduce` and confirm `transform` movement is gone while `opacity` fade remains.
- **Done when**: All mechanical checks pass and all four `role="status"` / split panel surfaces use `.status-enter` / `.panel-enter` cleanly.

Work locally. Preserve unrelated and untracked work. Run `npm run backup` before editing and before delivery. Use synthetic profiles. Keep credentials, learner records and private evidence private. Ask before destructive actions, remote writes, spending, account changes or publication. Follow [the release runbook](docs/release-runbook.md) for authorized releases.

Open modals with `showModal()` from `src/app/modal.ts`. The `no-restricted-syntax` rule in `eslint.config.mjs` enforces this.

Protect offline learning and recovery. Preserve source holds and distinguish measured performance from proficiency. Report actual checks and limits in Chinese. For website changes, verify the built Worker and Today in isolation, leave the preview running and end with [打开「今日」预览](http://127.0.0.1:8787/today) without opening the maintainer’s browser.

| Rule | What enforces it |
| --- | --- |
| A pressable label is the radio, checkbox or file input it contains. | `pressableSelectorViolation` in `tests/pressable-controls.test.ts` |

# Interface design decisions

Learning actions and readable passages take priority over illustration. Typography, quiet filled surfaces and whitespace provide hierarchy. The [fern symbol](docs/brand-assets.md) identifies the product. The growth illustration represents saved activity. Unequal growth describes reading and listening history without implying a deficit. There is no decay, reward currency or level lock.

## Feedback

A learner needs to know what was saved, what is still pending and how to recover after a failure. Keep the input available for retry. Distinguish a confirmed empty list from a failed or unfinished read. Convey state in words or symbols as well as colour. Movement should orient the learner without delaying action or feedback.

## Reading and interaction

Long translations, text enlargement, touch keyboards and assistive technology can change what fits. Prioritize the passage, the focused answer and a reachable exit. English examples keep their original direction within translated controls. A screenshot alone cannot establish keyboard access, reading order or successful recovery.

[Navigation](tests/browser/nav-display.spec.ts) · [Arabic layout](tests/browser/arabic-layout.spec.ts) · [Themes](tests/browser/theme-palettes.spec.ts) · [Dialogs](tests/browser/modal-surfaces.spec.ts) · [Answer sheet](tests/browser/question-sheet-keyboard.spec.ts)

### Accessibility checks

Check [text contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) and [control and state contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html) in both themes. For [single-character shortcuts](https://www.w3.org/WAI/WCAG22/Understanding/character-key-shortcuts.html), check focus scope, remapping or the option to turn them off.

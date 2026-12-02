# Language packages

## Interface copy

[Locale codes and negotiation](../shared/locale.ts) define the fourteen supported languages. Each language directory owns its native name and interface namespaces in `messages.json`. Read existing namespaces with `messages('taskDetail')[locale]`. Add each new key and placeholder to every package. Translate in context, including the distinction between the History navigation label and the school subject. [Key and placeholder checks](../../tests/locales.test.ts)

Use named placeholders such as `{count}`. Values are inserted literally. Preserve source text, learner input, names, URLs, copyright and licence names. Format dates with the browser's `Intl` implementation.

Each package has a `seo.json` for page descriptions and a `consent.json` for the standalone OAuth sign-in and approval screens. The Worker chooses the initial language from `Accept-Language` and defaults to English. [Page metadata](../shared/seo.ts) · [Consent screens](../../worker/oauth.ts)

Settings and First Run list the native names from [the language picker](index.ts) before the selected package loads. Keep its labels in sync with `meta.nativeName` in each `messages.json`. An explicit saved choice takes precedence over browser preferences. Load UI and teaching resources before applying a changed locale. On load failure, keep the existing selection. Sync and profile ZIP validation accept the same fourteen codes.

## Teaching and usage

- A1–A2 uses the available display translation for an inspected instruction. Simplified Chinese and Traditional Chinese use the stored translations, and English uses the source English. The other eleven `teaching.json` files each map 353 reviewed source frames. Match specific frames first, keep source and answer values literal, and translate nested instructions only in the inspected slots. Translation stops after two template levels. [Matching and fallback](teaching.ts)
- Unknown and private instructional text falls back to English with the English language tag. B1–C2 goals, preparation, examples, hints, explanations and next steps always display in English, including in older sessions. Keep the original snapshots, source passages, scoring values and hashes. [Practice language selection](../shared/content.ts) · [Display formatter](index.ts)
- Usage explanations for Simplified Chinese, Traditional Chinese and English are in [the base entries](../../public/grammar/entries.json). The other languages load [their own overlay](../../public/grammar/i18n). Preserve the English fallback and keep examples, patterns and contrasts in English.

The production build includes the packages for offline use. UI and instructional translations load on demand. Codex/AI review checks meaning, conditions, uncertainty and literal source values. Record the reviewer and inspected scope, and check affected layout, offline behavior and saved records. The October 25 review is listed in the [history index](../../docs/history/README.md#corpus-and-teaching).

## Layout and feature copy

Arabic labels and local action rows use RTL. Keep global navigation, Today and reading columns, carousel gestures and spatial controls in their existing physical order. English text is LTR and directionally isolated. Wrap native language names in `bdi` with their own language tag. [Layout evidence index](../../docs/history/README.md#tree-and-appearance-records)

About is always English and has its own [copy](../app/aboutCopy.ts). Localize the Settings entry and surrounding navigation in the normal message packages.

In tree editing, distinguish **Delete node** from **Clear**, **Move** from **Unlink move**, and named **Save** from the device draft. Keep all 33 palette names in stable [palette-ID order](../shared/palettes.ts), including the displayed Default with its saved ID `basic`. Update the corresponding user guides when workflows or labels change.

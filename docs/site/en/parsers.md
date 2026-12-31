---
title: "Choosing a tree type, a theory and a parser"
description: "Select a theoretical framework, install a local model and parse the sentence again. Check Current tree to identify the parser that produced the result."
---

1. Enter a short English sentence in the syntax view of [Structure tree](https://lingfern.com/library/trees). Choose Constituency, X-bar or Bare Phrase Structure and press Enter. Open **Theory** to compare presets.
2. For an optional model, open [Library](https://lingfern.com/library) → **Offline content**. Under **References**, expand **Syntax tree**. Select the model and download it. Required dependencies are selected automatically.
3. Back in the editor, open **Parser**. Leave selection on automatic or pick an installed model. Choose **Built-in rules** to skip the models.
4. For an unedited generated tree, press **Parse again** and check **Current tree**. Installing or switching models keeps the existing tree until you parse again.

## Automatic selection and fallback rules {#check}

For English constituency trees, the editor checks AJ-BERT, Stanza and Charniak in that order and selects the first compatible parser that is ready. If AJ-BERT fails after selection, the editor skips Stanza for that attempt and tries Charniak if available. Dependencies use Stanza, then UDPipe. CCG uses Hol-CCG. Low resources or a failed check may lead to rule-based analysis.

The [English parser comparison](doc:tree-engines) lists required files and dependencies for each model.

> [!TIP]
> AJ-BERT and both Stanza packs depend on UDPipe. Manual choices are saved locally by profile and tree type. Save a separate copy of any manual edits before comparing.

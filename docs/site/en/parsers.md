---
title: "Choose a tree theory and a local parser"
description: "Explore how the theory shapes a tree and how a parser builds it from a sentence."
---

1. Enter a short English sentence in the syntax view of [Structure tree](https://lingfern.com/library/trees). Choose a tree type. Under **Theory**, try a preset and compare the structures.
2. For an optional model, open [Library](https://lingfern.com/library) → **Offline content**. Under **References**, expand **Syntax tree**. Select the model and download it. Required dependencies are selected automatically.
3. Back in the editor, open **Parser**. Leave selection on automatic or pick an installed model. Choose **Built-in rules** to skip the models.
4. For an unedited generated tree, press **Parse again** and check **Current tree**. Installing or switching models keeps the existing tree until you parse again.

## Why did a different parser run? {#check}

On compatible devices, automatic selection tries ready English constituency parsers in order, starting with AJ-BERT, then Stanza and Charniak. Dependencies use Stanza, then UDPipe. CCG uses Hol-CCG. Low resources or a failed check may lead to rule-based analysis.

> [!TIP]
> AJ-BERT and both Stanza packs depend on UDPipe. Manual choices are saved locally by profile and tree type. Save a separate copy of any manual edits before comparing.

---
title: "Drawing and interpreting English syntax trees"
description: "Analyse “The birds sing.” as a constituency tree and a dependency tree. Identify the noun and verb phrases, then examine the subject’s link to the verb."
---

1. Open [Structure tree](https://lingfern.com/library/trees). If the title reads **Morphology tree**, use it to switch to **Syntax tree**. Select a constituency tree.
2. Type `The birds sing.` and press `Enter`. Use `Shift+Enter` for a line break.
3. Read the words along the bottom. Check their order and the final full stop. Follow the branches upwards to find `The birds` in a noun phrase and `sing` in a verb phrase.
4. Open **Parser** and look at **Current tree** to see which parser ran. To keep the result, choose **Save** and give it a name.

![Constituency tree for The birds sing. with The and birds under the same branch](/docs-media/en/syntax.webp)

## Constituents and dependencies {#check}

Follow the branches above `The` and `birds`. They meet at `NP`, the noun phrase that acts as the subject. The other phrase at this level, `VP`, is the verb phrase.

Switch to the dependency tree. The label `nsubj` marks `birds` as the subject of `sing`. The label `det` marks `The` as the determiner of `birds`.

When comparing results, [check which parser ran](doc:parsers). To use the diagram in a paper, [edit the nodes and export LaTeX](doc:edit-trees).

> [!TIP]
> English can be analysed locally. When a language or tree type lacks a local parser, pressing Enter may send the input to a configured assistant. Read the prompt before submitting.

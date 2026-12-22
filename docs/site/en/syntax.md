---
title: "Draw a syntax tree for a sentence"
description: "Enter The birds sing. and check word order, phrases and punctuation."
---

1. Open [Structure tree](https://lingfern.com/library/trees). If the title reads **Morphology tree**, use it to switch to **Syntax tree**. Select a constituency tree.
2. Type `The birds sing.` and press `Enter`. Use `Shift+Enter` for a line break.
3. Read the words along the bottom. Check their order and the final full stop. Follow the branches upwards to find `The birds` in a noun phrase and `sing` in a verb phrase.
4. Open **Parser** and look at **Current tree** to see which parser ran. To keep the result, choose **Save** and give it a name.

![Constituency tree for The birds sing. with The and birds under the same branch](/docs-media/en/syntax.webp)

## Read the same sentence another way {#check}

Switch to a dependency tree and look at the link between `birds` and `sing`. A constituency tree groups words into phrases. A dependency tree shows which word governs another.

> [!TIP]
> English can be analysed locally. When a language or tree type lacks a local parser, pressing Enter may send the input to a configured assistant. Read the prompt before submitting.

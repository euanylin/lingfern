---
title: "Editing, saving and exporting tree diagrams"
description: "Move and check nodes, save an editable JSON copy and export SVG, PNG or PDF. Copy LaTeX into a paper or download a complete document for XeLaTeX."
---

1. Open a tree in [Structure tree](https://lingfern.com/library/trees) and keep a copy of the original. Right-click or long-press a node for label, add and delete actions.
2. Choose **Move**, drag a constituent to a new parent and press `Esc` to exit. Check its position and the word order. Use **Undo** if needed.
3. Choose **Save** and give the tree a distinctive name. Check the history at the top of [Library](https://lingfern.com/library) to find it again.
4. Choose **Export**. Use JSON to keep editing, SVG, PNG or PDF for slides, or LaTeX for a paper. Long export names are shortened and given a short identifier. You can change the filename before saving without changing the tree.

In **Export**, click the extension next to the file name and select **LaTeX**.

- **Insert the tree in a paper** — Choose **Copy preamble** and paste before `\begin{document}`. Then choose **Copy tree code** and paste where the tree should appear in the text.
- **Compile the tree on its own** — Choose **Copy full document** and paste into an empty `.tex` file, or choose **Download** to save the same source. Compile with XeLaTeX.

## Checking movement and dependency links {#check}

In a constituency tree, turn on **Movement arrows** under **Style** to check the trace and landing site. Moving a dependency changes the head while keeping the word order.

For the operations each tree supports, see the [tree editor reference](doc:structure-tree).

> [!TIP]
> An unnamed draft lives only on this device. Give it a name or export and check the JSON before moving devices. An image cannot retain every detail needed for editing.

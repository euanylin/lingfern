---
title: "Editing, saving and exporting tree diagrams"
description: "Move and check nodes, save an editable JSON copy and export SVG, PNG or PDF. Copy LaTeX into a paper or download a complete document for XeLaTeX."
---

1. Open a tree in [Structure tree](https://lingfern.com/library/trees) and keep a copy of the original. Double-click a node to edit its label. To add or delete nodes, right-click, long-press or press `Shift+F10` on a node.
2. If **Move** is available, select it, drag a constituent to a new parent and press `Esc` to exit. Check its position and the word order. Use **Undo** if needed.
3. Choose **Save** and give the tree a distinctive name. Open **History** at the top of [Library](https://lingfern.com/library). If two devices saved different trees under that name, expand **Trees saved under this name on other devices** and download the copies you want as JSON.
4. Choose **Export**. Use JSON to keep editing, SVG, PNG or PDF for slides, or LaTeX for a paper. If the suggested filename is too long, Lingfern shortens it and adds a short identifier. You can change the filename before saving without changing the tree.

In **Export**, click the extension next to the file name and select **LaTeX**.

- **Insert the tree in a paper** — Choose **Copy preamble** and paste before `\begin{document}`. Then choose **Copy tree code** and paste where the tree should appear in the text.
- **Compile the tree on its own** — Choose **Copy full document** and paste into an empty `.tex` file, or choose **Download** to save the same source. Compile with XeLaTeX.

## Checking movement and dependency links {#check}

In a constituency tree, **Style** shows **Movement arrows** only when a movement relation or a link between leaves is visible. Turn on the arrows to check the trace and landing site. Moving a dependency changes the head while keeping the word order.

For the operations each tree supports, see the [tree editor reference](doc:structure-tree).

> [!TIP]
> An unnamed draft lives only on this device. Give it a name or export and check the JSON before moving devices. An image cannot retain every detail needed for editing.

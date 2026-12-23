---
title: "Edit, save and export a tree"
description: "Move a node, check the result and save both an editable file and a presentation image."
---

1. Open a tree in [Structure tree](https://lingfern.com/library/trees) and keep a copy of the original. Right-click or long-press a node for label, add and delete actions.
2. Choose **Move**, drag a constituent to a new parent and press `Esc` to exit. Check its position and the word order. Use **Undo** if needed.
3. Choose **Save** and give the tree a distinctive name. Check the history at the top of [Library](https://lingfern.com/library) to find it again.
4. Choose **Export**. Use JSON to keep editing, SVG, PNG or PDF for slides, or LaTeX for a paper. Long export names are shortened and given a short identifier. You can change the filename before saving without changing the tree.

Compile the `.tex` file with XeLaTeX. To include the tree in a paper, copy the preamble and the tree code separately.

## Check a moved constituent {#check}

In a constituency tree, turn on **Movement arrows** under **Style** to check the trace and landing site. Moving a dependency changes the head while keeping the word order.

> [!TIP]
> An unnamed draft lives only on this device. Give it a name or export and check the JSON before moving devices. An image cannot retain every detail needed for editing.

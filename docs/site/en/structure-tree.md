---
title: "Structure tree editor reference"
description: "Build trees from sentences, bracketed expressions or words. Compare syntactic theories and morphological analyses, edit nodes and choose an output format."
---

In the Library, open [Structure tree](https://lingfern.com/library/trees). Select the page title, “Syntax tree” or “Morphology tree”, to switch modes. **Analysis language** defaults to **Automatic**. Each time you generate a tree, the editor identifies the language on your device using the writing system, [ELD](https://github.com/nitotm/efficient-language-detector-js) and the local dictionaries. For bracketed trees it looks at the words in the leaves. Changing the interface language leaves the analysis language unchanged.

Short words, mixed-language input and closely related languages can be hard to identify. If the evidence is inconclusive, the editor usually applies English rules. For tree types with theory presets, open **Theory** next to the title to specify a language or save “Automatic” in a personal preset.

English syntax can be analysed locally. Morphology has a local analyser for all 26 languages on the menu. Dictionary coverage and rules vary, so an unfamiliar word may stay whole. If the selected language and tree type have no local analyser, pressing **Enter** in the source field opens the AI assistant and sends the sentence or word to the configured model. The request includes the current input, analysis settings and enabled parsing instructions. It omits the existing tree and chat history. Press **Shift+Enter** for a new line. Bracketed trees, indented outlines, dependency notation, word formation steps and imported files are processed locally. If local parsing fails, you see an error. The input is never forwarded automatically.

If you are offline, have no model configured or get a parsing error, the editor keeps your tree and input. Once you have set up a model or reconnected, press **Enter** to try again. You can undo a result after the editor checks it against the source, word order and structural constraints. Editing the source while parsing invalidates the request.

Changing tree type or theory never sends the source automatically. For languages that require the assistant, the editor first tries to convert locally between constituency, X′ and bare phrase structures. This is possible when the source and language are unchanged and the generated tree has no manual edits. The original stays on the canvas if part-of-speech information is missing, a subtree has its own theory or the conversion fails validation. To request a new analysis, choose a preset in **Theory**, select **Use for the next analysis**, then press **Enter** in the source field.

For example, try 我读书 (“I read books”). With **DP TP CP**, inspect the heads and intermediate projections of CP, TP and DP. With **GB NP IP CP**, examine IP and the subject trace inside the predicate. When the assistant supplies enough information about constituents and parts of speech, the editor completes the projections locally according to the chosen theory. If the structure is uncertain, it can ask the same model for one correction. If a conflict remains, the editor keeps the original tree. A validated tree may still have ambiguities in word class, attachment or meaning.

## Build and edit a tree {#建树与编辑}

**Syntax tree** supports constituency trees, simplified constituency trees, feature-annotated trees, X′ structures, bare phrase structures, dependency trees and CCG derivations. Enter an English sentence, phrase, bracketed tree or indented outline. Press `Enter` to draw the tree or `Shift+Enter` for a new line.

- With focus on a node, use `↑` and `↓` to visit the previous or next visible node in tree order. `←` goes to the visible parent and `→` to the first visible child. `Home` and `End` jump to the first and last nodes. Moving focus keeps the selection in place.
- Press Space to select a node, then `Enter` to edit its label. Right-click, long-press or press `Shift+F10` to open the node menu. Press `8` to see the shortcuts.
- Where available, enable **Move** and drag a constituent to its new parent. For keyboard control, press `5` on the starting node to enter move mode, find the new parent with the arrow keys and press `Enter`. Press `Esc` to exit. In a dependency tree this changes the head and preserves word order.

Direct dependents of the same head follow the displayed word order. Screen readers can report a node’s level, position among siblings, parent label and dependency relation. Repeated labels include a count. For `Kim`, the description `saw · nsubj · 1/2` means it is the subject of `saw` and the first of two nodes labelled `Kim`.

Open **Style** beside the title to change how the tree looks. Only relevant options appear. For example, **Movement arrows** appears when the tree has visible movement relations or leaf connections. The editor remembers your settings in this local profile for new and regenerated syntax trees. Opening a saved tree restores its own style. Viewing it leaves your preferences unchanged. Changing one setting on an older tree updates only that preference. Select **Restore defaults** to apply the default style to this tree and future trees. The editor remembers the movement arrow switch separately.

**Style → Movement arrows** is off by default. Turn it on to connect each trace or lower copy to the next visible landing site in the same chain. Lines enter nodes at the side or bottom, depending on available space. If traces or copies are missing, check the empty categories and lower copies under **Theory → Display**. Hiding arrows preserves movement relations and indices.

Tree hierarchy and shared indices determine the order of a movement chain, regardless of writing direction or where the nodes sit on the canvas. If the chain crosses subtrees with different theories, each lower position uses the trace or copy setting of its own subtree. After a change of tree type, only positions retained in the new structure are connected. CCG derivations represent extraction through categories and combinatory rules and omit phrase movement arrows.

**Top** lays out levels from the root down. **Align leaves** places all leaves in one row. **Bottom** builds the levels from the leaves up. Movement lines take short detours around nodes, branches and other arrows. With leaves or bottoms aligned, they may pass below the last row. Unavoidable crossings have a small gap. In dependency trees, arcs point to dependents and relation labels sit above the arcs.

In **Style**, turn on **Triangles for phrases** to group simple phrases such as `the old book` into a single leaf with a triangle above it. You can also use **Group consecutive words** independently to group adjacent words next to a modifier. Automatic grouping preserves clause boundaries, traces and movement indices. Turn both options off to restore the word-by-word analysis. If you have edited a grouped phrase or changed its structure by hand, use Undo to return to the earlier analysis.

In the style panel you can colour nodes by type, number nonterminal nodes with the same label, hide lines to leaves and adjust alignment, typeface, size and level spacing. Automatic numbering affects only the display. It skips indices already in the tree. For example, if a movement chain uses ₁ and ₂, numbering repeated labels starts at ₃. Turn on **Live bracket preview** to update the canvas whenever the bracketed input is valid. The editor keeps branches you wrote by hand. Enclose a multiword node in double quotes or enable **Group consecutive words** before typing. The field highlights the bracket pair around the cursor.

### Choose an offline English parser {#选择英语离线分析器}

Open **Parser** above the syntax tree, or choose a tree type under **Offline content → References → Syntax tree**. The default is **Automatically use the most accurate installed parser**. Read each row from left to right. The editor uses the first installed model your device supports with all required resources present. If none is ready, the editor uses built-in rules. Automatic selection never starts a download.

Choose a parser manually or clear the checkbox to keep the current parser. Each local profile stores a separate choice for each tree type. Installing a model leaves manual choices intact. A temporary fallback applies when the chosen model is missing. Reinstall it to resume using it or select the checkbox to restore automatic selection.

| Tree type | Optional models | If the selected model is unavailable or the result fails validation |
| --- | --- | --- |
| Constituency tree | AJ-BERT, Stanza, Charniak | If the selected parser is AJ-BERT or Stanza, try Charniak if installed. Use the built-in rules as a last resort. |
| Dependency tree | Stanza, UDPipe | Stanza can fall back to UDPipe, then the built-in rules |
| CCG derivation tree | Hol-CCG | Use the built-in rules. Some derivations may be incomplete. |
| X′, bare phrase structure, simplified constituency and feature-labelled trees | Stanza, Charniak | Stanza can fall back to Charniak, then the built-in rules |

Choose **Built-in rules** to skip the models and keep your downloads installed. The menu shows each model’s installation status or the total download size. Both Stanza models and AJ-BERT share UDPipe. The download includes any missing dependencies automatically. You can also select **English dictionary** for offline reference. Check the resources and their sizes, then choose **Download and install**.

The **Parser** button shows your preference. When you generate an English tree, the label above the source shows which parser ran. Open the panel and check **Current tree**. For example, “Stanza → UDPipe” means the tree uses the UDPipe result. Changing parsers keeps the current tree, pending input and undo history. Choose **Parse again** to reanalyse an automatically generated tree you have not edited. The button stays hidden for manually edited trees, bracketed trees and unsubmitted input. You can still submit the source by pressing Enter.

#### Use AJ-BERT on phones, tablets and computers {#桌面端使用-aj-bert}

1. In the **Parser** panel for English constituency trees, select the AJ-BERT package. Leave automatic selection on to use it first once installed. The first download of AJ-BERT with UDPipe is about 158.3 MiB, or about 142.2 MiB if you already have UDPipe. You can include Charniak as a fallback for another 7 MiB. Allow about 331 MiB for the initial installation of all three packages. After the browser clears temporary files, they occupy about 165.3 MiB. The running page can use more than 1 GiB of memory.
2. Check that the resources you need are selected, then choose **Download and install**. Once the download finishes, select **Parse again** or press Enter in the source field. AJ-BERT is available only for English constituency trees and requires a browser with WebAssembly SIMD support.
3. If a file fails verification, reconnect, expand **Download again** and repair only the package named in the message. If memory is limited, choose **Charniak · Lightweight**. Selecting **Stanza · Standard** manually locks in standard mode. To restore the default order, select **Automatically use the most accurate installed parser** again.

Automatic selection considers the resources available when parsing begins. If the first choice is AJ-BERT and it is paused or its result fails validation, the editor skips Stanza, tries an installed copy of Charniak and then falls back to the built-in rules. This avoids loading two large models for one sentence. Download AJ-BERT, the two Stanza packages and Hol-CCG from the Library. The morphology dictionaries come with the app. You can use them without installing any syntax models.

In long sentences, pay particular attention to the main predicate, clause boundaries and gaps. Compare the readings one by one if several are available.

### Long English sentences and punctuation {#英语长句和标点}

In `Which report did she say that John filed before the train arrived?`, `Which report` shares an index with the trace after `filed`. The time clause introduced by `before` modifies `filed`. If the subject contains a relative clause, the relative pronoun and its trace have a separate index. After a verb of recommendation or demand, a `that` clause can take the subjunctive. The base form of the verb is tagged `VB`. An X′ tree marks this reading with `T subj`.

Try putting the question word back in its original position to locate its trace. `Who did she tell not to leave?` asks who received the instruction, so the trace follows `tell`. In `Which book did she tell him not to read?`, that position is already filled by `him`. The trace follows `read`. In both sentences, `not` modifies the predicate of the infinitive.

This also works when a relative pronoun is omitted. In `The book we have is old.`, `we have` modifies `book` and the object gap follows the lexical verb `have`. In `The book we have bought is old.`, `have` is a perfect auxiliary and the gap follows `bought`. Both sentences have the main predicate `is old`.

Check object positions in embedded questions too. In `She asked which book to read.`, `which book` is the object of `read`. In `What did you use to open the door?`, `open` already has the object `the door`. The question word `What` asks about the instrument, so its trace follows `use`.

Check what is coordinated on each side. In `She knows who he is and where he lives.`, both embedded questions are complements of `knows`. In `I knew what it was and told him.`, the two coordinated verb phrases contain `knew` and `told`.

A form ending in `-ing` can also modify a noun. Compare `I think that washing machines save time.` and `I think that washing machines saves time.`. The first sentence says that washing machines save time. The plural subject is headed by `machines`. The second says that the activity saves time. Here `washing machines` is a [subject clause](https://universaldependencies.org/en/dep/csubj.html) and `machines` is the object of `washing`. Where agreement gives no clear clue, check the context.

When `that` is omitted, start with the possible complements of the preceding verb. In `I think reading matters.`, `reading` is the subject of `matters` and the entire clause complements `think`. In `I remember reading books.`, `reading` directly complements `remember`, with `books` as the object of `reading`.

#### Punctuation and quotations {#标点和引语}

Constituency trees follow [section 3 of the Penn Treebank punctuation guidelines](https://languagelog.ldc.upenn.edu/myl/PennTreebank1995.pdf). In `[. ?]`, the full stop is a category label for sentence-final punctuation. The question mark is the character in the source. Final punctuation normally attaches at the outermost level, while punctuation inside a quotation stays there. Simplified constituency trees omit punctuation. Even without a final question mark, the parser can recognise questions from wh-phrases and inversion. It leaves the source punctuation unchanged.

Dependency trees follow the [Universal Dependencies rules for punct](https://universaldependencies.org/u/dep/punct.html). A comma between coordinated items usually attaches to the second item. Where possible, paired quotation marks, parentheses and commas around an aside attach to the same head within the enclosed material. Handwritten and imported relations keep their original annotations.

In `“Can I go?” asked my sister.`, `sister` is the subject of `asked`. The predicate of the quotation, `go`, attaches to `asked` as [ccomp](https://universaldependencies.org/u/dep/ccomp.html). The question mark attaches to `go` and the final full stop to `asked`. When a reporting clause interrupts a sentence, as in `They will, I think, arrive early.`, its predicate `think` attaches to `arrive` as [parataxis](https://universaldependencies.org/u/dep/parataxis.html).

In `“Which book,” the teacher asked us, “did you buy?”`, the two quoted parts form a single question. The phrase `Which book` still corresponds to the object position of `buy`, while `asked` heads the intervening reporting clause. Both pairs of quotation marks, both commas and the question mark stay in place. A speaker may pause and start again, as in `I — I think it works.`. The local rules place the first `I` and the dash inside `EDITED`. The dependency tree links the first `I` to the second with [reparandum](https://universaldependencies.org/u/dep/reparandum.html).

A question tag has its own subject and predicate. In `She will leave, won’t she?`, the comma belongs with the tag. Its auxiliary attaches to `leave` as [parataxis](https://universaldependencies.org/u/dep/parataxis.html#tag-questions). The final question mark applies to the whole question.

A comma may also introduce a full question, a request or a discourse marker. In `She is right, do you agree?`, `agree` has its own subject `you` and auxiliary `do`. In `Close the door, please.`, `please` attaches to `Close` as `discourse`. Two actions may share a subject, as `made` and `washed` do in `She made dinner, washed the dishes.`. The comma then attaches to the second verb.

In `@Mina, I agree.`, `I` is the subject. The name `@Mina` attaches to `agree` as a [vocative](https://universaldependencies.org/en/dep/vocative.html). The comma goes with the vocative. In `@Mina replied.`, the account name itself serves as the subject. An explicit repost credit with a colon, such as `RT @Mina:`, stays at the discourse level following [Tweebank](https://aclanthology.org/N18-1088/).

Automatic dependency parsing follows [English UD tokenisation](https://universaldependencies.org/en/index.html#tokenization-and-word-segmentation) in distinguishing written units from syntactic words. A constituency tree may have `well-known` as one unit where a dependency tree shows `well`, the hyphen and `known` separately. Prefixed forms such as `e-mail` stay intact. The number in `15%` modifies the percent sign. Corpora differ in their treatment of hyphens, abbreviations and punctuation.

#### Time expressions, subjects and ellipsis {#时间主语和省略}

Check what a time expression modifies. In `I am leaving at 8am.`, the first `am` is an auxiliary. The second `am` modifies the time `8`. In `The 8 pm meeting was short.`, the whole time expression modifies the subject head `meeting`. In `Next year we will start.`, the initial time adjunct `Next year` is recognisable even without a comma.

In extraposition structures such as `It is clear that they left.`, the tree marks `It` as [expl](https://universaldependencies.org/u/dep/expl.html). The embedded predicate `left` attaches to `clear` as [csubj](https://universaldependencies.org/en/dep/csubj.html). Prepositional phrase attachment, relative clause boundaries and ellipsis may require context. A `?` in a CCG tree marks a position where the parser could not combine the categories.

If an infinitive has no overt verb, as in the answer `I want to.`, the dependency tree follows the [UD rules on ellipsis](https://universaldependencies.org/v2/ellipsis.html). The remaining `to` represents the complement and is labelled `xcomp`. The tree inserts no missing verb.

Copular questions follow the [English UD guidelines for copulas](https://universaldependencies.org/en/dep/cop.html). In `What is that?`, `What` is the predicative complement and the root of the dependency tree. The subject is `that`. In `What is wrong?`, `What` is the subject and `wrong` is the root. A subject may also be followed by a relative clause with no overt relative pronoun. Compare `What is the book he is reading?` and `What is the teacher you met doing?`. In the first question, `he is reading` modifies `book`. In the second, `doing` is part of the main predicate.

### Labelled bracket notation {#带标签的括号记法}

When you copy a dependency tree, each row lists the word number, word form, head number and dependency relation. Other syntax trees use [labelled square brackets](https://lexicon.hum.uu.nl/zoek.pl?lemma=Labeled+bracketing&lemmacode=577). Each pair starts with a category, followed by its children in word order, as in `[S [NP [DT The] [NN student]] [VP [VBD left]]]`. Put multiword text in double quotes to keep it in one leaf, as in `[NP "the student"]`. Pasting unchanged text back into the CCG derivation you copied retains its tree type. Use JSON to restore the type and analysis settings on another device or a fresh canvas.

Give the phrase and its trace the same index. In `[CP [DP_i [D Which] [N book]] [C′ [C did] [TP [DP Jo] [VP [V read] [DP t_i]]]]]`, for example, `t_i` corresponds to the entire `DP_i`. You can also write `DP_1` and `t_1`. Use `V^0` for a head with a superscript. Letter indices also work for lower copies, as in `[DPᵢ Kim]` and `⟨Kim⟩ᵢ`. Keep the index for successive moves. If there are several lower positions, select **Unlink move** at the one you want to restore.

You can enter one parenthesised [Penn Treebank](https://languagelog.ldc.upenn.edu/myl/PennTreebank1995.pdf) tree, such as `((S (NP-SBJ (NNP Kim)) (VP (VBD left)) (. .)))`. Copying uses square brackets and preserves function tags. The editor recognises the pair `WHNP-1` and `(-NONE- *T*-1)`. Switching the whole tree to a copy analysis gives the copy and its landing site matching numerical indices. The original tree retains Penn notation.

**Leaf connections** are optional drawing instructions. In `[S [NP Kim] [VP [V^0 saw] [NP "the book" ->1]]]`, the three leaves from left to right are `Kim`, `saw` and `the book`. The instruction `->1` points from `the book` to `Kim`. Use `<-1` to reverse the direction or `<>1` for arrows at both ends. Add at most one instruction after each leaf, separated by a space. Numbering starts at 1. The target must be another leaf in the tree. Manual connections take precedence and do not establish syntactic movement. Hide movement arrows before copying to omit connection instructions. Copying recalculates indices using only visible leaves.

### How to read movement arrows {#怎样读移位箭头}

These rules explain the teaching presets. Automatic connections use only the structure marked in the tree. They cannot establish meaning, test island constraints or verify omitted derivational steps on their own.

- **Landing site.** Each index needs one uniquely identifiable higher constituent. It must [c-command](https://gawron.sdsu.edu/syntax/lectures/lec3.htm) the lower position without containing it. The editor goes up from the higher constituent to the first branching node and checks for the gap in a different branch. A stack of unary labels counts as one position. Repeated subscripts, layout numbers and coreference involving `PRO` or `pro` are insufficient to trigger an arrow. [MIT syntax lecture 11](https://ocw.mit.edu/courses/24-902-language-and-its-structure-ii-syntax-fall-2015/652fd9df69a4c84a71863b89118daaca_MIT24_902F15_Class11.pdf) discusses PRO in control constructions.
- **Phrases and heads.** Generated wh-questions use the [whole phrase](https://ocw.mit.edu/courses/24-902-language-and-its-structure-ii-syntax-fall-2015/c8a77ae46237e0acaa426a2e1cb5e61a_MIT24_902F15_Class4.pdf#page=20) as the landing site. Even if it contains only `who`, the index goes on `WHNP` when a `WHNP` is present. The X′ analysis of `What are you doing?` here has two chains. The object trace `t₁` points to the `NP₁` containing `What`. The auxiliary moves from `t₂` under `V` through `t₂` under `T` to `are₂` under `C`. The GB preset uses `I`. A gap explicitly marked as a head cannot be an intermediate landing site for a noun phrase.
- **Wh-subjects in passives.** In the automatic analysis of `Who has been invited?`, the patient moves from the position after `invited` to subject position (A-movement), then to the initial wh-position (A′-movement). Both steps share an index. In `Who was talked to?`, the original position follows the preposition `to`. The active perfect `Who has sung?` shows why a past participle alone cannot establish an object gap. In a handwritten tree, arrows connect only the positions you mark. See [the SDSU notes on wh-movement and passives](https://gawron.sdsu.edu/syntax/course_core/final11/wh_movement.pdf#page=7).
- **Successive movement and extraction across conjuncts.** A chain connects positions in the order established by the tree. If you hide a step, the arrow goes to the next visible position. The editor does not infer an order between gaps at the same level. The pronounced content of lower copies must match that of the higher constituent. In [across-the-board extraction](https://users.metu.edu.tr/home102/martina/wwwhome/NELS_2017_handout_15.10.2017_final_NF.pdf#page=3), as in `What did John buy and Mary sell?`, the gaps after `buy` and `sell` both point to the phrase containing `What`. When each conjunct has its own wh-phrase, the editor creates separate chains.
- **Separate chains.** In the constituency tree for `The book I read was written by Mary`, the gap after `read` corresponds to the antecedent `The book`, which the relative clause modifies. The gap after `written` corresponds to the complete subject `The book I read`. Separate indices distinguish the two relations. This simplified analysis links the antecedent to the relative gap without inserting a null operator. [MIT syntax lecture 8](https://ocw.mit.edu/courses/24-902-language-and-its-structure-ii-syntax-fall-2015/f0dfb029367851998eda3baf1ca42127_MIT24_902F15_Class8.pdf#page=10) discusses A-movement in passives.

### Compare interpretations {#比较读法}

When analysing an English sentence, the editor may suggest checking the main clause, clause boundaries or the scope of coordination. Start there if two local dependency parsers disagree about the main predicate or if clauses are nested several levels deep. The hint tells you where to look. It gives no accuracy score, and mistakes can occur even without a hint.

When the local parser finds alternatives, the **Alternative** button next to the title shows the current reading. Open it to compare attachments, parts of speech or word formation. For a generated English syntax tree, **Compare readings** beside the input opens the same list. When several readings are plausible, the editor gives priority to the differences between them. You can inspect and edit each candidate separately. Finding and switching readings requires no AI request.

In `I saw the man with a telescope.`, for example, `with a telescope` may modify `saw` or `man`. In an X′ tree, select `PP←V'` or `PP←N'` to see the corresponding structure. In `I met the sister of the teacher who lives nearby.`, `who lives nearby` may modify `sister` or `teacher`. Alternatives depend on local parsing and the dictionary. Each changes one aspect of the analysis. The list includes up to six readings, counting the preferred one. Input with an explicit structure, such as a bracketed tree, keeps its hierarchy.

A perception verb can also allow two readings. With the local rules, parse `I saw the bus stop.`. Under **Alternative**, `NP` means that I saw a bus stop, while `NP + VB` means that I saw a bus come to a stop. In a dependency tree, the object is `stop` in the first reading and `bus` in the second. In the second reading, `stop` is an [open clausal complement](https://universaldependencies.org/en/dep/xcomp.html).

## Analyse a word {#分析单词}

The first time you open **Morphology tree**, the input and the tree show `ungrammatically`. Follow the steps from the root to the whole word, `grammar` → `grammatical` → `ungrammatical` → `ungrammatically`. In either mode, if you leave the tree blank after clearing it, the example returns when you reopen the editor. If you start a chat on the blank tree, the editor keeps that tree and its chat instead.

Set the language in **Theory → Analysis language** and enter a word. The sections below give examples to try and describe the scope of analysis for each language.

- [English](#英语形态覆盖) · [French](#法语形态覆盖) · [Italian, Spanish and Portuguese](#意大利语西班牙语葡萄牙语形态覆盖)
- [German, Russian, Polish, Hungarian and Finnish](#德语俄语波兰语匈牙利语芬兰语形态覆盖) · [Indonesian and Malay](#印尼语和马来语形态覆盖) · [Turkish](#土耳其语形态覆盖)
- [Chinese, Japanese, Korean, Tagalog, Swahili, Hindi, Tamil, Persian, Urdu, Arabic, Hebrew, Vietnamese, Thai](#其他十三种语言的形态覆盖)

Enter another word and press Enter to change the example. For `unlockable`, the structure `un- [lock -able]` means “cannot be locked” and `[un- lock] -able` means “can be unlocked”. Use **Alternative** to switch between them. Each reading keeps its own edits. The [University of Pennsylvania morphology notes](https://babel.ling.upenn.edu/courses/Fall_2005/ling001/morphology.html) explain the two orders of affixation.

| What you know | What to enter | What the editor does |
| --- | --- | --- |
| Word form | `governmental` | Shows the steps `govern` (V) → `government` (N) → `governmental` (Adj) |
| Morpheme boundaries | `govern + ment + al`, `happy + -ness` | Looks for a supported derivation. With evidence for boundaries alone, it keeps the parts side by side for you to check the hierarchy. |
| Order of formation | `govern → government → governmental` | Builds intermediate levels in the given order. You can also use `->`. Check the steps yourself. |
| Known hierarchy or custom template | `[blackboards [blackboard black board] -s]` | Keeps the branch order you supplied. |
| Build by hand | Edit `X` in a blank tree | Add children one level at a time from the node menu. Save an existing draft first if needed. **Clear** opens a separate blank tree. Before leaving the editor, use **Undo** to restore the previous tree and its chat. |

Drag a node to change its parent. Move it left or right to reorder siblings. Double-click a node to edit its label. The editor restores your current draft automatically. Before moving to another word, choose **Save** and give the tree a name so you can reopen it from history. To change word classes, features or special relations, ask the assistant or edit the exported JSON and import it again.

## English morphology {#英语形态覆盖}

Enter `unpredictability` and follow the steps from the root to the full word, `predict` (V) → `predictable` (Adj) → `unpredictable` (Adj) → `unpredictability` (N). You can edit each step independently. Entering `un + predict + able + ity` produces the same tree.

The local generator follows dictionary links backwards to find bases. It builds the tree from word classes, spelling changes and affix order. It adapts the breadth-first search in [Crosstem](https://github.com/droidmaximus/crosstem) and uses MorphyNet, Open English WordNet and the SIGMORPHON English training data. See [sources, licences and rebuild instructions](../../../public/licenses/english-morphology/README.md).

The editor shows up to 6 readings for a word. Use context to check the word class and hierarchy. For example, `teachers'` can be a plural followed by a possessive marker, while `'s` alone has other possible readings. If the only evidence is a dictionary entry or word class, the editor keeps the word intact and reports insufficient evidence. It does not assume that the word is a free root. The automatic analyses below depend on the available bases and rules.

| Type | Local analyses and candidates | What needs context or manual annotation |
| --- | --- | --- |
| Simple words and roots | Free roots such as `cat` and [bound elements](https://faculty.washington.edu/ogihara/L400/morphology1.pdf#page=11) in `cranberry` | An unknown word can stay as a single node. The editor does not infer an etymology or the meaning of a bound element without evidence. |
| Derivation and spelling | [Multiple layers of derivation](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/5-8-how-to-draw-morphological-trees/) and [word class restrictions](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/5-5-derivational-morphology/), as in `governmental` and `unhappiness`. The [surface spelling](https://pressbooks.pub/essentialsoflinguistics2cl/chapter/5-2-types-of-morphology-affixes-and-beyond/) of `happy` is `happi-`. The entry for `impossible` records `in- → im-`. | For new words, custom affixes or ambiguous forms, supply word classes, segmentation, surface forms and additional links. |
| Compounding and mixed processes | In `blackboards`, compounding precedes plural marking. The form `sunflowerseeds` has nested compounds, while `truckdrivers` combines derivation, compounding and inflection. | Use brackets and links for unlisted compounds, coordination, unusual heads or structures with multiple branches. |
| Inflection | The word `walks` can be a plural noun or a third-person singular present verb. Coverage includes some tense, participle, aspect, comparative and superlative forms. Some [personal pronouns](https://dictionary.cambridge.org/us/grammar/british-grammar/subject-and-object-pronouns), such as `him`, can show person, number, gender and case together. | Use context to distinguish the readings of `her` and `walked`. Several features can coexist. The editor does not assume that every English noun has grammatical gender. |
| Conversion and zero forms | The word `bottle` can be a noun or a verb formed by conversion. For `two sheep`, a [zero plural](https://cr.middlebury.edu/public/usoltan/intd0112a-s07-html/content/class9_morphology.pdf#page=3) analysis is available. | Check the word class or number. Add a unary operation or an explicit `∅` by hand. |
| Reduplication | [Contrastive reduplication](https://languagelog.ldc.upenn.edu/myl/llog/SaladSalad.pdf) in `salad-salad` and [echo reduplication](https://lingphil.mit.edu/papers/steriade/steriade1988Sanskrit.pdf#page=6) in `book-shmook` record what is copied, its scope and possible function. | Capitalisation, stress and context can affect the reading. Use `copies` to mark other spans manually. |
| Insertion and possible circumfixation | [Expressive insertion](https://alic.sites.unlv.edu/chapter-12-3-word-formation-by-derivation/) in `fan-damn-tastic` marks the insertion point. [Analyses that surround a base](https://linguisticapragensia.ff.cuni.cz/wp-content/uploads/sites/12/2018/07/Ales_Klegr_53-70.pdf), as in `embolden`, are debated and appear as candidates for review. | Coverage is limited to a few English forms. Use `inside` and `around` for other spans and analyses. The editor assumes no general productive rule of circumfixation in English. |
| Irregular and nonconcatenative morphology | [Internal changes and suppletion](https://cr.middlebury.edu/public/usoltan/intd0112a-s07-html/content/class9_morphology.pdf#page=6), such as `sing → sang`, `mouse → mice` and `go → went`, use operations and links between forms. The analysis also distinguishes the past tense from the past participle for some [irregular verbs](https://dictionary.cambridge.org/grammar/british-grammar/irregular-verbs), as in `wrote / written`. | Add operations and links by hand for other internal changes, discontinuous elements and root-and-pattern correspondences. These English rules do not generate forms in other languages. |
| Clipping and blending | [Clippings and blends](https://msuweb.montclair.edu/~feldmana/esslli13/HanaFeldmanESSLLI2013-Day1.pdf#page=73), such as `lab`, `smog` and `brunch`, record the source fragments separately. | Supply missing sources yourself. Source words do not automatically become children of the current word. |

## French morphology {#法语形态覆盖}

Enter `inutilement` in **Morphology tree** and press **Enter**. Add `in-` to the adjective `utile`, then add `-ment` to `inutile` to form an adverb. Detailed labels show how the base corresponds to the actual spelling. Analysis runs locally and works offline once the app cache is ready.

| What to enter | What to check |
| --- | --- |
| `impossibilités` | `possible → impossible → impossibilité → impossibilités`. The negative prefix is written `im-`, and `impossible` becomes `impossibil-` before `-ité`. |
| `malheureusement` | Compare the internal structures `mal- + heureux` and `malheur + -eux`, then check where `-ment` attaches. |
| `heureuses`, `mangées` | Check feminine and plural marking on adjectives and past participles. A single verb ending can express several grammatical features. |
| `désengage` | Compare five readings across the indicative, subjunctive and imperative. The labels `1SG` and `3SG` mark first- and third-person singular. The three mood labels are `Ind`, `Sub` and `Imp`, respectively. |
| `chevaux`, `sommes` | Trace the two forms back to `cheval` and `être`, respectively. A single operation node can represent an irregular change. |
| `porte-monnaie`, `portefeuille` | Keep the verb and noun, the hyphen and the links between forms. Only compounds with supporting evidence are analysed. |

When English and French share a spelling and no context is available, known English readings take priority. To compare `internationalisation`, open **Theory → Analysis language**, switch between **French** and **English** and submit the same spelling each time. Compare the intermediate verbs `internationaliser` and `internationalise`.

The [French lexicon](../../../public/licenses/french-morphology/README.md) draws on MorphyNet, UniMorph and SIGMORPHON. Common forms can be missing, and some recorded derivations are rare or disputed. The tree stays flat if only boundaries are known. Without a reliable split, the word stays whole. You can supply `mal- + heureux + -ment`, `possible → impossible → impossibilité` or a bracketed tree to specify an analysis.

## Italian, Spanish and Portuguese morphology {#意大利语西班牙语葡萄牙语形态覆盖}

Enter a word in **Morphology tree** and press **Enter**. Once the app has finished caching during your first online visit, you can use all three dictionaries offline. Choose a language under **Theory → Analysis language** to restrict the readings to that language. The interface language is a separate setting.

| Language | Try entering | What to check |
| --- | --- | --- |
| Italian | `inter- + nazione + -ale` | Start with `nazione`, form `nazionale`, then add `inter-`. The surface form of the base is `nazion`. |
| Italian | `sono`, `dimmelo` | Compare the singular and plural readings of the same spelling in `Io sono` and `Loro sono`. In the second example, look for the imperative of `dire` and two clitic pronouns. |
| Spanish | `increíblemente`, `hablábamos` | Inspect the hierarchy in `creíble → increíble → increíblemente` and the ending that combines first person, plural and imperfect tense. |
| Spanish | `dámelo`, `lápices` | Check the accent when a pronoun attaches and the spelling change in the plural of `lápiz`. |
| Portuguese | `corações`, `pães`, `mãos` | Compare the plural forms of three nouns ending in `-ão`. |
| Portuguese | `falamos`, `falámos`, `falarmos` | Compare present and past readings. Use `para nós falarmos` and `quando nós falarmos` to distinguish the personal infinitive from the future subjunctive. |

Automatic detection keeps clear readings from the English and French dictionaries first. For forms shared by several languages, such as `fui`, select Spanish or Portuguese manually and compare `ser` with `ir`. Both `Yo fui a Madrid` and `Eu fui ao Brasil` describe going somewhere and use forms of `ir`. A single word may leave the language unclear. The dictionaries have limited coverage of irregular forms, regional variants, compounds and clitics. When in doubt, give explicit derivation steps or edit the nodes. [Lexicon sources and rebuild instructions](../../../public/licenses/romance-morphology/README.md)

## German, Russian, Polish, Hungarian and Finnish morphology {#德语俄语波兰语匈牙利语芬兰语形态覆盖}

Select a language under **Theory → Analysis language** and enter one word in the source field. Expand a node to inspect the spelling and grammatical features of the base at that level. If the word has multiple readings, choose the one that fits the context under **Alternative**.

| Language | Try entering | What to look for |
| --- | --- | --- |
| German | `Häusern`, `Arbeitszimmer`, `aufgestanden` | Compare the vowel change and the dative plural ending in `Haus → Häuser → Häusern`. Compounds show the linking element `-s-` separately. Both parts of the participial marker `ge-…-en` attach to the same verb. |
| Russian | `читательницами`, `книги`, `учусь`, `водопровод` | Follow the derivation before the instrumental plural ending is added. Switch between the genitive singular and nominative plural readings of `книги`. The reflexive suffix `-ся` can surface as `-сь`. In the compound `водопровод`, the linking vowel `-о-` joins two stems. |
| Polish | `książkami`, `czytającymi`, `napisałbym`, `najpiękniejszy` | Compare the instrumental plural of nouns and participles. You can also inspect the past stem and conditional, and the superlative prefix added to a comparative. |
| Hungarian | `barátságtalanságban`, `házainkban`, `könyvekkel` | Examine successive layers of derivation, case endings outside possessive markers and the consonant assimilation of `-vel`. |
| Finnish | `taloissammekin`, `kädessäni` | Read from the inside out to identify the plural, case, possessive marker and clitic. Compare the spelling of `käsi` with `käde-`. |

The isolated forms `Kinder`, `domami` and `on` also have entries in English or Italian dictionaries. Automatic mode keeps those known readings. Select German, Polish and Finnish respectively to analyse them in those languages. Unknown words, rare compounds and homographs may stay intact or have several possible segmentations. Enter `Haus + -er + -n`, `talo + -i + -ssa + -mme + -kin` or the formation steps to specify boundaries. [Lexicon sources and rebuild instructions](../../../public/licenses/paradigm-morphology/README.md)

## Indonesian and Malay morphology {#印尼语和马来语形态覆盖}

Choose Indonesian or Malay under **Theory → Analysis language**. The languages share many forms. Automatic detection uses any context you provide, since a word like `membaca` in isolation cannot reliably distinguish them. A manual choice takes priority. Without sufficient dictionary evidence, the word stays intact.

| What to enter | What to look for in the morphology tree |
| --- | --- |
| `menulis`, `menyapu` | The bases are `tulis` and `sapu`. Expand the nodes to compare the spelling of `meN-` and changes to the initial sound of each base. Try `meN- + sapu` or `meny- + sapu`. |
| `membacakan`, `dibacakan` | Form `bacakan` first, then compare the active and passive prefixes. You can also enter `baca → bacakan → membacakan`. |
| `kebaikan`, `pembacaan` | Both parts attach to the same base. Try `ke- + baik + -an` or `peN- + baca + -an`. |
| `buku-buku`, `lelaki`, `tetamu` | Compare full and partial reduplication. Check which base the copied material points to. Select Malay for the last example. |
| `buku-bukunya`, `mereka` | Switch readings to compare possessive and determiner uses of `-nya`, or the different structures involving a pronoun and a verb. |
| Indonesian `bersepeda`, `kesehatan` and Malay `berbasikal`, `kesihatan` | Check the base and spelling in each language. A form can be valid even if a particular lexicon omits it. |

The local lexicons focus on standard Latin spelling. Colloquial and dialect forms, expressions with spaces and some irregular forms may lack readings. [Sources, generation and limitations](../../../public/licenses/malindo-morphology/README.md)

## Turkish morphology {#土耳其语形态覆盖}

Select Turkish in **Theory → Analysis language**. Automatic detection keeps existing dictionary matches in other languages. A manual choice helps with short words and homographs. Enter the whole word and press **Enter**. Switch between readings and open the morphology notes to compare a base with its spelling at the next level.

| Try it yourself | What to look for |
| --- | --- |
| `işlevlerimizden` | `işlev + ler + imiz + den`. The plural marker comes first, followed by first-person plural possession and finally the ablative. |
| `kitabım`, `kitap + -ım` | The root stays `kitap`. Before a vowel, the stem appears as `kitab`. |
| `evleri` | Compare the accusative plural with the different possessive readings. Enter `Onların evleri güzel.` as context to help rank them. |
| `gidiyorduk`, `geleceğim` | Check the order of progressive aspect, past tense and person marking. You can also see how the future suffix changes spelling before a person marker. |
| `gelemeyebilirsiniz` | `gel + eme + yebil + ir + siniz`. Compare the layers meaning “cannot come” and “may be unable to come”. |
| `İstanbul’da`, `Türkiye'nin` | Keep the original case and apostrophe. Analysing a form with an apostrophe requires a proper name in the lexicon. |

Supply morpheme boundaries, formation steps or a bracketed tree to refine the analysis. Plain input is treated as one word. Separately written question particles, whole sentences, unknown roots and some irregular changes may need manual work. Without a full match, the original word stays intact.

## Morphology in 13 other languages {#其他十三种语言的形态覆盖}

Select a language in **Theory → Analysis language**, enter a word and press **Enter**. Short forms can occur in several languages. Specify the language, part of speech and a context containing the word, then compare up to six readings at a time.

| Language | Try entering | What to check |
| --- | --- | --- |
| Tagalog | `lumiliban` | The base `liban`, a copy of the initial syllable and the position of the infix `um` |
| Swahili | `amefua`, `nitakuona`, `vitabu` | Compare subject and aspect in the first verb with future tense and an object marker in the second. The noun shows class and number separately. |
| Chinese | `对接点`, `買賣`, `学生们`, `人人` | Compare compound structure, coordination, plural marking and reduplication in order. Some loanwords stay intact. |
| Japanese | `会わない`, `食べさせられました` | Dictionary form, stem changes, causative, passive, politeness and tense. Select Japanese manually for input consisting entirely of kanji. |
| Korean | `무너졌다`, `읽으셨다` | Dictionary forms, contractions, honorifics, past tense and sentence endings |
| Hindi | `किताबों`, `चलती` | The noun ending marks both plural and oblique case. The verb shows habitual aspect and feminine agreement. The dictionary also covers adjective agreement and some future forms. |
| Tamil | `மரங்களில்` | Plural marking precedes case marking. The analysis recovers stems and vowel signs from the written form. |
| Persian | `کتاب‌ها`, `نمی‌رفتم`, `کتاب‌هایم` | The original word keeps its zero-width non-joiner. Compare the plural, past negation and possession. The analyser distinguishes present and past stems. |
| Urdu | `کتابوں`, `کتابیں` | Compare oblique and direct plural forms, then check gender. Select Urdu manually if the spelling is ambiguous. |
| Arabic | `كتب`, `كَتَبَ`, `كُتِبَ`, `كُتُب` | Roots and patterns in Modern Standard Arabic. Written short vowels can rule out incompatible readings. |
| Hebrew | `אבדה`, `אָבְדָה`, `אֲבֵדָה` | Compare readings without vowel points, then compare pointed verbs and nouns |
| Vietnamese | `máy bay`, `vui vẻ` | Entries can contain a single space between syllables. Reduplication uses dictionary records and selected tone patterns. |
| Thai | `โรงเรียน`, `เด็กๆ` | Compounds and the full span marked for repetition |

Local analysis accepts one lexical item. Separate checks cover spaces inside Vietnamese words, the space before a Thai repetition mark and Persian zero-width non-joiners. The editor cannot segment a pasted sentence into words. With templates, contractions and sound changes, the form at a particular level can differ from the dictionary form. Node notes show both forms and their correspondence. If evidence is limited, keep the word whole or enter boundaries, steps or a bracketed tree. [Dictionary sources and licences](../../../public/licenses/multilingual-morphology/README.md)

## Choose a theory and compare structures {#选择理论与对比结构}

Choose the syntax tree type first. Constituency trees, X′ structures and bare phrase structures each have their own preset list. For the other four types, the **Theory** button beside the title is labeled **Skills**.

For example, select **X-bar**, enter `The girl loves sushi.`, open **Theory**, select **DP TP CP** and expand **Compare**. In the comparison, `The` occupies D and `girl` is inside the NP complement of D. In the clause, the subject combines with a T-headed projection to form TP, with CP at the root.

Both previews fit the available space. On narrow screens, the original appears above the proposed tree. Use the copy icon beside either bracketed text to copy the full structure without applying it. For trees larger than 240 nodes, only the copyable bracketed text appears.

Select the **Restore defaults** icon beside **Preset** to return to the built-in theory for the tree type. Constituency trees use PSG, X-bar trees use NP TP (CP), bare phrase structures use BPS and morphology trees use Morpheme-based. This preserves the analysis language, display settings and saved presets.

Select **Apply to tree** when ready. You can undo and redo the change. Closing the panel discards unapplied changes to the tree.

Choose **Custom**, adjust the settings, enter a name and press Enter or select **Save** to add the preset to **My presets**. Different tree types can share a preset name.

Select a preset in **My presets**, adjust its theory, analysis language or display settings and choose **Update preset** under **Advanced** to update it under the same name. To keep the original, enter a different name and choose **Save as** or press Enter. If another device has updated the preset, save your changes separately or reselect the preset to load the latest settings.

In the menu, select the pencil to rename a preset. Press Enter to save or Esc to cancel. To delete, select the bin icon and then the red bin on the same row. Select the cross to cancel. Deleting a preset leaves any tree to which you applied it intact.

When GitHub sync is enabled, syntax and morphology presets sync with the learning records for that profile. This includes names, analysis languages, theories and display settings, as well as renames and deletions. A rename made offline on another device cannot bring back a deleted preset. Older copies may remain in the GitHub repository history. Skill switches and custom instructions are saved locally.

### Syntactic analysis {#句法分析}

| Tree type | Preset | Analysis |
| --- | --- | --- |
| Constituency | NP S | Phrase structure grammar (PSG) permits multiple branches and preserves clause boundaries |
| Constituency | NP S (CP) | Introduces CP according to clause type, for example in embedded clauses and questions |
| X-bar | NP TP (CP) | An X-bar analysis with heads, intermediate and maximal projections, NP for noun phrases and TP for clauses |
| X-bar | DP TP (CP) | Takes D as the head of the nominal structure and permits a null D |
| X-bar | DP TP CP | Adds CP to eligible main clauses in the preceding analysis |
| X-bar | GB NP IP CP | Government and Binding (GB) with IP, CP, VP-internal subjects and traces |
| Bare Phrase Structure | BPS | Labels nodes formed by Merge with their heads and omits X′ levels and unary projections |
| Bare Phrase Structure | MP DP vP TP CP | A Minimalist Program (MP) analysis with category labels on projections, adding vP and lower copies where needed |

In a preset, `(CP)` means the editor chooses according to clause type. BPS uses head labels. Changing advanced syntax options generates category labels according to the custom settings.

Under **Advanced**, adjust DP, null D, clause type, CP scope, VP-internal subjects, vP and branching separately. Set direction globally or by phrase category. Direction affects the analysis of complements and the position of silent heads while preserving surface word order. Full X′ and bare projections branch in two. A VP-internal subject needs IP or TP for its higher landing site. If settings conflict, start with the options flagged in the panel.

The editor adds projections only when it recognises the corresponding structure. For example, `not` in `John did not leave.` may appear in NegP, and the predicative complement in `He is happy.` may use PredP. VoiceP, AspP, ModP, AgrP, NumP, DegP and PossP also depend on the analysis. Check meaning, valency and control in context. Compare the controller of PRO in `John persuaded Mary to leave.` and `John promised Mary to leave.`.

Under **Movement**, choose traces or copies. A lower copy appears in angle brackets with an index linking it to the higher constituent. Use **Display** to control indices, arrows, lower copies, empty categories, unary projections, intermediate projections, X⁰ and prime styles. Hidden data remains available. Select an option again to show it. Each preset illustrates one teaching analysis. Ask the assistant to compare other hypotheses. The local rules check computable constraints only. They cannot prove that a full derivation, semantic interpretation or feature system is valid.

### Morphological analysis {#形态分析}

**Morpheme-based** keeps the successive layers of word formation. **Distributed Morphology** separates roots with category evidence from categorising elements. Choose among six frameworks under **Advanced**.

| Framework | What to look for in the tree |
| --- | --- |
| Morpheme-based | Roots, bases, affixes and hierarchical structure, including alternative orders of affixation for the same word |
| Lexeme-based | Word formation relations between lexemes, input and output word classes, and inflected forms |
| Item and Arrangement | Units with evidence for boundaries appear in order. Internal changes and reduplication retain their own structures. |
| Item and Process | An operation on a base and its output, such as `mouse → mice` |
| Word and Paradigm | A complete word form, its lexeme and its current paradigm cell. For example, `went` links `GO` with the past tense. The symbol `?` marks an unresolved feature. Other cells need their own evidence. |
| Distributed Morphology | Roots, categorisers, functional heads and their surface realisations. The tree for `teachers` can show √TEACH, v, n and Num. Vocabulary insertion and the choice of allomorphs still require evidence from the language. |

Set **Analysis language** first and enter the formation steps you know. Try Turkish `ev → evler → evlerim`, Indonesian `buku → buku-buku`, Tagalog `sulat → sumulat` or Arabic `k-t-b → kataba`. The editor records affixation, copying, insertion or interleaving as indicated by the forms you supply. These steps are clues that you provide for the analysis. When you enter a single unsegmented word and press Enter, a local analyser handles each of the 26 languages in the menu. A dictionary loading failure never forwards the word to AI.

## Use the AI assistant in the tree editor {#在树内使用-ai-助手}

Select the speech bubble at the end of the toolbar in the top right of the canvas to open the AI assistant. The icon disappears while the sidebar is open. Select **×** in the sidebar or press Esc to bring it back. On desktop, drag to resize the sidebar. Entering and leaving full screen keeps the conversation and any unsent text. In full screen, press Esc once to close the assistant and again to exit full screen.

Select the pencil icon for **New chat** to start with an empty context and keep your earlier chat. The clock opens **Chat history**, where you can resume a conversation for this tree. **Assistant settings → Clear conversation** removes only the current chat. Opening history or switching chats leaves the tree unchanged and sends no model request.

The tree editor, Writing and the companion on Today share the current profile’s Writing model and reasoning effort. If no Writing model is assigned, the global default applies. Choose a model source under [Settings → AI assistant](https://lingfern.com/settings/assistant).

- **API** Save the key. Add a model from the list or enter its ID and confirm. Then assign the model to Writing.
- **MCP server → External agent** Choose **Copy setup prompt**. Within 5 minutes, send the [prompt](../../../docs/lingfern-agent.en.md) privately to an agent that can make server-side HTTP requests and keep listening for tasks. Keep the session running. After pairing, Lingfern automatically selects the agent and an available model. Check the connection code in the original tab before sending a request. Website pairing requires no local installation. Clients that support only native MCP can use a [separately authorised connection](../../../docs/mcp-clients.md#use-a-native-mcp-connector). OAuth gives the agent no pairing code. Check the authorized client and model in Lingfern before sending a request.

Both sources use the same model picker. A slider appears when you can adjust reasoning effort, and a lightning button appears if the model supports **Fast mode**. Fast mode is off by default and may increase usage or cost. To consult external material, open **MCP server** in the assistant menu. Run tools manually or make them available to the next request. Check the arguments and results each time. Tool output is reference material. It cannot directly edit nodes or change the analytical framework.

- Describe the task in your own words. Ask “Why is this an NP?” for an explanation or “What would change under a DP analysis?” for a comparison. To change the tree, say “Use a DP analysis this time” or “Check this and fix any errors.” To request an independent tree, send the sentence or word form with your requirements. The model may misread an implied request, so check the result.
- In `[S [NP Birds] [VP sing]]`, for example, you can mark the subject function by changing `NP` to `NP-SBJ`. Switching to a DP analysis also requires changing the projections. If you merely rename `NP` as `DP`, validation blocks the edit and keeps the original tree.
- The assistant can work on the whole tree by default. Select a node to limit edits to the **Selected subtree** shown in the input area. A local projection can change just one syntactic constituent. Expand **Applied** or **Changes** in a reply to inspect node changes. You can undo a change from the corresponding reply if it is still the most recent edit. The editor also offers **Undo** and **Redo**.
- A one-off instruction affects only the analysis you receive in that turn. You can say “Use X-bar throughout this chat” or “Use IP for this tree from now on”. A chat preference lasts on the current page. A tree setting stays with its draft.
- **AI review** only reports findings and suggestions. Select a node to locate it. Accept suggestions individually or combine compatible ones. If you see a list of alternatives, you can say “the second one” or “none of them”. Applying a different reading keeps the original tree and other valid alternatives. Select **AI fix** and send the request to correct clear errors. An invalid step stops the entire set of changes.
- In every language, the assistant reviews, corrects and edits according to the tree type and theory on the canvas. Pending analysis settings apply only to a new tree. A subtree with its own theory retains that theory within its scope. Reviews include the internal structure of phrases collapsed into triangles.
- For example, a GB tree keeps its IP even if another analysis uses TP. Changing the category of a head in an X′ tree requires corresponding changes to the intermediate projection and phrase. If an edit would conflict with the current settings, the review retains the explanation and disables the edit. Consider suggestions separately if they conflict when combined.
- Syntax and morphology skills cover parsing, review, editing, explanation and ambiguity. Syntax also offers constituency tests, and morphology offers word formation analysis. Enable or disable tasks and add custom guidance in **Theory → Skills**. Use `/`, `@` or **＋** to select a skill or skill pack for this turn. Built-in names and instructions are in English. You can search in your interface language. Extensions imported in Writing are separate from instructions in the tree editor.
- With a tree or source available, select a skill and send it directly. For example, in the Chinese interface type `/歧义分析`, choose **Structural Ambiguity** or **Morphological Ambiguity**, then press Enter. The assistant explains the readings in the interface language and leaves the tree intact. Selecting a skill alone sends no request. Send the editing skill on its own to fix clear errors. With only source text, use a parsing skill to build the tree. Add instructions if you want to narrow the question or choose the reply language.
- **Assistant settings → Review after generation** is off by default and applies only to the open page. It runs one read-only review after you manually submit a plain word, sentence or phrase and generation succeeds. Typing, dragging, switching modes and importing never trigger it. Automatic and manual reviews preserve the tree. The chat shows readable comments. Only proposals that pass validation have an apply button.
- When you send a request in the chat, the selected API provider or external agent receives the source, current tree, selection, analysis settings, task instructions, pending choices and recent messages. A selection limits where edits can be made. Analysis can still consider the whole tree. For large trees, the request prioritises the selected node, its ancestors and neighbours. The assistant can retrieve more local context once if necessary. The request excludes any draft from before a conversion. Keep credentials out of the source, tree and custom instructions.
- The assistant checks tree connections, the word or word order, references, binding constraints of the current theory and the state of the draft at request time. Invalid data and definite conflicts block edits. Questions of context, alternative analyses and differences in notation are left for review. Stopped or failed requests, stale replies and out-of-scope actions cannot overwrite your work. If tool arguments are invalid, the assistant can request one automatic correction. A read-only review may fall back to a text response from the same model. If the connection drops or a request times out, check your current work before choosing **Retry**.

## Save, transfer and export {#保存迁移和导出}

- Each local profile keeps separate drafts, node selections, chats and undo history for each tree. Depending on available space, reloading restores up to 10 undo and 10 redo steps. After you reload or reopen the editor, you can no longer undo **Clear**. Unnamed drafts and their chats stay on this device. Profile backups exclude chats.
- If another window changes the draft, autosave stops. Before reloading, export the current tree as JSON and copy any input you haven’t turned into a tree. Confirming the reload opens the latest draft saved on this device.
- Choose **Save** and give each analysis a distinct name so you can reopen it from Library history. The list shows the 100 most recent distinct entries across the dictionary, usage, IPA and trees combined. The names `Lesson` and `Lesson.pdf` identify separate snapshots.
- In the Library’s **Lookup history**, select the name to open the default tree. If the saved trees differ, expand **Trees saved under this name on other devices** and use the dates and times to choose a JSON copy to download. Each device contributes at most its last verifiable, undeleted tree, which may be an older draft. Deleting the entry also removes the copies already synced under that name. Download any you want to keep first.
- The profile ZIP includes named snapshots. With sync enabled, snapshots travel with lookup history. Each sync batch can contain up to 250 KiB, including metadata. If a single tree exceeds that limit in a batch of its own, its snapshot stays on this device. Export important trees separately as JSON.
- Eligible saved conversations sync with learning records. To resume on another device, open the same named snapshot and select a conversation under **Chat history**. Sync retains chat text and change summaries. It cannot replay the original editing actions. If a saved tree has no analysis fields, the editor detects its language from the text in the leaves and keeps the original structure and nodes.
- **Copy text** copies only the tree. Dependency trees use one line per item. Other trees use labelled square brackets. The text omits automatic numbering used to lay out repeated labels. When movement arrows are on, copying includes the shared indices needed for phrase movement even if the canvas hides them. Paste a single tree without explanatory lines. Use JSON to keep the structure, theory and display settings.
- If the suggested filename is too long, Lingfern shortens it and adds a short identifier. You can change the filename before saving without changing the tree.
- In **Export**, click the extension next to the file name and select **LaTeX**.
- **Insert the tree in a paper** — Choose **Copy preamble** and paste before `\begin{document}`. Then choose **Copy tree code** and paste where the tree should appear in the text.
- **Compile the tree on its own** — Choose **Copy full document** and paste into an empty `.tex` file, or choose **Download** to save the same source. Compile with XeLaTeX.
- All 26 analysis languages work with a full TeX Live installation. We recommend XeLaTeX or LuaLaTeX. For pdfLaTeX, the browser includes some glyphs and their searchable text in the preamble. After changing labels, download the file again or copy both parts again. If the browser blocks canvas access, use XeLaTeX or LuaLaTeX.

  | Copied environment | Document preamble |
  | --- | --- |
  | `\begin{forest}` | `\usepackage{forest}` `\useforestlibrary*{linguistics}` |
  | `\begin{dependency}` | `\usepackage{tikz-dependency}` |
  | `\begin{tikzpicture}` | `\usepackage{tikz}` |

- LaTeX preserves the current display settings and expanded morphology notes. Superscripts and subscripts in node labels are typeset, and other text is escaped. For movement arrows, stacked dependency arcs or multiple branch labels, TikZ coordinates preserve the layers and direction of the connections. The exporter also uses TikZ for custom colours, fonts, sizes, alignment, level spacing, triangles or leaf connections. Very deep or wide trees scale automatically.
- For an editable copy, export **JSON**. Paste the file contents into the original input field and press Enter to reopen the tree. JSON preserves node IDs, hierarchy, word classes, annotations, relations, analytical conventions, theory and display settings. A converted tree can also contain its earlier draft, so inspect that before sharing. The file excludes chats and keys. Brackets encode only labels and hierarchy. Use SVG, PNG, WebP, JPEG or PDF for display. SVG works well for large trees.
- A tree can have up to 5,000 nodes and 1,000 levels, with up to 200 characters per label. If long source text or notes exceed the assistant’s context or local draft capacity, export JSON first. Imports accept up to 4,000,000 UTF-16 code units, including spaces and line breaks. If the exported file exceeds this limit, keep the original and shorten long notes in a copy before importing it.

## Theoretical references {#理论参考}

The [X′ chapter in Essentials of Linguistics](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/x-bar-theory-introduction/) explains heads and projections. The [chapter on constituency tests](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/identifying-phrases-constituency-tests/) shows how to cross-check constituent boundaries. For DP, see [Abney’s work on the noun phrase](https://dspace.mit.edu/bitstream/handle/1721.1/14638/18147826-MIT.pdf#page=3). For movement, selection, raising and control, see [the MIT syntax notes](https://ocw.mit.edu/courses/24-902-language-and-its-structure-ii-syntax-fall-2003/pages/lecture-notes/). The [Minimalist Inquiries notes](https://ocw.mit.edu/courses/24-952-advanced-syntax-spring-2007/9f8a608c5dbdebc17fad85a6031e7429_minimalist_hdt.pdf) present one account of Merge and Agree.

Compare [Hockett’s models of grammatical description](https://babel.ucsc.edu/~hank/Hockett.pdf#page=1) and [the discussion of theory in Introducing Morphology](https://www.cambridge.org/highereducation/books/introducing-morphology/301B4B3CEB4045756E2112603B719426/theoretical-challenges/D15CDE4D340350614F619B5B31D588A2). For Distributed Morphology, see [Embick and Noyer on the syntax–morphology interface](https://academic.oup.com/edited-volume/28175/chapter-abstract/213049359) and [Marantz’s notes on vocabulary insertion and blocking](https://web.mit.edu/marantz/Public/StonyBrook/MarantzBlckngHO.pdf).

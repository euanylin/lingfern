---
title: "Companion growth and custom artwork"
description: "Review how saved activity contributes to growth and how to create, import, manage and back up custom artwork for the Today companion."
---

Choose a companion under **Settings → Preferences → [Today’s companion](https://lingfern.com/settings/growth)**. The default is a Boston fern. Select **Save & apply** to update [Today](https://lingfern.com/today). Back and Cancel discard unsaved edits. Save or discard changes to your design before updating the site. If the update is blocked, finish editing or resolve any pending drafts and try again.

If another tab switches profiles while you have unsaved edits, the editor stays on the original profile. Save or copy your work before leaving.

Tap the companion or the fern sprout on the introduction page to see it react. Taps, previews and switching companions earn no growth points. Check your records in [History and progress](../../../docs/README.zh-CN.md#readme-history).

## Choosing a companion and changing its appearance {#试一试}

1. In **Gallery**, search by name or filter by plant or animal. Under **Source**, choose Built in or My works. Thumbnails show mature companions. The large preview shows the current profile’s actual stage.
2. Tap the preview to interact. Use **Play** to watch your companion grow, the slider or stage name to pick a stage and the curved arrow to return to your progress. With reduced motion or zero intensity, the play button disappears but manual controls still work.
3. In **Appearance**, pick a palette or select a part and its swatch. Drag in the colour field and along the hue bar, or enter RGB values or a six-digit HEX code. In supported browsers, use the eyedropper to sample the screen. Esc closes the panel. Undo reverses one colour change at a time.
4. The menus include 16 shapes, 20 plant containers or 20 animal accessories, 22 backgrounds and 20 ground options, counting defaults. You can disable idle motion or adjust intensity and glow separately.
5. Each companion keeps its own colours and accessories. Save before switching. Reset appearance affects only the current draft. You can undo up to 20 edits. After saving or applying a custom work, open its **Chat history** to resume a previous design conversation.

On Today, screen readers announce the companion’s name, stage and learning summary.

### Try accessories and scenes {#试戴与场景}

- **Watch a companion grow.** Move the Boston fern from maturity to High summer. A curled tip rises above the fronds and unfurls into a new one. The Wyvern spreads its wings and grows a tail fin. Petals, summer light, falling leaves and frost appear in the background. Your chosen colors stay the same. Set Glow to zero to see the shape change on its own.
- **Try on accessories.** The menu shows a close-up of each accessory on a fully grown animal. The large preview stays at your chosen stage. A Feather brooch can sit on a cat’s ear, at the base of a Pegasus wing or on a phoenix’s breast feathers. Custom animals use the `neck` part as the anchor.
- **Combine scenes.** Try Drizzle with Ripples, Cherry blossoms with Fallen petals, or Northern lights with Sea of clouds. Watch the little rings where raindrops hit the water. Turn off Idle motion to keep click reactions only. Setting Intensity to zero or enabling reduced motion on your device keeps both the companion and its surroundings still.

### Built-in companions {#内置图鉴}

| Category | Companions |
| --- | --- |
| 18 plants | Boston fern, Maidenhair fern, Bird’s nest fern, Staghorn fern, Rabbit’s foot fern, Pine, Maple, Oak, Bamboo, Sunflower, Rose, Lavender, Tulip, Cactus, Echeveria, Lotus, Wisteria, Ginkgo |
| 12 animals | Cat, Dog, Rabbit, Fox, Deer, Panda, Squirrel, Owl, Penguin, Wolf, Hedgehog, Otter |
| 8 Western mythical creatures | Western dragon, Wyvern, Unicorn, Pegasus, Griffin, Phoenix, Cerberus, Jackalope |
| 2 Eastern mythical creatures | Eastern dragon, Nine-tailed fox |

Names follow the interface language. For the Boston fern’s scientific and common Chinese names, see the [RHS cultivar entry](https://www.rhs.org.uk/plants/58296/nephrolepis-exaltata-bostoniensis/details) and the [Xishuangbanna Tropical Botanical Garden, Chinese Academy of Sciences](https://xtbg.cas.cn/2022/wzbc/ylxx_1/201210/t20121025_3666953.html). Lingfern draws every built-in illustration from its own vector paths.

### How growth is calculated {#成长怎么算}

The [progress calculation](../../../src/data/progress.ts) uses valid answers in the current profile. It removes duplicates by exercise, material and question ID, then weights each question by its number of answer slots. A completed regular exercise earns 1 unit. A partially completed exercise earns the corresponding fraction. A completed test earns 3 units in total. Each valid lookup adds 0.02, up to a total of 1 unit. Deleting learning records recalculates the total. Switching companions, syncing the same records again and replaying the preview add no units.

| Learning units | Timeline | Boston fern | Nine-tailed fox |
| --- | --- | --- | --- |
| 0 | 0 | Fiddlehead | Awakening |
| 1 | 0.2 | First light | First steps |
| 3 | 0.4 | Unfurling | Sway |
| 8 | 0.6 | Fresh fronds | Patterns |
| 16 | 0.8 | Green lace | Silken coat |
| 32 | 1 | Verdure | Nine tails |
| 44 | 1.25 | Springtide | Springtide |
| 56 | 1.5 | High summer | High summer |
| 68 | 1.75 | Autumn dew | Autumn dew |
| 80 | 2 | Winter light | Winter light |

The [timeline](../../../src/growth/progress.ts) interpolates between milestones. Playback takes 8 seconds to reach maturity, then 1.6 seconds per season. Each design sets its own stages between times 0 and 1. Built-in companions have five or six. They mature at 32 units and keep growing for four seasons of 12 units each. At 80 units they keep their full Winter light form as the seasons continue in the background. Replay the preview to see the early stages again. The preview leaves your learning history untouched.

## Import and manage companions {#导入与管理}

Open “Import & edit”. “Choose a file” checks the file as soon as you select it. If you paste JSON or SVG, select **Check and preview**. You can rename the work, change its category, preview motion and adjust available colors. “Save to my works” adds a new work to your collection. “Save & apply” also makes it your companion on Today.

- A single **SVG, PNG, WebP or JPEG** can be displayed as is. Controls for bones, leaves or color channels appear only when the work defines them. Use “Add a stage image” to arrange up to 12 images on one canvas. Each image fades into the next. Edit the JSON for custom motion or complex parts.
- A **JSON** file includes all paths and embedded assets. A **ZIP** archive must contain `work.json` at its root. Assets can be embedded in that file or stored separately in `assets/`. Lingfern embeds the assets if separate files would exceed the uncompressed size limit.
- **Importing again.** If the `id` matches a saved work, choose “Update work · Save & apply” to replace and use it, or “Save a copy” to keep both. If the incoming `revision` is lower, only the copy is available. Copies and edited built-ins get a new ID.
- **Export ZIP** and **Export JSON** include the design, its colors and the graphics it uses. To transfer the companion selection, container, accessories, background, ground and animation preferences as well, export a profile backup under “Settings → Backup”.
- **Delete** asks for confirmation. Deleting a work also clears its creation chats. If it was active, the Boston fern returns. Your learning records stay intact.

### Templates and examples {#模板和范例}

Download the [JSON Schema](../../../docs/growth/lingfern-growth-v1.schema.json) and [starter template](../../../docs/growth/lingfern-template.json), or import the [Boston fern](../../../docs/growth/example-boston-fern.json) and [cat](../../../docs/growth/example-cat.json) examples directly. In the template, change `name`, `id` and `colors.leaf`. Then adjust `frames` for the left and right leaves to see how color channels and motion work independently.

### Create a companion with AI {#ai-制作}

Expand **Draft updated** to compare the original and edited designs side by side. Select **Undo** in the reply to restore the previous draft. Previewing leaves your learning progress unchanged. Save or apply the design when you’re happy with it.

- The editor shares its [writing model and reasoning settings](../../../docs/writing.md#ai-and-extensions) with Writing and Structure tree. Add an API key in [Settings → AI assistant](https://lingfern.com/settings/assistant) or [connect an external agent over MCP](../../../docs/writing.md#use-an-external-agent-over-mcp). Choose a model in the creation panel. If the model supports it, you can adjust reasoning effort or select the lightning bolt to enable fast mode.
- To supply reference material with [MCP tools](../../../docs/writing.md#imported-extensions), open **MCP server** in the creation panel and connect an approved service. Run a tool manually or select the tools the model may choose from on the next request. Confirm the arguments and results each time. External images never download automatically. Tools cannot write directly to your design or progress records.
- Choose **Start from scratch** or **Use this work**. Describe the companion you want or specify the part, color, stage or motion to change. The assistant can ask one follow-up question. Supply the missing detail or select **You decide**. The result opens as a draft. You can continue the conversation, undo, stop or retry.
- In **Start from scratch**, you can discuss colors or composition without changing the design. Follow-up requests can include recent messages from this temporary discussion. They exclude the open design and its chat history. Changing the creation mode or model clears the temporary discussion.
- With **Use this work** selected, ask “What colors does this design use?” The answer stays in the chat and the draft stays as it was. Say “Make the leaves a little lighter” to edit the draft. To limit changes, try “Only change the colors”, “Only adjust the motion” or “Only edit the part named left”. Replace left with a part ID from the design’s JSON. Changes outside the recognized scope stay out of the preview.
- When you send a request, the selected API provider or external agent receives your description and the required context. Requests based on the current work include its declarative structure and SVG. Existing bitmaps stay as references by default. Before opting to send images, review them and check that the model accepts image input. API requests carry the key in the request headers. An external agent runs the task in the chosen client and uses that account’s quota. Output length, image support and quality vary by model.
- If a native tool receives invalid arguments, the assistant can retry once within the same draft. An out-of-scope action stops the operation. If validation still fails, check the indicated asset or field. Only clicking **Send the validation error for repair** attaches the rejected text and error. Handle long input, binary packages and potential credentials locally first. A design that fails validation is never applied automatically.
- Without a connected model, enter your description and choose Copy creation prompt. Paste it into a new chat. If you’re adapting an existing companion, attach its file or a reference image. Paste the returned JSON alone into Import & edit. The prompt uses the [same rules, template and format definitions](../../../src/growth/instructions.ts). Check your own text for private information before copying it.
- Designs combine SVG, paths and existing images. Text models can generate vector paths directly. Lingfern does not automatically call a separate bitmap generation service. For complex designs, edit one part at a time. Each request belongs to the current draft. Switching works, stopping the request or leaving the creation panel invalidates pending replies.

## Artwork file format {#作品格式}

Use UTF-8 JSON. Field names and enum values are case sensitive. Read the following alongside the [structure and semantic checks](../../../src/growth/work.ts). JSON Schema checks the structure. Runtime checks also cover the graphics, safety, parent and child references, time order and total resource limits.

| Field | Requirements |
| --- | --- |
| `format`, `version` | Use `lingfern.growth` and the integer `1`. The importer rejects unknown formats and keeps the original. To upgrade, explicitly convert to a supported format and validate again. |
| `id`, `revision` | The ID must start with a lowercase English letter. Use 1–48 lowercase English letters, digits, underscores or hyphens. The names `constructor` and `prototype` are reserved. The revision must be an integer from 1 to 1,000,000. Keep the same ID and increase the revision when updating the design. |
| `name`, `category` | Use 1–64 characters for the name. Choose `plant` or `animal` as the category. The optional fields `author`, `source` and `license` allow up to 100, 300 and 160 characters respectively. They are for attribution only. |
| `viewBox` | Supply four values `[x, y, width, height]`. The origin coordinates must stay within ±4096. Width and height range from 1 to 4096. Try `[0,0,240,180]` and leave room for swaying, unfurling leaves and outstretched wings. |
| `stages` | Use 1–12 entries of the form `{at,name}`. Times must increase strictly from 0. For multiple stages, the last time must be 1. Each name allows up to 64 characters. A design with multiple stages must change pose or path before maturity. A single stage stays static as progress changes. |
| `thumbnail` | A time from 0 to 2 for the static thumbnail. |
| `colors` | Up to 16 channels. Each key is an identifier and each value is a color in the form `#RRGGBB`. Reference every channel using a binding such as `$leaf`. If there are no channels, use `{}`. |
| `parts` | Use 1–96 parts. Each `id` must be unique within the design. Define parents before their children. The `parent` field is optional. Maximum depth is 8. Siblings render in declaration order, each followed by its children. An empty group must have children. |
| `parts[].pivot` | The optional center of rotation and scaling defaults to `[0,0]`. Coordinates must stay within ±4096. The `neck` part anchors animal accessories. For plants, the vertical center of the root group `canopy` can mark the soil line. Keep it within the bottom 40% of the canvas. |
| `parts[].paths` | Up to 100 paths per part. The restricted SVG path `d` allows up to 8192 characters. Supply `fill` and optionally `stroke`, `width` and `opacity`. Use a color channel, a six-digit HEX color or `none`. Supply a stroke color if the fill is set to none or you specify a width. Stroke width must be greater than 0 and at most 40. It defaults to 1. Opacity ranges from 0 to 1. |
| `paths[].morph` | Use `{d,from,to}`. Both paths must have the same commands in the same order and matching argument counts. Bézier curves are allowed. Elliptical arcs (A/a) are forbidden. Set 0 ≤ `from` < `to` ≤ 2. The transition follows a smooth curve. |
| `parts[].frames` | Keyframes are optional. If supplied, use 1–16 per part. The `at` values must increase strictly within 0–2. Offsets `x,y` range within ±512. Rotation `angle` ranges within ±360 degrees. All default to 0. The scale factors `sx,sy` range from −3 to 3. The `opacity` range is 0–1. All three default to 1. Values interpolate linearly between frames and hold the nearest endpoint outside the interval. Scale and rotate around the center, then translate. |
| `parts[].motion` | Each part can have one track per trigger. Set `trigger` to `idle` for a looping idle motion, `tap` for a single interaction or `grow` for a single growth animation. Supply `ms` as an integer from 250 to 20000. The `delay` field defaults to 0. Idle motion can use a phase offset of 0–5000 milliseconds. One-shot motion can last up to 3000 milliseconds with a delay of up to 800 milliseconds. |
| Motion parameters | Choose `easing` from the default `sine`, a gentle rebound `soft` or a blink `blink`. The amplitude limits are ±512 for `x,y` and ±45 for `angle`. The additional scale amplitudes `sx,sy` range from −1 to 0.5. Use `bend` within ±15 only for paths made of absolute M/L/Q/C/S/T/Z commands. At least one amplitude must be nonzero. |
| `parts[].effect`, `variant` | Use the optional `effect: true` for details that can be disabled. Existing designs keep the legacy `variant` layer markers `standard` and `alternate`. Put essential graphics on unmarked parts in new designs. Each layer must show the main subject at the start even with Glow off. |
| `assets`, `parts[].asset` | The optional dictionary can have up to 12 keys. Use `asset` to reference each image by key at least once. Images are centered and scaled proportionally to fit the canvas. JSON accepts raw SVG strings and bitmap data URLs starting with a prefix such as `data:image/png;base64,`. It also supports `image/webp` and `image/jpeg`. For separate assets in a ZIP archive, name each file after its key, for example `assets/leaf.svg`. Other supported extensions are `.png`, `.jpg`, `.jpeg` and `.webp`. |

### Common validation issues {#常见校验问题}

- **Size or complexity.** The unpacked design can use up to 2,000,000 bytes. ZIP files can use up to 2,065,536 bytes. Each embedded asset can contain up to 1,500,000 characters. SVG source also has a limit of 1,500,000 bytes. Each bitmap can be up to 4096 pixels on either side and 4,194,304 pixels in area. The combined limit is 8,388,608 pixels. Compress source images, reuse assets and simplify dense paths.
- **Paths or hierarchy.** A design can declare up to 420 paths and 96 motion tracks. The combined limit for path commands and numbers is 18,000. Within that total, source paths using bend or morph may account for up to 1,800. Embedded assets share a limit of 450 nodes. Each reference counts the full node count of an SVG or one node for a bitmap. Simplify curves and reduce nesting.
- **Asset names and content.** Correct the indicated key, extension or reference. Archives may contain only the root configuration and declared assets. The importer checks the directory, unpacked size, CRC, actual image encoding and whether the image decodes. Export a still frame from an animated PNG or WebP first.
- **SVG** supports basic shapes, paths, groups, definitions, gradients, masks and clipping. Keep `viewBox`. Convert text to paths and remove scripts, events, style sheets, external URLs and nested SVG. Use `url(#id)` for local references. Both the source and the sanitized result must pass the [allowlist](../../../src/growth/assets.ts). Each render gets a separate reference prefix.
- **Save conflicts.** If another tab has changed the data, reopen the work before editing. To keep a custom work, export it or save a copy first. Export a copy before deleting.

## Backup, offline use and sync {#备份离线和同步}

| What to keep | How to transfer it |
| --- | --- |
| One editable design and its assets | Export JSON or ZIP from the editor. Import it on the new device and preview it before applying. |
| Your selected companion, appearance, designs, images and learning records | Export a profile ZIP from [Settings → Backup](../../../docs/README.zh-CN.md#readme-backup). After restoring it, switch to that profile to check it. |
| Creation chats saved with a custom work | Enable [Automatic sync](../../../docs/README.zh-CN.md#readme-sync), wait for the original device to finish syncing, then open the same profile and work on the other device. |

[Profile storage](../../../src/data/garden.ts) keeps the selection and appearance, design data, image assets and learning records separate. It revalidates settings before writing. Assets use 126,000-byte chunks addressed by SHA-256 so identical content can be reused. On commit, an IndexedDB transaction compares event revisions and writes the assets and index together. When adding new chunks, the combined encoded size of retained and new companion chunks in the profile must stay within 16,000,000 bytes. Available browser storage and the overall profile limit also apply.

Profiles without companion settings use the Boston fern (`boston-fern`). When Lingfern reads the saved ID `fern`, it recognises the same plant and leaves the original sync batches and hashes intact. The app can import older backups. It chooses the export format according to the designs and sync records in the profile, including tree presets and submitted answers. Check that the receiving device can import the file before removing the original data. Keep the profile ZIP safe. It contains your designs and images and is unencrypted.

GitHub sync sends the companion index and assets in dedicated batches. Selections and appearance merge by logical time. The highest complete revision after the most recent deletion takes priority. If assets arrive late or fail validation, Lingfern keeps a readable earlier copy when available and otherwise shows the Boston fern. Missing chunks or invalid designs stop profile export. Keep your local data, retry sync or restore a complete design package, then check the design before exporting again. Cleanup only affects unreferenced local data in unsealed batches. Deleting a design leaves sealed batches and remote repository history intact.

Growth records store the exercise type and the number of answer slots per question. With valid synced answer summaries, a device can calculate growth even without the original questions. Deletion markers and timestamp checks still apply. For older records, sync once more from a device with the complete exercise. For long external exercises, the calculation waits for all batches of question weights. Drafts can sync with exercises and count toward growth only after submission.

Saving or applying a custom design also saves completed chats about it. Automatic sync sends chats in separate batches. To continue on another device, select the same design and open **Chat history** in the editor. Unsent descriptions, reference attachments, model keys, temporary repairs and undo history stay out of chat sync. The profile ZIP excludes chats. Git history may retain earlier copies after you clear them.

After you install the site for offline use while connected, you can open cached pages and open, edit, apply and export locally saved works offline. Remote model requests and GitHub transfers still need a connection. Backups provide an independent recovery option.

## References and credits {#参考资料与署名}

The table links to specific commits and identifies each source, its license and how Lingfern uses it. See the [lockfile](../../../package-lock.json) for installed dependencies.

| Project or documentation | Commit date (UTC) | Code license | Reference file and scope |
| --- | --- | --- | --- |
| [tonybaloney/vscode-pets](https://github.com/tonybaloney/vscode-pets#readme) | [2026-11-10](https://github.com/tonybaloney/vscode-pets/commit/c9ed4f736bda011f361e052e252b947928501d68) | [MIT](https://github.com/tonybaloney/vscode-pets/blob/c9ed4f736bda011f361e052e252b947928501d68/LICENSE) | [pets.ts](https://github.com/tonybaloney/vscode-pets/blob/c9ed4f736bda011f361e052e252b947928501d68/src/panel/pets.ts) inspired the way grouped parts switch motions. Designs use idle, interaction and growth tracks in place of a separate sprite state machine. |
| [nylki/lindenmayer](https://github.com/nylki/lindenmayer#readme) | [2024-07-03](https://github.com/nylki/lindenmayer/commit/94939c5f9de8de886665f382b4ea55b75192f3bf) | [MIT](https://github.com/nylki/lindenmayer/blob/94939c5f9de8de886665f382b4ea55b75192f3bf/LICENSE) | [lindenmayer.js](https://github.com/nylki/lindenmayer/blob/94939c5f9de8de886665f382b4ea55b75192f3bf/lindenmayer.js) informed the branching order. Built-in plants generate leaves and branches at a bounded depth. Designs contain data only and cannot run scripts or recursive grammars. |
| [svgdotjs/svg.js](https://github.com/svgdotjs/svg.js#readme) | [2026-12-11](https://github.com/svgdotjs/svg.js/commit/53802de90ffde1ea4c97f5243c750a4a1e609969) | [MIT](https://github.com/svgdotjs/svg.js/blob/53802de90ffde1ea4c97f5243c750a4a1e609969/LICENSE.txt) | [Runner.js](https://github.com/svgdotjs/svg.js/blob/53802de90ffde1ea4c97f5243c750a4a1e609969/src/animation/Runner.js) informed the timeline and transform origins. React preserves the SVG hierarchy and updates only the attributes that change. |
| [motiondivision/motion](https://github.com/motiondivision/motion#readme) | [2026-12-11](https://github.com/motiondivision/motion/commit/e8b778f696cc243e930c4030bce1367a9849ed44) | [MIT](https://github.com/motiondivision/motion/blob/e8b778f696cc243e930c4030bce1367a9849ed44/LICENSE.md) | [JSAnimation.ts](https://github.com/motiondivision/motion/blob/e8b778f696cc243e930c4030bce1367a9849ed44/packages/motion-dom/src/animation/JSAnimation.ts) informed the playhead and easing. The site’s spring and a shared frame clock advance preview controls and graphics together. Ongoing motions continue across season changes. |
| [SVG-Edit/svgedit](https://github.com/SVG-Edit/svgedit#readme) | [2026-12-07](https://github.com/SVG-Edit/svgedit/commit/e6088422840858c1d6d2c4f2e894a38facd2f570) | [MIT](https://github.com/SVG-Edit/svgedit/blob/e6088422840858c1d6d2c4f2e894a38facd2f570/LICENSE-MIT.txt) | [svgcanvas.js](https://github.com/SVG-Edit/svgedit/blob/e6088422840858c1d6d2c4f2e894a38facd2f570/packages/svgcanvas/svgcanvas.js) informed grouping and import. The editor provides parameters, layered JSON, validation and previews without embedding a general vector editor. |
| [cure53/DOMPurify](https://github.com/cure53/DOMPurify#readme) | [2026-12-12](https://github.com/cure53/DOMPurify/commit/c88b45ee28df64abdf8754ccf22ea9ea7939a1e6) | [Apache-2.0 or MPL-2.0](https://github.com/cure53/DOMPurify/blob/c88b45ee28df64abdf8754ccf22ea9ea7939a1e6/LICENSE) | [purify.ts](https://github.com/cure53/DOMPurify/blob/c88b45ee28df64abdf8754ccf22ea9ea7939a1e6/src/purify.ts) uses the existing DOMPurify dependency. Both before and after sanitizing, Lingfern checks tags, attributes, references and complexity. It then generates SVG from the restricted data. |
| [ajv-validator/ajv](https://github.com/ajv-validator/ajv#readme) | [2026-04-24](https://github.com/ajv-validator/ajv/commit/f177fe323420ccb23e1a79445fd470cbf80aee7c) | [MIT](https://github.com/ajv-validator/ajv/blob/f177fe323420ccb23e1a79445fd470cbf80aee7c/LICENSE) | [core.ts](https://github.com/ajv-validator/ajv/blob/f177fe323420ccb23e1a79445fd470cbf80aee7c/lib/core.ts) inspired the structured validation errors. The existing Zod dependency generates JSON Schema 2020-12. Additional checks cover graphics and timing without adding a browser validation library. |
| [101arrowz/fflate](https://github.com/101arrowz/fflate#readme) | [2026-12-07](https://github.com/101arrowz/fflate/commit/cdd3dcc97a2441145b8195fdf11119e9275e95c4) | [MIT](https://github.com/101arrowz/fflate/blob/cdd3dcc97a2441145b8195fdf11119e9275e95c4/LICENSE) | [index.ts](https://github.com/101arrowz/fflate/blob/cdd3dcc97a2441145b8195fdf11119e9275e95c4/src/index.ts) uses the existing fflate dependency. A local worker handles ZIP files and limits the directory structure, asset types and unpacked size. |

Lingfern draws all built-in vector artwork in-house. Some reference projects have separate attribution or license requirements for images. For example, see the [vscode-pets asset credits](https://github.com/tonybaloney/vscode-pets/blob/c9ed4f736bda011f361e052e252b947928501d68/README.md#credits). For dependency notices, see [Licensing](../../../LICENSING.md). When importing or sharing someone else’s design, retain the applicable attribution and license information.

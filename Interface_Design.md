# Lingfern Interface Design

This specification owns responsive layout, interaction states and accessibility. [The product plan](Product_Plan.md) owns teaching, data and security. Use [AGENTS.md](AGENTS.md) for project constraints, the [brand guide](docs/brand-assets.md) for artwork and [implementation status](IMPLEMENTATION_STATUS.md) for code and evidence.

Dimensions assume a 16px root. Let typography and layouts scale, keeping borders and SVG geometry appropriate to their function. Localize example copy under Section K.7 and use only confirmed course, audio, data and network states.

## Contents

1. Overall direction
2. Design rules
3. Design parameters
4. Growth fern and learning records
5. Navigation
6. Page-by-page specifications
7. Components
8. Responsive rules
9. Dark theme
10. Motion
11. Accessibility
12. Current surface structure
13. Implementation decisions and acceptance

---

## A. Overall Direction

### A.1 Visual Language

1. **Organise information through typography.** Use the installed serif heading stack across interface languages. Controls, explanations and the reading passage use the inherited system sans-serif stack. Warm filled surfaces distinguish practice, reference, records and settings areas; cards and controls have no decorative outlines or shadows. Retain visible keyboard focus and semantic evidence boundaries.
2. **Preserve the existing brand.** Keep the complete fern symbol in `public/icon.svg`, with its original geometry and proportions. Use the same source directly or as a CSS mask; do not restore handwritten lettering or personal signatures.
3. **One growth fern.** Retain a related botanical visual in the centre of the introduction's Today preview and Today. No large plants on Learning, Check, or Settings. The fern represents saved activity; it is not a proficiency score.
4. **Use palette tokens on quiet surfaces.** The logo and growth fern retain their mode-specific brand accents. Keep body surfaces subdued and readable, and preserve the translucent navigation backdrop. Section I owns palette behaviour.
5. **Prioritise reading and action.** Growth imagery must not delay the main action. Long-form reading, touch, keyboard access, offline status, and save feedback take precedence over decoration.
6. **Every state has text.** Correctness, assistance, sync, and downloads have explicit wording and shapes; colour, animation, or leaf counts must not be the sole explanation.
7. **Levels describe material targets.** Use `Practising with B1-targeted material`, not “You are B1”. Initial self-report sets a starting point; it does not create an “evidence-backed” mature high-level plant.
8. **Use small, purposeful motion.** Preserve accepted continuous fern/resting motion. Overlay and feedback transitions can be skipped. Reduced motion uses static states. No watering, wilting, XP, streak rewards, or level-gated courses.

### A.2 Design Decisions

| Question | Implementation decision |
|---|---|
| How to draw the fern | Keep one rooted skeleton with a curled tip and narrow filled pinnae. Vary the stem and each side continuously with saved activity. |
| Relationship to the logo | Share restrained colour, soft curves, and the fiddlehead motif. The growth fern is a page illustration, not a replacement or enlarged transformation of the logo. |
| Plant placement | Centre the fern within its Today region and the Introduction preview. Practice sits to its left on wider screens. On mobile the fern comes before the daily quote and Practice. History contains the record list. |
| Paper texture | None. A paper-like quality comes from whitespace, background, typography, and fine lines. |
| Avoiding lifestyle-brand associations | No potted scenes, coffee imagery, hand-drawn decorative arrows, or green slogans. State reading/listening clearly on the first screen and keep task data and controls explicit. |
| Progress visualisation | Today shows saved activity through the growth fern; History shows compact session and response records without aggregate statistics or a goal matrix. No fabricated total score, radar chart, or confidence labels without a model. |
| One plant or two | One: reading on the left, listening on the right. This indicates different record distributions, not “deficiency” or “falling behind”. Text and lists carry the full meaning. |
| Initial self-report | Show “Your chosen starting point” separately. Do not draw a mature plant as though evidence exists; without records both sides remain at the initial fiddlehead. |
| Containers | Settings/records/imported-task lists use existing surfaces; players/questions/overlays use functional panels, without arbitrary card percentages. |
| Scroll-hiding navigation | No directional auto-hide. Keep the top and existing mobile bottom navigation viewport-fixed, including short screens and input focus; reserve measured clearance and preserve native scrolling. |
| Plants in Learning | No growth fern, watermark, or decorative baseline. Retain only the standalone logo symbol in the Session Bar. |
| Six forms and CEFR levels | Course illustrations may pair six forms with A1–C2 target descriptions. Personal growth derives from saved activity under Product Plan 6.8; the two mappings are not equivalent. |

---

## B. Design Rules

1. One primary action per decision area. The same start action may recur at a page's beginning and end, but competing Primary buttons must not crowd the first screen.
2. Use filled surfaces and spacing for page-level groups. Follow the owning popover, drawer or dialog for its border, shadow and backdrop. Retain accessible focus and error indicators.
3. Prefer the shared spacing scale while allowing optical adjustment, text metrics, and SVG coordinates. Do not prohibit values so rigidly that real typography becomes impossible.
4. Today retains the most recently answered active practice emphasis through its single primary action without a tag; without answered active work, all Start actions use the secondary filled style. Do not fabricate a diagnosis or duplicate explanatory prose.
5. Express material levels, self-report, completed records, and validated proficiency estimates separately. The interface cannot create confidence categories or advancement thresholds.
6. Limit English reader text to 68ch within the available column, as specified in C.3. Shorter phone lines are acceptable; do not impose a minimum character width that causes horizontal overflow.
7. Learning/check tasks contain no unrelated recommendations or plants. Generated Test uses the shared practice preview; retained strict checks do not preview passages. Record exposure when text actually appears and do not treat previewed roots as unfamiliar independent evidence.
8. Distinguish waiting, success, and failure for asynchronous work. Saving and sync have separate states. After failure, do not continue showing “Recorded”.
9. Offline is normally neutral. Explain not-downloaded, corrupt-file, decoding, and save failures separately rather than calling them all poor connectivity.
10. Graphical states have text equivalents. Scope single-character shortcuts to their owning component as described in K.2. Mobile users never rely on hover or swiping as the sole means of completing an action.
11. Fixed-height specifications mean minimum heights. Text enlargement, long Chinese labels, software keyboards, and landscape orientation must not crop text, logos, or primary actions.
12. Production screens show actual content and results. Example data is for development only and cannot substantiate “Certified”, “Synced”, or “Course complete”.

---

## C. Design Parameters

The C.1/C.2 tables retain the original Fern visual reference. Current selectable palettes and independent display modes are specified in Section I and implemented by the shared token files; Default is the current default palette. Do not apply Fern reference values to every palette.

### C.1 Light Theme

The C.1/C.2 tables retain the original Fern reference palette. Default and the other palettes use the current overrides in `public/palettes.css`; Section I owns selection, mode and brand-color behavior. Do not apply these Fern reference values to every palette.

| Role | Colour | Use |
|---|---|---|
| Page | `#F7F6F2` | Main warm-white background |
| Sunken surface | `#EFEDE6` | Previews, subtle hover, secondary areas |
| Raised surface | `#EFEDE7` | Players, question panels, overlays |
| Primary text | `#242A25` | Body text and headings |
| Secondary text | `#4F5750` | Lead copy and supplementary information |
| Muted text | `#5F675F` | Time, sources, status; still readable |
| Decorative divider | `#E6E3DC` | Fine rules not needed to identify controls |
| Default divider | `#D6D3CA` | List and container separation |
| Control border | `#7A827A` | Inputs and form fields that require a visible edge |
| Focus ring | `#3A4E40` | 2px outer ring with 2px background gap |
| Text on accent | `#1F1E1D` on `#A8BBA3` | Primary-button text |
| Evidence highlight/annotation | `#EFE5C4` / `#8C6D1F` | Material evidence after submission, not decorative backgrounds |

#### Sage Scale

| Role | Colour |
|---|---|
| Lightest selection fill | `#EEF2EC` |
| Secondary selection fill | `#DDE6DA` |
| Decorative baseline/track | `#C3D1BF` |
| Light leaves | `#A4B99F` |
| Supporting botanical colour | `#7F9A80` |
| Primary brand colour | `#536F5B` |
| Hover | `#465E4D` |
| Active/focus | `#3A4E40` |
| Dark accent text | `#2C3B31` |

The scale supports illustrations and states; every page need not show every shade. If pale leaves carry information, provide sufficiently dark outlines and corresponding text. Low-contrast fill cannot be the only signal.

#### Semantic Colours

| State | Text, icons, and identifying borders | Light background |
|---|---|---|
| Correct/success | `#2F6644` | `#E4EFE6` |
| Error | `#9E3F2E` | `#F6E6E1` |
| Warning | `#7F5A10` | `#F5EDD8` |
| Information | `#3C5B70` | `#E5ECF1` |

Show correctness with the ✓ or × symbol and a localized result label. Keep the result understandable without colour. The paler semantic borders in the supplied design may be decorative only; use the darker colours above for required state boundaries.

### C.2 Dark Theme

| Role | Colours |
|---|---|
| Page/sunken/raised/overlay | `#1F1E1D` / `#1F1E1D` / `#262624` / `#30302E` |
| Primary/reading/secondary/muted text | `#F5F4EE` / `#F5F4EE` / `#B9CBB3` / `#A3A199` |
| Decorative/default/control borders | `#3A3936` / `#3A3936` / `#778177` |
| Accent/hover/focus | `#A8BBA3` / `#97AB92` / `#B9CBB3` |
| Text on accent | `#1F1E1D` |
| Light/dark selection fills | `#EEF2EC` / `#343C31` |

See Section I for full combinations. A passing contrast result on one background does not establish compliance on every nested background.

### C.3 Font Stacks and Languages

| Use | Current typography |
|---|---|
| Headings | `--font-heading` in `public/ui-tokens.css` combines installed CJK and Latin serif fonts. The base H1–H3 styles use this token at weight 600. Follow explicit component overrides. |
| Interface body, controls and reading passages | The shared system sans-serif stack includes Segoe UI, PingFang SC/TC and Microsoft YaHei fallbacks. |
| Timecodes | Use tabular figures so elapsed time can update within a stable width. |

Use installed fonts. Mark interface and English material languages separately and preserve browser text enlargement.

English reader body text uses book-like inter-word justification with a natural start-aligned last line, including lines ending at an original hard break. Limit the reading measure to 68ch within the available column. Retain native English hyphenation and emergency overflow fallback; prefer words of at least six letters with at least three letters on each side of an automatic hyphen. Use supported WebKit limits, including a two-line consecutive-hyphen limit, as progressive enhancement. Keep existing font, size, line height, paragraph spacing, source text and annotation offsets; do not insert soft hyphens into saved material. Other languages, headings, question controls and explanations retain their own alignment.

Preserve the active component’s heading weight and natural spacing in mixed-language text. System glyphs vary by platform.

### C.4 Type Scale

| Role | Current shared or workspace style |
|---|---|
| Base H1 / H2 / H3 | 1.875rem / 1.3125rem / 1.125rem at weight 600. A component may override the shared size, face or weight. |
| Reading material title | 1.5rem with 1.4 line height. |
| English reading passage | 1rem with 1.85 line height and 20px bottom margin per passage block. |
| Workspace question and separate completion source sentence | Use the existing question and sentence selectors in `src/app/MaterialWorkspace.css`. The source sentence uses the heading font and preserves line breaks. |

Use the nearest existing screen for supporting text, captions, headings and controls. Let containers grow when the reader enlarges text.

### C.5 Spacing and Shape

Default spacing: **4, 8, 12, 16, 20, 24, 28, 32, 40, 48, 56, 64, 72, 96, 128**. Base the scale on 4, but allow 1px borders, 2px focus gaps, font metrics, and optical SVG adjustments. Do not make natural text/button layout impossible by banning every other value.

Use a shared page-start gap from the fixed navigation bottom to the first visible title or action of 44px at widths of 768px and above and 20px below 768px. Reuse one CSS spacing value for normal pages, Reading/Listening, starting choices and the introduction preview contents. Remove extra leading container/title margins instead of stacking them. The introduction outer canvas uses the same top inset from the viewport; keep horizontal gutters, bottom clearance, inner-section spacing, scrolling and fixed navigation intact.

| Use | Value |
|---|---|
| Inline icon/text gap | 8 |
| Label-to-control / option gap | 8–12 / 8 |
| Component padding | Desktop 24, mobile 20; overlays desktop 32/mobile 24 |
| Section gap | Desktop 64, mobile 40–48 |
| Landing chapter gap | Desktop 96, mobile 64 |
| Rounded-rectangle radius | Shared `--corner-radius` token (16px), with component-specific exceptions |
| Controls, panels, popovers, modals and sheets | Same radius; joined edges may have square inner corners |
| Pill shape | Filters and round play buttons only, not every card |
| Default border | 1px for inputs and structural dividers; buttons use solid fills |
| Selected option | Use the owning control’s selected fill and check. Workspace answers keep their checked input visible. |
| Focus | Retain the control’s keyboard focus treatment. Depending on the component this is an outline, contrasting fill, or field boundary. |

No floating shadows on page content. Popovers may use `0 1px 2px rgba(36,42,37,0.06), 0 8px 24px rgba(36,42,37,0.10)`; modals/drawers may use `0 2px 4px rgba(36,42,37,0.06), 0 24px 64px rgba(36,42,37,0.16)`. Prefer overlay colour plus border in dark mode rather than heavy black shadows.

### C.6 Layout

| Item | Specification |
|---|---|
| Main content maximum | 1120 |
| Settings / first-run maximum | 760px / 560px |
| Standalone dictionary body | Maximum 760px |
| Reading measure | Maximum 68ch, constrained by actual column width; no forced 45ch minimum on small screens |
| Ordinary main content width | Cap at 1120px. The shell reserves 96px of total width at 1200–1439px, 64px at 768–1199px, 40px at 375–767px and 32px below 375px. Headers and full-bleed views own their insets. |
| Reading columns | At 1200px and above, give material and questions flexible 1.15fr and 1fr columns with a 32px gap. Listening stays in one column. |
| Global header and Session Bar | Base header minimum 72px, mobile 64px. Reserve the actual rendered height when labels, zoom or safe areas increase the space required. |
| Mobile global bottom navigation | 64 + safe area |
| Narrow learning controls | Reading uses the bottom answer sheet below 1200px with clearance for its measured height and the safe area. Listening keeps its actions in the single-column workspace. |
| Dialog and drawer sizes | Follow the owning component. The compact update confirmation is 400px wide, constrained to viewport width minus 32px. TaskDetail has its own desktop drawer and full-screen mobile layouts. |
| Reading selection dictionary / AI handoff | Use a viewport-bounded nonmodal popup for selection lookup and an inline disclosure for the handoff in completed ordinary Practice. |
| Reading answer sheet | Open at 70% of the visible viewport, clamped between the available minimum and a top edge at least 24px below the visible header. Recalculate on keyboard and viewport changes. |
| Hit targets | At least 44×44; primary touch buttons 48–52 high |

There is no fixed `ch`-to-pixel conversion; test actual fonts. Count annotations, scrollbars, and borders in available width rather than adding a 40px paragraph gutter outside 1120 and causing overflow.

### C.7 Motion and Contrast Calculations

Filled buttons transition their background, text and transform over 160ms. Use the duration defined by the owning overlay or disclosure in Section J. The personal fern retargets continuously. The Introduction preview has a reversible 1.6-second timeline. See Section J. Reduced motion switches directly, without compulsory fading or sliding.

The following are **sRGB calculations for specified opaque colour pairs**, not whole-page browser tests or accessibility certification. Generally check body text against 4.5:1 and important control boundaries against 3:1. Fine lines, transparency, and neighbouring backgrounds still need actual testing.[UI1][UI2]

| Foreground/background | Contrast, rounded for display only |
|---|---:|
| `#242A25` / `#F7F6F2` | 13.55:1 |
| `#5F675F` / `#F7F6F2` | 5.41:1 |
| `#5F675F` / `#DDE6DA` | 4.57:1 |
| `#FBFAF7` / `#536F5B` | 5.30:1 |
| `#7A827A` / `#F7F6F2` | 3.66:1 |
| `#7A827A` / `#DDE6DA` | 3.09:1 |
| `#778177` / `#262624` | 3.75:1 |
| `#F5F4EE` / `#1F1E1D` | 15.10:1 |

The final two rows use Fern’s dark control border on its raised surface and Fern’s reading/UI text on its page background. They do not cover translucent overlays or other nested surfaces.

---

## D. Growth Fern and Learning Records

### D.1 Shared Fern Geometry

The ostrich-fern illustration uses a curled fiddlehead and narrow, filled pinnae on one shared skeleton. `src/core/fern.ts` owns the geometry. `src/app/Fern.tsx` renders a 240 × 180 SVG with its root anchored at (120, 171). The stem morphs continuously from the coiled shape toward an open frond. Each side reveals up to twelve pinnae according to its own activity. The stem is a round-ended 5-unit stroke and the leaves are filled paths.

### D.2 Separate Course Presentation from Personal Growth

**Course illustrations** may pair six illustrative forms with A1–C2 teaching goals. These illustrations are separate from personal data and do not require a catalogue or six-level landing page. Do not promise “from zero to complete fluency” or “understand any text”. The introduction preview animates the shared fern without implying the visitor's personal level.

**Personal growth** follows Product Plan6.8’s saved-activity display (maintainer correction2026-10-12): full Test/check3, practice1, unfinished sessions proportional to distinct saved answers at practice weight; unique reference entries0.02, capped at1 total. Reading is left and listening right. The `x / (x + 24)` curve grows quickly early and progressively slower later. Preserve one skeleton and smooth motion; do not infer CEFR, mastered goals or ability from the drawing.

Canonical session/answer deduplication, exact snapshot coverage, retained-record deletion and sync recovery determine the current state. The same question’s multiple saves within one session do not multiply growth; legitimate repeated sessions remain activity. Zero saved work and no reference history show the initial fiddlehead. Starting-level self-report, streaks, time and FSRS parameters do not add growth. No inactivity decay; deletion may reduce growth. Preserve last-known reference state on read failure with the existing error.

### D.3 Copy and Legend

Expose the personal fern’s activity summary through its accessible name. Today and Introduction show the fern without a hover tooltip. Keep the accessible summary concise in all fourteen interface languages: reading/listening session counts, lookup count, number of full tests, and “Activity, not proficiency.” Do not introduce points, level-up targets, rewards or a second plant in History. Task/goal records retain their precise assistance, correctness and distinct-material evidence separately.

### D.4 Use by Page

| Page | Placement and size | Behaviour |
|---|---|---|
| Introduction | Within the actual Today preview, preserving its component proportions | Shared decorative growth timeline; Start stays usable. No personal records or level conclusion. |
| Today | Centre near the date/heading; responsive size keeps training controls usable | History opens from the right end of the Practice heading; no plant-linked record jump or duplicate fern in History. |
| Learning/Check/Settings | No growth fern | Necessary logo symbol only. Feedback says “Record saved”, not a decorative leaf reward. |

Mobile uses the same geometry and activity values in a smaller display area. Expose the activity summary through the graphic’s accessible name at every size.

### D.5 Implementation and Motion Budget

Keep path construction in `src/core/fern.ts` and rendering in `src/app/Fern.tsx`. When the saved target changes, retain the current shape and velocity as the SVG paths move toward the new target. The visible personal fern has a gentle resting movement. Pause frame updates while it is offscreen or the document is hidden. Reduced motion renders the target shape immediately.

The Introduction preview uses a reversible 1.6-second illustration timeline. Today uses the current profile’s retained activity. Its in-memory animation state allows a return to Today to resume the existing shape and movement. The underlying target can always be recomputed from the records.

---

## E. Navigation

Primary navigation is **Today / Library / Settings**. Use clean real links: `/today`, `/library`, `/settings`. First root visits show `/introduction` before starting choices at `/start`; sessions use `/learn/<sessionId>`. Reference paths and the dedicated `/progress` History route are listed in Product Plan 9.2. History keeps Today selected and has a back link. No Tasks/Test navigation, separate Test page or old route aliases.

All surfaces use the sole fern symbol from `public/icon.svg` with unchanged geometry and proportions. Today, Library, Settings and session chrome display it at 40px; do not restore horizontal wordmarks or signatures. Mobile uses the same symbol and the existing three-entry bottom navigation, minimum 64 plus safe area; top targets remain 44px. End padding accounts for the actual bar. No direction-based auto-hide.

Preserve the translucent navigation backdrop. Mark the active main navigation link with `aria-current="page"` and a rounded background fill. Use a solid fill on desktop and a translucent fill on mobile, with a solid fallback for reduced transparency or unavailable backdrop filtering. Keep links free of underlines across selection, hover and focus. Use a background change for hover on inactive links and a distinct outline for keyboard focus. Reduced motion applies the state immediately. Keep global top navigation, the existing mobile bottom navigation and the learning Session Bar fixed through inertial scrolling, zoom, short viewports and keyboard focus. Session pages hide global navigation. Reserve actual rendered heights and safe areas, preserve native scrolling and retain 44px targets. Separate fixed layers from scrolling content, and coalesce header and sheet-size observation outside ResizeObserver delivery.

When a keyboard user follows an internal page link, move focus to the destination’s main content so the next Tab reaches its controls.

Do not add global single-character search/dictionary shortcuts. Optional task shortcuts remain scoped, default off, and cannot bypass Test/retained-check restrictions. Dictionary access is an explicit Library or permitted learning action.

---

## F. Page-by-Page Specifications

### 1. Introduction

The first root visit opens `/introduction` before the four starting choices at `/start`. Direct visits and reloads show the Introduction. Only explicit Start marks it seen. Returning learners and deep links retain their normal routes. Start is immediately usable and requires no account. Storage errors stay visible.

<a id="first-visit-introduction-and-native-scrolling-maintainer-update-2026-10-19"></a>

#### Preview cards and input

`Welcome` presents Today, Library and Settings as three cards with actual components and typography. The active card exposes its quote (on Today) and its localized navigation. Keep the rest inert. Outer Start and labelled slide indicators remain interactive. Preview navigation selects the corresponding card. Desktop windows use the ordinary brand and top navigation. Mobile windows keep the three-item bottom bar outside the content scroller. Today's illustration reverses the same growth timeline when leaving and resumes on return without writing learner records.

Rotate after six seconds of inactivity. Pointer contact or motion, input, keyboard use and native or inertial scrolling restart the delay. Keyboard focus, a hidden tab and reduced motion pause rotation. Use horizontal pixel trackpad gestures, dragging, keyboard navigation and horizontal touch to switch. Ordinary wheel, Shift+wheel and vertical touch keep native scrolling. There are no playback or side-arrow controls.

Fit the window aspect and card arrangement to the viewport. Opaque cards slide side by side with scale, shade, shadows and live navigation glass. Keep neighbour edges visible without overlap, whole-card fades or full-card blur, and wrap the loop beyond the viewport even on ultrawide screens. Clicking or tapping a side card activates it without activating its contents, and dragging does not also click. Short landscape keeps a full-width carousel above the caption, dots and Start. On narrow landscape, stack dots above Start to leave room for localized copy. Keep full content scrollable inside each window and hide the Introduction scrollbars.


---

### 2. First Run

#### Purpose and Layout

Help users start a real task, not register for a service. No GitHub, email, or native-language collection. Desktop uses a centred 560-wide column with Back/step/Skip at the top and a 32px gap below the step controls. The action follows the choices in normal flow.

Follow the heading with the choices for the current step and the Continue or Save action. Place selection guidance with the choices and show any save error beside the action. All nonessential decisions are skippable. Setup has four steps; the last action saves and opens Today.

#### Exact Sections

| Step | Content | Skipping and saving |
|---|---|---|
| Interface language | All fourteen supported interface languages; preselect from browser language | A valid default is enough to continue; no repeated question required |
| Purpose | Everyday life, study, work, travel, reading for pleasure/not sure | Skippable; selections support recommendations, not profile scoring |
| Interests | Localized catalogue topics from `topicSchema.options`, currently 18 | Select up to five. Keep the selected count visible and allow deselection at the limit. |
| Starting point | Separate reading/listening choices with short A1–C2 can-do descriptions or “Not sure” | May differ and may be skipped; recommendation starting points only, not measured proficiency |

The step indicator reports the current step out of four. Step 4 ends with “Save and go to Today” (简体中文：“保存并前往今日”). Back preserves local selections and reopening may resume. An unfinished draft on the retired fifth step resumes at the fourth step with its choices intact. Skipping must not penalise the growth graphic.

#### Interaction

Continue provides immediate interaction feedback, but confirms completion only after local writing succeeds. Skipping leaves a choice unspecified, not silently “B1 selected by the user”. Focus the heading on each new page. On phones, Step 4 may show reading then listening as two subsections without extra pages or a complex placement test.

Self-reported starting points are not independent evidence. The fern shows only a form supported by actual records.

#### Desktop / Tablet / Mobile

Continue sits at the end of the choices, aligned to the inline end. At 600px and below it fills the available width. Keep its 48px minimum height and let the page scroll. Topic choices may wrap or form two columns, retaining 44 hit targets.

#### Empty / Loading / Error

The four-step setup saves choices without downloading a demo lesson. Storage failures preserve selections and offer an actionable retry; do not show completion or invent a saved profile when writing fails. Content installation and its actual download/verification states remain in Library.

---

### 3. Today

Today is the training hub. Keep the central fern and date/heading compact enough for actual actions; no KPI wall; preserve the existing desktop two-region composition and narrow vertical layout. Reading, Listening and Combined training (综合训练 / 綜合訓練) are the three modules. Combined appears below Listening. Preserve saved sessions when switching topics or resuming unfinished work. The maintainer-authorised Restart action is an explicit exception: visible Restart → confirmation with actual answered/total counts → clear only the current practice, then show Not started. Combined clears both paired parts atomically; cancellation and failures retain progress. Other history and profiles remain intact; recovery uses the existing backup flow.

The TaskDetail backdrop interpolates blur from 0 to 3px and dimming over 260ms, coordinated with a 24px drawer translation and opacity. Close-button, Escape, backdrop and browser-back dismissal retain the modal until the exit finishes. Keep native focus trapping, cancel pending entry frames on early close and provide a bounded completion fallback if transition events are absent. Reduced motion switches immediately. Keep the rounded outer frame stationary and clipped; only the full-height inner body scrolls. Light-mode desktop TaskDetail uses a restrained two-layer shadow without a solid rim. Dark mode uses one compact, low-opacity, unoffset ambient shadow and the existing raised surface; avoid an overlapping dark band along the page edge. This applies to explicit and system-following dark mode. Full-screen mobile retains the page surface and no shadow. At desktop widths (1200px and above), mouse movement outside the card or leaving the page clears blur and dimming, and returning inside restores both through the same 260ms transition. At mobile widths, touch and mouse clicks, dragging and scrolling activate the backdrop only during interaction; idle hover, keyboard focus and text entry leave it clear. Close completion follows the panel opacity transition, so a pending pointer-driven backdrop transition cannot end the panel exit early. Scope this to TaskDetail; retain existing media-readiness, Practice/Test and error conditions.

Each module opens the existing `TaskDetail` material preview with equal side-by-side Practice/Test actions. Show a concise goal and plain question-type names. Omit time estimates from primary and Combined previews, and place Practice/Test above the source divider. Show audio provenance/duration only when audio exists; omit the no-audio row, generic replay explanation and redundant resource-size/local-installation prose. Keep media-readiness/error guards, mandatory independent-check restrictions and full source/licence attribution. Test starts answering directly without a second preview. Preview exposure is recorded and cannot become unfamiliar independent evidence.

Use a Practice heading above three stacked cards with the shared 16px radius, 16px vertical and 20px horizontal padding and a 16px gap. Use a 20px serif title and a 3px progress indicator driven by saved work. The title row holds Restart when available. Below the progress indicator, the action row contains practice settings and Start or Continue. Each skill opens its own settings dialog with multi-select topic and question-type fields plus searchable material choices. Combined offers both Reading and Listening settings, and its Start or Continue action takes the full row at widths up to 480px. Use the shared picker’s checkmarks and keyboard controls for topics and question types. Mobile Daily quote appears directly below the fern, before Practice. Use one primary recommendation only when active practice has saved answers; without saved answers, all Start actions remain secondary filled. Place compact History (历史记录 / 歷史紀錄 / History) as an independent mini surface at the right end of the Practice heading, outside every practice card, retaining a 44px hit area; it opens `/progress`. No History link beside Today’s heading, inline record expansion or Library jump beside practice. Main navigation remains three entries.

Use a 160px desktop fern and 96px mobile fern with a 32px mobile gap before the quote. Present the quote on the page surface at 20px desktop or 18px narrow, with 1.45 line height and a measure of `min(60ch, 720px)`. Leave 40px between quote and Practice on mobile. Keep a quiet 13px source disclosure and grey 44px refresh action. Expand long quotes after four measured lines and show short quotes in full. Measure overflow without changing the live clip or shifting layout. The source label uses the exact locator or actual page title and expands to the complete citation and fixed revision. Use real catalogue/day selection.

A missing/exhausted source, offline resource or failed audio has an actionable unavailable/repair state; no fabricated course/test. Database read/save errors preserve visible input and do not show success. Growth follows retained saved activity and the small capped reference contribution under Product Plan6.8; no activity means the initial fiddlehead, never self-report-derived maturity.

At 1440–320 widths retain central composition, natural wrapping and existing shared controls. Keep measured clearance for fixed navigation in narrow/short/zoom/keyboard states. Select relevant locale, theme/motion/focus and Preview→Practice/Test→save/reload/History checks by the changed behaviour in `AGENT_WORKFLOW.md`.

### 4. Imported Tasks on Today

Any supported imported community task list is a section of Today, not `/tasks` or another main tab. Use the existing `TaskCatalogue`/`TaskDetail` paths, real metadata/resource states and existing filter/search controls only where the imported list needs them. Normal curriculum remains generated from source corpora, not a shipped authored catalogue. An empty list does not create an empty catalogue page or placeholders.

---

### 5. Learning Session

#### Purpose

Start with the goal and any ordinary Practice teaching, followed by the material and its questions. Save editable drafts during the session and present evidence-based feedback after final submission. Use a distinct application material to revisit the goal.

#### Layout and Visual Hierarchy

**Session Bar.** The fixed bar has a minimum height of 72px on desktop and 64px below 768px. On desktop the Leave arrow, 40px fern symbol and optional Test or independent-check label sit together at the left. On narrow screens the arrow stays at the left, the symbol is centred and the mode label is hidden. The arrow has a localized accessible name. Reading keeps the article title in the passage and the question count in the panel or its sheet toggle. Permitted dictionary lookup opens from selected passage text. Listening exposes the session title to assistive technology and the material title in Source and licence. AI handoff is available in completed ordinary Practice review.

**Reading ≥1200:** two columns within `min(1120, viewport width minus both gutters)`. The article follows document scrolling, without its own height limit or scroll container. Answer-card height fills the available viewport from its document anchor to a16px bottom margin and stays constant during page scrolling;window resizing recalculates it. Keep the answer card sticky below the Session Bar, with an independent internal question scroll area. Do not exceed the container or hide overflow to compensate. Short screens let the card return to page flow instead of clipping controls.

**Reading <1200:** the article remains in document flow with the accepted bottom peek/expand answer sheet. Preserve page position when opening/closing the sheet or changing materials. The measured peek/expanded heights animate in both directions;reduced motion switches immediately. The initial expanded height is70% of the visible viewport. After opening, a44px drag handle continuously adjusts the height without snap points, within the visible viewport and at least24px below the actual visible Session Bar,including short-screen and keyboard states. Opening focuses the question prompt without focusing a text editor;explicit answer navigation and field selection retain their normal focus behavior. Keep square bottom corners,an inert hidden answer region and immediate focus return to the peek. Reserve the fixed Session Bar's measured height and keep content scrollable instead of shrinking targets.

#### Exact Sections

**Goal and teaching.** Show one actionable goal before the material. In ordinary Practice, the Before you start disclosure contains the teaching text and the authored, unscored worked example. Keep A1 copy short and demonstrable and retain the background a C2 task requires. Record instruction as assistance and score only learner responses.

**Reading material:** use the material heading and English passage styles in `src/app/MaterialWorkspace.css`. Each source block keeps its text, direction, optional heading and annotation offsets. Passage text inherits the body font and reflows under browser enlargement. See C.3–C.4 for measure and type sizes.

**Dictionary and selection:** available in learning. A1/A2 may mark a small set of target words, not underline every word. Preserve drag-selection, system long-press, and copy. Do not add each word to Tab order. Keyboard users search or select text and activate an explicit lookup action. Missing pronunciation data means no fake play button.

**Listening.** Keep all questions for the current recording in one column, capped at 760px. Show the goal above the Before you start disclosure. Source and licence contains the material title and attribution. The session header is opaque. The player below it has a 44px play control, a left-to-right timeline and elapsed/total time. It returns to document flow at viewport heights of 560px or less. The Answer card disclosure uses 44px numbered buttons, 8px gaps and one filled current number. Keep save status accessible and show actionable errors. In both skills, preserve the localized Hint label, rounded inputs and separate typography for a multiline completion instruction and source sentence. Keep one-line prompts intact. Numbered navigation focuses the prompt and scrolls the requested slot into view without restarting the current recording. Treat transcript access as assistance wherever it is offered.

New ordinary Practice and Test snapshots use `organization: material-v1`. Reading shows the current material's questions in a sticky desktop answer card or a mobile peek/expand sheet. Mobile can close from Material, Escape or outside the sheet and retains its reading position. Mobile backdrop blur follows clicks, dragging or scrolling inside the card. Idle hover and typing leave it clear. Listening keeps all current-audio questions in flow beneath the player. Both skills offer free numbered navigation with 44px targets and one current response. Desktop Reading scroll position updates the highlighted number without saving a different answer. Keep full-width feedback within its pane.

Save drafts by stable question ID. A failed write retains the input for retry. Draft export offers local recovery in ordinary Practice. A final transaction commits the eligible answers before completion and feedback. Review reports groups, blanks and response slots with their scores and supporting text or audio ranges. Identify estimated audio ranges. Reuse the audio element for the same recording, including question groups that share it. Preserve legacy snapshots, unscored open responses and Test restrictions. See the [practice contract](docs/practice-organization.md).

Mobile reading sheets use the stable small viewport for ordinary height and a native bottom anchor. Use visible-viewport compensation for text entry or zoom. Opening focuses the prompt without summoning the keyboard. The open sheet has a 44px continuous resize handle with a keyboard equivalent. Internal overscroll stays in the sheet. The article remains independently scrollable while typing. Panning notifications with unchanged geometry leave sheet size, input focus and input scroll alone. Resize for actual keyboard/orientation/zoom changes and explicit handle movement. Measure untransformed preview height and close transient selection popups when the mobile visual viewport moves.

**Questions.** Use the numbered English prompt and the input for the snapshot’s question type. Choice and evidence-selection rows use a native radio group, a 52px minimum row height and wrapping text. Use the existing controls for matching, sequencing, tables, completion, passage gaps and open responses. The ordering controls support keyboard operation.

**Hints.** Where an ordinary Practice question supplies hints, reveal its three authored layers in order. The editorial sequence is goal reminder, clue location and language explanation. Record assistance when the learner requests a layer. Any special elimination hint requires editorial review.

**Submission and saving.** Save edits as drafts while learners move freely among questions. Next opens the next material. On the final material, Submit all waits for pending writes and validates the complete response set and required listening exposure. The local transaction uses stable attempt IDs and commits before showing results. A validation dialog explains incomplete responses. A storage failure preserves input for retry. Submit through the workspace form.

**Feedback.** On completion, focus the review heading. Show the learner’s answer, the expected or possible response when supplied, per-slot results, source excerpts and the explanation. Listening evidence includes time ranges and marks estimated timing with ≈. The review displays the evidence in place. Use localized result text alongside the success or error symbol. Display the lesson’s next step when supplied.

**New-context application.** Ordinary Practice includes a distinct application material. Record each response against its question and source root. Retain prior attempts and their exposure and assistance conditions when a goal recurs.

**Completion.** Show the session totals and review. Completed ordinary Practice can offer self-assessment for open responses and AI handoff for a recorded response. The primary action continues to the other active session in a combined task when available, or returns to Today.

#### Desktop

Question panel: shared raised surface, rounded-rectangle radius and padding, without a decorative outline. If height permits, stick below the measured Session Bar. Prefer natural scrolling for long panels. Use panel-internal scrolling only when needed, without controls covering content or three nested scroll containers.

#### Tablet / Mobile

Use the shared material workspace. Reading keeps the article and expandable answer sheet. Listening keeps the player and question list. Opening and closing the reading sheet preserves article position. Question navigation retains drafts and the current recording. Review quotes the permitted source span with a block title or material title. Keep Leave available in the session bar.

Keep the Session Bar viewport-fixed with measured clearance, including short screens and input focus. Adapt optional player/panel regions to available height, retain native scrolling and keep 44px controls reachable without covering material or input.

#### Keyboard / Focus

Use native Tab, radio-arrow, Space and form behaviour, the numbered navigation buttons and the keyboard-operable sheet resize control. Escape closes the open reading sheet when its validation dialog is closed. Keep typing, composition and screen-reader browsing available to their native controls.

Numbered navigation focuses the prompt and scrolls the requested slot into view. The incomplete-answer dialog focuses Close. A storage failure shows an alert with the available recovery actions. Completion moves focus to the review heading.

#### Empty / Loading / Error

Missing questions are content errors. Direct the learner to catalogue or diagnostics. The preview checks listening media readiness before starting. On playback failure, offer retry, repair for an eligible installed source pack and a route to Library. Keep any future transcript-based alternative separate from unaided listening evidence.

Storage failure blocks completion and retains input for retry. Ordinary Practice also offers a local draft export. Ask before leaving when a draft or reading annotation still has unsaved changes.

---

### 6. Test and Retained Strict Independent Checks

Generated Test shares the Practice workspace, materials, question formats, scoring, draft recovery and listening controls. It starts from the preview’s Test action. Show the mode in the desktop session bar and provide an accessible save status. Suppress dictionary lookup, hints, teaching examples, self-assessment and AI throughout Test, including review. Correctness and evidence appear after final submission. Open responses remain unscored.

Retained strict independent checks retain their original administration and playback conditions, unfamiliar-root gate, assistance limits and original-device recovery. Their introduction shows the goal, duration and rules. Reserve passages, transcripts and clues until the relevant stage. The shared player records playback requests and shows read-only progress. Preserve counts across remounts. Unfinished strict-check answers must stay inside the session. Generated Test starts directly from the shared preview.

During an active retained strict check, omit draft download from both the incomplete-answer dialog and save-error recovery. Keep Close available for validation failures and Retry available for failed draft writes. Ordinary Practice offers the current answers as a local JSON download from either error state.

All modes save drafts while learners navigate and commit attempts at final submission. Save and audio failures retain input and offer the available recovery actions. Leaving preserves the session for resumption. A retained strict check also has an explicit End check action that preserves existing records. Further Practice uses its own session and assistance conditions. Completed Test or check review can show recorded answers and evidence. Keep dictionary lookup, self-assessment and AI handoff restricted to their permitted modes. Results describe the task evidence.

Use the same shared material workspace, fixed navigation clearance, 44px targets, keyboard focus and short-screen scrolling as learning. Mode restrictions require relevant interaction checks, including delayed feedback, no assistance, save failure, reload and completed review.

### 7. History

History is the dedicated `/progress` view reached from the History link in the Practice heading, with Today active. Use a 760px maximum and one rounded list of compact session rows. Each row has title/date, a response disclosure and a separate red Delete action. Provide full titles and response counts in accessible detail. Preserve original responses, their conditions and available resume/review links. Synced summaries show only received information. Keep aggregate statistics, skill breakdowns, goals and the growth fern outside this records view.

Deletion confirms the title and scope, with one additional line if both linked parts will be removed. Remove the selected answers, drafts and feedback atomically, including paired parts. Preserve material familiarity and individual-answer controls, and reject deletion while another tab holds an active editing lease. Synced tombstones prevent restored deleted data from returning.

Both history pages use the shared arrow-only return link with an accessible destination and 44px target. Apply it to About, setup and learning return actions as well, preserving destinations, save guards and disabled states. Record titles omit underlines and appended Resume/Review copy. Lookup-history rows put Delete between the query and reference category, with an inset hover, touch and focus surface and a separate visible keyboard outline.

History disclosure controls use a centred SVG chevron in a 44px target, flipping vertically with the same `rotateX(180deg)` and `200ms ease` as Library groups. Keep the panel's short height/opacity transition. Keep closing contents inert and hidden from assistive technology, then unmount them after the transition. Rapid reversals remain responsive; reduced-motion preference makes both changes immediate.

Distinguish material roots, valid responses and qualifying goals. Shared-material questions and repeated attempts do not multiply unfamiliar independent evidence. Self-report is only the chosen starting point. Assisted/answer-exposed/familiar work remains labelled with its conditions; valid faults/missing responses are not wrong answers. Goal recommendations remain independent of dictionary bookmarks.

Use existing `ProgressRecords` and compact record controls without a goal/level matrix. Rows have 44px targets, natural wrapping and keyboard-accessible details without whole-page horizontal overflow. Closing details restores focus.

No records shows a factual empty state. Missing original media does not erase saved responses; show actual repair/download options. Aggregation/read failure is not an empty database and must not overwrite it. Retained unfinished strict checks expose saved status only, not their answers. Deletion recomputes retained summaries rather than silently corrupting history.

---

### 8. Library

#### Purpose and Layout

The main Library column is up to 880px wide and contains references, offline content, installed resources and community import. Lookup history sits at the top right. Saved words open from Dictionary. Reference links share a card with a 20px serif heading, 20px top/side padding and 8px bottom padding. Use four vertical rows with 52px minimum heights, ordered Dictionary, Usage, IPA and Syntax tree. Use text labels, inset dividers, the shared control radius on the row and visible keyboard focus. Detailed IPA follows the horizontal-only chart scrolling in Section H.

#### Exact Sections

**Offline content:** show package sizes, installed status, selected download size and actual download progress. A separate origin-storage estimate is specified in Product Plan §11.5. The download bar measures bytes transferred for selected packages.

Group general reading and general audio under their respective “General materials” disclosures. Group optional parser downloads under “Syntax tree” within References. Use shared group checkboxes, mixed selection, search expansion, installed counts, floating actions and keyboard controls. Preserve package identity and installation state.

Package rows show the resource name, download size, available catalogue details and an installed label where applicable. Use the [package limits](Product_Plan.md#86-public-content-distribution).

| Selection or state | Visible action |
|---|---|
| Available packages selected | The floating action bar shows the selection count, download size and Download. An offline message explains when a connection is required. |
| Download in progress | Show the active package, received and total bytes, progress bar and Cancel. |
| Installed packages selected | Offer Remove and confirm the selected count and size before removal. |
| Failure or cancellation | Show the outcome and retain completed independent packages. Remaining packages can be selected for another attempt. |

**Lookup history:** use one rounded list with full-row links, the query on the left, localized reference category on the right and local-calendar dates without seconds. Mark today's rows with the localized Today label. Record opened/related usage entries and selected IPA sounds independently of audio success; preserve profile boundaries and encoded return destinations.

Place a separate 44px Delete button beside each lookup link. Its confirmation shows the query and Cancel/Confirm deletion without explanatory paragraphs. Preserve saved words, update the list after the successful transaction and retain the existing sync deletion semantics.

**Backup copy:** keep Simplified/Traditional Chinese words together when backup notes/actions wrap; retain current copy, equal action targets and input/file behavior.

**Saved items:** one rounded list with separators. Put the word/phrase on the left and muted, un-underlined online lookup, the dictionary's filled/outline star and shared chevron on the right. Definitions align with the word heading and remain English. Each meaning is independently collapsible, initially expanded; collapsed rows retain lookup and star actions. Cancellation persists immediately, while the row stays until refresh or reopening. Keep row order stable through toggles; sort by saved time when building a fresh page list. Pressing nested stars/links must not scale the parent heading. No word-sense review, rating or due date. Saving does not mean mastery.

**Dictionary:** the Library reference row opens the dedicated search page. It offers offline definitions and explicit external provider links. Profile backup and restore are in Settings.

#### Syntax-tree Editor

At `/library/trees`, start with **The man who caught the ball is my uncle** and its worked tree, or restore a nonempty per-profile local draft. Clear is undoable during the visit; reopening a genuinely cleared draft restores the example. Save creates a separate named history snapshot and uses ordinary secondary styling. Autosave never replaces named history; automatic drafts are device-local and excluded from profile backup/sync.

When switching type, use newly entered text if present. For a submitted bracketed or indented constituency tree, project the current manual edits into the new view. Older manual drafts can contain a different bracket tree in the input. Switching type uses the visible tree, and pressing Enter applies the input. English sentence input regenerates from the sentence. Undo restores the previous view, selection and input. A dependency table, CCGbank AUTO derivation or explicitly typed Lingfern tree keeps its declared type. An incompatible choice keeps the edits and explains which input supports switching.

In ordinary dependency editing, dragging one sibling word onto another changes its position in the sentence. Adding a sibling inserts the new word immediately after the selection. Both preserve the existing head links. Escape during inline renaming restores the original node and its generation notice, preserves Undo and Redo, and returns focus to the node.

Place type, undo/redo/clear and node-edit controls **above the canvas** in one wrapping toolbar, using a single row when natural widths fit. Let the type picker and the shortcuts/history group wrap at narrow widths. Keep button labels fully visible. Use 8px between adjacent controls and the same icon colors for undo, redo and clear. Name the node action **Delete node** (删除节点), distinct from the clear/trash icon. Keep Copy text / Save / Export below the source and label inputs. Symbol helpers sit **directly below the canvas**, before sentence input, preserving the active field/caret; coarse-pointer targets are at least 48px high with readable glyphs.

Movement uses `aria-pressed`, identical active/inactive dimensions and no scaling. Drop a subtree on its new parent to insert it first. Each vacated phrase position receives a trace carrying the constituent’s index. Independent movements use separate indices. With the keyboard, Space selects the source and Enter on the destination moves it. Unlink returns the constituent to the selected trace and removes that trace, retaining its index while other traces remain. An ordinary pair of legacy coindexed labels can still be unlinked. Dependency moves change the head while retaining word order. Outside movement mode, ordinary drag still reorders or reparents. A second click or Escape exits. Show Unlink only for an indexed selection. On narrow screens, Left / Right / Movement keep their normal row; when Unlink appears, use a full-width, edge-aligned group with smaller labels. Keep all four controls together when they fit and wrap longer translations as needed. Preserve 44px targets and outer alignment.

Right-click, Shift+F10, the context-menu key or a stationary 500ms touch hold opens the same viewport-bounded menu. Movement, scrolling, cancellation or a second touch cancels a pending hold; release after opening leaves the menu available. Order: add child/sibling, left/right, movement/conditional unlink, delete node. Focus enters an enabled item; Arrow/Home/End skip disabled actions, and Escape returns focus to the node. Preserve native menu scrolling and visible keyboard focus.

Outside movement mode, node shortcuts act on the focused node. Enter edits a selected node’s label, including in fullscreen. With focus in the editor, keys 1–7 invoke Add child, Add sibling, Left, Right, Movement, Unlink and Delete node. Place Keyboard shortcuts immediately to the left of Undo and match its text color to the Clear icon. Tap 8 to open or close the list. Use 9 to undo and 0 to redo. Holding 8 for at least 500 ms when opening the list closes it on release. Disable the number bindings in input fields and during input-method composition.

Use accurate labels for all nine views, without claiming independent complete grammar engines. Show a localized incomplete-derivation notice when an automatically generated CCG has unresolved `?` nodes. Reselecting the current type or changing locale preserves manual edits; late generation cannot overwrite newer work. The canvas and SVG, raster and PDF exports share the same layout and connector colors. Matching subscripts identify movement pairs. On the canvas, highlight these subscripts in red in both light and dark mode. Phrase trees draw parent-child branches and dependency diagrams draw directed arcs. Fit the tree within the canvas and retain gradual zoom steps below 10% for exceptionally wide diagrams. Vertical scrolling stays native while the tree fits horizontally. A wider tree supports diagonal touch panning, including continued panning with one finger after a pinch. Near-vertical drags at the card edge pass to the page in the ordinary view. The floating zoom/fullscreen toolbar keeps its translucent backdrop, uses brief touch feedback and shows an outline during keyboard focus. Honor reduced motion.

#### Interaction and Responsive Behaviour

Confirm package removal as removing course resources only, preserving records. Do not promise retained passage replay after deletion. Protect active task dependencies; one-click cleanup must not remove the current audio.

Catalogue rows pair a selection checkbox with the package title, metadata and installed state. The selection action bar controls the batch. On narrow screens, long resource names and group counts wrap beside the checkbox, installed state and disclosure control. Download progress stays inline and wraps the active resource name. Keep controls actionable and preserve their hit targets.

#### Empty / Loading / Error

No content: download through Library or import a supported ZIP. No saved items: explain saving during dictionary lookup. External AI content is never fetched automatically.

Handle an exhausted quota as an installation error. When implementing the planned capacity estimate, label unavailable estimates and keep eligible smaller downloads accessible. Distinguish missing files from hash failures and network failures. Failed imports leave the current profile intact, without automatic reset/rebuild.

---

### 9. Dictionary

#### Reading lookup and Library search

| Form | Use | Layout |
|---|---|---|
| Reading selection | Choose Lookup for selected text during permitted practice | Nonmodal popup, up to 380px wide and constrained to the visible viewport |
| Standalone page | Search from Library and bookmark individual WordNet senses | A dedicated search page up to 760px wide, with a link to Saved words |

During independent checks, menus, shortcuts, word selection, and automatic calls must not bypass dictionary restrictions. Learning permits explicit lookup of all words without placing every word in Tab order.

#### Popup

Show the selected headword, a labelled Close button, available course and community definitions, and up to two WordNet senses initially. More expands the remaining senses in place. Position the popup on the side of the selection with more space and use the visible viewport when the selection has too little room. Keep long results scrollable inside the shared rounded surface.

**Show only available data:** no empty play buttons for missing UK/US audio, IPA, examples, or collocations; no guessed pronunciation. Prefer editorially mapped course senses. Without mappings, identify candidates rather than treating spelling similarity as successful disambiguation.

#### Standalone Page

Keep search and Saved words at the top. Search results identify the headword and matched base form when applicable, then show available course entries, community entries with attribution and WordNet senses. Show up to six WordNet senses initially, each with its own bookmark star. More reveals the rest.

Offer explicit external lookup through Cambridge, Oxford, Wiktionary or Merriam-Webster. The selected provider is the default in shared word lookup. Build the link from an official destination and the encoded word or phrase only. Keep external pages outside the app. Avoid prefetch, proxying, hotlinked pronunciation and silent caching.

Treat `navigator.onLine` as a connectivity hint. Explain the network requirement offline and preserve local lookup when the external service fails. In-app online data requires separate authorisation.

#### Interaction

Opening the reading lookup focuses Close. Keep the popup nonmodal at all widths so the passage remains readable. Close and Escape return focus to the reading workspace. A pointer press outside, scrolling outside the popup or a viewport change dismisses the contextual result.

Keep Close reachable on small screens and preserve native scrolling inside long results. Lookup history retains the latest 100 distinct queries within the active profile and participates in optional sync; deletion/clear events prevent observed entries from returning after a merge.

#### Empty / Loading / Error

No entry: explain that the offline dictionary does not include it yet, with available spelling suggestions. Reading lookup offers the preferred online provider when online. Library search lists the available external providers. Search suggestions do not score answers. If WordNet is not ready, show the course layer first and accurately name the unavailable part.

Report dictionary read failures separately from an empty result. Pronunciation failure and missing definitions are separate and do not block reading. Community/AI entries retain their sources, not automatic Cambridge/WordNet attribution.

---

### 10. GitHub Sync

#### Purpose and Location

Settings → GitHub sync. The main interface shows local saving, pending sync, and last success, not Git mechanics. The consent screen must still accurately explain read/write access to the selected repository.

#### Layout

Use the GitHub service card in the shared Settings column. Connect account → choose dedicated private repository → confirm sync scope. Group identity, repository setup and sync controls within the card, using row dividers and the existing disclosures. After configuration, default to automatic bidirectional sync. Keep one automatic-sync setting, clear syncing/synced/offline-pending/failure text, the last successful time and one Sync now/retry action. Do not show upload/download/overwrite direction controls or recurring confirmations. Mobile stacks content; targets remain at least 44.

#### States and Interaction

GitHub and MCP reuse the setting rows and theme tokens. Unbound repositories show the setup steps;bound repositories put them in Set up again. Repository rows remain flat,52px high with regular15px text,without a second inherited section border. Use one divider per boundary and regular-weight footer actions. Expanded MCP lists use quiet subheadings and empty text,with no trailing empty divider. Keep actual account/profile choice,repository verification,expiry,CSRF,confirmation and independent sync, identity and client revocation controls intact.

| State | Page and action |
|---|---|
| Signed out | Explain optional sync and offer “Connect GitHub”. Learning remains available; do not start login just to populate header status. |
| Authorising | User visits official GitHub pages; return shows the account from the real session. Allow cancellation on timeout, without redirect loops. |
| No repository bound | External “Create a dedicated private repository on GitHub” plus steps. User creates it manually, authorises only that repository, then returns and refreshes selection. **Do not fake one-click repository creation inside Lingfern.** |
| Binding confirmation | Account, selected repository, privacy-verification result, and fields to sync. Upload a guest profile only after confirmation. |
| Initial sync | Syncing while reading/applying all pages and confirming the outbox; pending when a bounded round must resume. No fabricated percentage with an unknown total. |
| Synced | Last fully completed sync time, separate from local saving; one Sync now action. |
| Pending/offline | Saved locally, not yet received remotely; retry in the foreground when connectivity and authorisation permit. |
| Reauthorisation needed | Explain expired remote permission without inferring lost local data; reconnect remains optional. |
| Conflict | Explain that a batch is not merged and local data is retained. Offer retry, diagnostic export, backup—not whole-device overwrite. |

Describe real data flow: learning summaries, bookmarks, query history and selected preferences enter the user's dedicated private repository; the server retains necessary identity, session, binding, and approved expiring-share state. **Do not say “Lingfern has no server-side data” or “Only you can see the repository”.**

#### Conflict Scope

Current sync excludes notes, essays, and private text. Do not make “one note edited on two devices” a primary workflow. Settings/saved items merge by the plan's logical ordering. Same event ID/different content, wrong profile owner, and repository-format mismatch need attention.

The conflict panel describes affected scope/actions without exposing entire private payloads. Format conflicts cannot be resolved by bulk “Use other device” or force push. Only design a keep-both text comparison if free-text sync is genuinely added later.

#### Disconnection

Two separate Settings operations:

- **Disconnect sync repository:** remove binding and stop uploads; do not automatically revoke other AI connections.
- **Disconnect GitHub identity:** revoke related sessions, remote grants, and expiring shares as the plan specifies, explaining the separate GitHub installation-revocation scope.

Each confirmation states its scope. Settings offers identity disconnection, with current-session logout handled separately on the server. Neither disconnection deletes local records. Profile deletion and backup retain their own controls and confirmation.

#### Empty / Loading / Error

Stop private uploads if a repository becomes public, ownership is wrong, or permission is revoked. Show retry timing for rate limits. If GitHub is unreachable, users can return to local learning/backup. State only known outcomes, not absolute safety of provider history, copies, or device storage.

---

### 11. AI Sharing

#### Purpose and Entry

Offer “Ask AI” only after task completion and permitted feedback disclosure. During unfinished independent checks, disable buttons, shortcuts, exports, and temporary sharing. Submitting one question must not leak later questions on the same material.

Do not keep an answer-revealing chat entry in the active Session Bar. Each saved answer in completed ordinary Practice has a labelled AI handoff disclosure.

#### Layout and Sequence

Use the inline `AiHandoff` disclosure in completed ordinary Practice review at all viewport widths. Keep the surrounding material and page scroll accessible as the disclosure expands.

1. Choose one of four requests to explain an error, give another example, comment on a summary or suggest the next practice task.
2. Display the included goal, material, task, response and permitted feedback controls before the readable preview. Let the learner remove fields or select a labelled material excerpt, and retain source attribution. Keep private notes out of the outbound handoff. Review the response in the local preview before sharing it.
3. Copy the preview as Markdown, download Markdown or JSON, or invoke system sharing where available. Keep local copy and download available independently of an assistant connection.
4. Remote sharing has a separate disclosure. Show the account and profile, let the learner choose an authorised client, and require explicit confirmation before sending the snapshot. Provide revocation in Settings.

#### MCP States

Signed out: explain that remote sharing requires GitHub identity, not a sync repository. Local copying remains available.

Load eligible clients on request. With no authorised client, show connection guidance and the link to sharing settings. Otherwise the learner chooses a recipient from their current context-reading grants.

Snapshot creation: at most 32 KiB each and 20 active snapshots per user, validated under the plan. If exceeded, ask for an excerpt or deletion of previous shares. After creation, show the confirmed expiry. The preview identifies the content before upload, and Settings lists active shares. If the upload result is uncertain, direct the learner to Settings to check before retrying. Revocation blocks future reads, not copies already inside external conversations.

#### Feedback Import

Preview pasted plain text or validated JSON (up to 64 KiB each) before the learner chooses Save note. Show suggested exercises and goals as text in the note preview and flag unrecognised references. Do not change original answers, scores, content review, or calibration status.

#### Accessibility and States

Copy success means clipboard success, not delivery to ChatGPT/Claude. Download is not upload. Cancelled system sharing is not success. Failed MCP snapshot creation must not show availability; protocol connection and access to a particular snapshot are separately tested.

The disclosure uses native summary keyboard interaction. Large previews allow page scrolling and privacy fields have clear labels. Failures offer retry or local handoff, not automatic switching to another service.

---

### 12. Settings

#### Purpose and Layout

Settings uses a grouped column up to 760px wide, with minimum action sizes and wrapping labels. Keep the shared pickers and card styles.

#### Settings

| Group | Controls and behaviour |
|---|---|
| Preferences | Interface language, display mode, palette, desktop/mobile navigation display and default online dictionary. Edit starting choices at `/start`. Follow Sections I and K.7 for appearance and language behaviour. |
| GitHub and AI | Identity, dedicated private repository, actual sync state, separate disconnections, approved clients and temporary shares. Use F.10–F.11 for scope. |
| Profiles and backup | Choose the current profile, download or import a local ZIP and confirm destructive actions by scope. Keep package selection, download sizes and installation status in Library. |
| Updates and About | A two-row card shows actual update status or the displayed version, and a localized About link with a trailing arrow. About content stays English with `lang="en" dir="ltr"` and copy in `src/app/aboutCopy.ts`. About shows source, licences and third-party credit. |

Browser text enlargement and system reduced motion stay available. Any later reading-aid, font, motion or shortcut settings must respect accessibility and Test restrictions.

Network Information API availability is limited; automatic Wi-Fi/cellular detection cannot be promised across browsers and requires capability detection.[UI4]

#### Deletion and Backup

Course removal deletes redownloadable resources, not progress. Before clearing device records, list scope and offer backup. Explain that remote copies are unaffected for synced users, and the risk to local-only records for unsynced users.

Revoking shares, disconnecting identity, deleting learning records and erasing remote Git history are separate. Destructive actions need explicit confirmation. Cancel/Esc retain data; no toast suggesting an irreversible action already completed when it did not.

#### Desktop / Tablet / Mobile

On narrow screens, stack labels and controls. Toggles may remain inline if targets suffice. Long mobile settings use normal scrolling, not two nested focus-trapping sheets.

#### Empty / Loading / Error

Temporary defaults may render after a settings-read failure, with an explicit warning. Do not immediately write defaults over the database or sync them remotely. Validate restoration before modifying the current profile, and show completion only after a successful transaction.

---

## G. Components

### G.1 Buttons

| Type | Default | Hover/press | Use |
|---|---|---|---|
| Primary | Selected palette’s `--primary-surface` with `--primary-ink` | Shared primary hover and press feedback | Main action in the current decision area |
| Secondary | Shared subdued fill, secondary text, no decorative outline | Shared hover fill | Review, inspect, secondary action |
| Quiet action | Use the existing surface-specific return link, disclosure summary or icon control | Preserve its focus and pointer feedback | Back, skip, expand |
| Destructive confirmation | Error-coloured text on the shared neutral fill | Error-tinted feedback fill | Confirm deletion or removal with the actual scope visible |
| Destructive entry | Use the owning list or service action style and a specific accessible name | Keep the action separate from the row link | Open the confirmation |
| Icon | Icon around 20, hit target 44 or 48 | Sunken fill | Settings, close, player menu |

Large buttons 48 high, standard 44, primary touch actions may use 52. Use the owning control’s horizontal padding and the shared rounded-rectangle radius. Compact desktop buttons may look 36 high but still have nonoverlapping 44 hit targets. All heights become minima with enlarged text.

Keep keyboard focus visible with the treatment defined for each control. Filled actions use their feedback fill and gain a system-colour outline in forced colours. Main navigation uses its inset focus outline. Keep width during loading, with specific verbs such as “Saving”/“Connecting”. Sync success requires confirmation. Disabled states explain why, not only grey colour. Reject duplicate submissions during saving while retaining accessible status.

### G.2 Text Links

Body links use the selected palette’s accent and an underline. Preserve each surface’s hover and focus treatment. Main navigation links use the current-page fill and keyboard focus outline specified in [Section E](#e-navigation). Open external lookups on user action. Use the existing lookup link’s outward arrow and localized destination-and-query label. Source and licence links retain their descriptive text. Pale underlines are decorative; link identity remains distinguishable from surrounding text.

### G.3 Containers and Task Items

**Panels:** reuse the existing raised surfaces, shared rounded-rectangle radius and padding; avoid decorative outlines. Lists/settings use their existing filled groups and inset dividers. Retain semantic evidence boundaries and visible focus; shadows follow the specific overlay rules.

**Imported task rows:** stack the skill, title, goal and wrapping status metadata inside each entry. The dedicated action button opens the shared task preview. Give any additional actions separate semantic targets and keep completion metadata readable.

“Downloaded”, “12 MiB download required”, and “Completed” have text/icons. Counts come from the catalogue. Truncated titles remain fully readable in details.

### G.4 Levels, Labels, and Records

**Material level:** monospace 13/18, muted grey-green, no rainbow palette. Include “Target material” or a clear column heading; it is not an attained user level.

**Level selection:** First Run has separate reading and listening radio groups. Each group offers an unsure choice and A1–C2 labels that can wrap inside the option. To revise the choices later, follow the starting-choices link in Settings. A starting choice describes the learner’s self-report.

**Record rows:** use F.7's compact session/response rows, dates and support conditions. Give disclosure and deletion controls complete accessible names and 44px targets; do not restore a goal matrix or leaf-based observation marks.

### G.5 Tabs and Segmented Controls

Use links for page navigation and the segmented control below for the IPA display choices. If a future view uses a tablist, give each tab an associated panel and support keyboard movement within the tablist. Section E defines the active state for main navigation.

The IPA Simple/Detailed switch uses single-choice buttons with `aria-pressed`, at least 44px targets and 4px group padding. The selected segment uses `--button-surface` and `--ink` on the raised group. Wrap the group when labels need more room.

Overflow may scroll within the component on mobile, preserving accessible labels and scrolling focused choices into view. Shared pickers mix the secondary-control surface at 55% with 24px blur and 140% saturation. Show a check for the selected option. Reuse the unselected option tint for the owning surface (6% in the base menu, 4% on hover in Settings). Use solid surfaces when reduced transparency is preferred or backdrop filters are unavailable.

### G.6 Filter Chips

Practice topics open the shared picker. Its menu shows a check beside each selected option. In material selection, the Automatic action shows its checked state, and each selected material is a single removable button with a visible ×. Keep targets at least 44px and let long labels wrap. Read-only topics remain plain metadata.

### G.7 Audio Player

The shared player uses one audio element for the current recording. The 44px circular playback button sits in a row with 6px vertical padding. Show elapsed and total time together after the left-to-right timeline. The same controls appear on mobile. At viewport heights of 560px or less the player scrolls with the page.

| Element | Ordinary Practice and generated Test | Retained strict check |
|---|---|---|
| Playback | Play, pause, cancel a pending start and replay a finished recording | Apply the saved check conditions and record playback requests |
| Timeline | Native seek slider with keyboard support once duration is available | Native read-only progress indicator |
| Completion | Require coverage of the full recording to commit its answers | Same full-recording requirement |
| Evidence | Show source excerpts and available time ranges in final review. Mark estimated ranges with ≈ | Keep evidence out of the active check |

Playback failure shows a message, retry, a route to Library and source-pack repair when available. Segment replay controls, speed selection and a synchronized transcript are possible extensions. Any transcript assistance needs explicit recording and mode restrictions.

### G.8 Questions and Answers

Show the question number and English prompt. Use the input for the authored question type. Sequence questions provide add, move up, move down and remove buttons. Multiline completion prompts separate the instruction from the source sentence.

Choice and evidence-selection questions use a full-width label around one native radio and its wrapping text. Each row has a 52px minimum height, 14px by 16px padding and the shared corner radius.

| State | Presentation |
|---|---|
| Default | Borderless button surface and native radio |
| Hover or press | Shared pointer feedback on an eligible row |
| Keyboard focus | Selection background and visible focus outline on the row |
| Selected during answering | Checked radio and selection background |
| Reviewed selected answer | Success or error surface with ✓ or × and localized result text |
| Expected answer | Named separately in the completed review |
| Other reviewed options | Readable labels in a disabled native group |

Selecting a radio updates its editable draft. Numbered navigation moves between responses. Final submission validates saved drafts and reveals results only after the transaction commits.

### G.9 Hints and Feedback

Ordinary Practice questions can supply three authored hints in the sequence **goal reminder → clue location → language explanation**. Show the localized Hint button only when a set exists. After the first reveal, append the count (1/3, 2/3, 3/3). Show revealed paragraphs below the actions and disable the button after the third. Record assistance on reveal.

Final review gives group, blank and response-slot totals, followed by the recorded answer, expected or possible answer where available, per-slot results, source evidence and explanation. Surface the authored next step when provided. Quote the source in place. Mark estimated audio times with ≈. Explain the response in terms of the task and its evidence.

The primary action continues a combined task or returns to Today. Save progress is announced separately while answering. Classify independent performance only when the relevant evidence conditions are met.

### G.10 Dictionary Overlays

Use the viewport-bounded nonmodal popup for selection lookup and the Library search page for browsing and saving senses. See F.9 for placement, focus and sense limits. The standalone page and Saved words use the same filled/outline star for each bookmark.

### G.11 Modals, Drawers, and Sheets

Size the modal to its existing content. The restart dialog is at most 440px wide. Update and package-removal confirmations are at most 400px. These compact dialogs use 24px padding and the shared radius. Use the ordinary dim backdrop, with component-specific blur for TaskDetail and active reading sheets. Use the owning dialog’s heading and action spacing. State the scope of destructive changes. Escape follows Cancel while dismissal is available.

For dialogs with backdrop dismissal, require both the press and release outside the dialog bounds. A tap on inner padding or a selection drag from an input onto the backdrop keeps the dialog open.

Modal layers trap focus and block background interaction. Nonmodal dictionaries do neither and retain readable material. TaskDetail uses a scrollable inner body inside its fixed frame and a labelled close action. Its desktop drawer is at most 520px wide and it fills narrow screens.

The reading sheet uses the visual viewport and measured header clearance. Its expanded height starts near 70% and can be adjusted with the drag handle or keyboard separator. Provide a visible return to the passage. Do not insist on fixed height/bottom actions with keyboard or zoom. Button order follows reading/action logic; mobile must not make a destructive action the default.

### G.12 Toasts and System States

Use the existing `.service-toast` for nonblocking feedback: shared rounded corners, maximum width 560px, 12×20px padding and a 48px minimum height. Position it above fixed navigation/safe-area clearance. Network status has its existing 14×20px content padding and 3.5-second lifetime. Important errors and recovery actions remain on the page; a transient toast cannot replace them.

Use the selected palette’s secondary-control surface and readable ink in both modes. Supported translucent toasts mix that surface at 85% with 24px backdrop blur and 140% saturation; reduced-transparency and unsupported browsers retain the solid surface. Menus use their separate 55% tint. Copy feedback may say “Copied”, not “Sent to AI”.

**Sync:** the account and repository controls in Settings show a localized status for disabled, offline, pending, syncing, synced or failed sync. Show the specific recovery message when an error is known. Display the last successful sync time only when a confirmed timestamp exists.

**Offline:** neutral. Say downloaded learning is available only when installed resources actually work. Uninstalled actions explain connectivity needs. Local-save failures are not offline failures. On network recovery, request sync only when enabled with genuinely pending data.

### G.13 Empty, Slow, and Failed States

Left-align empty states with actual next actions; no invented courses or redundant explanatory prose. The growth plant belongs to Today/Landing, not generic empty states or History.

Indicate pending work when it starts. Route loading uses a polite screen-reader status. Measurable downloads show actual bytes or files. Give loading, an empty result and a read failure distinct states.

Errors may be inline, sectional, or page-wide, with known facts and executable actions. Save failures retain input. Failed aggregation does not become an empty database. Do not guarantee data is intact when unknown. Retry, export, return, and repair must correspond to implemented behaviour.

---

## H. Responsive Rules

Use both available content width and height, not device names. Include enlarged text, long Chinese copy, safe areas, browser chrome, and software keyboards in layout calculations.

| Viewport width | Ordinary main content width | Navigation | Learning page | Other main changes |
|---|---:|---|---|---|
| ≥1440 | Up to 1120px | Sole fern symbol, fixed header | Reading uses proportional columns (1.15fr / 1fr) with a 32px gap. Listening has one column up to 760px wide. | Today: small central fern/three practice cards; History stays focused on record lists |
| 1200–1439 | Viewport minus 96px, capped at 1120px | Sole fern symbol, fixed header | Same proportional reading columns and 32px gap. Listening stays single-column. | Obey available width; do not overflow by adding incompatible column minima |
| 768–1199 | Viewport minus 64px, capped at 1120px | Sole fern symbol, existing navigation | Reading article with peek/expand answer sheet | History uses its compact record lists |
| 375–767 | Viewport minus 40px | Sole fern symbol; fixed top and existing bottom navigation | Shared narrow workspace with 44px controls | Smaller plant and naturally wrapping task rows |
| 320–374 | Viewport minus 32px | Same fixed navigation with measured clearance | Scrollable workspace; long words may wrap | No forced 45ch minimum or full-page overflow from filters |

**Height:** retain fixed top navigation/Session Bar and the existing mobile bottom navigation. Reserve their measured heights, adapt optional learning panels and preserve native scrolling during input focus and zoom. Do not keep a larger plant/header by shrinking primary hit targets to 32.

**Introduction:** preview-window aspect ratio and three-card arrangement follow viewport proportions. Content keeps the actual site layout and sizes, scrolling within its owning preview window. Start remains reachable without waiting for animation.

**Today:** central plant at every width, using the sizes in F.3. Main task maximum 800, left-aligned text, unfinished work prioritised. Aim to show the primary action in the first screen at default size on a common 375×812 display. Large text and 320×640 may scroll; do not shrink text to satisfy a rigid target.

**History:** keep response counts, support conditions and session links readable. Expanded tables scroll within their container.

**Library:** allow package name, state and actions to wrap or stack. Detailed IPA tables and the vowel map keep their natural height. Horizontal chart scrolling stays local, and vertical gestures scroll the page. Keep LTR chart axes, sticky row labels and readable symbols with 44px play targets.

**Fixed-region measurement:** use the actual heights under Section E. Buttons, navigation and options grow with text. Anchor/focus scrolling clears the fixed areas.

**Scrollbars:** retain native scrolling and geometry. Use the platform document width and thin control thumbs. Desktop delegates colour and overlay visibility to the platform. Outside Introduction, coarse pointers show the thumb during scrolling initiated by input and hide it after 700ms idle. Suppress short-overflow thumbs when neither axis exceeds 10% of its extent, bounded to 48–96px. Recheck on content and viewport changes. Preserve rounded owner boundaries and native dragging and keyboard access, with no artificial gutter. Forced colours retain system controls. Introduction uses its scoped scrollbar presentation in F.1.

---

## I. Dark Theme

### I.1 Main Surfaces and Controls

Use the shared semantic tokens in `public/ui-tokens.css` and palette overrides in `public/palettes.css`. Non-Fern palette dividers use low-saturation, low-contrast shared line tokens in both modes; input, selected and focus boundaries retain their separate stronger tokens. Default is the default palette; the 32 alternatives include the original Fern palette. Every palette has light and dark surfaces; display mode (Light/Dark/System) is an independent preference. Section C.2 retains the original visual reference. Alternative dark page, card, secondary-control and overlay surfaces use nearly neutral greys with only a subtle palette tint (surface saturation capped at 6%); keep theme accents distinct. Fern retains its existing colors. Default keeps neutral page/card/body-text/secondary surfaces and uses the same accent roles and state rules as every other palette: a muted blue accent, pale blue primary fill, mode-appropriate primary hover/pressed colors, blue selection/focus and readable accent text. Do not restore Default-only hover-text or feedback patches. Success, warning and error remain semantic. Dark mode is not an inversion filter: body text sits on the page background, players/questions on raised surfaces, and genuine overlays use their shared surface. Do not place whole passages inside bright cards.

Retain line-height and weight rather than making everything bold for clarity. Primary buttons use the selected palette’s shared fill and contrasting text; secondary buttons use a subdued solid fill. Selection and visible keyboard focus retain their own states. Test the changed controls on their actual nested backgrounds.

### I.2 Semantics and Evidence

| State | Text/icons | Background | Identifying border |
|---|---|---|---|
| Success/correct | `#8FC7A0` | `#1B2B20` | `#7BAA89` |
| Error | `#E59A88` | `#36201C` | `#C48373` |
| Warning | `#DDB86A` | `#332A18` | `#B19759` |
| Information | `#9AB9CC` | `#1B2730` | `#809FB2` |
| Material evidence | Body text colour | `#3A3420` | Annotation `#C9A659` |

Keep the same correctness label and ✓ or × symbol in both display modes. Choose colours that keep each label legible on its result surface.

### I.3 Logo and Plant

Use `public/icon.svg` directly or as a CSS mask in the original brand accent (`#536F5B` in light mode and `#A8BBA3` in dark mode). Palette selection never recolours the logo or Today fern. Preserve its geometry; light and dark modes use this same version. The 192px and 512px PNG installation icons are required derivatives, not alternate designs.

The growth fern inherits `--brand-accent`. Its stem stroke and leaf fills both use `currentColor`. The accessible activity summary supplies the meaning of the drawing.

### I.4 Overlays, Images, and Theme Switching

Follow the existing component for the overlay surface, edge, shadow and backdrop. TaskDetail uses the theme-specific drawer treatment in F.3. Service and network toasts use the selected palette’s secondary-control surface and readable ink in both modes, with the transparency fallback in G.12.

Do not automatically darken teaching photographs/diagrams by 8%. Colour or brightness may be material information; changes require content-asset permission. No global inversion of external assets. Provide an unchanged background container and explanation where necessary.

A short colour transition is permitted; reduced motion switches immediately. Default is the default palette (white page in light mode, neutral grey in dark mode); System remains the default display mode. Settings offers palette names, a single accent-only 64×32px swatch with half the shared card corner radius (currently 8px), and a separate selected state. Swatches use the dark-mode accent in both display modes. Do not show background/text swatches. Keep Default and Fern first; arrange the remaining choices by color family from warm reds/oranges through yellow/green, blue, purple and pink, with Cocoa/Sand/Slate beside their related hues. Select Default to restore the default; there is no separate reset button. Selecting Default changes only the palette. Existing valid explicit palette choices survive upgrades; an old default without a palette choice migrates to Default. Keep display mode and palette separately saved. Apply both before first visible content, including direct, internal, refreshed and offline Introduction visits. Switching palettes must not redownload courses, refresh the page, or interrupt playback.

---

## J. Motion

| Situation | Trigger | Duration and method | Reduced motion |
|---|---|---|---|
| Introduction preview fern | Today preview becomes active or inactive | Play or reverse the 1.6-second illustration timeline | Show the corresponding static shape |
| Personal growth | Retained activity changes the target | Smoothly retarget the current stem and both sides, preserving velocity | Render the new target immediately |
| Route change | In-app navigation | 180ms opacity transition on the destination content | Direct display |
| Option selection | User choice | Checked control and selection fill update in place using the shared 160ms colour transitions | Direct switch |
| Submission feedback | Successful local transaction | 220ms content reveal | Direct display, normal focus |
| Hint | Request next layer | 220ms reveal/fade after assistance is saved | Direct display |
| Drawer/modal | User opens/closes | 220–360ms entry; compact confirmations exit in 180ms, without spring | Direct switch |
| Setup, lookup and reference views | Change step, receive results or change view | 160–220ms fade, optional 4px reveal | Direct display |
| Sequence answers | User reorders selected steps | Existing rows move to their new positions over 220ms | Direct order |
| Saved/playback/copy state | Successful action or actual playback state | Short icon or colour transition, stable control bounds | Direct state |
| Disclosure | Native details, resource/material groups, history and full quote | 220ms height change; downward chevrons flip vertically with 200ms ease | Direct switch |
| Settings picker | Open/close an option menu | 160ms fade; same vertical chevron flip | Direct switch |
| Answer evidence | Review of a saved answer | Display the quoted source span with the answer and show timing when available | Same content |
| Hover/press | Pointer/keyboard | Brief colour or background transition within stable control bounds | Clear static state |
| Download progress | Actual bytes received | No fictitious automatic advance; short transition if needed | Immediate actual values |
| Sync | Real request underway | Static opposing arrows and text suffice; looping not required | Same |

Reuse the existing CSS easing for controls and disclosures. The personal fern uses the continuous motion in D.5.

Honour system reduced-motion requests. The app may additionally reduce motion, but must not override the system by default and force playback. No particles, scroll-jacking, reward confetti or mandatory transitions. Existing fern/resting motion remains light and purposeful, with a static reduced-motion state.

Cancelling animation does not cancel saving, reset playback, or lose focus. Determine data and graphic state before choosing to animate, never infer learning state from animation-completed events.

Apply shared disclosure motion to every existing native details control, including Settings service setup/permissions, About credits, installed-package sources, grammar, saved words, teaching/source/notes/answer cards, AI handoff/sharing and completion-time correction. Reuse the same controlled panel for Library and practice-material groups and history. Keep nested summaries independent, native links/buttons inside summaries functional, closing contents inert, and lazy contents retained only through the exit. Controlled Apply/Cancel and other action callbacks update immediately; rapid reversal must not restore an obsolete closed state. Menus retain their positioning, keyboard focus and native scrolling. Existing dialogs and answer-sheet motion remain in place.

Extend restrained motion to the remaining shared surfaces: confirmation panels/backdrops, setup steps, autocomplete/results, hints/feedback, inline notices and control state changes. Route fades apply after in-app navigation, not to the initial prerendered page. Confirmation exits retain the native modal focus trap and block duplicate activation; profile changes, navigation and deleted owning records may tear them down immediately. Never retain obsolete account content or delay a transaction for a visual exit. Selection popups dismiss immediately when their text or viewport context changes. Keep continuous motion limited to the accepted fern and indicators of actual work; do not animate ordinary typing, scroll position, media time or resource byte counts.

---

## K. Accessibility and Usage Conditions

### K.1 Contrast and Reading

Target body contrast 4.5:1, checking larger text and significant controls/states under applicable requirements; identifying non-text boundaries generally target 3:1. Decorative dividers need not all be darkened to meet control thresholds. Do not round a failing ratio upwards into a pass. Check actual backgrounds, alpha, fonts, and focus.[UI1][UI2]

Use installed fonts and support browser or system text enlargement. At 200% text and 400% page zoom, important content remains uncropped. Necessary two-dimensional content such as tables may scroll in explicit containers; passages must reflow.

### K.2 Keyboard and Focus

All tasks work with standard Tab, forms, radio arrows, and button space activation. Single-character shortcuts must be disableable/remappable or active only while the relevant component has focus. Checking only “not in an input” is not comprehensive shortcut compliance.[UI3]

Scope single-character commands to the component that implements them. The tree editor handles unmodified digits while focus is inside it, with guards for editing, IME, lists and dialogs. Keep search, dictionary and hint actions explicit and enforce assistance restrictions in checks.

Each page has Skip to main content, one H1, and ordered headings. Keep focus inside open modals. On cancellation, return focus to the opener when available. When a confirmed history deletion removes the opener, focus the surviving main content. An in-flight operation may temporarily block dismissal. Nonmodal dictionary allows return to the passage without lost focus. Reserve actual sticky-region scroll spacing; focused controls must not be obscured.

### K.3 Screen Readers

Use genuine HTML for passages, tasks, and sources, not Canvas. Label Chinese interface and English materials separately. Questions use forms, fieldsets, and labels. After final submission, the selected scored option shows its result label and symbol. The review also identifies the learner’s answer and the expected answer when applicable.

Hide decorative plants from assistive technology. Personal plants have a brief alternative description and complete adjacent text. No separate Tab stops or lengthy names for 24 leaves. Record disclosures retain actual response/date/support relationships and accessible names.

Evidence may use semantic mark with a purpose label. Unrevealed answers must not appear early in aria attributes. Dictionary access must coexist with selection without hundreds of word-level keyboard stops.

### K.4 States, Errors, and Timing

Announce success only after saving. Ordinary changes are polite. Use assertive only for urgent errors genuinely blocking action, not repeated interruptions for a wrong answer. Avoid duplicate reading of the same long passage through focus movement and live regions.

Keep failures and recovery actions available on their owning page. Use transient status for confirmations such as a network change. Distinguish download, sync, playback and database errors, and describe the recovery the app can actually offer.

### K.5 Touch and Small Screens

Minimum target 44×44, primary actions 48–52. Visual icons may be smaller, but hit areas do not overlap. Sorting has movement buttons/keyboard alternatives; sheets have visible Close; audio sliders have keyboard and precise seek alternatives only if the current mode allows them.

Keep fixed navigation and its measured clearance; adapt optional learning panels before shrinking text/controls or hiding materials. Account for safe areas and keyboard. At enlarged sizes, require complete scrollable content, understandable states, and reachable actions—not compulsory visibility of both result and evidence in one screen.

### K.6 Audio and Checks

Learning may show existing verified transcripts. Checks follow explicit material support conditions. Explain transcript accommodations beforehand and record them separately from standard audio conditions. They are not cheating and not unaided listening evidence. Review after completing a check, not answer leakage after each question sharing a material.

Every audio control has a text name. Playback is not automatic. Pronunciation controls require actual files and permission. Missing/undecodable audio is not a language error.

### K.7 Interface Languages and Validation

Follow [Product Plan §2.4](Product_Plan.md#24-supporting-beginners-without-depending-on-a-native-language) for instructional language and snapshot integrity. Complete privacy, errors, authorisation, legends and empty states in all fourteen interface packages. The eleven languages beyond English and the two Chinese packages each have a `teaching.json`. Review Traditional Chinese as its own locale.

Arabic text, lists, pickers and local actions use RTL. Keep Today / Library / Settings in left-to-right order, Today practice to the left of the fern, and the reading passage to the left of the questions. Preview gestures, numbered navigation, audio timelines and tree controls retain their physical directions. Mark English material, answers and instruction with their actual language and LTR direction.

Preserve keyboard, zoom, touch and named audio controls. The [release runbook](docs/release-runbook.md#acceptance-boundaries) records maintainer acceptance and its actual scope.


---

## L. Current Surface Structure

These are placement guides, not synthetic learner data or runtime acceptance:

```text
Today / Library / Settings navigation
Today: date + central fern + 今日 heading
  Practice                                 History
    Reading, Listening, Combined training
      Start/Continue → shared preview → Practice | Test
  Daily quote (before Practice on mobile)
History: Back to Today → saved-session rows, response disclosures and deletion
Learning/Test: Session Bar → material + questions → transactional save → permitted feedback
Library: lookup history / references (Dictionary, Usage, IPA, Syntax tree) / downloads / installed resources / community import
Settings: shared pickers / identity-sync-sharing / backup-privacy / updates / About
```

Two learning columns start at 1200 when actual available width permits; narrow/short/keyboard/zoom states preserve native scrolling, fixed navigation clearance and reachable 44px controls. Layout uses existing tokens and the complete sole fern symbol. There is no Tasks/Test navigation or second History fern.

---

## M. Implementation Decisions and Acceptance

### M.1 Current Component Reuse

Reuse `SettingsPicker`, `TaskDetail`, `OnlineLookup`, `PlaybackIcon`, `.primary`/`.button`, `.option` and shared text-entry focus; use `public/ui-tokens.css` for shared roles, `public/palettes.css` for palette overrides and `public/button-feedback.css` for filled action states. Inspect callers before extending a shared component. Intentional differences follow function, such as audio timelines/autocomplete, not the owning page. No cosmetic dependency or design framework.

### M.2 Copy and Operational States

Use restrained labels/actions. Retain concise actionable save/error/deletion/authorisation/backup information and source licences, without repeatedly promoting original/local/authentic content or implementation status. Empty update status stays hidden; actual status takes its natural text height, without fixed blank reservations. Preserve accepted backdrop and fern motion, focus, disabled and selected states.


### M.3 Most Likely Failure Points

**The plant is mistaken for a proficiency level.** Explain course illustrations and personal progress differently. Personal growth varies continuously with retained activity. Independent-goal records remain traceable. Screenshot copy also describes target materials, without “Share my level” cards.

**The plant returns to a corner or overwhelms tasks.** Check centred composition in the introduction's Today preview and Today while limiting actual height. First-screen tasks/actions have priority. Learning has no decorative fern.

**Interaction appearance precedes real functionality.** Lists, percentages, dictionary audio, confidence, and sync success require data. No playback success without audio, connection success without APIs, or course cards without courses.

**Multiple fixed mobile bars crowd content.** Select affected narrow, short, landscape and keyboard states. Keep fixed navigation with measured clearance; optional learning panels may return to flow. Do not add another 32-high toolbar.

**Visual copy rewrites functional rules.** Recheck hint sequence, test previews, dictionary conditions, copying/uploading, sign-out/disconnection, and failed saving every time. “The draft designed it this way” is not a reason to broaden permissions or scoring scope.

### M.4 Implementation Order

Start with the existing component and route, then verify the affected interaction and failure states under the [workflow](AGENT_WORKFLOW.md). Test growth mapping separately from illustration motion and use synthetic records only in test profiles.

### M.5 Delivery Checklist

| Dimension | Required checks |
|---|---|
| Surfaces | Introduction/First Run, Today, Learning/Test, History, Library/references and Settings identity/sync/sharing/backup/privacy/update/About |
| Brand | Complete sole fern symbol from `public/icon.svg`, unchanged geometry and proportions; no wordmarks or signatures |
| Layout | Widths 1440, 1200, 1024, 768, 375, 320 and short 640-high screens; no whole-page horizontal text overflow |
| Themes | Light, dark, system; identifying-control contrast on panels and overlays |
| Input | Keyboard, touch, Chinese IME, software keyboard; optional shortcuts cannot bypass check permissions |
| Zoom | 200% text, 400% page; reasonable scrolling, no important cropping or target compression |
| Plant | Zero records, self-reported C2, asymmetric records, repeated materials, hints, sync deduplication, deletion recalculation |
| Modes | Shared-preview generated Test, no second preview/assistance/early feedback; retained strict checks keep no-preview/unfamiliar-root/recovery conditions |
| Data | No advancement before save success; local/pending/remote-confirmed states distinguishable |
| Sync | Official creation guidance, binding validation, conflict isolation, distinct sync/identity disconnection |
| Sharing | Copy/download local; MCP upload scope/client/expiry explicit; revocation does not falsely recall external copies |
| Dictionary | Check missing entries, lookup errors, offline provider-link states and individual WordNet bookmarks. Verify that an explicit online lookup opens the chosen provider. |
| Content | All fourteen interface languages with complete keys/placeholders, understandable A1, C2 not reduced to obscure vocabulary; sample numbers not actual results |

Choose relevant checks from this coverage table using `AGENT_WORKFLOW.md`; it is not a full matrix to repeat for every change. Report actual runtime checks separately from document and design review. Codex reports actual browsers, devices, build commits, and results, marking untested content accordingly. Wireframes do not replace screenshots or real behaviour.

### Sources Used for Checks

Visual/component foundations come from the user-supplied Lingfern written UI/UX design; product behaviour from this package's [Product Plan](Product_Plan.md); branding from [Logo Usage](docs/brand-assets.md). Rearrangement, display thresholds, and failure interactions in this document are explicit integration suggestions.

- [UI1] W3C, text contrast thresholds/calculation: [Contrast (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html).
- [UI2] W3C, essential non-text controls/state contrast: [Non-text Contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html).
- [UI3] W3C, disabling/remapping/component-focus requirements for single-character shortcuts: [Character Key Shortcuts](https://www.w3.org/WAI/WCAG22/Understanding/character-key-shortcuts.html).
- [UI4] MDN, network-type information is not universally available across browsers: [Network Information API](https://developer.mozilla.org/en-US/docs/Web/API/Network_Information_API).

These external references check only the specified implementation boundaries; they are not a comprehensive audit of the product, network accessibility, course validity, or licence texts.

<a id="shared-lookup-and-selection-refinements-2026-10-11"></a>

Shared refinements are maintained with [Today](#3-today), [Library](#8-library), [Settings](#12-settings), [pickers](#g5-tabs-and-segmented-controls) and [responsive scrolling](#h-responsive-rules).

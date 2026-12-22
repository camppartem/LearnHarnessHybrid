# Hybrid

Open the [static reference](./assets/hybrid-reference.html) in a browser to
compare spacing, type and color with the app's **Default** theme.

## Layout and type

- Use `TopBar` for page headers. Align the sidebar and right panel with
  `h-(--lh-header-height)` (52 px). Keep native window controls clear.
- The sidebar starts at 244 px and can be resized. In narrow browser windows it
  opens over the page. Separate panes with a single `border-border` divider.
- Use `font-ui text-sm` (13 px) for controls, `text-base` (14 px) for general
  UI text and `text-xs` (12 px) for metadata. Use `TOP_BAR_TITLE` for the
  semibold page title. Titles use the system sans-serif font by default.
  **Settings → Appearance** lets readers switch session names to CMU Serif.
- Use `lh-prose` for lessons (16 px by default), `lh-input` for learner input
  and `font-mono` for code. Reading text defaults to the same system font as
  the interface. Keep the Settings dialog in the UI font even when the reader
  chooses a different lesson or session title font.

## Color and controls

Use these utilities so [theme changes and overrides](./themes.md) apply
immediately. The hex values are for visual checks. To change the defaults,
keep [themeVars](../src/core/themes.ts) and the [CSS fallbacks](../app/globals.css)
in sync.

| Role | Utility | Default |
|---|---|---|
| Page | `bg-background` | `#101011` |
| Sidebar and right panel | `bg-(--lh-sidebar)` | `#171718` |
| Raised surface | `bg-card`, `bg-popover` | `#1b1b1d` |
| Divider | `border-border` | `#252526` |
| Text | `text-foreground` | `#f5f4f3` |
| Hints | `text-muted-foreground` | `#a7a7ac` |
| Timestamps | `text-(--lh-secondary)` | `#8e8e94` |
| Highlights and keyboard focus | `text-(--lh-accent)`, `ring-ring` | `#ffad77` |

Use the shared `Button` for primary actions (`bg-primary text-primary-foreground`).
Use `hover:bg-accent` for a neutral hover fill. Keep keyboard focus visible.
Round rows, controls and menus with `rounded-sm`, `rounded-md` and `rounded-lg`
(7, 8 and 10 px).

## Home

Home (`/`) and the sidebar share a session list. **Resume** opens the most
recently updated teaching session with messages. The next three other sessions
can include practice. **Practice topic** switches the composer to Practice and
fills an empty draft with the lesson title. It preserves any existing draft and
waits for the learner to send.

The study plan uses the saved lesson order and derives the current and visited
topics from the transcript. The counter shows the current position. It makes
no claim about mastery. Below 880 px of available workspace width the plan
becomes a disclosure below the recent sessions. The Home preview requests
only the plan via `GET /api/chats/:id?view=plan`.

**Knowledge graph** (`/graph`, ⌘G or Ctrl+G) retains the full canvas, chains,
imports and composer. Turning off graph rendering swaps the canvas for the
knowledge summary. The LearnHarness wordmark returns to Home.

## Lessons

The lesson header links back to Home and keeps the editable session title
and Plan button. The step and topic appear once a teaching question points to
a node in the live plan. The step number follows the same order as Home.

The reading column defaults to 768 px of text at the standard root size.
**Settings → Appearance → Transcript width** shows 800 px including gutters.
An existing numeric choice continues to apply. Earlier versions stored Full
and the default identically, so choose **Full** again to keep an uncapped
column. Explicit numeric choices also limit adaptive question widths. Without
a saved choice, practice sessions and adaptive questions keep their full
available width.

Teacher explanations use the selected reading font and more line spacing.
Display equations have a warm accent, scroll horizontally when needed and
keep their TeX copy action. Learner messages sit on the right and preserve
literal text. The lesson composer puts the editor above the attachment and
send controls. Enter sends and Shift+Enter inserts a line break.

## Questions and practice

Questions and problem statements use the reading font and size (16 px by
default). Options use 14 px text and highlight the selection in the theme
accent. Long questions can share a row with the options when both fit.

Quiz confidence starts at 50%. The six stops keep their red-to-green scale.
**I don't know** disables confidence. In the transcript, **Your answer** and
**Correct answer** identify selections and correct options, and the confidence
bar shows the recorded percentage without a slider.

When an explanation is available, **Why** starts open after a mistake or
**I don't know**, including in saved sessions. Correct answers follow
**Appearance → Start expanded → Why explanations**. Click to toggle a single
explanation or use Ctrl+Y (⌘Y on Mac) to toggle all of them.

In Practice, submit your thinking below the problem statement. The conclusion
shows the outcome, feedback and model solution when available.

## Plan, materials and session notes

**Plan** opens the diagram. Switch to **Outline** for an ordered list with the
current step, visited topics and links to the first teaching step where one
exists. **Materials** lists distinct file and folder references from learner
messages and counts shared images. It does not read the referenced files.

Enable **Session Notes** under Core plugins to edit notes alongside a lesson.
The editor shows autosave status. Below the minimum split width, browser
windows show the right panel across the workspace. Hiding it returns to the
lesson. The previous split width is preserved.

## Knowledge graph

Search filters names and statements within the selected folders. Use the
arrow keys and Enter to center a result at the current zoom and read its
details. Escape closes the card. **Graph display → Fit to view** restores
the overview. On narrow screens the toolbar uses icons for **Chains** and
**Extract files**.

## Settings and first run

Settings uses the UI typeface at a fixed size, including when you change the
lesson font. Below 640 px, a section selector replaces the navigation column.
Both include the same enabled plugins. Retry a failed settings read in place.

On first launch, connect a provider and then choose models. The setup dialog
shows the current step, the number of selected models and guidance when the
catalog has no image-capable model. Reconnecting with saved models keeps
those choices.

## Interface language

**Settings → General → Language** offers English and Русский. English is
the default for an existing profile without a language preference. The
setting is stored in `general.language` as `en` or `ru`. The current window
updates after a successful save, and the next page load renders in that
language from the start. Dictation has its own setting. Lesson content,
prompts, model names, and saved session titles keep their original text.

For new interface copy, use `const t = useT()` from `@/components/i18n` in
a component. Pass a static English message and interpolate values, e.g.
`t("Step {step} of {total}", { step, total })`. Add the Russian message
once in the corresponding dictionary in `components/i18n`. Shared strings
belong in `common-ru.ts`. Use `t.plural` for counts with Russian noun forms.
Plugin content and provider responses may use the language of their source.

## Keyboard, motion and contrast

The shell shows a focus outline for keyboard navigation. Reduced motion
removes the sidebar and companion transitions, dock entrance and diagram
zoom transition. Wheel zoom in the graph skips the glide. Switching between
Outline and Diagram preserves manual zoom.

Use `--lh-on-accent` for text on a solid accent and `--lh-accent-text` on
the page or card. The derived colors preserve the theme's accent swatch.
Home and new drafts refresh the node picker on open and reconcile picks
when the graph changes.

## Local macOS package

LearnHarness Hybrid is an Apple Silicon app with a separate bundle ID and
profile (`~/Library/Application Support/LearnHarness Hybrid`). The upstream
release channel and startup messages are disabled in this package. Replace
the app in Applications to update it. The original profile stays separate.

To build locally on an Apple Silicon Mac with macOS 26, Xcode 26 and Node 26:

```sh
npm ci
npm run plugins:setup
npm run build
node scripts/smoke-provider-runtime.mjs
node scripts/build-server.mjs
node scripts/smoke-server.mjs --electron
bash scripts/package-hybrid-mac.sh
codesign --verify --deep --strict "dist/mac-arm64/LearnHarness Hybrid.app"
hdiutil verify dist/LearnHarness-Hybrid-*-arm64.dmg
```

The local build produces `dist/LearnHarness-Hybrid-<version>-arm64.dmg`.
Open the verified image and drag LearnHarness Hybrid to Applications.
The app has an ad hoc signature and no Apple notarization. See
[Apple’s guidance](https://support.apple.com/guide/mac-help/mh40616/mac)
if macOS cannot verify the developer.

### Язык интерфейса

После запуска откройте **Settings → General → Language** и выберите **Русский**.
Профиль Hybrid хранится отдельно от профиля оригинального приложения.

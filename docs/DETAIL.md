# Reference Lens: every basis, laid open

Reference Lens is a right-sidebar reading panel. It automatically gathers the files the assistant mentioned, read, or changed across a turn and each of its steps, then reads the file's current text when you open a reference, so the claim and its source can be compared in one place.

## Where to open it

1. **Beside a specific reply**: finalized assistant replies gain a reference icon with the count for the whole turn. It opens the right sidebar on that turn's all-steps view.
2. **In the session header**: the “Refs” button opens the latest turn's summary.
3. **From the right-sidebar guide**: add the “References” tool.
4. **Inside the process view**: the turn-process row (“Completed…”) carries the turn's citation and edit counts on its right; after expanding the process, each “Thinking” row carries its own step's citation and edit counts. Clicking either number opens the matching sidebar view.

## Reading the panel

- **Turn and step selector**: the dropdown is grouped by turn. The first option in each group is **All steps in this turn**, followed by every assistant step that has a file record. The latest turn's summary is selected by default.
- The collapsed selector shows only the short current label and count; the opened menu keeps group headers, a short title, count, and a single-line truncated preview per option. Steps without reply text list the files they touched instead (for example "2 files: dsh-shell.css, panel.html"), so no step is left without a summary. Every turn group is collapsible, and opening the menu expands only the currently selected turn.
- Choosing a turn scrolls the Chat to that turn's top. Choosing a step first opens the folded process and its step group, then centers that step in view and briefly highlights the target row with the theme's brand color. If the turn isn't in the loaded Chat window yet, the plugin first pages history through DSH's own `loadThrough(seq)`. Merely opening or closing the selector does not scroll the Chat.
- **All-steps summary**: the same file is merged across steps, records which steps it appeared in, and combines context quotes with tool records.
- When the process area is collapsed, the two counts on the turn-process header are the visible totals. Expanded thinking rows each show the counts for their own assistant step; no switching is required. Every number opens the sidebar directly.
- The count buttons use DSH's theme tokens (tertiary label, hover background, theme radius). Their stylesheet is hosted by the always-present session header, so opening or closing the References panel does not hide or restyle the numbers in the conversation.
- **Reference cards**: each card shows the file name, its path, a format badge derived from the extension, and the surrounding words from the reply.
- The three categories have their own color and icon: references use the steel-blue primary color and quote icon, edits use the warning color and pencil, and shell-command records use the success color and terminal icon. The file icon block in each card header, the category tag, section headings, and count text repeat that color; format badges stay neutral. Colors, radii, and shadows come from the Slate design system, with light and dark variable sets; dark mode follows DSH's dark theme.
- **Source text**: the first citation opens automatically. The file's current text is shown with line numbers; Markdown headings are emphasized and the cited lines are highlighted.
- **Grouped records**: cited files, tool consultations, edited files, and shell-command records have separate sections. The citation and edit sections open by default in the all-steps view; a single step also expands its edit records.
- Missing files, non-text files, and unreadable paths produce an explanatory state with a retry action. A folder falls back to its current directory listing.
- A copy button puts the displayed path on the clipboard.

## What counts as a reference

The extractor trusts what a reader can see: Markdown links to local files, `@path` mentions, inline-code paths, and local absolute paths. Tool records cover `read` / `grep`, `write` / `edit`, `apply_patch` file headers, and local paths in `pwsh` / `bash` commands when those paths contain a directory separator.

Format labels are extension-based, not a semantic judgment: Markdown, Code, Text, Word, Spreadsheet, Slides, PDF, Data, and File for everything else. A local file can just as well be code, a Markdown note, or a Word document; it is not treated as a “rule” by default.

“Reference” counts files mentioned in the reply or consulted through read-only tools such as `read` / `grep`. “Edit” counts files written, created, or changed by `write` / `edit` / `apply_patch`. Both counts are distinct files: changing the same file repeatedly in one step still counts once, and a file can be counted in both. Paths seen only in shell commands, where read versus write is unknowable, get their own terminal-icon “Shell” count and are not included in the reference or edit numbers. The chat shows all three count badges when they are nonzero, and each opens the same panel.

## Limits

- The source shown is the **current file on disk**, not a snapshot from when the reply was written. This applies to edit records too: the plugin does not reconstruct the edited version or a diff, and the card states that explicitly.
- If a file was moved, renamed, or deleted after the session, its record and path remain but the source area can only report that it is currently unreadable.
- Only text pages are shown directly. Word, Excel, PowerPoint, and PDF files can be listed as records, but their binary content is not rendered inside this panel.
- No new session events are added. The index is a Session projection and participates in session restore and checkpointing.
- To put numbers beside the official thinking rows and turn-process header, the plugin wraps the `assistant-step` and `turn-process` renderers through lower-priority `conversation.chat.node` entries. The official components are still called; the plugin overlays count buttons and defers reasoning-row measurements until after the browser has painted the current frame. This is the part most sensitive to a future change in DSH's Chat internals.
- Up to 48 deduplicated records are kept per assistant step, and the index keeps the latest 160 assistant messages per Session.
- Parsing follows explicit path syntax. Natural-language allusions without a path are not guessed.

## Existing surfaces touched

- a reference action in each finalized assistant message's action row;
- a compact “Refs” utility in the session header;
- a right-sidebar tab type and guide entry;
- no message rewriting, no new tools or prompt text, and no change to existing file previews.

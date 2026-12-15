# Requirements: a moved project keeps its conversations (Windows)

*Feature files: `source/reopen-tabs.js` (`relocate`, `find-conversations`, `bring-conversations`), the Launch step and
the moved line in `source/folder-picker.hta` (and the generated `.html`). Tests: `UT_ConversationsFollow.js`,
`UT_ConversationsFollow_Picker.js`. Builds on docs/REQUIREMENTS-moved-folder.md (3.18.0).*

## Business intent

Noam, 2026-12-15: "the saved projects get out of sync with the real path they were built with." Claude Code saves a
project's conversations in a folder named after the project's place: `~/.claude/projects/<the place, every character
that is not a letter or a digit turned into "-">` (or under `CLAUDE_CONFIG_DIR` when that is set). When the project
folder moves, Claude Code looks in the folder named after the new place and finds nothing: Continue last starts an
empty conversation and "Read the last one as a page" has nothing to show. On Noam's PC on 2026-12-15, 11 of the 35
projects with saved conversations had them under a place that no longer exists (among them video-director-product-demo
and ai-time-estimator, both moved by hand). Launchpad 3.18.0 finds a moved folder; its conversations stayed behind.
Launchpad brings them along, so the person picks up where the last conversation ended, in the new place.

## Invariants

- CF1. **A move Launchpad saves brings the conversations.** When the person confirms the new place of a moved folder
  (Use this, one of the found folders, or the folder browser; from a profile, Open several or the restart notice), the
  old place's conversations are copied to the new place before the line says it is saved, and the line says how many
  came along ("… is saved at <new place>, with its 3 conversations").
- CF2. **Copy, never move or delete.** The old files stay exactly as they were. A file that already exists under the new
  place's folder with the same name is never overwritten; conversations the new place already has stay, and the copies
  join them.
- CF3. **What is copied.** From the folder named after the old place: each conversation file (`<id>.jsonl`) whose
  folder ("cwd") is the old place or a folder inside it, or that names no folder, and the folder named `<id>` beside it
  when there is one (Claude Code keeps a conversation's extra files there), with everything inside it. In each copied
  `.jsonl`, every `"cwd"` value that is the old place or a folder inside it names the same folder under the new place;
  nothing else in the file changes. All other copied files are copied byte for byte.
- CF4. **No half files.** A copied file is written under a temporary name and renamed when complete; a copy that fails
  leaves no file under the real name and changes nothing in the old place.
- CF5. **A folder launched with no conversations of its own.** When the person presses Launch for Claude Code on a
  folder that has no saved conversations, and conversations are saved under a place that no longer exists whose last
  part is the same folder name (case ignored), nothing launches yet and the picker shows one line per such place,
  newest first, at most 3: "Earlier conversations of <name> are saved under <old place> (<n> conversations, the last on
  <day> <month> <year>)."
  with **Bring them here and launch** and **Launch without them**. The picker looks only when Claude Code has no folder for
  this place under `projects` at all.
  - Bring them here and launch: copies them (CF2-CF4), then launches as Launch would have.
  - Launch without them: remembers that this folder does not want that old place's conversations (it is never offered
    for this folder again), then launches as Launch would have.
  - A folder that has conversations of its own, a folder whose same-name old places were all declined, and a launch of
    Codex, Copilot or Antigravity launch exactly as before, with no line.
- CF6. **Never in the way.** The look reads only the names of the folders under `projects` and the first and last
  64 KB of conversation files, at most 400 folders, and stops after 2 seconds with what it found. Any error means no
  line and the launch goes on as before. Nothing is copied without the person's confirmation (CF1) or click (CF5).
- CF7. **Same place, same folder.** When the old and the new place have the same Claude Code folder name (only
  punctuation differs), nothing is copied.

## Interfaces

- Where: Claude Code's folder is `CLAUDE_CONFIG_DIR`, else `%USERPROFILE%\.claude`; conversations are under its
  `projects` folder, in the folder `encode(place)` = the place with every character that is not A-Z, a-z or 0-9 turned
  into "-".
- `node reopen-tabs.js relocate <old> <new>`: as in 3.18.0 (MF6), and copies the conversations (CF1); writes
  `conversations-copied.json` `{"old", "new", "copied": <number of conversation files copied>}` in Launchpad's folder.
- `node reopen-tabs.js find-conversations <folder>`: writes `conversations-found.json`
  `{"folder", "places": [{"old", "count", "last"}]}` (`last` in milliseconds, newest place first, at most 3; empty
  when the folder has conversations of its own).
- `node reopen-tabs.js bring-conversations <old> <new>`: copies (CF2-CF4); writes `conversations-copied.json` as above.
- `conversations-declined.json` `{"pairs": [{"folder", "old"}]}` in Launchpad's folder: the picker adds a pair on
  Launch without them; `find-conversations` leaves those places out.
- The picker uses the existing moved line block (`moved-panel`) for the CF5 line; buttons call `bringConversations(i)`
  and `skipConversations(i)`. It reads `conversations-found.json` only when its `folder` is the folder being launched.

## Money and data consequences

- Claude Code's own saved conversations are the person's work history; losing or corrupting one costs them the context
  of a project. CF2 and CF4 keep the old files untouched and never overwrite.
- A same-name folder that is a different project would get conversations that do not belong to it: CF5 asks first and
  names the old place; CF1 copies only after the person confirmed the move.
- A copied conversation that still names the old place would not be found by Launchpad's "Read the last one" and might
  be skipped by Claude Code: CF3 updates the folder names in the copies.

## Out of scope

- Moving or deleting the old conversations (the person can delete them in Claude Code).
- Claude Code's per-project settings in `~/.claude.json` (trust, allowed tools): Claude Code asks again for a new place.
- Codex, Copilot and Antigravity conversations; macOS.
- Open several and Project history launches (they launch many at once; a moved one is handled by Find it, CF1).

## Known misuse paths

- The person renames the folder instead of moving it: the last part differs, so CF5 does not offer; Find it from a
  saved profile (CF1) still brings them.
- Two old places with the same name (two different projects): both are listed with their place and date; the person
  picks.
- The person deletes conversations in the new place after a copy: the old ones are still there and can be offered again
  only if the new place has none left (CF5).

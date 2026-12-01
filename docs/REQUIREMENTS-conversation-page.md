# Requirements: read a conversation as a page

*Feature files: `source/conversation-page.js`, the "Read the last one as a page" button in `source/folder-picker.hta`
(and the generated `source/folder-picker.html`), and the packaging in `ClaudeCode_Launchpad_CLI_Setup.nsi`.
Tests: `source/test/UT_ConversationPage.js` and `source/test/UT_Picker_ReadConversation.js`.*

## Business intent

A long Claude answer in Hebrew or Arabic is hard to read in a terminal: tables, code blocks and the input box stay
left to right, and Hebrew copied with the mouse comes out backwards. The person wants to read, copy or print the
whole conversation the way a web page shows it. One click in the folder picker opens the folder's latest Claude
Code conversation as a page in their own browser, where the browser lays out each paragraph's direction itself.

## Invariants

- CP1. One click on "Read the last one as a page" in the picker opens the chosen folder's newest Claude Code
  conversation as a page in the default browser. Nothing is sent anywhere; the page is a local file.
- CP2. The conversation is the newest `.jsonl` file (by modified time) in Claude Code's projects folder
  (`<config>/projects/<folder name with every character other than A-Z, a-z, 0-9 replaced by "-">`) whose lines
  name this exact folder as their `cwd`. Two folders whose names map to the same projects folder (Hebrew names of
  equal length do) never show each other's conversation. If no file in that projects folder matches, every
  projects folder is searched for a `cwd` match. `<config>` is `CLAUDE_CONFIG_DIR` when set, else `~/.claude`.
  A folder path is compared without a trailing separator and, on Windows, without regard to letter case.
  A file in which Claude never replied (only commands such as `/clear` or `/login`) is skipped for the next
  newest; when no file of the folder has a reply from Claude, the folder counts as having no conversation (CP7).
- CP3. The page shows the person's messages and Claude's replies in order, in two visibly different styles. Each
  paragraph and list item carries `dir="auto"`, so a Hebrew paragraph reads right to left and an English one left
  to right. Code blocks are always left to right. A tool Claude used appears as one collapsed line that opens to
  show its input; tool results, Claude's hidden reasoning, side conversations of helper agents, meta lines,
  system lines, typed slash commands and their output are not shown. The page title is the conversation's title when Claude Code saved one.
- CP4. Everything from the conversation is shown as text, never as markup: `<`, `>`, `&`, `"` and `'` are escaped.
  The page carries a Content-Security-Policy of `default-src 'none'` plus inline styles only: no script runs and
  nothing loads from the network.
- CP5. The conversation file is read from its end in 2 MiB pieces, and reading stops once 300 messages are found,
  at the start of the file, or after 16 MiB, whichever comes first. At most the last 300 messages are shown. When
  messages are left out, the page says so at the top, with their number when it is known.
- CP6. The page is written to `<state>/conversation-pages/conversation-<first 8 characters of the session id>.html`,
  where `<state>` is `%LOCALAPPDATA%\LaunchpadAI` on Windows and `~/Library/Application Support/ClaudeCode-Launchpad`
  on a Mac. Pages there older than 7 days are deleted when a new page is written. Uninstall removes the folder
  with the rest of the install folder.
- CP7. A folder with no Claude Code conversation gets a page that says so, in plain words. The script exits 0 and
  never shows a console window or an error dialog. A missing folder argument exits 2 with a one-line message.
- CP8. The page opens with `explorer.exe <file>` on Windows and `open <file>` on a Mac, with the path passed as one
  argument, never through `cmd /c start`. Setting `LAUNCHPAD_NO_OPEN=1` writes the page without opening it.
- CP9. The button sits in section 3 with Claude's conversation choice, in the conversation row, after Pick from history
  (Noam, 2026-12-01: next to "Browse Folder Tree" in section 2 it read as another way to pick a folder). It shows
  only while Claude Code is the chosen agent. It runs the script hidden for the folder in the path box (quotes and spaces trimmed, a
  trailing backslash removed). An empty path or a folder that does not exist shows the picker's usual error and runs
  nothing. When the chosen agent is not Claude Code, the picker says the page works with Claude Code only and runs
  nothing. The button never launches the agent and never closes the picker.

## Money and data consequences

- Wrong: another folder's conversation is shown. A client's or a colleague's text appears in the wrong project's
  page; if the person prints or forwards it, private text leaks. This is why CP2 matches on `cwd`, not only on the
  projects folder name.
- Wrong: text in a conversation is treated as markup. A pasted web page with a `<script>` could run in the browser
  from a local file. CP4's escaping and Content-Security-Policy stop that.
- Wrong: the script reads a whole very large conversation. A long session with screenshots reaches 50 MB on this
  PC; holding it all makes the click look dead for seconds. CP5 caps it. Wrong the other way: reading only a
  small tail of such a file finds no message at all, because the tail is all tool output; CP5 keeps reading
  backwards until it has messages.

## Out of scope

- Conversations of Codex, GitHub Copilot or Antigravity: their files are elsewhere and shaped differently.
- Picking an older conversation of the same folder. The page shows the newest one; Claude Code's own `/resume`
  lists the rest.
- Live updates while Claude is still writing. The page is a snapshot of the moment of the click.
- Images, attached files and the content of tool results.
- An Explorer right-click entry for this. The picker button is the one way in.
- The Mac. The Mac has no picker, so nothing there starts the page in this version. The script itself knows the
  Mac's folders and opener (CP6, CP8), so a later Mac entry point needs no change to it.

## Known misuse paths

- Clicking the button for a folder where Claude ran only through another program (VS Code, the desktop app): the
  files exist and the page shows them. Accepted: it is still that folder's Claude Code conversation.
- Clicking while a conversation is running in that folder: the page shows the conversation up to that moment.
- Expecting the page to update by itself: the person clicks again for a fresh copy (it overwrites the same file).
- Opening a saved page days later from the browser's history: pages older than 7 days are gone once a new page is
  written. The browser shows "file not found"; clicking the button again makes a fresh one.

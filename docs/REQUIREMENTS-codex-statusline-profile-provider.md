# Codex statusline profile and provider labels

Feature: `source/configure-codex.js` (`STATUS_LINE`, `ensureStatusLine`). Tests: `source/test/UT_Codex_StatusLine_ProfileProvider.js`. Codex 0.166.0's built-in IDs and semantics are defined in [OpenAI Codex's statusline setup source](https://github.com/openai/codex/blob/rust-v0.166.0/codex-rs/tui/src/bottom_pane/status_line_setup.rs).

## Requirements

- CP1. Launchpad's default Codex statusline includes the built-in `profile` and `provider` items, alongside its existing model, context, usage and directory items. Codex CLI 0.166.0 supports both identifiers.
- CP2. When Launchpad next configures Codex, migrate only the exact previous Launchpad default statusline to the updated default. Preserve a user's custom or partially edited statusline unchanged.
- CP3. `profile` means the selected Codex config profile; `provider` means the model provider. Neither claims to identify the signed-in ChatGPT account, email address, or subscription plan.
- CP4. No credentials or account tokens are read or displayed by this change.

## Limitation

Codex's built-in statusline does not expose the signed-in account email or ChatGPT subscription type as selectable statusline items. Those details remain available through Codex's account/status surfaces; this change displays only the built-in profile and provider values.

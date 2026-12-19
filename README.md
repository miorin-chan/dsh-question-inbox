# dsh-question-inbox

[简体中文](README.zh.md)

Select **Question** in Activity hub or the prompt below the current session’s message editor to open the answer panel.
When a question arrives, the editor stays in place and you can keep typing.

## Answer questions

- Choose one or more options as requested, check recommendations, or write your own answer.
  Enter inserts a line break in the answer field.
- Move back and forth to review your answers or skip a question.
  On the last question, **Skip and submit** skips that question and sends the batch.
  Otherwise, choose **Submit answers** when you’re done.
  If the request supports cancellation, choose **Dismiss all questions** and confirm to dismiss the batch.
- Press Escape, click outside the panel, or select **Collapse** to put it away without submitting.
  **Open original session** collapses the panel and opens the conversation.
- Reopen the same request to resume your draft.
  The plugin keeps drafts in memory, separate from native answer drafts and chat drafts.
  A replacement request starts fresh.
  You may lose your draft if you refresh the page or unload the plugin.

**Plan review** opens the original session’s native card.
DSH also handles permission requests and past answers.

## Installation

Built for DeepSeek Harness 0.3.0-rc.4 with the built-in question UI and an Activity hub (`@miorin/dsh-activity-hub`)
that supports conditional sources.

For source builds, run `pnpm install --frozen-lockfile` in `../../packages/dsh-interaction-ui` first,
then run the same command in this checkout.
The plugin bundles the shared components.
In **Plugins** > **Add plugin**, choose this directory or use `install_bundle` for it.
The bundle appears as **Question inbox**.
Disable it in **Plugins** to unload it.

If the legacy Approval inbox already collects these cards, this plugin pauses until that source leaves.
When the hub is absent or outdated, the plugin page explains how to enable or update it.
You can still respond in the original session in that case.

[Project documentation](docs/README.md)

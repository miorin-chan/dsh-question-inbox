# dsh-question-inbox

[简体中文](README.zh.md)

Open pending questions and plan reviews from Activity hub and respond in the original session.

Built for DeepSeek Harness 0.3.0-rc.4 with the built-in question UI and an Activity hub (`@miorin/dsh-activity-hub`)
that supports conditional sources.

Run `pnpm install` in the source checkout to build it.
In **Plugins** > **Add plugin**, choose this directory or use `install_bundle` for it.
The bundle appears as **Question inbox**.
Disable it in **Plugins** to unload it.

Choose a **Question** or **Plan review** in the hub to open the original session and use its native card.
Each session contributes its current answerable batch.
Permission prompts and past answers stay out of this list.
If the legacy Approval inbox already collects these cards, this plugin pauses until that source leaves.
When the hub is absent or outdated, the plugin page explains how to enable or update it.
Native cards remain usable.

[Project documentation](docs/README.md)

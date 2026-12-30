# Pi Mistral Vibe

A short [Markdown prompt](src/guidance.md) for Mistral 5 Nano in [Pi](https://pi.dev).
It asks the model to reuse current evidence, inspect failed attempts before retrying,
preserve unrelated edits and stop once the requested checks pass. These are instructions
to the model. They impose no hard limit on tool calls.

## Install

Tested with Pi 1.12.0. Run the following command and start a fresh session or use `/reload`.

```sh
pi install git:github.com/sumpfgottheit/pi-mistral-vibe@v0.1.0
```

The extension works offline after installation. It adds no tools and makes no network
requests. You can use it alongside [Pi Rogue KI](https://github.com/sumpfgottheit/pi-rogue-ki)
and [Pi Context Economy](https://github.com/sumpfgottheit/pi-context-economy).

## Select models

By default, only these exact, case-sensitive pairs receive the prompt.

| Provider | Model ID |
| --- | --- |
| `newapi` | `nemochonk-nano-95b` |
| `newapi` | `openrouter/mistral-5-nano` |

Check `pi --list-models` for the IDs on your installation.
Merge the `mistralVibe` key from [examples/settings.json](examples/settings.json)
into `~/.pi/agent/settings.json` to **also enable Flash**.
The `models` array replaces the defaults. List each local alias separately.
An empty list matches nothing. Reload Pi after editing settings or the prompt file.

## Compare or disable

Run `pi --mistral-vibe-off` to skip the prompt for one process. For a comparison,
use separate sessions at the same repository revision with the same model, thinking
level, tools and task. Count calls and repeated reads, time both runs and check the
resulting changes with the same tests.

To disable persistently, set `"mistralVibe": { "enabled": false }` in settings.
To uninstall, run `pi remove git:github.com/sumpfgottheit/pi-mistral-vibe@v0.1.0`.

## How it works

The [Pi extension hook](https://pi.dev/docs/extensions#context_with_system)
`context_with_system` checks the current model before each request and adds one named
section to a copy of the leading system message. The stored conversation, project
rules, tool declarations, permissions, reasoning settings and server template stay
unchanged. A separate extension forcing a complete system prompt later in Pi's
request pipeline can override the section.

Run `npm ci` and `npm run check` to type-check and exercise the Pi SDK offline.
The prompt was inspired by [Jack Jusko's Vibe template](https://huggingface.co/jackjusko/NemoChonk-Nano-95B-Vibe-Chat-Template/blob/main/chat_template.jinja).

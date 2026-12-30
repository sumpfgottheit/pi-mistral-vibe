import { readFileSync } from "node:fs";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const defaults = [
  { provider: "newapi", id: "nemochonk-nano-95b" },
  { provider: "newapi", id: "openrouter/mistral-5-nano" },
];

function matches(config: unknown, provider: string, id: string): boolean {
  if (config === undefined) config = {};
  if (!config || typeof config !== "object" || Array.isArray(config)) return false;
  if ("enabled" in config && config.enabled !== true) return false;
  const models = "models" in config ? config.models : defaults;
  return Array.isArray(models) && models.some(
    entry => entry?.provider === provider && entry?.id === id,
  );
}

export default function mistralVibe(pi: ExtensionAPI) {
  const guidance = readFileSync(new URL("./guidance.md", import.meta.url), "utf8").trim();
  pi.registerFlag("mistral-vibe-off", {
    type: "boolean",
    description: "Disable Mistral Vibe for this Pi process",
  });

  pi.on("context_with_system", (event, ctx) => {
    const model = ctx.model;
    if (!guidance || !model || pi.getFlag("mistral-vibe-off")) return;
    if (!matches(Reflect.get(pi.getSettings(), "mistralVibe"), model.provider, model.id)) return;

    // Keep Pi's tool declarations, section patches and stored transcript intact.
    const [head, ...rest] = event.messages;
    if (head?.role !== "system" || head.sections?.["pi-mistral-vibe"] !== undefined) return;
    const sections = { ...head.sections, "pi-mistral-vibe": guidance };
    return { messages: [{ ...head, sections }, ...rest] };
  });
}

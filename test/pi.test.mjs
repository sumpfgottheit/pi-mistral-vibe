import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = mkdtempSync(join(tmpdir(), "pi-mistral-vibe-"));
test.after(() => rmSync(root, { recursive: true, force: true }));
process.env.PI_CODING_AGENT_DIR = root;
process.env.PI_OFFLINE = "1";
globalThis.fetch = () => { throw new Error("Unexpected network access"); };
const { createAgentSession, SessionManager } = await import("@earendil-works/pi-coding-agent");
const { getCurrentSystemPrompt, getCurrentTools } = await import("@earendil-works/pi-ai");
const packageDir = fileURLToPath(new URL("../", import.meta.url));
const guidance = readFileSync(join(packageDir, "src/guidance.md"), "utf8").trim();
const example = JSON.parse(readFileSync(join(packageDir, "examples/settings.json"), "utf8"));
const [maya, nano, flash] = example.mistralVibe.models;
const other = { ...nano, id: "openrouter/mistral-5-nano-preview" };
const messages = [
  { role: "system", content: "Base", sections: { project: "Project rules" }, timestamp: 0,
    toolsAdded: [{ name: "read", description: "Read a file", parameters: { type: "object" } }] },
  { role: "user", content: "Task", timestamp: 1 },
  { role: "system", content: "", sections: { project: "Updated project rules" }, timestamp: 2 },
];

async function load(t, settings) {
  const agentDir = mkdtempSync(join(root, "agent-"));
  const cwd = join(agentDir, "project");
  mkdirSync(cwd);
  writeFileSync(join(agentDir, "settings.json"), JSON.stringify({ packages: [packageDir], ...settings }));
  const { session, extensionsResult } = await createAgentSession({
    agentDir, cwd, sessionManager: SessionManager.inMemory(cwd),
    model: {
      ...maya, name: "Offline", api: "openai-completions", baseUrl: "http://127.0.0.1:1",
      reasoning: true, input: ["text"], maxTokens: 4096, contextWindow: 65536,
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    },
  });
  t.after(() => session.dispose());
  assert.deepEqual(extensionsResult.errors, []);
  const errors = [];
  await session.bindExtensions({ onError: e => errors.push(e) });
  return async (pair, enabled) => {
    session.agent.state.model = { ...session.model, ...pair };
    const original = structuredClone(messages);
    const out = await session.agent.transformContext(messages);
    assert.deepEqual(errors, []);
    assert.deepEqual(messages, original);
    assert.deepEqual(getCurrentTools(out), getCurrentTools(original));
    assert.deepEqual(out.slice(1), original.slice(1));
    if (enabled) {
      assert.ok(guidance.length > 0);
      assert.equal(getCurrentSystemPrompt(out), getCurrentSystemPrompt(original) + "\n\n" + guidance);
      assert.deepEqual(await session.agent.transformContext(out), out);
    } else {
      assert.deepEqual(out, original);
    }
  };
}

test("defaults use exact provider and model IDs, Flash is opt-in", async t => {
  const check = await load(t);
  await check(maya, true);
  await check(nano, true);
  await check({ ...nano, provider: "local" }, false);
  await check(other, false);
  await check(flash, false);
});

test("example applies once per request during Nano → other → Flash", async t => {
  const check = await load(t, example);
  for (const pair of [nano, nano, other, flash, flash, other]) {
    await check(pair, pair !== other);
  }
});

test("explicit model list replaces defaults", async t => {
  const alias = { provider: "local", id: "custom-nano" };
  const check = await load(t, { mistralVibe: { models: [alias] } });
  await check(alias, true);
  await check(maya, false);
});

test("disabled, empty or invalid settings leave the prompt intact", async t => {
  for (const mistralVibe of [{ enabled: false }, { models: [] }, { models: "nano" }, false]) {
    const check = await load(t, { mistralVibe });
    await check(maya, false);
  }
});

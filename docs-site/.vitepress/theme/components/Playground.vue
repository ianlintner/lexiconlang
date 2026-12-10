<script setup lang="ts">
import { onMounted, ref } from "vue";
import {
  DEFAULT_KEY,
  DEFAULT_SEED,
  groupOptions,
  isTableValue,
  listOptions,
  parseQuery,
  runPlayground,
  serializeQuery,
  type PlaygroundKind,
  type PlaygroundOption,
  type PlaygroundRequest,
  type PlaygroundResult,
  type WorldLike,
} from "../playground-core";

type Loaded = { world: WorldLike; options: PlaygroundOption[]; seed: string };

const loaded = ref<Loaded | null>(null);
const loadError = ref("");
const request = ref<PlaygroundRequest>(parseQuery(typeof location === "undefined" ? "" : location.search));
const selectedKind = ref<PlaygroundKind | null>(null);
const result = ref<PlaygroundResult | null>(null);
const runError = ref("");
const copied = ref("");

/** Rebuild the world only when the seed actually changes, not on every input. */
async function ensureWorld(): Promise<WorldLike | null> {
  if (loaded.value && loaded.value.seed === request.value.seed) return loaded.value.world;
  const { createBuiltinWorld } = await import("@lexiconlang/catalog");
  const world = createBuiltinWorld({ seed: request.value.seed }) as unknown as WorldLike;
  loaded.value = { world, options: listOptions(world), seed: request.value.seed };
  loadError.value = "";
  return world;
}

/** Resolve the selected option's kind from its stable select value. */
function kindFromValue(value: string): PlaygroundKind {
  return isTableValue(value) ? "table" : "generator";
}

/** Stable select value for the current bare id + kind selection. */
function selectValue(): string {
  return request.value.id ? `${selectedKind.value ?? "generator"}:${request.value.id}` : "";
}

async function generate(): Promise<void> {
  runError.value = "";
  loadError.value = "";
  if (!request.value.id) {
    runError.value = "Pick a generator or table first.";
    return;
  }
  try {
    const world = await ensureWorld();
    if (!world) return;
    const kind = selectedKind.value ?? undefined;
    result.value = runPlayground(world, request.value, kind);
    const query = serializeQuery(request.value);
    history.replaceState(null, "", `${location.pathname}${query ? `?${query}` : ""}`);
  } catch (error) {
    result.value = null;
    const message = error instanceof Error ? error.message : String(error);
    if (!loaded.value) loadError.value = message;
    else runError.value = message;
  }
}

async function copy(text: string, label: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    copied.value = label;
    setTimeout(() => { copied.value = ""; }, 1500);
  } catch {
    copied.value = "copy failed — select manually";
  }
}

async function selectOption(value: string): Promise<void> {
  // The select binds its stable value (`generator:<id>` / `table:<id>`), while
  // the URL and the world API use the bare id. Keep both in sync.
  selectedKind.value = kindFromValue(value);
  request.value = { ...request.value, id: value.replace(/^(generator|table):/, "") };
  result.value = null;
}

onMounted(async () => {
  // The catalog is loaded lazily here, inside ClientOnly, so other docs pages
  // never pull the builtin packs into their shared theme chunk.
  try {
    const query = parseQuery(location.search);
    request.value = query;
    const world = await ensureWorld();
    if (!world) return;
    const match: PlaygroundKind | null = world.list().some((o) => o.id === query.id)
      ? "generator"
      : world.tables().some((t) => t.id === query.id) ? "table" : null;
    selectedKind.value = match;
    if (query.id) await generate();
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : String(error);
  }
});
</script>

<template>
  <div class="playground">
    <p v-if="loadError" class="pg-error">Could not load the built-in packs: {{ loadError }}</p>
    <p v-if="!loaded && !loadError" class="pg-hint">Loading built-in packs…</p>
    <template v-if="loaded">
      <div class="pg-controls">
        <label>
          Pack / generator or table
          <!-- One optgroup level only: HTML forbids nested optgroups. The
               output type is plain text inside <option>, never a child element. -->
          <select :value="selectValue()" @change="selectOption(($event.target as HTMLSelectElement).value)">
            <option value="" disabled>Choose…</option>
            <optgroup v-for="group in groupOptions(loaded.options)" :key="group.label" :label="group.label">
              <option v-for="option in group.options" :key="option.value" :value="option.value">
                {{ option.label }} ({{ option.output }})
              </option>
            </optgroup>
          </select>
        </label>
        <label>Seed <input v-model="request.seed" type="text" :placeholder="DEFAULT_SEED" /></label>
        <label>Count <input v-model.number="request.count" type="number" min="1" max="50" /></label>
        <label>Key <input v-model="request.key" type="text" :placeholder="DEFAULT_KEY" /></label>
        <button type="button" @click="generate">Generate</button>
      </div>
      <p v-if="runError" class="pg-error">{{ runError }}</p>
      <template v-if="result">
        <h2>Results</h2>
        <ol class="pg-results">
          <li v-for="(line, i) in result.lines" :key="i">
            <button type="button" class="pg-copy" title="Copy result" @click="copy(line, `result ${i + 1}`)">⧉</button>
            <pre>{{ line }}</pre>
          </li>
        </ol>
        <h2>Equivalent CLI command</h2>
        <div class="pg-command">
          <code>{{ result.command }}</code>
          <button type="button" @click="copy(result.command, 'command')">Copy command</button>
          <span v-if="copied" class="pg-copied">{{ copied }} copied</span>
        </div>
      </template>
    </template>
  </div>
</template>

<style scoped>
.playground { margin: 1.5rem 0; }
.pg-controls { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 0.8rem; align-items: end; }
.pg-controls label { display: flex; flex-direction: column; gap: 0.35rem; font-size: 0.9rem; font-weight: 600; }
.pg-controls input, .pg-controls select { padding: 0.5rem; border: 1px solid var(--vp-c-divider); border-radius: 6px; background: var(--vp-c-bg-soft); color: var(--vp-c-text-1); }
.pg-controls button, .pg-copy, .pg-command button { cursor: pointer; padding: 0.5rem 0.9rem; border: 1px solid var(--vp-c-brand-1); border-radius: 6px; background: var(--vp-c-brand-1); color: white; }
.pg-results { padding-left: 1.2rem; }
.pg-results li { margin: 0.6rem 0; display: flex; gap: 0.6rem; align-items: flex-start; }
.pg-results pre { margin: 0; white-space: pre-wrap; word-break: break-word; }
.pg-command { display: flex; gap: 0.8rem; align-items: center; flex-wrap: wrap; }
.pg-command code { padding: 0.5rem; border-radius: 6px; background: var(--vp-c-bg-soft); word-break: break-all; }
.pg-error { color: var(--vp-c-danger-1); }
.pg-hint, .pg-copied { color: var(--vp-c-text-2); font-size: 0.85rem; }
</style>

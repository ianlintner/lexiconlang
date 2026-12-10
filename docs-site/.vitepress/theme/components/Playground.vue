<script setup lang="ts">
import { onMounted, ref, watch } from "vue";
import {
  DEFAULT_KEY,
  DEFAULT_SEED,
  groupOptions,
  listOptions,
  parseQuery,
  runPlayground,
  serializeQuery,
  type PlaygroundOption,
  type PlaygroundRequest,
  type PlaygroundResult,
  type WorldLike,
} from "../playground-core";

type Loaded = { world: WorldLike; options: PlaygroundOption[] };

const loaded = ref<Loaded | null>(null);
const loadError = ref("");
const request = ref<PlaygroundRequest>(parseQuery(typeof location === "undefined" ? "" : location.search));
const result = ref<PlaygroundResult | null>(null);
const runError = ref("");
const copied = ref("");

async function generate(): Promise<void> {
  runError.value = "";
  if (!loaded.value) return;
  if (!request.value.id) {
    runError.value = "Pick a generator or table first.";
    return;
  }
  try {
    result.value = runPlayground(loaded.value.world, request.value);
    const query = serializeQuery(request.value);
    history.replaceState(null, "", `${location.pathname}${query ? `?${query}` : ""}`);
  } catch (error) {
    result.value = null;
    runError.value = error instanceof Error ? error.message : String(error);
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

onMounted(async () => {
  try {
    // Lazy: only this page's chunk pulls in the builtin catalog and all packs.
    const { createBuiltinWorld } = await import("@lexiconlang/catalog");
    const world = createBuiltinWorld({ seed: request.value.seed }) as unknown as WorldLike;
    loaded.value = { world, options: listOptions(world) };
    const query = parseQuery(location.search);
    request.value = query;
    if (query.id) await generate();
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : String(error);
  }
});

// A seed change rebuilds the world so its derived context matches the results.
watch(() => request.value.seed, async (seed) => {
  if (!loaded.value) return;
  try {
    const { createBuiltinWorld } = await import("@lexiconlang/catalog");
    loaded.value.world = createBuiltinWorld({ seed }) as unknown as WorldLike;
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
          <select v-model="request.id" @change="result = null">
            <option value="" disabled>Choose…</option>
            <optgroup v-for="group in groupOptions(loaded.options)" :key="group.pack" :label="group.pack">
              <optgroup v-for="sub in group.groups" :key="sub.kind" :label="sub.kind === 'generator' ? 'Generators' : 'Tables'">
                <option v-for="option in sub.options" :key="option.value" :value="option.id">
                  {{ option.label }} <small>({{ option.output }})</small>
                </option>
              </optgroup>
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

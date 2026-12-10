/**
 * Pure, DOM-free logic for the docs playground.
 *
 * Nothing here imports Vue or a DOM API: the SFC owns rendering and the lazy
 * `@lexiconlang/catalog` import. The World is injected so these functions are
 * trivially unit-testable against a directly-created builtin world.
 */

export type PlaygroundKind = "generator" | "table";

export interface PlaygroundOption {
  /** Stable value encoded in a `select`: `generator:<id>` or `table:<id>`. */
  value: string;
  kind: PlaygroundKind;
  /** Full generator/table id. */
  id: string;
  pack: string;
  label: string;
  /** Generator result type (`string`, `object`, ...) or table mode. */
  output: string;
}

export interface PlaygroundRequest {
  id: string;
  seed: string;
  count: number;
  key: string;
}

export interface PlaygroundResult {
  /** One line per result: a raw string, or pretty JSON for objects/rolls. */
  lines: string[];
  /** Equivalent CLI invocation for the current request. */
  command: string;
}

export interface WorldLike {
  list(): readonly { id: string; pack: string; output: string }[];
  tables(): readonly { id: string; pack: string; mode: string; entries: number }[];
  generateItem<T>(id: string, key: string, index: number): T;
  roll(id: string, key: string, index: number): unknown;
}

export const DEFAULT_SEED = "1";
export const DEFAULT_COUNT = 3;
export const DEFAULT_KEY = "playground";
export const MIN_COUNT = 1;
export const MAX_COUNT = 50;

/** Clamp a user-supplied count to the playground's supported range. */
export function normalizeCount(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return DEFAULT_COUNT;
  return Math.min(MAX_COUNT, Math.max(MIN_COUNT, Math.trunc(n)));
}

/** Stable sort: pack id, then kind (generators first), then resource id. */
export function listOptions(world: WorldLike): PlaygroundOption[] {
  const options: PlaygroundOption[] = [];
  for (const descriptor of world.list()) {
    options.push({
      value: `generator:${descriptor.id}`,
      kind: "generator",
      id: descriptor.id,
      pack: descriptor.pack,
      label: descriptor.id,
      output: descriptor.output,
    });
  }
  for (const table of world.tables()) {
    options.push({
      value: `table:${table.id}`,
      kind: "table",
      id: table.id,
      pack: table.pack,
      label: table.id,
      output: table.mode,
    });
  }
  options.sort((a, b) =>
    a.pack.localeCompare(b.pack) ||
    (a.kind === b.kind ? 0 : a.kind === "generator" ? -1 : 1) ||
    a.id.localeCompare(b.id),
  );
  return options;
}

/**
 * Group options for a single level of `<optgroup>`: each group label is
 * `<pack> — Generators` or `<pack> — Tables`. HTML does not permit an
 * optgroup inside an optgroup, so pack and kind must share one level.
 */
export interface PlaygroundOptionGroup {
  label: string;
  options: PlaygroundOption[];
}

/** Public grouping shape retained for callers/tests that inspect pack + kind. */
export interface PlaygroundGroupedOption extends PlaygroundOptionGroup {
  pack: string;
  kind: PlaygroundKind;
}

export function groupOptions(options: readonly PlaygroundOption[]): PlaygroundGroupedOption[] {
  const byPack = new Map<string, Map<PlaygroundKind, PlaygroundOption[]>>();
  for (const option of options) {
    let kinds = byPack.get(option.pack);
    if (!kinds) byPack.set(option.pack, kinds = new Map());
    let group = kinds.get(option.kind);
    if (!group) kinds.set(option.kind, group = []);
    group.push(option);
  }
  return [...byPack.entries()].flatMap(([pack, kinds]) =>
    [...kinds.entries()].map(([kind, list]) => ({
      pack,
      kind,
      label: `${pack} — ${kind === "generator" ? "Generators" : "Tables"}`,
      options: list,
    })),
  );
}

/** Resolve the selected option's kind from its stable select value. */
export function isTableValue(value: string): boolean {
  return value.startsWith("table:");
}

/** Look up an option by its world id (the value stored in URL query params). */
export function isTableId(world: WorldLike, id: string): boolean {
  return listOptions(world).some((option) => option.id === id && option.kind === "table");
}

/** Parse shareable query parameters, filling defaults for missing values. */
export function parseQuery(search: string): PlaygroundRequest {
  const params = new URLSearchParams(search);
  const id = params.get("id") ?? "";
  const seed = params.get("seed") ?? DEFAULT_SEED;
  const key = params.get("key") ?? DEFAULT_KEY;
  const rawCount = params.get("count");
  return { id, seed, count: normalizeCount(rawCount ?? DEFAULT_COUNT), key };
}

/** Serialize a request to a stable query string (empty id is omitted). */
export function serializeQuery(request: PlaygroundRequest): string {
  const params = new URLSearchParams();
  if (request.id) params.set("id", request.id);
  params.set("seed", request.seed);
  params.set("count", String(normalizeCount(request.count)));
  params.set("key", request.key);
  return params.toString();
}

/** Render a generated item as a string line or pretty JSON. */
export function formatItem(value: unknown): string {
  if (typeof value === "string") return value;
  return JSON.stringify(value, null, 2);
}

/** Equivalent CLI command; shell-quoted so it can be copied verbatim. */
export function cliCommand(request: PlaygroundRequest, kind?: PlaygroundKind): string {
  const command = kind === undefined ? isTableRequest(request) ? "roll" : "generate" : kind === "table" ? "roll" : "generate";
  return `lexiconlang ${command} ${shellQuote(request.id)} --seed ${shellQuote(request.seed)} --count ${normalizeCount(request.count)} --key ${shellQuote(request.key)}`;
}

function shellQuote(value: string): string {
  return `'${value.replaceAll("'", `'\\''`)}'`;
}

function isTableRequest(request: PlaygroundRequest): boolean {
  // Fallback for requests decoded from a URL, where the option list is not
  // available. The UI passes the selected option's kind explicitly instead.
  return request.id.includes("/table/");
}

/** Run a request against an injected World. Results are count-independent. */
export function runPlayground(world: WorldLike, request: PlaygroundRequest, kind?: PlaygroundKind): PlaygroundResult {
  const count = normalizeCount(request.count);
  const resolvedKind = kind ?? (isTableId(world, request.id) ? "table" : "generator");
  const lines: string[] = [];
  for (let i = 0; i < count; i++) {
    lines.push(resolvedKind === "table"
      ? formatItem(world.roll(request.id, request.key, i))
      : formatItem(world.generateItem(request.id, request.key, i)));
  }
  return { lines, command: cliCommand(request, resolvedKind) };
}

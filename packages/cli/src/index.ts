#!/usr/bin/env node
import { parseArgs } from "./args.js";
import { runBuildMarkov } from "./commands/build-markov.js";
import { runDescribe } from "./commands/describe.js";
import { runGenerate } from "./commands/generate.js";
import { runList } from "./commands/list.js";
import { runRoll } from "./commands/roll.js";
import { runScaffoldPack } from "./commands/scaffold-pack.js";
import { runValidatePack } from "./commands/validate-pack.js";
import { reportError, UsageError } from "./errors.js";

// Piping output into a short reader (`... | head`) closes stdout early;
// Node emits EPIPE asynchronously on the stream, so handle it at the source.
process.stdout.on("error", (error: NodeJS.ErrnoException) => {
  if (error.code === "EPIPE") process.exit(0);
  throw error;
});

const HELP = `lexiconlang — generative content toolkit

Usage:
  lexiconlang <command> [options]

Commands:
  build-markov <input.json> --out <model.json>
      Train a Markov model from a JSON corpus (string[] or {word,weight}[]).
      Options:
        --order <n>                       (default 3)
        --min-length <n>                  (default 3)
        --max-length <n>                  (default 14)
        --reject-substrings-of-length <n> Refuse output that contains training
                                          entries of this length or more.
        --no-lowercase                    Disable lowercasing the corpus.

  scaffold-pack <name> [--dir <packages>]
      Create a new content pack package skeleton at <dir>/<name>
      with a JSON pack manifest and a typed TS facade.

  validate-pack <file> [--root <dir>]
      Validate a *.pack.json manifest (schema + semantics) and print its hash.

  list [--pack <packId>] [--pack-file <path>] [--json]
      List built-in packs, generator ids and table ids. --pack filters by id.
      --pack-file loads one third-party *.pack.json on top of the catalog.

  describe <id> [--seed <s>] [--pack-file <path>] [--json]
      Describe a generator or table id and show a deterministic example
      (default seed: "example").

  generate <generatorId> [--seed <s>] [--count <n>] [--key <k>]
           [--pack-file <path>] [--json | --format json|md|csv]
      Deterministically generate <count> results (default: seed "0",
      count 1, key "cli"; count must be 1..1000). Result i is independent
      of --count, so a shorter run is always a prefix of a longer one.
      Text output prints one result per line; strings as-is, objects as
      compact JSON. JSON: {seed, generator, key, count, results[]}.

  roll <tableId> [--seed <s>] [--count <n>] [--key <k>]
       [--pack-file <path>] [--json | --format json|md|foundry]
      Roll a table <count> times (same defaults as generate). Text output
      prints one roll's text per line. JSON: {seed, table, key, count,
      results[]}. --format foundry exports the table itself as a Foundry
      VTT v12 RollTable document (seed/count/key are ignored).

  help, --help, -h
      Show this message.

Exit codes: 0 success, 1 internal error, 2 usage error,
3 unknown generator/table/pack id, 4 pack load/validation failure.
`;

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  const args = parseArgs(argv);

  if (
    !args.command ||
    args.command === "help" ||
    args.options["help"] ||
    args.options["h"]
  ) {
    console.log(HELP);
    return;
  }

  switch (args.command) {
    case "build-markov":
      await runBuildMarkov(args);
      return;
    case "scaffold-pack":
      await runScaffoldPack(args);
      return;
    case "validate-pack":
      await runValidatePack(args);
      return;
    case "list":
      await runList(args);
      return;
    case "describe":
      await runDescribe(args);
      return;
    case "generate":
      await runGenerate(args);
      return;
    case "roll":
      await runRoll(args);
      return;
    default:
      throw new UsageError(`unknown command: ${args.command}`);
  }
}

main().catch(reportError);

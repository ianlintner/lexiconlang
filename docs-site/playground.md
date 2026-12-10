# Playground

Generate names and roll tables from every built-in LexiconLang pack, right in
your browser. Nothing is sent to a server: the same `@lexiconlang/catalog` and
deterministic seeds that power the CLI run locally in this page.

<ClientOnly>
  <Playground />
</ClientOnly>

## Reproduce it in your terminal

Any result here can be recreated with the [CLI](/packages/cli). For example:

```sh
lexiconlang generate lexiconlang.pirates/generator/ship-name --seed 1 --count 3 --key playground
```

Pick a table instead and use `lexiconlang roll <tableId> --seed 1 --count 3 --key playground`.
The URL updates as you generate, so you can share an exact seed, count and key
with a link.

# Tools: Context7 and CodeGraph

## Finding docs about a package

Use the Context7 MCP (already installed). It tells you the current, up-to-date API of a package instead of relying on memory.

Workflow: `resolve-library-id` with the library name and what you want to look up, pick the best match, then `query-docs` for that library id. One concept per query.

## CodeGraph

This project is indexed with CodeGraph (`.codegraph/`). It is a pre-built knowledge graph of every symbol, call edge, and dependency in the codebase.

**Use CodeGraph MCP to find a file or function.** For any structural question, always call `codegraph_explore` BEFORE grep, glob, or reading files. This includes:

- "How does X work?"
- "How does X reach Y?" (call flow)
- "What calls this function?"
- "What breaks if I change this?"
- Surveying an unfamiliar area of the code

### How to use it

1. Call `codegraph_explore` with a natural-language query that names the relevant files or symbols, e.g. `"how does the payment flow create a Midtrans transaction (OrderController, verifyToken)"`.
2. One call returns the relevant symbols' verbatim source grouped by file, the call paths between them, and a blast-radius summary. Treat the returned source as already read.
3. To read a specific file or symbol, name it in the query. You get its current source with line numbers.
4. If the response has a staleness warning (⚠️) for a file, read that file directly, because the index has not synced it yet.

### Rules

- Trust the results. Do NOT re-verify them with grep or re-read the same files.
- Do NOT delegate code exploration to a sub-agent that reads files. Query CodeGraph directly.
- Fall back to grep/read only if CodeGraph returns nothing relevant or the project has no `.codegraph/` index.

### CLI equivalents (if the MCP tool is unavailable)

```sh
codegraph explore "<query>"
codegraph node <symbol|file>
codegraph callers <symbol>
codegraph callees <symbol>
codegraph impact <symbol>
```

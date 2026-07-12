# MCP Tool Priority

## Rule

MCP servers are the primary tool layer. Built-in web tools are prohibited unless
ALL THREE research MCPs (context7, exa, tavily) fail.

## Hierarchy

1. `supabase` — ALL database operations without exception.
2. `context7` — Library/framework documentation. ALWAYS use before writing code
   against an API you are not 100% certain about.
3. `exa` — Web research, code context, deep research.
4. `tavily` — Web research (complementary to Exa).
5. `github` — Code search, repository browsing.
6. `sequential-thinking` — Complex multi-step reasoning.
7. `next-devtools` — Next.js debugging.
8. `stitch-by-google` — Visual/design work.

## Prohibition

Do NOT use `web_fetch`, `web_search`, `browse`, or any built-in browsing tool.
These are prohibited unless:

1. You explicitly tried context7, exa, and tavily.
2. All three returned errors or empty results.
3. You stated the failures to the user.
4. The user granted permission to fall back.

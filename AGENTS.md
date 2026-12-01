<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## NASTE architecture

- All persistence goes through `src/lib/naste/store.ts`; no other file touches localStorage. Why: one place to swap for a backend later.
- localStorage and Web Crypto run only in the browser (store starts in `subscribe`, hashing in handlers/effects); SSR renders the loading state. Why: neither exists on the server.
- Batches are derived from the event list (`deriveBatches`), never stored. Why: events are the single append-only source of truth.
- The app only appends events (`appendEvent`); the tamper functions in the store are the sole, labelled exception. Why: records must be immutable through the UI.
- The hashed payload is the field list in `canonicalPayload` plus the previous hash; `hash`, `prevHash`, anchor status, `outputBatchId`, `photoHash` and `sample` stay out. Why: the brief fixes the hashed fields.
- Business rules live as pure functions in `src/lib/naste/rules.ts`, tested in `src/test/naste-rules.test.ts`; `actions.ts` re-checks them before appending.
- Events carry only pseudonymous partner IDs (BS-01, PG-01, FD-01). UI copy is Indonesian, with no animations, and never says "asli", "terbukti" or "tervalidasi".
- No runtime dependencies beyond the template for NASTE features.

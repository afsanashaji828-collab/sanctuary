# Sanctuary

A private emotional-support web app. Vent (swearing welcome) to a Friend, a Co-worker, or a CBT-informed guide. Chats are stored only in the user's browser, encrypted. The server is a stateless relay to the Claude API.

The companion is called **Nila** by default. Users can rename it in Settings (stored encrypted on their device; validated to 1-20 letters/numbers, no symbols). The default lives in `src/lib/name.ts`.

Read `CLAUDE.md` for the architecture and rules, and `prompts.md` for the prompt design (the live prompts are in `src/prompts/blocks.ts`).

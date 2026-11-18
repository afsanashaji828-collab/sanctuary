# Sanctuary

A private emotional-support web app. Vent (swearing welcome) to a Friend, a Co-worker, or a CBT-informed guide. Chats are stored only in the user's browser, encrypted. The server is a stateless relay to the Claude API.

The companion is called **Nila** by default. Users can rename it in Settings (stored encrypted on their device; validated to 1-20 letters/numbers, no symbols). The default lives in `src/lib/name.ts`.

Read `CLAUDE.md` for the architecture and rules, and `prompts.md` for the prompt design (the live prompts are in `src/prompts/blocks.ts`).

## Run locally

```bash
npm install
cp .env.example .env.local   # fill in at least ANTHROPIC_API_KEY
npm run dev                  # http://localhost:3000
npm test                     # crypto, vault, schema, guards, crisis checks
npm run lint                 # type check
```

## No budget? Free setup (no credit card)

- **AI provider:** use Groq's free tier instead of Claude. Create a key at console.groq.com, then set `LLM_PROVIDER=openai`, `LLM_API_KEY=<your key>`, `LLM_BASE_URL=https://api.groq.com/openai/v1`, `LLM_MODEL=<a model from Groq's docs>` and leave `ANTHROPIC_API_KEY` empty. If you use a reasoning model like `openai/gpt-oss-120b`, also set `LLM_REASONING_EFFORT=low` so it thinks briefly and leaves room for the reply. Any OpenAI-compatible provider works the same way.
- **Do not** use a free tier that trains on your data (Google's Gemini free tier does, and humans may review it). That would contradict the privacy promise. Read the provider's data policy before choosing, and update the in-app privacy text to match.
- **Rate limiting:** Upstash's free plan needs no card (about 500K commands a month), or leave the Upstash variables empty to use the built-in per-server fallback, which is fine for a small test group.
- Open-source models can be weaker in Malayalam and in handling crisis messages than Claude. Test both before sharing widely. The on-screen helpline card does not depend on the model.

## Deploy (GitHub, then Vercel)

1. Create a **private** GitHub repo and upload this folder (without `node_modules` or `.next`).
2. In Vercel: Add New Project, import the repo. Framework is detected as Next.js.
3. Add these Environment Variables (Production):

| Name | What |
| --- | --- |
| `ANTHROPIC_API_KEY` | From the Anthropic Console (paid). Set a monthly spend limit there. Skip this if you use the free setup above. |
| `SESSION_SECRET` | `openssl rand -hex 32`. **Required in production.** |
| `RATE_SALT` | `openssl rand -hex 16`. **Required in production.** |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Free Upstash Redis database (REST API tab). Needed for rate limits to work across serverless instances. |
| `GLOBAL_DAILY_CAP` | Max chat requests per day across everyone (default 5000). |
| `TURNSTILE_SECRET_KEY`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Cloudflare Turnstile widget keys. Add your Vercel domain to the widget. |

4. Deploy. The site must be served over https (the encryption and passkey APIs require it).

## Before you share the link

- [ ] Check the model string in `src/lib/config.ts` against the current Anthropic docs.
- [ ] Verify the helpline numbers in `src/config/helplines.ts`.
- [ ] Do a test chat, then open Vercel's Logs and confirm no message text appears. Keep Vercel Analytics, Speed Insights and log drains **off**.
- [ ] Test on a real iPhone (Safari) and an Android phone (Chrome): create vault, chat, lock and unlock, device unlock, backup and restore, Burn Session.
- [ ] Test the crisis card with explicit and passive phrases. Ask a Malayalam, Hindi and Hinglish speaker to review `src/lib/crisis.ts`.
- [ ] Write a short privacy notice that says exactly what the in-app "What happens to your data" section says. Check how India's DPDP Act applies to you, since this is sensitive personal data.
- [ ] Tell testers up front: a forgotten passphrase cannot be recovered.

## Known limits (be honest about them)

- Messages are readable by the AI provider while being processed. This is not end-to-end encrypted chat.
- WebAuthn PRF (fingerprint or face unlock) is not supported everywhere. The passphrase always works.
- `style-src` allows inline styles (needed by React and Tailwind). Scripts are nonce-locked.
- Local vault security depends on passphrase strength. Someone who copies the browser's storage can try guesses offline (PBKDF2, 600,000 rounds slows them down).
- The crisis phrase list is a safety net, not a classifier.

## Layout

```
src/proxy.ts              CSP nonce + security headers
src/app/api/*             session, chat (streaming), summarize
src/lib/server/guard.ts   origin check, rate limits, session tokens, Turnstile
src/lib/vault/*           Web Crypto vault, IndexedDB, WebAuthn PRF
src/prompts/*             system prompt blocks and composer
src/components/*          UI (Chat, Setup, Unlock, Grounding, Shred, Mood, Settings)
tests/*                   vitest suites
```

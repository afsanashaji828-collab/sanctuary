# CLAUDE.md — Burnout Sanctuary

A private emotional-support web app for people who feel overwhelmed. Users vent (including swearing) to an AI in one of three roles: **Friend**, **Co-Worker**, **Therapist-style (CBT-informed)**. Privacy and safety are the product. If a task conflicts with a rule in this file, STOP and tell me instead of working around it.

## Stack (do not swap without asking)
- Next.js 16 (App Router) + TypeScript + Tailwind 3, deployed to Vercel. Security headers and the CSP nonce live in `src/proxy.ts`.
- `@anthropic-ai/sdk`, model `claude-sonnet-5-5` (default provider; `src/lib/server/llm.ts` also supports any OpenAI-compatible API via `LLM_*` env vars) (confirm against current Anthropic docs before wiring; keep the model string in ONE constant)
- `zod` for request validation, `idb` for IndexedDB, `react-markdown` (raw HTML skipped, images dropped)
- `@upstash/redis` (REST counters) for rate limiting, Cloudflare Turnstile for bot protection
- No database. No auth accounts. No analytics, session-replay, or error-tracking SDKs.

## Architecture
- **Server is a stateless relay.** `/api/chat` validates input, rate-limits, builds the system prompt from `/prompts`, streams the model response back, and keeps nothing.
- **All history lives in the browser**, in IndexedDB, encrypted client-side.
- **Vault key design:** generate a random 256-bit AES-GCM master key once. Store it only *wrapped* (encrypted) by one or more unlock methods:
  1. Passphrase -> PBKDF2-SHA256 (>= 600,000 iterations, random salt) -> wrapping key. **Always available, required fallback.**
  2. WebAuthn passkey with the PRF extension -> wrapping key. Optional, feature-detected; many browsers don't support PRF.
- Master key is a **non-extractable** `CryptoKey` held in memory only. Never in localStorage, sessionStorage, cookies, or logs.
- Fresh **random 96-bit IV for every encryption**; store the IV with the ciphertext. Never reuse or derive IVs from counters you can't guarantee unique.
- Use only `crypto.subtle`. No custom crypto, no third-party crypto libraries.

## Non-negotiable privacy rules
1. The server never persists, logs, or forwards-to-third-parties-other-than-the-model-API any message content, IP address, or user identifier. No `console.log` of request bodies, errors that embed bodies, or headers. Disable any request/body logging in middleware.
2. Never add analytics, tracking pixels, third-party fonts/CDN scripts, or error trackers. Self-host fonts.
3. Rate limiting uses a **salted hash** of the IP with a short TTL in Upstash (serverless memory is not shared, so in-memory limiting is not acceptable). Never store raw IPs.
4. Set `Cache-Control: no-store` on all API responses. Disable any fetch caching of chat calls.
5. Do not send more than needed to the model: the system prompt, a local session summary (if any), and the last N messages (N = 30). Strip nothing the user typed, but never add device info or metadata.
6. UI copy must be honest: "We store nothing on our servers. Your messages are processed by an AI provider to generate replies." **Never claim "zero-knowledge", "100% private", "completely encrypted", or "HIPAA-compliant".**

## Security rules
- Validate every request with zod: max message length, max messages count, allowed `persona` and `mode` enums, reject unknown fields.
- Strict CSP via headers: `default-src 'self'`; no `unsafe-eval`; no inline scripts without nonces; `connect-src 'self'` (+ Turnstile origin if used); `frame-ancestors 'none'`. Also set HSTS, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, and a restrictive `Permissions-Policy`.
- Render model output only through `react-markdown` with raw HTML skipped. Never use `dangerouslySetInnerHTML`.
- Same-origin only: reject cross-origin POSTs (check `Origin`), no wildcard CORS.
- API key only in `ANTHROPIC_API_KEY` env var, server-side. Never expose in client bundles. Add `.env*` to `.gitignore`.
- Per-IP and global daily caps on `/api/chat`; cap `max_tokens` on every call.
- Auto-lock the vault after 5 minutes idle and on `visibilitychange` (blur the UI when app is backgrounded).
- **Burn Session** button: wipes in-memory keys, deletes the IndexedDB database, clears all storage, and reloads. Must work even when locked.

## Safety rules (mental-health context)
- Prompts live in `/prompts` (see `prompts.md`). The server composes: base block + venting block + crisis block + persona block + mode block.
- **Swearing and rage are never a trigger** for refusal, warnings, scolding, or reporting. There is no moderation layer on user input.
- **Crisis handling has two layers:**
  1. Model layer: the crisis block in the system prompt (passive ideation, hopelessness, self-harm, suicide, abuse, immediate danger).
  2. Client layer: a lightweight keyword/phrase check on user input that shows a persistent, non-blocking "Talk to someone now" helpline card regardless of model output.
- Helplines come from `src/config/helplines.ts` and are injected into the crisis block. **The model must never invent phone numbers.** India defaults: Tele-MANAS 14416, KIRAN 1800-599-0019 (verify before launch), plus a link to findahelpline.com for other regions.
- The app never claims to be a licensed therapist, diagnoses conditions, or recommends medication. Persistent notice: "Supportive AI, not a substitute for professional care."
- Include an offline **Grounding Toolkit** (box breathing, 5-4-3-2-1, body scan) with NO network calls, so it works when the API fails.

## Features (MVP scope, in order)
1. Stateless streaming `/api/chat` with Turnstile + rate limits
2. Encrypted vault (passphrase), IndexedDB chat storage, auto-lock, Burn Session
3. Chat UI: dark, calm, mobile-first; persona switcher; **"Just listen" / "Help me fix it"** toggle; the first-run privacy explainer
4. Crisis client layer + helpline card
5. Grounding Toolkit (offline)
6. Vent & Shred mode: user types, hits Shred, text visually disintegrates, nothing is sent or stored
7. Mood check-in (before/after slider) stored in the vault, local trend view
8. Local session summaries (client calls the summarize prompt at session end, stores encrypted, injects next time)
9. WebAuthn PRF unlock (feature-detected, passphrase always available)
10. Encrypted backup export/import
11. Multilingual replies (match user's language: English, Malayalam, Hindi, Hinglish)

Later/stretch: duress PIN with decoy vault, PWA install with neutral name/icon, voice input (only with an explicit third-party-processing warning).

## Definition of done
- `npm run build` and `npm run lint` pass; no `any` in crypto or API code
- Grep confirms no `console.log` of user content anywhere
- Tests for: AES-GCM round trip, IV uniqueness, wrong-passphrase failure, Burn Session wipes IndexedDB, zod rejection of bad payloads
- Manual check of crisis flow with sample phrases (explicit and passive) in English and Malayalam
- Final audit pass: XSS, CSRF/Origin checks, key leakage, accidental logging, IV reuse, rate-limit bypass, header correctness

## Working style
- Build one numbered feature at a time, summarize what changed, and run the checks before moving on.
- Ask before adding any dependency not listed above.

## Status (what exists in this repo)
Built and tested: stateless chat/summarize/session routes with origin checks, signed session tokens, rate limits and Turnstile; encrypted vault (passphrase, optional WebAuthn PRF), auto-lock, Burn Session, encrypted backup; personas, modes, crisis layers, offline grounding, vent and shred, mood check-ins, local summaries.
Companion name: default `Nila`, user-renamable in Settings, stored in the encrypted vault, validated by `NAME_RE` on client and server (never interpolate unvalidated text into prompts). The model always stays honest that it is an AI.
Not built yet: duress PIN with decoy vault, PWA install with neutral icon, voice input, native-speaker review of the Malayalam/Hindi crisis phrases in `src/lib/crisis.ts`.

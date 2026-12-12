# CoinGecko Long Tail — submission pack (Trading & Financial Markets track)
Track: "Long Tail: Trading & Financial Markets with Coingecko Data" (Superteam Earn).
Deadline: 2026-12-15 23:59 UTC (2026-12-16 06:59 WIB). Winners announced 2026-12-22.
Repo: (CREATE NEW PUBLIC REPO `febry10/longtail-lp-planner` from ~/workspace/coingecko-longtail-trading and paste its URL here)
NOTE: no API key in the repo — public CoinGecko API, no key required.

## Field texts (copy-paste, one field at a time)

**Link to Your Submission:**
(REPO URL — fill after creating the GitHub repo)

**Public GitHub repository:**
(REPO URL — fill after creating the GitHub repo)

**Demo video, up to 3 minutes:**
(DEMO VIDEO LINK — fill after TTS/video is assembled from demo/script.txt and uploaded)

**Project name and one-line pitch:**
LongTail LP Planner — a paper LP planner for Solana DEX pools: Hold vs LP, fee income vs impermanent loss, with the risk shown plainly.

**What role does CoinGecko API play in your project?**
CoinGecko is the entire data layer. The app and CLI call three public endpoints, no key required: GET /coins/solana/contract/{address} for name and 24h volume, GET /coins/solana/contract/{address}/market_chart?days=30 for 721 hourly token prices, and the same market_chart for Wrapped SOL for the other leg of the pair. Those prices build the token/SOL ratio series that drives every number — impermanent loss, Hold vs LP outcomes, drawdown and daily volatility. Attribution "Data by CoinGecko" is on the app and in every CLI report.

**How does your project use Solana?**
Tokens are looked up by their Solana contract (mint) address — never by ticker alone, because tickers are not unique on Solana. Every plan is a token/SOL pair (or SOL/USDC, USDC fixed at $1 and disclosed) — a read-only view of Solana DEX pair activity as reflected in market data. Read-only: no wallet, no connection, no trading, no transactions.

**Team members' X handles:**
@NarutoU53719515

**Tweet Link:** (fill after posting the demo/announcement on X)

**Anything Else:**
Live run verified 2026-12-13: BONK vs SOL, $1,000 position, 0.25% fee tier, assumed pool TVL $1,000,000 — Hold $713.36 (−28.66%), LP no fees $713.34 (−28.67%), LP with fee estimate $1,328.83 (+32.88%). Ratio change +1.37% (IL −0.00%), fee estimate $862.83, worst ratio drawdown 15.10%, daily ratio volatility 2.51%. Tests 13/13 passing, zero dependencies, Node >= 18, fixture mode included. Honest limitation, stated in the app and README: real pool TVL and fees are NOT measured — CoinGecko public endpoints do not expose them, so fees are an estimate from stated assumptions (24h volume × 30 × fee tier × position / assumed pool TVL); full-range only, no concentrated liquidity; 30-day window only. Descriptive only, not financial advice.

## Checklist
- [x] Web app (index.html, single file, no build, no library, no key) + CLI (src/plan.mjs) + pure math (src/lp.mjs) + 13 tests passing
- [x] Live run verified: BONK vs SOL (docs/live-run-bonk.txt)
- [x] Screenshots: planner result (snapshot render, labeled, matches fixture numbers), start state, CLI live run
- [x] Demo voiceover script (demo/script.txt, ~70s)
- [ ] Create public GitHub repo `febry10/longtail-lp-planner`, push, paste URL above
- [ ] TTS + video from demo/script.txt (main agent), upload to YouTube (Unlisted), paste link above
- [ ] Submit on Superteam before 2026-12-15 23:59 UTC (user's Chrome, already logged in — same as Analytics and Consumer tracks). ALSO: user said to fill in the Tweet Link (field "c") — post the demo on X from @NarutoU53719515 and add the link.

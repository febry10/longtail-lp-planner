# 📊 LongTail LP Planner

**Would providing liquidity have beaten just holding? A paper LP planner for Solana DEX pools, powered by CoinGecko data.**

Built for the CoinGecko **"Long Tail: Trading & Financial Markets with Coingecko Data"** track on Superteam Earn. This is a **trading tool**: it takes a token, a position size and a fee tier, fetches 30 days of real prices, and shows Hold vs LP (before fees) vs LP (with estimated fees) side by side — with the risk shown plainly. It does **not** trade, connect a wallet, or move money. It is a different project from LongTail Radar (AI Agents), LongTail Recap (Analytics) and LongTail Check (Consumer).

## Demo video

`docs/demo.mp4` (about 70 seconds, English voiceover) — paste a BONK address, $1,000, see Hold vs LP. YouTube link: *(to be added after upload)*.

## What it does

- **Planner** (`index.html`): paste a Solana token contract address, set position size / fee tier / assumed pool TVL, get three outcome cards (Hold / LP no fees / LP with fees), an SVG chart of the token/SOL ratio over 30 days, and a risk panel (worst drawdown, daily volatility). Presets: BONK/SOL, WIF/SOL, SOL/USDC, and an offline sample.
- **CLI** (`src/plan.mjs`): same plan as text, live or `--fixture`.
- **Pure math** (`src/lp.mjs`) with tests (`node --test`).

## The math (all in `src/lp.mjs`)

- Price ratio `r = (token/SOL at end) / (token/SOL at start)`
- Impermanent loss (full-range constant product): `IL = 2·√r / (1+r) − 1` (0 when r = 1, −5.72% when r = 2 or 0.5, −20% when r = 4 or 0.25)
- Hold return (50/50): `0.5·(token end/start − 1) + 0.5·(SOL end/start − 1)`
- LP before fees: `(1 + holdReturn) · (2·√r / (1+r)) − 1`
- Fee estimate: `24h volume × 30 days × fee tier × (position / assumed pool TVL)`
- LP with fees: LP value plus the fee estimate (fees compounded in)
- Risk: max peak-to-trough drawdown of the ratio, and standard deviation of daily ratio returns

## Quick start

Requires Node.js ≥ 18 for the CLI/tests. Zero dependencies.

```bash
# Web app — just open it, or serve it:
open index.html
# or
npx serve .

# CLI (live CoinGecko data, no key needed):
node src/plan.mjs DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263 1000 0.0025 1000000

# Fixture mode (labeled sample data, when the API is unreachable):
node src/plan.mjs --fixture

# Tests:
node --test
```

## How CoinGecko API is used

Public API `https://api.coingecko.com/api/v3`, no key required. An optional demo-plan key is honoured via `COINGECKO_API_KEY` (see `.env.example`) but never required and never logged.

| Endpoint | Used for |
|---|---|
| `GET /coins/solana/contract/{address}` | Token name/symbol and 24h volume (the fee-estimate input) |
| `GET /coins/solana/contract/{address}/market_chart?vs_currency=usd&days=30` | 721 hourly token prices over 30 days |
| `GET /coins/solana/contract/{wrapped-SOL}/market_chart?vs_currency=usd&days=30` | 721 hourly SOL prices — the other leg of the pair |

Attribution **"Data by CoinGecko"** appears on the app, in every CLI report, and in every screenshot caption.

## How Solana is used

- Tokens are looked up by their **Solana contract (mint) address** — never by ticker alone, because tickers are not unique on Solana.
- Every plan is a **token/SOL pair** (or SOL/USDC, with USDC fixed at $1 and disclosed), i.e. a read-only view of Solana DEX pair activity as reflected in market data.
- Read-only: no wallet, no connection, no trading, no transactions, no private keys.

## Live run (2026-12-13, verified)

BONK vs SOL, $1,000 position, 0.25% fee tier, assumed pool TVL $1,000,000:

| | Value | Return |
|---|---|---|
| Hold 50/50 | $713.36 | −28.66% |
| LP, no fees | $713.34 | −28.67% |
| LP, with fee estimate | $1,328.83 | +32.88% |

Ratio change +1.37% (IL −0.00%), fee estimate $862.83, worst ratio drawdown 15.10%, daily ratio volatility 2.51%. Both legs fell hard over the window (SOL $81.53 → $57.78); the fee estimate is what flips the LP positive — and it is the least certain number in the whole plan (see below).

## Honest limitations

- **No real pool data**: CoinGecko's public endpoints do not expose pool TVL or pool fees (the onchain endpoints need an API key and are not used). The fee number is an estimate from stated assumptions — 24h volume × 30 × fee tier × your share of an assumed pool. If the real pool is 10× bigger than assumed, the fee income is 10× smaller. The app says this next to the input.
- **Full-range only**: concentrated-liquidity ranges are not modelled; real LPs choose a range and rebalance.
- **Volume proxy**: the token's total 24h volume across venues, not the specific pool's volume.
- **30-day window only**: a different window can give a very different answer.
- **Descriptive, not predictive**: past impermanent loss does not predict future impermanent loss. Not financial advice.

## Screenshots

- `docs/screenshot-plan.png` — planner result view (BONK/SOL). Note: headless Chrome in this VM cannot reach api.coingecko.com directly (egress goes through an authenticated proxy the browser doesn't use), so the capture shows the app's honest fallback: it renders labeled sample data via `?sample=1` and labels itself "Snapshot". In a normal browser the same page fetches live and labels itself "Live".
- `docs/screenshot-start.png` — start state (inputs + presets)
- `docs/screenshot-cli.png` — CLI live run output

## Project layout

```
index.html                  planner web app (single file)
src/lp.mjs                  pure LP math + ratio-series builder
src/plan.mjs                CLI (live / --fixture / --json)
test/lp.test.mjs            node --test (13 tests)
fixtures/sample-pair.json   labeled sample data for fixture mode
docs/                       live-run log + screenshots
demo/script.txt             demo voiceover script (~70s)
```

## License

MIT — see [LICENSE](LICENSE).

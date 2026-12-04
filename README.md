# SolPulse — Solana Execution Quality & Liquidity Risk Terminal

Built for the **Superteam x CoinGecko Long Tail Hackathon (Trading & Financial Markets Track)**.

SolPulse helps Solana traders and liquidity providers size orders safely by combining **real-time CoinGecko / GeckoTerminal pool telemetry** with **live Solana Mainnet on-chain SPL mint & wallet inspection**.

## Features

- **Live Solana DEX Benchmarks & Trending Pools:** Fetches live spot benchmarks and trending Solana pools (`reserve_in_usd`, 24h volume, 24h price change) via CoinGecko API.
- **Constant-Product Slippage Estimator:** Computes expected price impact across `$100`, `$1,000`, and `$10,000` order sizes against actual pool reserves.
- **On-Chain SPL Authority Audit:** Queries Solana JSON-RPC (`getAccountInfo`) to detect active **Mint Authority** (inflation risk) and **Freeze Authority** (account freeze risk).
- **Phantom Wallet Integration:** Connect Phantom directly in the browser (or inspect any Solana address) to view live SOL and SPL token holdings.
- **Zero External Dependencies:** Runs directly on Node.js 20+ native `http`, `fetch`, and `node:test`.

## Quickstart

```bash
# Run unit tests
npm test

# Start the web terminal (http://localhost:3000)
npm start
```

Optional environment variables (never commit real keys):
- `COINGECKO_API_KEY`: CoinGecko Analyst/Pro API key (`x-cg-pro-api-key`)
- `SOLANA_RPC_URL`: Custom Solana RPC endpoint (defaults to `https://api.mainnet-beta.solana.com`)
- `PORT`: Server port (defaults to `3000`)

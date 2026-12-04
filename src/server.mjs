import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  getSolanaSpotBenchmarks,
  getTrendingSolanaPools,
  getTokenPools,
  getTokenMarketInfo
} from './lib/coingecko.mjs';
import { inspectTokenMint, inspectWalletPortfolio } from './lib/solana.mjs';
import { evaluateTokenExecutionRisk } from './lib/risk.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, '../public');
const PORT = Number(process.env.PORT || 3000);

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(data));
}

function sendFile(res, filePath, contentType) {
  fs.readFile(filePath, (err, buf) => {
    if (err) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(buf);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

  try {
    if (url.pathname === '/api/health') {
      return sendJson(res, 200, {
        ok: true,
        service: 'SolPulse',
        coingeckoProKeyConfigured: Boolean(process.env.COINGECKO_API_KEY)
      });
    }

    if (url.pathname === '/api/trending') {
      const [benchmarks, pools] = await Promise.all([
        getSolanaSpotBenchmarks().catch(() => ({})),
        getTrendingSolanaPools(1)
      ]);
      return sendJson(res, 200, { benchmarks, pools: pools.slice(0, 12) });
    }

    if (url.pathname === '/api/analyze') {
      const mint = (url.searchParams.get('mint') || '').trim();
      const tradeSizeUsd = Number(url.searchParams.get('tradeSizeUsd') || 1000);
      if (!mint || mint.length < 32 || mint.length > 48) {
        return sendJson(res, 400, { error: 'Provide a valid Solana SPL token mint address.' });
      }

      const [marketInfo, pools, mintInfo] = await Promise.all([
        getTokenMarketInfo(mint).catch(() => null),
        getTokenPools(mint).catch(() => []),
        inspectTokenMint(mint).catch(() => null)
      ]);

      const sortedPools = [...pools].sort((a, b) => b.reserveUsd - a.reserveUsd);
      const topPool = sortedPools[0] || null;
      const risk = evaluateTokenExecutionRisk({ mintInfo, topPool, tradeSizeUsd });

      return sendJson(res, 200, {
        mint,
        tradeSizeUsd,
        marketInfo,
        mintInfo,
        topPool,
        pools: sortedPools.slice(0, 6),
        risk
      });
    }

    if (url.pathname === '/api/wallet') {
      const address = (url.searchParams.get('address') || '').trim();
      if (!address || address.length < 32 || address.length > 48) {
        return sendJson(res, 400, { error: 'Provide a valid Solana wallet address.' });
      }
      const portfolio = await inspectWalletPortfolio(address);
      return sendJson(res, 200, portfolio);
    }

    if (url.pathname === '/' || url.pathname === '/index.html') {
      return sendFile(res, path.join(PUBLIC_DIR, 'index.html'), 'text/html; charset=utf-8');
    }

    res.writeHead(404);
    res.end('Not found');
  } catch (err) {
    return sendJson(res, 500, { error: err?.message || 'Internal server error' });
  }
});

server.listen(PORT, () => {
  console.log(`SolPulse terminal listening on http://localhost:${PORT}`);
});

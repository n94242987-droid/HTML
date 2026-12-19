import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MAX_RULES = 50;
const MAX_RULE_LENGTH = 64;

function normalizeIp(raw: string): string {
  let ip = raw.trim();
  if (ip.startsWith('::ffff:')) {
    ip = ip.slice(7);
  }
  const zoneIdx = ip.indexOf('%');
  if (zoneIdx !== -1) {
    ip = ip.slice(0, zoneIdx);
  }
  if (ip === '::1') {
    return '127.0.0.1';
  }
  return ip;
}

function getClientIp(req: express.Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim().length > 0) {
    const firstHop = forwarded.split(',')[0].trim();
    if (firstHop) return normalizeIp(firstHop);
  } else if (Array.isArray(forwarded) && forwarded.length > 0) {
    const firstHop = forwarded[0].split(',')[0].trim();
    if (firstHop) return normalizeIp(firstHop);
  }
  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim().length > 0) {
    return normalizeIp(realIp);
  }
  return normalizeIp(req.socket.remoteAddress || req.ip || '0.0.0.0');
}

function parseIpv4(ip: string): number | null {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  let num = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const octet = Number(part);
    if (octet < 0 || octet > 255) return null;
    num = ((num << 8) | octet) >>> 0;
  }
  return num;
}

function expandIpv6(ip: string): bigint | null {
  if (!ip.includes(':') || ip.includes('.')) return null;
  const halves = ip.split('::');
  if (halves.length > 2) return null;

  const parseGroups = (segment: string): number[] | null => {
    if (!segment) return [];
    const groups = segment.split(':');
    const out: number[] = [];
    for (const g of groups) {
      if (!/^[0-9a-fA-F]{1,4}$/.test(g)) return null;
      out.push(parseInt(g, 16));
    }
    return out;
  };

  const left = parseGroups(halves[0]);
  if (!left) return null;
  let full: number[];

  if (halves.length === 2) {
    const right = parseGroups(halves[1]);
    if (!right) return null;
    const missing = 8 - left.length - right.length;
    if (missing < 0) return null;
    full = [...left, ...Array(missing).fill(0), ...right];
  } else {
    if (left.length !== 8) return null;
    full = left;
  }

  let value = 0n;
  for (const g of full) {
    value = (value << 16n) | BigInt(g);
  }
  return value;
}

function isValidRule(rule: string): boolean {
  if (typeof rule !== 'string') return false;
  const trimmed = rule.trim();
  if (!trimmed || trimmed.length > MAX_RULE_LENGTH) return false;
  const parts = trimmed.split('/');
  if (parts.length > 2) return false;
  const addr = normalizeIp(parts[0]);
  const hasPrefix = parts.length === 2;

  const v4 = parseIpv4(addr);
  if (v4 !== null) {
    if (!hasPrefix) return true;
    if (!/^\d{1,2}$/.test(parts[1])) return false;
    const prefix = Number(parts[1]);
    return prefix >= 0 && prefix <= 32;
  }

  const v6 = expandIpv6(addr);
  if (v6 !== null) {
    if (!hasPrefix) return true;
    if (!/^\d{1,3}$/.test(parts[1])) return false;
    const prefix = Number(parts[1]);
    return prefix >= 0 && prefix <= 128;
  }

  return false;
}

function ipMatchesRule(clientIp: string, rawRule: string): boolean {
  const rule = rawRule.trim();
  if (!isValidRule(rule)) return false;
  const [rawAddr, rawPrefix] = rule.split('/');
  const addr = normalizeIp(rawAddr);
  const normClient = normalizeIp(clientIp);

  const clientV4 = parseIpv4(normClient);
  const ruleV4 = parseIpv4(addr);
  if (clientV4 !== null && ruleV4 !== null) {
    const prefix = rawPrefix === undefined ? 32 : Number(rawPrefix);
    if (prefix === 0) return true;
    const mask = (0xffffffff << (32 - prefix)) >>> 0;
    return (clientV4 & mask) === (ruleV4 & mask);
  }

  const clientV6 = expandIpv6(normClient);
  const ruleV6 = expandIpv6(addr);
  if (clientV6 !== null && ruleV6 !== null) {
    const prefix = rawPrefix === undefined ? 128 : Number(rawPrefix);
    if (prefix === 0) return true;
    const shift = BigInt(128 - prefix);
    return (clientV6 >> shift) === (ruleV6 >> shift);
  }

  return false;
}

function getEnvAllowedCidrs(): string[] {
  const raw = process.env.COLLEGE_WIFI_ALLOWED_IPS || '';
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && isValidRule(s))
    .slice(0, MAX_RULES);
}

function findMatchingRule(clientIp: string, rules: string[]): string | null {
  for (const rule of rules) {
    if (ipMatchesRule(clientIp, rule)) {
      return rule;
    }
  }
  return null;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '32kb' }));

  // Returns live server-detected client IP and whether a server env policy is active.
  // Never leaks COLLEGE_WIFI_ALLOWED_IPS values to clients.
  app.get('/api/network/status', (req, res) => {
    const clientIp = getClientIp(req);
    const envRules = getEnvAllowedCidrs();
    const envConfigured = envRules.length > 0;
    const envMatch = envConfigured ? findMatchingRule(clientIp, envRules) !== null : false;

    res.json({
      clientIp,
      envConfigured,
      envMatch,
      serverVerified: true,
      checkedAt: new Date().toISOString(),
    });
  });

  // Authoritative server-side verification against the real request IP.
  // If COLLEGE_WIFI_ALLOWED_IPS is set on the server, it is always strictly enforced.
  app.post('/api/network/verify', (req, res) => {
    const clientIp = getClientIp(req);
    const envRules = getEnvAllowedCidrs();
    const checkedAt = new Date().toISOString();

    if (envRules.length > 0) {
      const matched = findMatchingRule(clientIp, envRules) !== null;
      res.json({
        allowed: matched,
        clientIp,
        serverEnforced: true,
        reason: matched ? 'verified_env_policy' : 'ip_not_on_campus_wifi',
        checkedAt,
      });
      return;
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const enabled = typeof body.enabled === 'boolean' ? body.enabled : true;
    const rawRules: unknown = body.allowedCidrs;

    if (!enabled) {
      res.json({
        allowed: true,
        clientIp,
        serverEnforced: false,
        reason: 'enforcement_disabled',
        checkedAt,
      });
      return;
    }

    if (!Array.isArray(rawRules)) {
      res.status(400).json({
        allowed: false,
        clientIp,
        serverEnforced: false,
        reason: 'invalid_allowlist',
        checkedAt,
      });
      return;
    }

    const validRules = rawRules
      .filter((item): item is string => typeof item === 'string' && isValidRule(item))
      .map((item) => item.trim())
      .slice(0, MAX_RULES);

    if (validRules.length === 0) {
      res.json({
        allowed: false,
        clientIp,
        serverEnforced: false,
        reason: 'no_college_ip_configured',
        checkedAt,
      });
      return;
    }

    const matchedRule = findMatchingRule(clientIp, validRules);
    res.json({
      allowed: matchedRule !== null,
      clientIp,
      serverEnforced: false,
      matchedRule: matchedRule ?? undefined,
      reason: matchedRule !== null ? 'verified_campus_wifi' : 'ip_not_on_campus_wifi',
      checkedAt,
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    if (!process.env.DISABLE_HMR) {
      process.env.DISABLE_HMR = 'true';
    }
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: !hmrDisabled,
        ws: hmrDisabled ? false : undefined,
        watch: hmrDisabled ? null : {},
      },
      appType: 'spa',
    });
    if (hmrDisabled) {
      // Vite 8 injects /@vite/client and unconditionally opens a ws://...:24678
      // HMR socket in middlewareMode even when server.hmr and server.ws are false.
      // Keep all client exports (updateStyle, removeStyle, createHotContext, etc.)
      // intact while skipping the WebSocket connection attempt.
      app.get('/@vite/client', async (_req, res, next) => {
        try {
          const result = await vite.transformRequest('/@vite/client');
          if (!result) {
            next();
            return;
          }
          const patched = result.code.replace(
            /const transport = normalizeModuleRunnerTransport\(\(\(\) => \{[\s\S]*?\}\)\(\)\);/,
            'const transport = normalizeModuleRunnerTransport({ connect() {}, disconnect() {}, send() {} });',
          );
          if (patched === result.code) {
            next();
            return;
          }
          res.type('application/javascript');
          res.setHeader('Cache-Control', 'no-store');
          res.send(patched);
        } catch (err) {
          next(err);
        }
      });
    }
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FaceMark server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start FaceMark server:', err);
  process.exit(1);
});

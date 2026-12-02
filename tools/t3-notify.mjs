#!/usr/bin/env node
/**
 * t3-notify.mjs - Lekki, bezpieczny most powiadomień z sesji T3 Code (Claude Code, Codex, Gemini)
 * do wybranego bota (np. Grok Bot z rutyną Webhook).
 *
 * Zero zewnętrznych zależności (wymaga Node.js 18+).
 * Sekrety (URL webhooka + Bearer token) trzyma poza repo:
 *   - macOS: systemowy Pęk kluczy (Keychain)
 *   - Linux / VPS: ~/.config/t3-notify/<bot>.env (chmod 600 w katalogu 700)
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { execFileSync } from 'node:child_process';

const VALID_TYPES = new Set(['done', 'question', 'review']);
const BOT_NAME_RE = /^[a-z0-9][a-z0-9_-]{0,31}$/;
const DEDUP_WINDOW_MS = 10 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 10_000;
const MAX_ATTEMPTS = 2;
const RETRY_DELAY_MS = 2000;
const MAX_MSG_LEN = 600;

const USAGE = `Użycie:
  node tools/t3-notify.mjs --setup [nazwa-bota]
      Bezpiecznie zapisuje URL webhooka i Bearer token (Keychain na macOS / chmod 600 na VPS).

  node tools/t3-notify.mjs --check [--bot <nazwa-bota>]
      Sprawdza, czy profil bota jest skonfigurowany (nie wypisuje sekretów).

  node tools/t3-notify.mjs [--bot <nazwa>] [--host <mac|vps>] [--dry-run] [--force] \\
      <done|question|review> "<treść>" [--option "A: ..."] [--option "B: ..."] [--recommended "A"]

Przykłady:
  node tools/t3-notify.mjs --setup youtube-bot
  node tools/t3-notify.mjs --bot youtube-bot --dry-run question \\
      "Wybierz wariant tytułu" --option "A: Krótki" --option "B: Z liczbą" --recommended "A"
  node tools/t3-notify.mjs --bot youtube-bot done "Przygotowałem 3 propozycje i sprawdziłem linki."

Zmienne środowiskowe (opcjonalne):
  T3_NOTIFY_BOT   domyślna nazwa profilu bota (jeśli brak --bot, używa "default")
  T3_NOTIFY_HOST  etykieta maszyny w payloadzie (domyślnie: "mac" na macOS, "vps" na Linux)
`;

function fail(message, code = 1) {
  process.stderr.write(`Błąd: ${message}\n`);
  process.exit(code);
}

function validateBotName(name) {
  if (!BOT_NAME_RE.test(name)) {
    fail('Nazwa bota może zawierać tylko małe litery, cyfry, "-" i "_" (1-32 znaki).', 2);
  }
  return name;
}

function hasMacSecurity() {
  if (process.platform !== 'darwin') return false;
  try {
    execFileSync('security', ['help'], { stdio: 'ignore' });
    return true;
  } catch (err) {
    return err?.code !== 'ENOENT';
  }
}

function configDir() {
  return process.env.T3_NOTIFY_CONFIG_DIR || path.join(os.homedir(), '.config', 't3-notify');
}

function configFile(bot) {
  return path.join(configDir(), `${bot}.env`);
}

function keychainService(bot, field) {
  return `t3-notify-${bot}-${field}`;
}

function readKeychain(bot, field) {
  const account = process.env.USER || os.userInfo().username;
  try {
    const out = execFileSync(
      'security',
      ['find-generic-password', '-a', account, '-s', keychainService(bot, field), '-w'],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 5000 },
    ).trim();
    return out || null;
  } catch {
    return null;
  }
}

function writeKeychain(bot, field, value) {
  const account = process.env.USER || os.userInfo().username;
  execFileSync(
    'security',
    ['add-generic-password', '-U', '-a', account, '-s', keychainService(bot, field), '-w', value],
    { stdio: 'ignore', timeout: 5000 },
  );
}

function assertPrivatePath(filePath, expectedDir) {
  const dirStat = fs.lstatSync(expectedDir);
  if (dirStat.isSymbolicLink() || !dirStat.isDirectory()) {
    fail(`Katalog konfiguracji jest nieprawidłowy: ${expectedDir}`);
  }
  if ((dirStat.mode & 0o077) !== 0) {
    fail(`Katalog ${expectedDir} ma zbyt szerokie uprawnienia. Uruchom: chmod 700 "${expectedDir}"`);
  }

  const fileStat = fs.lstatSync(filePath);
  if (fileStat.isSymbolicLink() || !fileStat.isFile()) {
    fail(`Plik konfiguracji jest nieprawidłowy (nie może być symlinkiem): ${filePath}`);
  }
  if ((fileStat.mode & 0o077) !== 0) {
    fail(`Plik ${filePath} ma zbyt szerokie uprawnienia. Uruchom: chmod 600 "${filePath}"`);
  }
}

function readEnvFile(bot) {
  const dir = configDir();
  const file = configFile(bot);
  if (!fs.existsSync(file)) return null;
  assertPrivatePath(file, dir);

  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  const data = {};
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    data[key] = val;
  }
  if (!data.WEBHOOK_URL || !data.WEBHOOK_TOKEN) return null;
  return {
    url: data.WEBHOOK_URL,
    token: data.WEBHOOK_TOKEN,
    host: data.HOST_LABEL || null,
    source: 'env-file',
  };
}

function writeEnvFile(bot, { url, token, host }) {
  const dir = configDir();
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  fs.chmodSync(dir, 0o700);

  const file = configFile(bot);
  const content = [
    '# t3-notify - nie udostępniaj tego pliku',
    `WEBHOOK_URL=${url}`,
    `WEBHOOK_TOKEN=${token}`,
    host ? `HOST_LABEL=${host}` : '',
  ]
    .filter(Boolean)
    .join('\n') + '\n';

  fs.writeFileSync(file, content, { mode: 0o600 });
  fs.chmodSync(file, 0o600);
}

function loadCredentials(bot) {
  // Jeśli wymuszono katalog testowy (np. T3_NOTIFY_CONFIG_DIR), czytaj z pliku
  if (!process.env.T3_NOTIFY_CONFIG_DIR && hasMacSecurity()) {
    const url = readKeychain(bot, 'url');
    const token = readKeychain(bot, 'token');
    const host = readKeychain(bot, 'host');
    if (url && token) {
      return { url, token, host, source: 'keychain' };
    }
  }
  const fromFile = readEnvFile(bot);
  if (fromFile) return fromFile;
  return null;
}

function promptLine(question, { hidden = false } = {}) {
  return new Promise((resolve) => {
    if (!hidden || !process.stdin.isTTY) {
      const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
      rl.question(question, (ans) => {
        rl.close();
        resolve(ans.trim());
      });
      return;
    }

    process.stdout.write(question);
    const stdin = process.stdin;
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');

    let buf = '';
    const onData = (ch) => {
      if (ch === '\u0003') {
        stdin.setRawMode(false);
        process.stdout.write('\n');
        process.exit(130);
      }
      if (ch === '\r' || ch === '\n') {
        stdin.setRawMode(false);
        stdin.pause();
        stdin.removeListener('data', onData);
        process.stdout.write('\n');
        resolve(buf.trim());
        return;
      }
      if (ch === '\u007f' || ch === '\b') {
        buf = buf.slice(0, -1);
        return;
      }
      buf += ch;
    };
    stdin.on('data', onData);
  });
}

async function runSetup(bot) {
  validateBotName(bot);
  const useKeychain = !process.env.T3_NOTIFY_CONFIG_DIR && hasMacSecurity();
  const defaultHost = process.platform === 'darwin' ? 'mac' : 'vps';

  process.stdout.write(`\nKonfiguracja profilu bota: "${bot}"\n`);
  process.stdout.write(
    useKeychain
      ? 'Miejsce zapisu: macOS Pęk kluczy (Keychain) — zero sekretów w repo.\n\n'
      : `Miejsce zapisu: ${configFile(bot)} (chmod 600) — zero sekretów w repo.\n\n`,
  );

  const url = await promptLine('1. URL webhooka z rutyny bota (https://...): ');
  if (!/^https?:\/\/\S+$/i.test(url)) {
    fail('URL webhooka musi zaczynać się od https:// (lub http:// dla testów lokalnych).', 2);
  }

  const token = await promptLine('2. Bearer token (wpisywanie ukryte): ', { hidden: true });
  if (!token) {
    fail('Bearer token nie może być pusty.', 2);
  }

  const hostInput = await promptLine(`3. Etykieta tej maszyny [${defaultHost}]: `);
  const host = (hostInput || defaultHost).toLowerCase().replace(/[^a-z0-9_-]/g, '');

  if (useKeychain) {
    writeKeychain(bot, 'url', url);
    writeKeychain(bot, 'token', token);
    if (host) writeKeychain(bot, 'host', host);
  } else {
    writeEnvFile(bot, { url, token, host });
  }

  process.stdout.write(`\nZapisano profil "${bot}" (host: ${host || defaultHost}).\n`);
  process.stdout.write(
    `Próba na sucho:\n  node tools/t3-notify.mjs --bot ${bot} --dry-run done "Test powiadomienia"\n`,
  );
}

function detectGitContext() {
  let project = path.basename(process.cwd());
  let branch = '';
  try {
    const top = execFileSync('git', ['rev-parse', '--show-toplevel'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    if (top) project = path.basename(top);
  } catch {
    // nie jest repozytorium git — zostaje nazwa bieżącego katalogu
  }
  try {
    branch = execFileSync('git', ['branch', '--show-current'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    branch = '';
  }
  return { project, branch };
}

function dedupMarkerPath(threadId, type, message) {
  const hash = crypto
    .createHash('sha256')
    .update(`${threadId}\0${type}\0${message}`)
    .digest('hex')
    .slice(0, 16);
  return path.join(os.tmpdir(), `t3-notify-seen-${hash}`);
}

function isDuplicate(markerPath) {
  try {
    const stat = fs.statSync(markerPath);
    return Date.now() - stat.mtimeMs < DEDUP_WINDOW_MS;
  } catch {
    return false;
  }
}

function markSent(markerPath) {
  try {
    fs.writeFileSync(markerPath, `${Date.now()}\n`, { mode: 0o600 });
  } catch {
    // brak zapisu markera nie powinien unieważniać wysłanego powiadomienia
  }
}

function buildAskId() {
  const now = new Date();
  const ymd = now.toISOString().slice(0, 10).replace(/-/g, '');
  const rand = crypto.randomBytes(2).toString('hex');
  return `q-${ymd}-${rand}`;
}

async function postWebhook(url, token, payload) {
  let lastError = 'nieznany błąd sieci';
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (res.ok) {
        return { ok: true, status: res.status };
      }
      lastError = `HTTP ${res.status}`;
      // Nie ponawiaj błędów autoryzacji/walidacji 4xx (poza 429)
      if (res.status >= 400 && res.status < 500 && res.status !== 429) {
        break;
      }
    } catch (err) {
      clearTimeout(timer);
      lastError = err?.name === 'AbortError' ? 'timeout (10s)' : 'błąd połączenia';
    }
    if (attempt < MAX_ATTEMPTS) {
      await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
    }
  }
  return { ok: false, reason: lastError };
}

function parseArgs(argv) {
  const opts = {
    bot: process.env.T3_NOTIFY_BOT || 'default',
    host: process.env.T3_NOTIFY_HOST || null,
    dryRun: false,
    force: false,
    setup: false,
    check: false,
    help: false,
    allowNoThread: false,
    options: [],
    recommended: null,
    positional: [],
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      opts.help = true;
    } else if (arg === '--dry-run') {
      opts.dryRun = true;
    } else if (arg === '--force') {
      opts.force = true;
    } else if (arg === '--allow-no-thread') {
      opts.allowNoThread = true;
    } else if (arg === '--check') {
      opts.check = true;
    } else if (arg === '--setup') {
      opts.setup = true;
      if (argv[i + 1] && !argv[i + 1].startsWith('--')) {
        opts.bot = argv[++i];
      }
    } else if (arg === '--bot') {
      opts.bot = argv[++i] || '';
    } else if (arg === '--host') {
      opts.host = argv[++i] || '';
    } else if (arg === '--option') {
      opts.options.push(argv[++i] || '');
    } else if (arg === '--recommended') {
      opts.recommended = argv[++i] || '';
    } else if (arg.startsWith('--')) {
      fail(`Nieznana flaga: ${arg}`, 2);
    } else {
      opts.positional.push(arg);
    }
  }
  return opts;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));

  if (opts.help || (process.argv.length <= 2)) {
    process.stdout.write(USAGE);
    process.exit(0);
  }

  validateBotName(opts.bot);

  if (opts.setup) {
    await runSetup(opts.bot);
    return;
  }

  if (opts.check) {
    const creds = loadCredentials(opts.bot);
    if (!creds) {
      fail(`Brak konfiguracji dla bota "${opts.bot}". Uruchom: node tools/t3-notify.mjs --setup ${opts.bot}`);
    }
    process.stdout.write(
      JSON.stringify({
        ok: true,
        bot: opts.bot,
        source: creds.source,
        host: creds.host || (process.platform === 'darwin' ? 'mac' : 'vps'),
      }) + '\n',
    );
    return;
  }

  const [typeRaw, messageRaw, ...extra] = opts.positional;
  if (!typeRaw || !messageRaw || extra.length > 0) {
    process.stderr.write(USAGE);
    process.exit(2);
  }

  const type = typeRaw.toLowerCase();
  if (!VALID_TYPES.has(type)) {
    fail(`Nieznany typ "${typeRaw}". Dozwolone: done, question, review.`, 2);
  }

  const message = messageRaw.trim().slice(0, MAX_MSG_LEN);
  if (!message) {
    fail('Treść wiadomości nie może być pusta.', 2);
  }

  const threadId = process.env.T3CODE_THREAD_ID || '';
  if (!threadId && !opts.dryRun && !opts.allowNoThread) {
    fail('Brak zmiennej T3CODE_THREAD_ID (to nie jest sesja T3 Code). Do testu spoza T3 dodaj --dry-run lub --allow-no-thread.', 2);
  }

  const creds = loadCredentials(opts.bot);
  const defaultHost = process.platform === 'darwin' ? 'mac' : 'vps';
  const host = opts.host || creds?.host || defaultHost;
  const { project, branch } = detectGitContext();

  const payload = {
    v: 1,
    type: type.toUpperCase(),
    bot: opts.bot,
    ask_id: type === 'done' ? null : buildAskId(),
    thread_id: threadId || null,
    host,
    project,
    branch: branch || null,
    message,
    options: opts.options.filter(Boolean),
    recommended: opts.recommended || null,
    ts: new Date().toISOString(),
  };

  if (opts.dryRun) {
    process.stdout.write(
      JSON.stringify({
        ok: true,
        dry_run: true,
        credentials_configured: Boolean(creds),
        credentials_source: creds?.source || null,
        payload,
      }, null, 2) + '\n',
    );
    return;
  }

  if (!creds) {
    fail(`Brak danych webhooka dla bota "${opts.bot}". Uruchom w terminalu: node tools/t3-notify.mjs --setup ${opts.bot}`);
  }

  const marker = dedupMarkerPath(threadId || 'no-thread', type, message);
  if (!opts.force && isDuplicate(marker)) {
    process.stdout.write(JSON.stringify({ ok: true, skipped: 'duplicate-10m', ask_id: payload.ask_id }) + '\n');
    return;
  }

  const res = await postWebhook(creds.url, creds.token, payload);
  if (!res.ok) {
    fail(`Nie udało się dostarczyć powiadomienia (${res.reason}).`);
  }

  markSent(marker);
  process.stdout.write(
    JSON.stringify({
      ok: true,
      delivered: true,
      status: res.status,
      type: payload.type,
      ask_id: payload.ask_id,
      bot: opts.bot,
    }) + '\n',
  );
}

main().catch((err) => {
  fail(err?.message || 'nieoczekiwany błąd');
});

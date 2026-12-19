/* Chamadas RPC públicas (anon key) ao Supabase com timeout declarativo. */
import { getNuvemConfig } from './config.js';

export async function rpcPublico(nome, corpo = {}, timeoutMs = 12000) {
  const cfg = getNuvemConfig();
  if (!cfg.url || !cfg.chave) throw new Error('Configuração da nuvem ausente.');
  const opts = {
    method: 'POST',
    headers: { apikey: cfg.chave, 'Content-Type': 'application/json' },
    body: JSON.stringify(corpo)
  };
  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
    opts.signal = AbortSignal.timeout(timeoutMs);
  }
  const r = await fetch(`${cfg.url}/rest/v1/rpc/${nome}`, opts);
  if (!r.ok) {
    let m = '';
    try { m = (await r.json()).message || ''; } catch { /* sem corpo */ }
    throw new Error(m || `HTTP ${r.status}`);
  }
  return r.json();
}

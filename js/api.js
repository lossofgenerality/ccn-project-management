// CCN Project Management · the one door to the kernel
// © Computational Classnotes · CC BY-NC-SA 4.0
// Every internal operation goes through call(): a POST to CCNPMKernel in the Wolfram Cloud, form-encoded
// (so the browser sends no pre-flight request), with the parameters as Base64 of UTF-8 JSON.

import { kernelUrl } from './config.js';

export class KernelError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

function b64(s) {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

let listeners = [];
/** Called with true or false whenever the kernel becomes reachable or unreachable. */
export const onReachability = (f) => { listeners.push(f); };
let reachable = true;
function setReachable(v) { if (v !== reachable) { reachable = v; listeners.forEach((f) => f(v)); } }
export const isReachable = () => reachable;

/**
 * call(op, payload, {token}) → data
 * Throws KernelError(code, message): codes from the kernel (docs/API.md), or NETWORK when it cannot be reached.
 */
export async function call(op, payload = {}, { token = '', timeout = 45000 } = {}) {
  const body = new URLSearchParams({ op, token, payload_b64: b64(JSON.stringify(payload)) });
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  let res;
  try {
    res = await fetch(kernelUrl(), { method: 'POST', body, signal: ctrl.signal, credentials: 'omit', cache: 'no-store' });
  } catch (e) {
    setReachable(false);
    throw new KernelError('NETWORK', navigator.onLine === false ? 'You are offline.' : 'The kernel cannot be reached.');
  } finally { clearTimeout(timer); }
  let json;
  try { json = await res.json(); } catch {
    setReachable(false);
    throw new KernelError('NETWORK', `The kernel answered ${res.status} without JSON.`);
  }
  setReachable(true);
  if (!json || json.ok !== true) {
    const err = (json && json.error) || {};
    throw new KernelError(err.code || 'INTERNAL', err.message || 'The kernel refused the request.');
  }
  return Object.assign(json.data || {}, json.rev !== undefined ? { _rev: json.rev } : {});
}

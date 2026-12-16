// Doctor: cek versi node, opencode, dan endpoint 9router sebelum jalan.
// opencode wajib versi pin (default 2.5.1, override via OPENCODE_VERSION).
// Exit 1 kalau ada yang FAIL, biar CI beneran merah — jangan pakai `|| true`.
import { execSync } from 'node:child_process';

let failed = false;
const check = (label, fn) => {
  try { console.log(`OK   ${label}: ${fn()}`); }
  catch (e) { failed = true; console.log(`FAIL ${label}: ${e.message.split('\n')[0]}`); }
};
check('node', () => process.version);
check('opencode', () => {
  const want = process.env.OPENCODE_VERSION || '2.5.1';
  const got = (execSync('opencode --version', { encoding: 'utf8' }).match(/\d+\.\d+\.\d+/) || [''])[0];
  if (got !== want) {
    throw new Error(`${got} (wajib ${want} — v1 dari opencode-ai/opencode.ai/install, v2 dari @opencode/cli atau opencode.ai/v2/install)`);
  }
  return got;
});
check('git', () => execSync('git --version', { encoding: 'utf8' }).trim());

const base = process.argv[2] || 'http://localhost:20128/v1';
try {
  const res = await fetch(`${base}/models`);
  const data = await res.json();
  console.log(`OK   9router: ${data.data?.length || 0} models di ${base}`);
} catch (e) {
  failed = true;
  console.log(`FAIL 9router: ${e.message} (${base})`);
}
process.exit(failed ? 1 : 0);

// Chat test: 1 request chat completion ke endpoint 9router, biar ketahuan
// endpoint-nya beneran bisa chat, bukan cuma /models yang kebaca.
// Model otomatis: arg/env kalau ada, kalau gk ambil model free pertama dari /models.
// Exit 1 kalau gagal, biar CI beneran merah — jangan pakai `|| true`.
//
// Pakai: node tools/chat-test.mjs [base] [model]
//   base  default http://localhost:20128/v1 (atau env NINEROUTER_BASE)
//   model default otomatis (atau env MODEL)
//   env NINEROUTER_API_KEY opsional, dikirim sebagai Bearer kalau ada.
const base = (process.argv[2] || process.env.NINEROUTER_BASE || 'http://localhost:20128/v1').replace(/\/$/, '');
const headers = { 'content-type': 'application/json' };
if (process.env.NINEROUTER_API_KEY) headers.authorization = `Bearer ${process.env.NINEROUTER_API_KEY}`;

const fail = (msg) => { console.log(`FAIL chat: ${msg}`); process.exit(1); };

let models = [];
const forced = process.argv[3] || process.env.MODEL;
if (forced) models = [forced];
else {
  let ids;
  try {
    const res = await fetch(`${base}/models`, { headers, signal: AbortSignal.timeout(15_000) });
    if (!res.ok) fail(`GET /models HTTP ${res.status}`);
    ids = ((await res.json()).data || []).map((m) => m.id).filter(Boolean);
  } catch (e) { fail(`GET /models: ${e.message} (${base})`); }
  if (!ids.length) fail('/models kosong');
  models = ids.filter((id) => id.includes('free')).slice(0, 10);
  if (!models.length) models = [ids[0]];
  console.log(`OK   models: ${ids.length} model, coba ${models.length} free`);
}
let lastErr = '';
for (const model of models) {
  const t0 = Date.now();
  try {
    const res = await fetch(`${base}/chat/completions`, {
      method: 'POST', headers, signal: AbortSignal.timeout(60_000),
      body: JSON.stringify({ model, messages: [{ role: 'user', content: 'Balas persis: OK' }], max_tokens: 16, stream: false }),
    });
    const text = await res.text();
    if (!res.ok) { lastErr = `HTTP ${res.status} model=${model}: ${text.replace(/\s+/g, ' ').slice(0, 200)}`; console.log(`..   ${lastErr}`); continue; }
    const reply = JSON.parse(text).choices?.[0]?.message?.content;
    if (!reply) { lastErr = `no content model=${model}`; continue; }
    console.log(`OK   chat: ${model} balas "${reply.trim().slice(0, 80)}" dalam ${Date.now() - t0}ms`);
    process.exit(0);
  } catch (e) { lastErr = `${model}: ${e.message}`; console.log(`..   ${lastErr}`); }
}
fail(lastErr || 'semua model gagal');

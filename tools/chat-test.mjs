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

let model = process.argv[3] || process.env.MODEL;
if (!model) {
  let ids;
  try {
    const res = await fetch(`${base}/models`, { headers, signal: AbortSignal.timeout(15_000) });
    if (!res.ok) fail(`GET /models HTTP ${res.status}`);
    ids = ((await res.json()).data || []).map((m) => m.id).filter(Boolean);
  } catch (e) { fail(`GET /models: ${e.message} (${base})`); }
  if (!ids.length) fail('/models kosong, gk ada model buat ditest');
  model = ids.find((id) => id.includes('free')) || ids.find((id) => id.includes('big-pickle')) || ids[0];
  console.log(`OK   models: ${ids.length} model, test pakai ${model}`);
}

const t0 = Date.now();
let res, text;
try {
  res = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers,
    signal: AbortSignal.timeout(60_000),
    body: JSON.stringify({
      model,
      messages: [{ role: 'user', content: 'Balas persis: OK' }],
      max_tokens: 16,
      stream: false,
    }),
  });
  text = await res.text();
} catch (e) { fail(`POST /chat/completions: ${e.message} (${base})`); }

if (!res.ok) fail(`HTTP ${res.status} model=${model}: ${text.replace(/\s+/g, ' ').slice(0, 300)}`);

let reply;
try { reply = JSON.parse(text).choices?.[0]?.message?.content; } catch { /* bukan JSON */ }
if (!reply) fail(`respons gk ada choices[0].message.content: ${text.replace(/\s+/g, ' ').slice(0, 300)}`);

console.log(`OK   chat: ${model} balas "${reply.trim().slice(0, 80)}" dalam ${Date.now() - t0}ms`);

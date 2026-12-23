// 問題データとドリルのテスト
// 使い方: node tests/check.mjs [生成回数]   （既定は 1 パターンあたり 2000 回）
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import vm from "node:vm";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = p => readFileSync(join(root, p), "utf8");
const RUNS = Number(process.argv[2] || 2000);

let failed = 0;
const ok = (cond, msg) => { if (!cond) { failed++; console.error("  NG: " + msg); } };
const section = name => console.log("■ " + name);

// 乱数を固定して、失敗したときに同じ問題を再現できるようにする
function mulberry32(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const math = Object.create(Math);
math.random = mulberry32(20261120);
const ctx = vm.createContext({ Math: math, console });
// index.html の読み込み順どおりに読む
const html = read("index.html");
const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]);
ok(scripts.at(-1) === "js/app.js", "app.js が最後に読み込まれていない");
vm.runInContext(scripts.filter(s => s !== "js/app.js").map(read).join("\n") +
  "\n;globalThis.__ = {EXAM, FIELDS, TOPICS, TOPIC, JITCHI_PER, Q, GENS, MUSCLES, ROM, REFLEX, KEYM, CN, CN_FN, PN_SIGN, DEV, LAB, nvRelated};", ctx);
const { EXAM, FIELDS, TOPICS, TOPIC, JITCHI_PER, Q, GENS, MUSCLES, ROM, nvRelated } = ctx.__;
new vm.Script(read("js/app.js")); // 画面のコードは文法だけ確かめる

section("試験の設定と分野");
ok(/^\d{4}-\d{2}-\d{2}$/.test(EXAM.date), "試験日の形式");
ok(EXAM.passTotal > 0.5 && EXAM.passTotal < 0.7 && EXAM.passJitchi > 0.2 && EXAM.passJitchi < 0.5, "合格基準の割合がおかしい");
const ids = FIELDS.map(f => f.id);
ok(new Set(ids).size === ids.length, "分野の id が重複している");
const mBase = FIELDS.filter(f => f.kind === "base").reduce((s, f) => s + f.m, 0);
const mPt = FIELDS.filter(f => f.kind === "pt").reduce((s, f) => s + f.m, 0);
ok(mBase === 50, `専門基礎の配分が 50 問でない（${mBase}）`);
ok(mPt === 30, `理学療法の一般問題の配分が 30 問でない（${mPt}）`);
ok(mBase + mPt + JITCHI_PER === 100, "1回分が 100 問でない");
for (const f of FIELDS) {
  const k = Q.filter(q => q.t && TOPIC[q.t].f === f.id && !q.x).length, g = GENS.filter(x => TOPIC[x.t].f === f.id).length;
  ok(k >= Math.ceil(f.m * 0.7) || (k + g > 0 && g > 0), `${f.id}: 模擬試験に出す一般問題が足りない（${k}問）`);
  ok(k >= 10, `${f.id}: 一般問題が ${k} 問しかない`);
}
const nx = Q.filter(q => q.x).length;
ok(nx >= JITCHI_PER * 2, `実地問題が ${nx} 問しかない（午前・午後で ${JITCHI_PER * 2} 問以上ほしい）`);

section(`出題範囲の項目 ${TOPICS.length} 個`);
const tids = TOPICS.map(t => t.id);
ok(new Set(tids).size === tids.length, "項目の id が重複している");
for (const t of TOPICS) {
  ok(ids.includes(t.f), `${t.id}: 分野 ${t.f} がない`);
  ok(Array.isArray(t.n) && t.n.length >= 3, `${t.id}: 要点が少ない`);
  const n = Q.filter(q => q.t === t.id).length + GENS.filter(g => g.t === t.id).length;
  ok(n >= 4, `${t.id}（${t.name}）: 問題が ${n} 個しかない`);
}

section(`問題 ${Q.length} 問（うち実地 ${nx} 問・2つ選ぶ ${Q.filter(q => Array.isArray(q.a)).length} 問・図つき ${Q.filter(q => q.fig).length} 問）`);
const seen = new Set();
Q.forEach((q, i) => {
  const at = `問題 ${i + 1}（${q.q.slice(0, 24)}…）`;
  ok(TOPIC[q.t] !== undefined, `${at}: 項目 ${q.t} がない`);
  ok(q.c.length >= 4 && q.c.length <= 5, `${at}: 選択肢が ${q.c.length} 個`);
  ok(new Set(q.c).size === q.c.length, `${at}: 選択肢が重複している`);
  ok(q.c.every(c => c.trim() && !/^[—-]+$/.test(c.trim())), `${at}: 空の選択肢がある`);
  const A = [].concat(q.a);
  ok(A.every(a => Number.isInteger(a) && a >= 0 && a < q.c.length), `${at}: 正解の番号が範囲外`);
  ok(new Set(A).size === A.length, `${at}: 正解の番号が重複`);
  const two = /2つ選べ/.test(q.q);
  ok(two === Array.isArray(q.a), `${at}: 「2つ選べ」と正解の数が合わない`);
  if (Array.isArray(q.a)) ok(q.a.length === 2 && q.c.length === 5, `${at}: 2つ選ぶ問題は5択・正解2つにする`);
  ok(q.q.trim() && q.e.trim() && q.e.length >= 20, `${at}: 問題文か解説が短すぎる`);
  ok(!seen.has(q.q), `${at}: 同じ問題文がある`); seen.add(q.q);
  ok(!/undefined|NaN|\[object/.test(q.q + q.c.join("") + q.e), `${at}: 表示が壊れている`);
  if (q.fig) ok(q.fig.startsWith("<svg") && !/NaN|undefined|Infinity/.test(q.fig), `${at}: 図が壊れている`);
});
// 正解の選択肢の文字が、解説のどこかに出てくるか（書き間違いの見落としを減らすための目安。出てこない問題を表示するだけ）
const notIn = Q.filter(q => { const A = [].concat(q.a).map(a => q.c[a]);
  return !A.some(a => { const key = a.replace(/[（(].*?[）)]/g, "").split(/[・、と ]/)[0].slice(0, 4); return key.length >= 2 && q.e.includes(key); }); });
console.log(`  （参考）正解の語が解説に見当たらない問題：${notIn.length} 問`);

section("暗記表");
for (const m of MUSCLES) {
  ok(m.act.length >= 1 && m.nv, `${m.n}: データが足りない`);
  ok(!(m.x || []).some(a => m.act.includes(a)), `${m.n}: act と x が重なっている`);
}
ok(new Set(MUSCLES.map(m => m.n)).size === MUSCLES.length, "筋の名前が重複");
ok(ROM.every(r => r.length === 5 && Number.isInteger(r[2]) && r[2] % 5 === 0), "ROM の形が違う");
ok(nvRelated("坐骨神経", "脛骨神経") && !nvRelated("深腓骨神経", "浅腓骨神経"), "坐骨神経の枝の判定");

section(`ドリル ${GENS.length} 種（うち図 ${GENS.filter(g => g.fig).length} 種）を ${RUNS} 回ずつ生成`);
const keys = GENS.map(g => g.k);
ok(new Set(keys).size === keys.length, "ドリルの k が重複している");
for (const g of GENS) {
  ok(TOPIC[g.t] !== undefined, `${g.k}: 項目 ${g.t} がない`);
  let bad = 0, short = 0, ex = null;
  for (let r = 0; r < RUNS; r++) {
    const q = g.fn();
    const good = q && typeof q.q === "string" && Array.isArray(q.c) && q.a === 0 && new Set(q.c).size === q.c.length &&
      !/undefined|NaN|Infinity|null/.test(q.q + q.c.join("|") + q.e) && q.c.every(c => String(c).trim());
    if (!good) { bad++; ex = ex || q; }
    if (q && q.c && q.c.length < 4) short++;
    if (g.fig && !(q && typeof q.fig === "string" && q.fig.startsWith("<svg") && q.fig.endsWith("</svg>") && !/NaN|undefined|Infinity/.test(q.fig))) { bad++; ex = ex || { k: g.k, fig: String(q && q.fig).slice(0, 80) }; }
  }
  ok(bad === 0, `${g.k}: 壊れた問題が ${bad} 回（例: ${JSON.stringify(ex).slice(0, 200)}）`);
  ok(short === 0, `${g.k}: 選択肢が4つ未満の問題が ${short} 回`);
}
// 筋の問題：まちがいの選択肢に、その筋の作用・神経が入っていないか
for (let r = 0; r < RUNS; r++) {
  const q = GENS.find(g => g.k === "m_act").fn(), m = MUSCLES.find(x => q.q.startsWith(x.n + "の"));
  q.c.slice(1).forEach(c => ok(!m.act.includes(c) && !(m.x || []).includes(c), `m_act: ${m.n} のまちがいに「${c}」`));
  const q2 = GENS.find(g => g.k === "m_nv").fn(), m2 = MUSCLES.find(x => q2.q.startsWith(x.n + "を"));
  q2.c.slice(1).forEach(c => ok(![m2.nv].concat(m2.nv2 || []).some(n => nvRelated(n, c)), `m_nv: ${m2.n} のまちがいに「${c}」`));
  const q3 = GENS.find(g => g.k === "act_m").fn(), act = q3.q.replace(/に働く筋はどれか。$/, "");
  q3.c.slice(1).forEach(n => { const x = MUSCLES.find(y => y.n === n); ok(!x.act.includes(act) && !(x.x || []).includes(act), `act_m: ${act} のまちがいに ${n}`); });
}

section("オフライン用のファイル");
const sw = read("sw.js");
const files = [...sw.matchAll(/"\.\/([^"]*)"/g)].map(m => m[1]).filter(Boolean);
for (const f of files) ok(existsSync(join(root, f)), `sw.js の ${f} がない`);
for (const s of scripts) ok(files.includes(s), `sw.js に ${s} が入っていない`);
ok(files.includes("css/style.css"), "sw.js に css がない");

// 新しい版に切り替わるとき、自分の古い保存分だけを消し、ほかのアプリの保存分には触らない
{
  const on = {}, now = sw.match(/const CACHE = "([^"]+)"/)[1], old = now.replace(/v\d+$/, "v0"), store = new Set([now, old, "other-app-v1"]);
  new Function("self", "caches", sw)({ addEventListener: (k, f) => { on[k] = f; }, clients: { claim() {} } }, { keys: async () => [...store], delete: async k => store.delete(k) });
  let done; on.activate({ waitUntil: p => { done = p; } }); await done;
  ok(store.has(now) && store.has("other-app-v1") && !store.has(old), "sw.js：ほかのアプリの保存分を消しているか、自分の古い保存分が残っている");
}

console.log(failed ? `\n失敗 ${failed} 件` : "\nすべて OK");
process.exit(failed ? 1 : 0);

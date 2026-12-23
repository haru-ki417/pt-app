// オフラインで使うためのサービスワーカー
// まず保存してある版を表示し、つながっていれば裏で最新版を取りに行く（次に開いたときに新しい版になる）
// 問題を更新したら CACHE の番号を上げる（v1 → v2）
const CACHE = "ptkokushi-v10";
const FILES = [
  "./css/theme.css", "./css/wide.css", "./js/keys.js", "./img/arc-dark.svg", "./img/arc.svg",
  "./", "./index.html", "./print.html", "./manifest.webmanifest", "./css/style.css", "./css/print.css", "./fonts/barlow-condensed-600.woff2", "./fonts/barlow-condensed-700.woff2",
  "./js/topics.js", "./js/tables.js", "./js/figures.js", "./js/drills.js",
  "./js/q_base1.js", "./js/q_base2.js", "./js/q_pt.js", "./js/q_case.js", "./js/q_add_anat.js", "./js/q_add_phys.js", "./js/q_add_kine.js", "./js/q_add_misc.js", "./js/q_add_clin1.js", "./js/q_add_clin2.js", "./js/q_add_evtx.js", "./js/q_add_pt2.js", "./js/q_case2.js", "./js/q_case3.js", "./js/q_add_final.js", "./js/q_add_two.js", "./js/q_fig.js", "./js/jpwrap.js", "./js/app.js", "./js/print.js",
  "./icons/icon-192.png", "./icons/icon-512.png", "./icons/apple-touch-icon.png"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      // 同じ github.io に置いたほかのアプリの保存分は消さない
      .then(keys => Promise.all(keys.filter(k => k.startsWith("ptkokushi-") && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true }).then(hit => {
    const net = fetch(e.request)
      .then(res => { if (res.ok) c.put(e.request, res.clone()); return res; })
      .catch(() => hit);
    return hit || net;
  })));
});

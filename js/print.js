// 印刷用の暗記表。データは tables.js（アプリの暗記表・ドリルと同じもの）を使う
// 答えの部分は <span class="ans"> で囲み、見せ方（ふつう・赤シート用・書き込み用）は CSS で切り替える
"use strict";
const PKEY = "ptkokushi_print";   // 成績（ptkokushi_v1）とは別に、印刷の設定だけを保存する
const SHEETS = [
  ["rom", "関節可動域（ROM）"], ["mus", "筋と支配神経"], ["seg", "反射とキーマッスル（髄節）"],
  ["cn", "脳神経"], ["pn", "末梢神経の障害"], ["dev", "運動発達と反射"], ["lab", "成人の基準値"]
];
let P = { mode: "plain", chk: true, off: [], form: "study" };   // form：study＝覚えやすい形／app＝アプリと同じ形
try { Object.assign(P, JSON.parse(localStorage.getItem(PKEY) || "{}")); } catch (e) {}
const saveP = () => { try { localStorage.setItem(PKEY, JSON.stringify(P)); } catch (e) {} };

const A = t => `<span class="ans">${t}</span>`;
// チェック欄。つけないときは列ごと出さない（幅0の列に□がはみ出さないように）
let CK = "", CKH = "", CKC = "";
const setChk = on => {
  CK = on ? `<td class="chk" aria-hidden="true"><i></i><i></i><i></i></td>` : "";
  CKH = on ? `<th class="chk"><span>覚えた</span></th>` : "";
  CKC = on ? `<col class="c-chk">` : "";
};
const tip = items => `<aside class="tip"><b>覚え方</b><ul>${items.map(t => `<li>${t}</li>`).join("")}</ul></aside>`;
const head = (k, sub) => {
  const name = SHEETS.find(s => s[0] === k)[1];
  return `<header class="sh"><p class="sh-app">理学療法士国家試験 暗記表</p><h2>${name}</h2><p class="sh-sub">${sub}</p></header>`;
};

// ---------- ROM ----------
// 同じ部位で、基本軸・移動軸が前の行と同じなら1つのセルにまとめる（屈曲と伸展は同じ軸、がひと目で分かる）
function sheetRom() {
  const parts = [...new Set(ROM.map(r => r[0]))];
  let h = head("rom", "参考可動域（日本整形外科学会・日本リハビリテーション医学会 2022年改訂）と、測るときの基本軸・移動軸");
  h += tip([
    "同じ部位で軸が同じ運動はまとめてあります。<b>屈曲と伸展</b>、<b>外転と内転</b>のように対で覚えると数が半分になります。",
    "移動軸はたいてい動かす側の骨です（肘→橈骨、手→第2中手骨、膝→<b>腓骨</b>）。肩の外旋・内旋は<b>尺骨</b>。",
    "股関節は外旋・内旋とも45°、外転45°・内転20°。手関節は掌屈90°・背屈70°、尺屈55°が橈屈25°より大きい。"
  ]);
  h += `<div class="cols2 rom">`;
  parts.forEach(p => {
    const rows = ROM.filter(r => r[0] === p);
    let body = "";
    rows.forEach((r, i) => {
      const same = (a, b) => a && b && a[3] === b[3] && a[4] === b[4];
      let span = 1;
      if (!same(rows[i - 1], r)) { while (same(rows[i + span - 1], rows[i + span])) span++; }
      const axes = same(rows[i - 1], r) ? "" :
        `<td class="ax" rowspan="${span}"><div><span class="axl">基本軸</span>${A(r[3])}</div><div><span class="axl">移動軸</span>${A(r[4])}</div></td>`;
      body += `<tr><td class="mv">${r[1]}</td><td class="deg">${A(`<span class="num">${r[2]}</span>°`)}</td>${axes}${CK}</tr>`;
    });
    h += `<div class="blk"><h3>${p}</h3><table class="pt"><colgroup><col class="c-mv"><col class="c-deg"><col>${CKC}</colgroup>
      <thead><tr><th>運動</th><th>角度</th><th>軸</th>${CKH}</tr></thead><tbody>${body}</tbody></table></div>`;
  });
  return h + `</div>`;
}

// ---------- 筋 ----------
// 支配神経ごとにまとめる。作用は「肩関節 内転・内旋」のように関節ごとに短くする
const NV_ORDER = ["副神経", "肩甲背神経", "長胸神経", "胸筋神経", "胸背神経", "肩甲上神経", "肩甲下神経", "腋窩神経", "筋皮神経", "橈骨神経", "正中神経", "尺骨神経",
  "大腿神経", "閉鎖神経", "上殿神経", "下殿神経", "仙骨神経叢", "坐骨神経", "脛骨神経", "深腓骨神経", "浅腓骨神経", "横隔神経", "肋間神経"];
const JOINTS = ["指MP関節", "指PIP関節", "指DIP関節", "母指IP関節", "母指MP関節", "肩甲骨", "肩関節", "肘関節", "前腕", "手関節", "股関節", "膝関節", "足関節", "足部", "足趾", "母趾", "母指", "小指", "指", "頸部", "体幹"];
function actText(acts) {
  const out = [];
  acts.forEach(a => {
    const j = JOINTS.find(x => a.startsWith(x) && a.length > x.length);
    const mv = j ? a.slice(j.length) : a, key = j || "";
    const last = out[out.length - 1];
    if (last && last.j === key && key) last.m.push(mv); else out.push({ j: key, m: [mv] });
  });
  return out.map(o => o.j ? `<span class="jt">${o.j}</span>${o.m.join("・")}` : o.m.join("・")).join("<br>");
}
function musGroups(r) {
  const g = {};
  MUSCLES.filter(m => m.r === r).forEach(m => (g[m.nv] = g[m.nv] || []).push(m));
  return Object.keys(g).sort((a, b) => (NV_ORDER.indexOf(a) + 1 || 99) - (NV_ORDER.indexOf(b) + 1 || 99)).map(k => [k, g[k]]);
}
function sheetMus() {
  let h = head("mus", "支配神経ごとにまとめた筋と、試験でよく問われる主な作用。（＋…）はほかにも支配する神経");
  h += tip([
    "神経ごとに覚えると、末梢神経障害の問題にもそのまま使えます（例：橈骨神経＝上腕三頭筋と手・指の伸筋→障害で<b>下垂手</b>）。",
    "上肢は、前腕の屈筋と母指球の筋が正中神経、尺側手根屈筋と手の中の小さな筋の多く（骨間筋・母指内転筋・小指外転筋）は尺骨神経。",
    "下肢は場所で分かれます：大腿の前＝大腿神経、内側＝閉鎖神経、後ろ＝坐骨神経、下腿の前＝深腓骨神経、外側＝浅腓骨神経、後ろ＝脛骨神経。"
  ]);
  [["ue", "上肢"], ["le", "下肢"], ["tr", "体幹"]].forEach(([r, n]) => {
    h += `<h3 class="reg">${n}</h3><div class="cols2 mus">`;
    musGroups(r).forEach(([nv, ms]) => {
      h += `<div class="grp"><h4>${A(nv)}</h4><table class="pt"><colgroup><col class="c-mus"><col>${CKC}</colgroup><tbody>${ms.map(m =>
        `<tr><td class="mn">${m.n}${m.nv2 ? `<small>${A("＋" + m.nv2.join("・"))}</small>` : ""}</td><td class="act">${A(actText(m.act))}</td>${CK}</tr>`).join("")}</tbody></table></div>`;
    });
    h += `</div>`;
  });
  return h;
}

// ---------- 髄節：反射とキーマッスルを1本の物差しに並べる ----------
const SEG = ["C5", "C6", "C7", "C8", "T1", "T2〜T5", "T6〜T12", "L1", "L2", "L3", "L4", "L5", "S1", "S2", "S3〜S5"];
function segIdx(s) {
  const i = SEG.indexOf(s); if (i >= 0) return i;
  const m = /^([CTLS])(\d+)$/.exec(s); if (!m) return -1;
  const n = +m[2];
  if (m[1] === "T") return n >= 6 ? 6 : n >= 2 ? 5 : 4;
  if (m[1] === "S") return n >= 3 ? 14 : 12 + n - 1;
  return -1;
}
function segRange(txt) {
  const p = txt.split("〜"); if (p.length !== 2) return null;
  const a = segIdx(p[0]), b = segIdx(p[1]);
  return a >= 0 && b >= 0 ? [a, b] : null;
}
function rulerBars() {
  const bars = REFLEX.map(r => ({ r, g: segRange(r[1]) })).filter(x => x.g).sort((a, b) => a.g[0] - b.g[0] || a.g[1] - b.g[1]);
  const lanes = [];
  bars.forEach(b => { let l = lanes.findIndex(end => end < b.g[0]); if (l < 0) { l = lanes.length; lanes.push(-1); } lanes[l] = b.g[1]; b.lane = l; });
  return { bars, n: lanes.length };
}
function sheetSeg() {
  const { bars, n } = rulerBars(), km = Object.fromEntries(KEYM);
  let h = head("seg", "上から下へ、髄節の順に並べた物差し。棒は反射が使う髄節の範囲");
  h += tip([
    "キーマッスルは関節の順に上から：上肢は<b>肘を曲げる→手首を反らす→肘を伸ばす→指を曲げる→小指を開く</b>、下肢は<b>股を曲げる→膝を伸ばす→足首を上げる→母趾を上げる→足首を下げる</b>。",
    "深部腱反射は、上肢が C5〜C8、膝蓋腱反射が L2〜L4、アキレス腱反射が S1〜S2。反射が出ない高さから損傷の位置を考えます。"
  ]);
  const jaw = REFLEX.find(r => !segRange(r[1]));
  let rows = "";
  SEG.forEach((s, i) => {
    let cells = "";
    for (let l = 0; l < n; l++) {
      const b = bars.find(x => x.lane === l && x.g[0] === i);
      if (b) cells += `<td class="bar ${b.r[3] === "表在反射" ? "sup" : "deep"}" rowspan="${b.g[1] - b.g[0] + 1}"><b>${b.r[0]}</b><small>${A(b.r[2])}</small></td>`;
      else if (!bars.some(x => x.lane === l && x.g[0] < i && i <= x.g[1])) cells += `<td class="lane"></td>`;
    }
    rows += `<tr class="${s[0]}"><th class="sg num">${s}</th><td class="km">${km[s] ? A(km[s]) : ""}</td>${cells}</tr>`;
  });
  h += `<div class="ruler-wrap"><table class="ruler"><colgroup><col class="c-seg"><col class="c-km">${"<col>".repeat(n)}</colgroup>
    <thead><tr><th>髄節</th><th>キーマッスル（ISNCSCI）</th><th colspan="${n}">反射 <span class="key"><i class="deep"></i>深部腱反射 <i class="sup"></i>表在反射</span></th></tr></thead><tbody>${rows}</tbody></table>
    ${jaw ? `<p class="foot">脊髄より上：${jaw[0]}は${A(jaw[1])}。</p>` : ""}</div>`;
  h += `<div class="blk"><h3>反射の一覧</h3><table class="pt"><colgroup><col class="c-rf"><col class="c-sg2"><col><col class="c-kind">${CKC}</colgroup>
    <thead><tr><th>反射</th><th>髄節</th><th>末梢神経</th><th>種類</th>${CKH}</tr></thead><tbody>${REFLEX.map(r =>
      `<tr><td>${r[0]}</td><td>${A(r[1])}</td><td>${A(r[2])}</td><td class="kind">${r[3]}</td>${CK}</tr>`).join("")}</tbody></table></div>`;
  return h;
}

// ---------- 脳神経 ----------
function sheetCn() {
  const GR = [["脳幹に入らない", [0, 1]], ["中脳", [2, 3]], ["橋", [4, 5, 6, 7]], ["延髄", [8, 9, 10, 11]]];
  let h = head("cn", "核の位置ごとに分けた12対の脳神経と、そのはたらき");
  h += tip([
    "核の位置は <b>中脳2・橋4・延髄4</b>（Ⅲ・Ⅳ／Ⅴ〜Ⅷ／Ⅸ〜Ⅻ）。Ⅰ・Ⅱは脳幹に入りません。",
    "味覚は舌の<b>前2/3がⅦ、後1/3がⅨ</b>。角膜反射は<b>求心路がⅤ、遠心路がⅦ</b>。",
    "眼を動かすのはⅢ・Ⅳ・Ⅵ。外側直筋はⅥ、上斜筋はⅣ、残りはⅢ。"
  ]);
  let rows = "";
  GR.forEach(([g, ids]) => ids.forEach((id, k) => {
    const [num, name] = CN[id].split(" ");
    const fn = CN_FN.filter(x => x[1] === id).map(x => x[0]);
    rows += `<tr class="${k === 0 ? "g0" : ""}">${k === 0 ? `<th class="loc" rowspan="${ids.length}"><span>${g}</span></th>` : ""}
      <td class="cnn"><span class="rn">${num}</span>${name}</td><td>${A(fn.join("<br>"))}</td>${CK}</tr>`;
  }));
  h += `<table class="pt cn"><colgroup><col class="c-loc"><col class="c-cnn"><col>${CKC}</colgroup>
    <thead><tr><th>核</th><th>脳神経</th><th>はたらき</th>${CKH}</tr></thead><tbody>${rows}</tbody></table>
    <p class="foot">Ⅺ 副神経は延髄のほか頸髄からも出ます。</p>`;
  return h;
}

// ---------- 末梢神経 ----------
function sheetPn() {
  const ORDER = ["橈骨神経", "後骨間神経", "正中神経", "前骨間神経", "尺骨神経", "腋窩神経", "長胸神経", "大腿神経", "上殿神経", "坐骨神経", "総腓骨神経", "脛骨神経"];
  const g = {};
  PN_SIGN.forEach(([s, nv]) => (g[nv] = g[nv] || []).push(s));
  const keys = Object.keys(g).sort((a, b) => (ORDER.indexOf(a) + 1 || 99) - (ORDER.indexOf(b) + 1 || 99));
  let h = head("pn", "神経ごとにまとめた、障害で見られる所見・起こりやすい場所");
  h += tip([
    "手の形は3つで1組：<b>下垂手＝橈骨神経、猿手＝正中神経、鷲手＝尺骨神経</b>。",
    "圧迫されやすい場所も神経ごとに：手根管＝正中神経、肘部管・ギヨン管＝尺骨神経、腓骨頭＝総腓骨神経、足根管＝脛骨神経。"
  ]);
  h += `<div class="cols2">${keys.map(k => `<div class="grp"><h4>${A(k)}</h4><table class="pt"><colgroup><col>${CKC}</colgroup><tbody>${g[k].map(s => `<tr><td>${s}</td>${CK}</tr>`).join("")}</tbody></table></div>`).join("")}</div>`;
  return h;
}

// ---------- 発達 ----------
function sheetDev() {
  let h = head("dev", "粗大運動ができるようになる時期と、反射・反応が出て消える時期");
  h += tip([
    "首すわり3〜4か月→寝返り5〜6→おすわり7〜8→つかまり立ち9〜10→ひとり歩き12〜15か月。<b>ほぼ2か月ごとに1段</b>上がります。",
    "原始反射（モロー・把握・ATNR）は生後すぐからあり、多くは<b>4〜6か月</b>で消えます。足底把握だけは遅く<b>9〜12か月</b>まで。",
    "パラシュート反応は<b>前方→側方→後方</b>の順に出て、生涯残ります。"
  ]);
  h += `<div class="blk"><h3>粗大運動の発達</h3><ol class="steps">${DEV.map((d, i) =>
    `<li style="--i:${i}"><span class="age">${A(d[1])}</span><span class="what">${d[0]}</span>${(P.chk ? `<span class="chk1" aria-hidden="true"><i></i><i></i><i></i></span>` : "")}</li>`).join("")}</ol></div>`;
  const MAX = 24, x = m => (Math.min(m, MAX) / MAX * 100).toFixed(2);
  const ticks = [0, 3, 6, 9, 12, 15, 18, 21, 24];
  const rowsH = DEV_RF.map(([n, s1, s2, e1, e2, lab]) => {
    const life = e1 === null, end = life ? MAX : e2, W = end - s1 || 1;
    const f1 = ((s2 - s1) / W * 100).toFixed(1), f2 = life ? 100 : ((e1 - s1) / W * 100).toFixed(1);
    const style = `left:${x(s1)}%;width:${(x(end) - x(s1)).toFixed(2)}%;--f1:${f1}%;--f2:${f2}%`;
    return `<div class="gr"><div class="gl"><b>${n}</b><small>${A(lab)}</small></div><div class="gt">${ticks.map(t => `<i style="left:${x(t)}%"></i>`).join("")}<span class="gb${life ? " life" : ""}" style="${style}"></span></div></div>`;
  }).join("");
  h += `<div class="blk"><h3>反射・反応が見られる時期</h3><div class="gantt">
    <div class="gr ax"><div class="gl"></div><div class="gt">${ticks.map(t => `<span style="left:${x(t)}%">${t}${t === MAX ? "<small>か月</small>" : ""}</span>`).join("")}</div></div>
    ${rowsH}</div><p class="foot">棒の両端のぼかしは、時期に幅があることを表します。右端の矢印は生涯続くもの。時期は教科書により少し異なります。</p></div>`;
  return h;
}

// ---------- 基準値 ----------
function sheetLab() {
  let h = head("lab", "成人の基準値と、判定に使う目安");
  h += tip([
    "呼吸不全は <b>PaO₂ 60 Torr 以下</b>。SpO₂ では<b>90%未満</b>がおよその目安です。",
    "換気障害は2つの数字で：<b>1秒率70%未満＝閉塞性</b>、<b>%肺活量80%未満＝拘束性</b>。"
  ]);
  h += `<table class="pt lab"><colgroup><col class="c-item"><col>${CKC}</colgroup><thead><tr><th>項目</th><th>目安</th>${CKH}</tr></thead><tbody>${LAB.map(r =>
    `<tr><td>${r[0]}</td><td>${A(r[1])}</td>${CK}</tr>`).join("")}</tbody></table><p class="foot">施設・学会により基準は少し異なります。</p>`;
  return h;
}

const BUILD = { rom: sheetRom, mus: sheetMus, seg: sheetSeg, cn: sheetCn, pn: sheetPn, dev: sheetDev, lab: sheetLab };

// ---------- アプリと同じ形 ----------
// アプリの「暗記表」タブ（app.js の memo()）と同じ表の組み方で印刷する。答えの見せ方とチェック欄はこちらでも使える
const APP_NAME = { rom: "ROM", mus: "筋", seg: "反射・髄節", cn: "脳神経", pn: "末梢神経", dev: "発達", lab: "基準値" };
const headApp = (k, sub) => `<header class="sh"><p class="sh-app">理学療法士国家試験 暗記表（アプリと同じ形）</p><h2>${APP_NAME[k]}</h2>${sub ? `<p class="sh-sub">${sub}</p>` : ""}</header>`;
function tblApp(cols, widths, rows) {
  return `<table class="pt app${rows.length > 24 ? " long" : ""}"><colgroup>${widths.map(w => w ? `<col style="width:${w}">` : "<col>").join("")}${CKC}</colgroup>
    <thead><tr>${cols.map(c => `<th>${c}</th>`).join("")}${CKH}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join("")}${CK}</tr>`).join("")}</tbody></table>`;
}
const APP_BUILD = {
  rom() {
    let h = headApp("rom", "日本整形外科学会・日本リハビリテーション医学会「関節可動域表示ならびに測定法」（2022年改訂）の参考可動域");
    [...new Set(ROM.map(r => r[0]))].forEach(p => {
      h += `<div class="blk"><h3>${p}</h3>${tblApp(["運動", "参考可動域", "基本軸", "移動軸"], ["22%", "13%", "", ""],
        ROM.filter(r => r[0] === p).map(r => [r[1], A(`<span class="num">${r[2]}</span>°`), A(r[3]), A(r[4])]))}</div>`;
    });
    return h;
  },
  mus() {
    let h = headApp("mus", "");
    [["ue", "上肢"], ["le", "下肢"], ["tr", "体幹"]].forEach(([r, n]) => {
      h += `<div class="blk"><h3>${n}</h3>${tblApp(["筋", "支配神経", "主な作用"], ["22%", "24%", ""],
        MUSCLES.filter(m => m.r === r).map(m => [m.n, A(m.nv + (m.nv2 ? `<small class="nv2">（${m.nv2.join("・")}）</small>` : "")), A(m.act.join("・"))]))}</div>`;
    });
    return h;
  },
  seg() {
    return headApp("seg", "") +
      `<div class="blk"><h3>反射</h3>${tblApp(["反射", "髄節", "神経", "種類"], ["28%", "22%", "", "18%"], REFLEX.map(r => [r[0], A(r[1]), A(r[2]), r[3]]))}</div>
       <div class="blk"><h3>脊髄損傷のキーマッスル（ISNCSCI）</h3>${tblApp(["髄節", "キーマッスル"], ["16%", ""], KEYM.map(k => [`<span class="num">${k[0]}</span>`, A(k[1])]))}</div>`;
  },
  cn() {
    return headApp("cn", "") + `<div class="blk"><h3>脳神経のはたらき</h3>${tblApp(["脳神経", "はたらき"], ["24%", ""],
      CN.map((c, i) => [c, A(CN_FN.filter(x => x[1] === i).map(x => x[0]).join("、"))]))}
      <p class="foot">核の位置：Ⅲ・Ⅳ 中脳、Ⅴ〜Ⅷ 橋、Ⅸ〜Ⅻ 延髄（Ⅰ・Ⅱは脳幹に入らない）。</p></div>`;
  },
  pn() {
    return headApp("pn", "") + `<div class="blk"><h3>末梢神経の障害と所見</h3>${tblApp(["所見", "神経"], ["", "30%"], PN_SIGN.map(r => [r[0], A(r[1])]))}</div>`;
  },
  dev() {
    return headApp("dev", "") +
      `<div class="blk"><h3>粗大運動の発達の目安</h3>${tblApp(["できること", "時期"], ["", "34%"], DEV.map(d => [d[0], A(d[1])]))}</div>
       <div class="blk"><h3>反射・反応</h3>${tblApp(["反射・反応", "出現〜消失の目安"], ["", "40%"], DEV_RF.map(r => [r[0], A(r[5])]))}<p class="foot">時期は教科書により少し異なる。</p></div>`;
  },
  lab() {
    return headApp("lab", "") + `<div class="blk"><h3>成人の基準値・判定の目安</h3>${tblApp(["項目", "目安"], ["30%", ""], LAB.map(r => [r[0], A(r[1])]))}
      <p class="foot">施設・学会により基準は少し異なる。</p></div>`;
  }
};

function render() {
  setChk(P.chk);
  document.body.className = `m-${P.mode}${P.chk ? "" : " nochk"}`;
  const on = SHEETS.filter(([k]) => !P.off.includes(k));
  document.getElementById("paper").innerHTML = on.length
    ? on.map(([k]) => `<section class="sheet ${P.form}" id="s-${k}">${(P.form === "app" ? APP_BUILD : BUILD)[k]()}</section>`).join("")
    : `<p class="empty">印刷する表を1つ以上選んでください。</p>`;
  document.getElementById("pr").disabled = !on.length;
  scale();
  JPW.wrap(document.getElementById("paper"));
}
// 画面では A4 の幅のまま並べて縮小表示する。印刷と同じ位置で改行されるので、見たままに印刷できる
function scale() {
  const mm = 96 / 25.4, z = Math.min(1, (document.documentElement.clientWidth - 16) / (210 * mm));
  document.documentElement.style.setProperty("--z", z.toFixed(4));
}

function setup() {
  document.querySelectorAll('#form input').forEach(r => {
    r.checked = r.value === P.form;
    r.onchange = () => { P.form = r.value; saveP(); render(); };
  });
  document.querySelectorAll('#mode input').forEach(r => {
    r.checked = r.value === P.mode;
    r.onchange = () => { P.mode = r.value; saveP(); render(); };
  });
  const c = document.getElementById("chk");
  c.checked = P.chk; c.onchange = () => { P.chk = c.checked; saveP(); render(); };
  const box = document.getElementById("sheets");
  box.insertAdjacentHTML("beforeend", SHEETS.map(([k, n]) => `<label><input type="checkbox" value="${k}" ${P.off.includes(k) ? "" : "checked"}><span>${n}</span></label>`).join(""));
  box.querySelectorAll("input").forEach(i => i.onchange = () => {
    P.off = [...box.querySelectorAll("input")].filter(x => !x.checked).map(x => x.value); saveP(); render();
  });
  document.getElementById("pr").onclick = () => window.print();
  let t; addEventListener("resize", () => { clearTimeout(t); t = setTimeout(scale, 150); });
  render();
}
setup();

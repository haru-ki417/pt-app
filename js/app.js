// 画面・出題・採点・成績の保存（成績は端末の localStorage だけに置き、外へは送らない）

// ---------- 保存 ----------
const KEY="ptkokushi_v1";
let S={};
try{const r=localStorage.getItem(KEY);if(r)S=JSON.parse(r)||{};}catch(e){}
// st: 問題ごと [正解数, 解答数]／gp: ドリルのパターンごと／tp: 項目ごと／srs: 復習 [段階, 次に出す日]／gl: ドリルの直近の正誤
// mk: チェックした問題／log: 直近の解答 [分野, 正誤, 実地なら1]／mock: 模試の記録／cur: 途中の模試／day: 日ごとの解答数／exam: 試験日
function initS(){["st","gp","tp","srs","gl","mk","day"].forEach(k=>S[k]=S[k]||{});["log","mock"].forEach(k=>S[k]=S[k]||[]);}
initS();
// 記録をブラウザーに消されにくくする（対応しているブラウザーだけ。断られても今までどおり動く）
try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});}catch(e){}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S));}catch(e){}}
const dayNo=d=>Math.floor((d.getTime()-d.getTimezoneOffset()*60000)/864e5);
const today=()=>dayNo(new Date());

Q.forEach((q,i)=>{q.id=i;q.f=TOPIC[q.t].f;});
const FIELD={};FIELDS.forEach(f=>FIELD[f.id]=f);
const $=id=>document.getElementById(id);
const pc=(a,b)=>b?Math.round(a/b*100)+"%":"—";
const isMulti=q=>Array.isArray(q.a);
const need=q=>isMulti(q)?q.a.length:1;
function judge(q,ans){
  if(ans===null||ans===undefined)return false;
  if(!isMulti(q))return ans===q.a;
  return Array.isArray(ans)&&ans.length===q.a.length&&q.a.every(x=>ans.includes(x));
}
const ansText=(q,ans)=>ans===null||ans===undefined||(Array.isArray(ans)&&!ans.length)?"未解答":[].concat(ans).map(i=>q.c[i]).join("／");
const qHead=q=>q.q+(isMulti(q)&&!/2つ選べ/.test(q.q)?"2つ選べ。":"");
const figHtml=q=>q.fig?`<div class="fig">${q.fig}</div>`:"";
const hasFig=q=>!!q.fig;

// ---------- 試験日 ----------
const examDate=()=>S.exam||EXAM.date;
const examName=()=>examDate()===EXAM.date?EXAM.name:"理学療法士国家試験";
function daysLeft(){const [y,m,d]=examDate().split("-").map(Number);return dayNo(new Date(y,m-1,d))-today();}

// ---------- 記録 ----------
const IV=[0,1,3,7,14,30];// 復習の間隔（日）。正解で段階が上がり、間違えると今日に戻る
function record(q,ok){
  const inc=(o,k)=>{const v=o[k]||[0,0];v[1]++;if(ok)v[0]++;o[k]=v;};
  inc(S.tp,q.t);
  if(q.gen){inc(S.gp,q.k);S.gl[q.k]=ok?1:0;}
  else{
    const first=!S.st[q.id];inc(S.st,q.id);
    const s=S.srs[q.id]||[0,0];s[0]=ok?Math.min(first?2:s[0]+1,5):0;s[1]=today()+IV[s[0]];S.srs[q.id]=s;
  }
  S.log.push([q.f,ok?1:0,q.x?1:0]);if(S.log.length>1500)S.log.splice(0,S.log.length-1500);
  const d=today();S.day[d]=(S.day[d]||0)+1;
  const old=Object.keys(S.day).filter(k=>+k<d-60);old.forEach(k=>delete S.day[k]);
}
const dueList=()=>Q.filter(q=>S.srs[q.id]&&S.srs[q.id][1]<=today());
// 範囲で絞る：tid 項目／fid 分野／kind base・pt／x 実地だけ
function inScopeQ(o){return q=>(o.tid?q.t===o.tid:o.fid?q.f===o.fid:o.kind?FIELD[q.f].kind===o.kind:true)&&(o.x?q.x:true);}
function inScopeG(o){return g=>o.x?false:(o.tid?g.t===o.tid:o.fid?TOPIC[g.t].f===o.fid:o.kind?FIELD[TOPIC[g.t].f].kind===o.kind:true);}
function lists(o){
  o=o||{};const K=Q.filter(inScopeQ(o)),G=GENS.filter(inScopeG(o));
  const gWrong=g=>S.gl[g.k]!==undefined?S.gl[g.k]===0:false;
  return {unK:K.filter(q=>!S.st[q.id]),unG:G.filter(g=>!S.gp[g.k]),wrK:K.filter(q=>S.srs[q.id]&&S.srs[q.id][0]===0),wrG:G.filter(gWrong)};
}
const cntUn=L=>L.unK.length+L.unG.length,cntWr=L=>L.wrK.length+L.wrG.length;

// ---------- チェック（あとで見直したい問題） ----------
const markKey=q=>q.gen?q.uid:"k"+q.id;
const isMarked=q=>!!(markKey(q)&&S.mk[markKey(q)]);
function toggleMark(q){
  if(isMarked(q))delete S.mk[markKey(q)];
  else if(q.gen){q.uid=q.uid||"g"+Date.now().toString(36)+Math.random().toString(36).slice(2,7);S.mk[q.uid]={q:q.q,c:q.c,a:q.a,e:q.e,f:q.f,t:q.t,k:q.k,fig:q.fig,gen:true,uid:q.uid,d:Date.now()};}
  else S.mk["k"+q.id]=Date.now();
  save();return isMarked(q);
}
function markedList(o){
  o=o||{};const inQ=inScopeQ(o),inG=g=>!o.x&&(o.tid?g.t===o.tid:o.fid?g.f===o.fid:o.kind?FIELD[g.f].kind===o.kind:true);
  return Object.entries(S.mk).map(([k,v])=>k[0]==="k"?Q[+k.slice(1)]:Object.assign({},v)).filter(q=>q&&TOPIC[q.t]&&(q.gen?inG(q):inQ(q)));
}
const markBtn=(on,js)=>`<button class="mark ${on?"on":""}" onclick="${js}">${on?"★ チェック済み":"☆ チェック"}</button>`;
function markCur(b){const on=toggleMark(set[idx]);b.outerHTML=markBtn(on,"markCur(this)");}
function filterBtns(o,cls){
  const L=lists(o),a=JSON.stringify(o).replace(/"/g,"'"),u=cntUn(L),w=cntWr(L),m=markedList(o).length;
  return `<button class="${cls}" onclick="start(Object.assign(${a},{mode:'un'}))" ${u?"":"disabled"}>未回答<b>${u}</b></button>
  <button class="${cls}" onclick="start(Object.assign(${a},{mode:'wrong'}))" ${w?"":"disabled"}>間違い<b>${w}</b></button>
  <button class="${cls}" onclick="start(Object.assign(${a},{mode:'mark'}))" ${m?"":"disabled"}>★チェック<b>${m}</b></button>`;
}

// ---------- 推定得点 ----------
// 本番は一般160問（1点）＋実地40問（3点）＝280点。分野ごとの直近の正答率を本番の配分で重み付けする
const MAXP=160+JITCHI_PER*2*3;
const lineTotal=max=>Math.ceil(EXAM.passTotal*max-1e-9),lineJ=max=>Math.ceil(EXAM.passJitchi*max-1e-9);
const NEED_F=6,NEED_X=6;
function estimate(){
  let miss=0,gen=0;
  for(const f of FIELDS){const L=S.log.filter(x=>x[0]===f.id&&!x[2]).slice(-40);if(L.length<NEED_F){miss+=NEED_F-L.length;continue;}gen+=f.m*2*sum(L.map(x=>x[1]))/L.length;}
  const LX=S.log.filter(x=>x[2]).slice(-40);if(LX.length<NEED_X)miss+=NEED_X-LX.length;
  if(miss)return {need:miss};
  const jit=JITCHI_PER*2*3*sum(LX.map(x=>x[1]))/LX.length;
  return {score:Math.round(gen+jit),jit:Math.round(jit)};
}
function coverage(){const a=Q.filter(q=>S.st[q.id]).length+GENS.filter(g=>S.gp[g.k]).length;return {a,n:Q.length+GENS.length};}
function topicInfo(t){
  const kq=Q.filter(q=>q.t===t.id),kg=GENS.filter(g=>g.t===t.id),seen=kq.filter(q=>S.st[q.id]).length+kg.filter(g=>S.gp[g.k]).length,all=kq.length+kg.length,st=S.tp[t.id]||[0,0];
  const acc=st[1]?st[0]/st[1]:0;
  const status=!st[1]?["未着手","s0"]:acc<0.7?["要復習","s1"]:seen<all?["途中","s2"]:["仕上がり","s3"];
  return {kq:kq.length,kg:kg.length,kx:kq.filter(q=>q.x).length,seen,all,st,acc,status};
}
// 今日の目標：試験の1か月前までに全問を1周し、最後の1か月は復習と模試にあてる（新しい問題は1日15〜60問）
function dailyPlan(){
  const L=lists({}),un=cntUn(L),left=daysLeft(),span=Math.max(1,left-30),due=dueList().length;
  const fresh=un?Math.min(un,60,Math.max(15,Math.ceil(un/span))):0;
  const dueT=Math.min(due,40);return {un,left,fresh,due:dueT,dueAll:due,target:fresh+dueT,done:S.day[today()]||0};
}

// ---------- 学習（ホーム） ----------
// 推定得点を角度計（ゴニオメーター）の目盛りで見せる。左端0点・右端280点、琥珀色の印が合格ライン
function dialSvg(score,line,max){
  const cx=170,cy=182,r=138,ang=v=>Math.PI*(1-v/max),P=(v,rr)=>[cx+rr*Math.cos(ang(v)),cy-rr*Math.sin(ang(v))];
  let s=`<svg viewBox="0 0 340 204" role="img" aria-label="推定得点の目盛り"><path d="M${cx-r} ${cy} A${r} ${r} 0 0 1 ${cx+r} ${cy}" class="g-arc"/>`;
  if(score!==undefined){const [x,y]=P(Math.min(score,max),r);s+=`<path d="M${cx-r} ${cy} A${r} ${r} 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)}" class="g-fill ${score>=line?"pass":""}"/>`;}
  for(let v=0;v<=max;v+=10){const major=v%40===0,[x1,y1]=P(v,r-6),[x2,y2]=P(v,r-(major?24:14));
    s+=`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" class="${major?"g-major":"g-tick"}"/>`;
    if(major){const [tx,ty]=P(v,r+20);s+=`<text x="${tx.toFixed(1)}" y="${(ty+(v===0||v===max?-4:5)).toFixed(1)}" class="g-lab" text-anchor="middle">${v}</text>`;}}
  const [px,py]=P(line,r+7),[qx,qy]=P(line,r-30);
  s+=`<line x1="${px.toFixed(1)}" y1="${py.toFixed(1)}" x2="${qx.toFixed(1)}" y2="${qy.toFixed(1)}" class="g-pass"/>`;
  const [lx,ly]=P(line,r-48);s+=`<text x="${lx.toFixed(1)}" y="${(ly+4).toFixed(1)}" class="g-passlab" text-anchor="middle">合格 ${line}</text>`;
  s+=`<line x1="${cx-r-8}" y1="${cy}" x2="${cx+r+8}" y2="${cy}" class="g-base"/>`;
  if(score!==undefined){const [ax,ay]=P(Math.min(score,max),r-4);s+=`<line x1="${cx}" y1="${cy}" x2="${ax.toFixed(1)}" y2="${ay.toFixed(1)}" class="g-arm" style="--sw:-${(Math.min(score,max)/max*180).toFixed(1)}deg"/>`;}
  s+=`<circle cx="${cx}" cy="${cy}" r="9" class="g-pivot"/><circle cx="${cx}" cy="${cy}" r="3" class="g-pin"/></svg>`;
  return s;
}
const MENU=[["review","今日の復習","間違えた・復習日が来た問題"],["mock","模擬試験","本番形式100問・ハーフ50問"],["fig","図の問題10問","心電図・グラフ・模式図"],["jit","実地（症例）10問","1問3点の症例問題"],["weak","苦手な問題10問","正答率の低い問題から"],["mix","ミックス10問","全範囲から"],["base","専門基礎10問","解剖・生理・運動学・臨床医学など"],["pt","理学療法10問","評価・治療・疾患別"],["drill","暗記ドリル10問","筋・ROM・反射・計算"]];
function home(){
  const e=estimate(),cv=coverage(),p=dailyPlan(),LT=lineTotal(MAXP),LJ=lineJ(JITCHI_PER*2*3),has=e.score!==undefined,pass=has&&e.score>=LT&&e.jit>=LJ,lm=S.mock[S.mock.length-1];
  const leftTxt=p.left>0?`あと<b class="num">${p.left}</b>日`:p.left===0?"今日が試験日":"試験日を過ぎています";
  const status=!has?`各分野をあと ${e.need} 問ほど解くと、推定得点が出ます`:pass?`合格ラインより <b class="num">${e.score-LT}</b> 点上`:e.score>=LT?`総得点は合格ライン以上、実地があと <b class="num">${LJ-e.jit}</b> 点`:`合格ラインまで あと <b class="num">${LT-e.score}</b> 点`;
  const act={review:`start({mode:'review'})`,mock:`go('mockhome')`,fig:`start({mode:'fig',n:10})`,jit:`start({mode:'k',x:1,n:10})`,weak:`start({mode:'weak',n:10})`,mix:`start({mode:'mix',n:10})`,base:`start({mode:'k',kind:'base',n:10})`,pt:`start({mode:'k',kind:'pt',n:10})`,drill:`start({mode:'g',n:10})`};
  let h=`<section class="hero count">
   <div class="hero-top"><span>${examName()}</span><span class="date num">${examDate().replace(/-/g,"/")}</span></div>
   <div class="days">${leftTxt}</div>
   <div class="gonio ${pass?"is-pass":""}">${dialSvg(has?e.score:undefined,LT,MAXP)}</div>
   <div class="readout"><span class="score-now num">${has?e.score:"—"}</span><span class="score-of">推定得点 / ${MAXP}点</span></div>
   <p class="status ${pass?"ok":""}">${status}</p>
   <dl class="stats"><div><dt>実地（推定）</dt><dd class="num">${has?e.jit:"—"}<small>/120</small></dd><dd class="sm">基準 ${LJ}点</dd></div>
    <div><dt>網羅率</dt><dd class="num">${Math.round(cv.a/cv.n*100)}<small>%</small></dd><dd class="sm">${cv.a} / ${cv.n}</dd></div>
    <div><dt>直近の模試</dt><dd class="num">${lm?Math.round(lm.s/lm.max*100):"—"}<small>${lm?"%":""}</small></dd><dd class="sm">${lm?(lm.pass?"合格基準に到達":"合格基準 60%"):"まだ受けていません"}</dd></div></dl>
   <button class="link inline" onclick="go('settings')">試験日を変更</button>
  </section>
  <section class="today">
   <div class="sec-h"><h2>今日の学習</h2><span class="num">${p.done}<small> / ${p.target||"—"}</small></span></div>
   <div class="track"><i style="width:${p.target?Math.min(100,p.done/p.target*100):100}%"></i></div>
   <p class="hint">新しい問題 ${p.fresh}問と、復習 ${p.due}問。試験の1か月前までに全問を1周するペースです。</p>
   <button class="big" onclick="start({mode:'daily'})" ${p.target?"":"disabled"}>今日の学習を始める</button>
  </section>
  <section class="menu"><div class="sec-h"><h2>練習する</h2></div><div class="list">
   ${MENU.map(([k,lab,sub])=>`<button class="li" onclick="${act[k]}" ${k==="review"&&!p.dueAll?"disabled":""}><span class="li-t">${lab}<small>${sub}</small></span>${k==="review"?`<span class="li-n num">${p.dueAll}</span>`:""}</button>`).join("")}
   </div><div class="seg3">${filterBtns({},"big sec cnt")}</div></section>`;
  ["base","pt"].forEach(kind=>{
    h+=`<section class="fields"><div class="sec-h"><h2>${kind==="base"?"専門基礎":"理学療法"}</h2><span class="hint">${kind==="base"?"PT・OT共通の科目":"評価・治療・疾患別"}</span></div>`;
    FIELDS.filter(f=>f.kind===kind).forEach(f=>{
      let a=0,b=0;Q.filter(q=>q.f===f.id).forEach(q=>{const s=S.st[q.id];if(s){a+=s[0];b+=s[1];}});
      const K=Q.filter(q=>q.f===f.id),seen=K.filter(q=>S.st[q.id]).length,nk=K.length,ng=GENS.filter(g=>TOPIC[g.t].f===f.id);let ga=0,gb=0;ng.forEach(g=>{const s=S.gp[g.k];if(s){ga+=s[0];gb+=s[1];}});
      const acc=b?Math.round(a/b*100):null;
      h+=`<div class="fbox"><div class="frow"><div class="fname">${f.name}<small>${f.sub}</small></div><div class="facc ${acc===null?"":acc>=70?"good":"low"}"><span class="num">${acc===null?"—":acc}</span>${acc===null?"":"<small>%</small>"}</div></div>
      <div class="fmeter" title="解いた問題の割合"><i style="width:${seen/nk*100}%"></i></div>
      <div class="row fbtns"><button class="fbtn" onclick="start({mode:'k',fid:'${f.id}',n:10})">問題 ${nk}問<b>${pc(a,b)}</b></button>
      ${ng.length?`<button class="fbtn" onclick="start({mode:'g',fid:'${f.id}',n:10})">ドリル ${ng.length}種<b>${pc(ga,gb)}</b></button>`:""}</div>
      <div class="row chips">${filterBtns({fid:f.id},"chip")}</div></div>`;
    });
    h+=`</section>`;
  });
  h+=`<section class="howto"><div class="sec-h"><h2>使い方</h2></div><ol>
   <li>毎日「今日の学習を始める」を押す。新しい問題と復習が自動で出ます。</li>
   <li>週に1回は模擬試験（本番と同じ100問・2時間40分）で時間配分を練習する。</li>
   <li>「範囲」で「要復習」「未着手」の項目をなくす。要点を読んでから10問。</li>
   <li>推定得点が合格ラインを安定して超えたら、厚生労働省が公開している過去問でも確かめる。</li></ol>
   <button class="link" onclick="go('settings')">設定・記録の引き継ぎ</button></section>`;
  $("home").innerHTML=h;
}

// ---------- 範囲チェック ----------
function topics(){
  const cv=coverage();
  let h=`<div class="card"><p style="margin:0 0 6px"><b>出題範囲チェック</b></p>
  <p class="small" style="margin:0 0 8px">試験科目を ${TOPICS.length} の項目に分け、問題がどれだけあり、どこまで解けているかを表示します。項目をタップすると要点と練習。</p>
  <div class="meta"><span>網羅率 ${cv.a} / ${cv.n}</span><span>${Math.round(cv.a/cv.n*100)}%</span></div><div class="bar"><i style="width:${cv.a/cv.n*100}%"></i></div>
  <p class="small" style="margin:0"><span class="badge s0">未着手</span> <span class="badge s1">要復習</span>（正答率70%未満） <span class="badge s2">途中</span> <span class="badge s3">仕上がり</span></p></div>`;
  FIELDS.forEach(f=>{
    h+=`<p class="small" style="margin:14px 2px 6px"><b>${f.name}</b>${f.kind==="pt"?"（理学療法）":""}</p>`;
    TOPICS.filter(t=>t.f===f.id).forEach(t=>{const i=topicInfo(t);
      h+=`<button class="trow" onclick="openTopic('${t.id}')"><span class="tname">${t.name}<small>問題${i.kq}${i.kx?`（実地${i.kx}）`:""}${i.kg?`・ドリル${i.kg}`:""}　${i.seen}/${i.all}　正答率 ${pc(i.st[0],i.st[1])}</small></span><span class="badge ${i.status[1]}">${i.status[0]}</span></button>`;});
  });
  $("topics").innerHTML=h;
}
function openTopic(id){
  const t=TOPIC[id],i=topicInfo(t),f=FIELD[t.f];
  $("topic").innerHTML=`<button class="link" onclick="go('topics')">← 範囲チェックへ</button>
  <div class="card"><p class="small" style="margin:0">${f.name}</p><h2 style="margin:2px 0 4px;font-size:18px">${t.name}</h2>
  <p class="small" style="margin:0 0 8px">${t.terms}</p>
  <div class="meta"><span>解いた ${i.seen} / ${i.all}　正答率 ${pc(i.st[0],i.st[1])}</span><span class="badge ${i.status[1]}">${i.status[0]}</span></div>
  <button class="big" onclick="start({mode:'mix',tid:'${id}',n:10})">この項目を10問</button>
  <div class="row">${i.kq?`<button class="big sec" onclick="start({mode:'k',tid:'${id}'})">問題 ${i.kq}問</button>`:""}${i.kg?`<button class="big sec" onclick="start({mode:'g',tid:'${id}',n:10})">ドリル ${i.kg}種</button>`:""}</div>
  <div class="row chips">${filterBtns({tid:id},"chip")}</div></div>
  <div class="card f"><h3>要点</h3>${t.n.map(x=>`<p>・${x}</p>`).join("")}</div>`;
  go("topic");
}

// ---------- 練習の出題 ----------
let set=[],idx=0,correct=0,missed=[],hits=[],last=null,backTo="home",sel=[];
function genOne(o){o=o||{};let L=o.pool||GENS.filter(inScopeG(o));if(!L.length)L=GENS;
  const g=pick(L),q=g.fn();q.t=g.t;q.f=TOPIC[g.t].f;q.k=g.k;q.gen=true;return q;}
function pickK(L,n){// まだ解いていない問題・正答率の低い問題を先に出す
  const w=q=>{const s=S.st[q.id];return (s?s[0]/s[1]:-1)+Math.random()*0.35;};
  L=L.map(q=>[w(q),q]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);return n?L.slice(0,n):shuffle(L);
}
function weakSet(n){// 正答率の低い問題とパターンから
  const kq=Q.filter(q=>S.st[q.id]).map(q=>[S.st[q.id][0]/S.st[q.id][1]+Math.random()*0.2,q]);
  const gq=GENS.filter(g=>S.gp[g.k]).map(g=>[S.gp[g.k][0]/S.gp[g.k][1]+Math.random()*0.2,g]);
  const L=kq.concat(gq).sort((a,b)=>a[0]-b[0]).slice(0,n).map(x=>x[1]);
  return L.length?L.map(x=>x.fn?genOne({pool:[x]}):x):pickK(Q,n);
}
function start(o){
  last=o;backTo=o.tid?"topic":"home";const n=o.n;
  if(o.mode==="review")set=shuffle(dueList()).slice(0,30);
  else if(o.mode==="daily"){
    const p=dailyPlan(),due=shuffle(dueList()).slice(0,20),L=lists({});
    const fresh=shuffle(L.unK.map(q=>({q})).concat(L.unG.map(g=>({g})))).slice(0,Math.max(0,Math.min(p.fresh,30-due.length))).map(x=>x.q||genOne({pool:[x.g]}));
    set=shuffle(due.concat(fresh));if(!set.length)set=pickK(Q,10);
  }
  else if(o.mode==="mark")set=shuffle(markedList(o)).slice(0,30);
  else if(o.mode==="un"||o.mode==="wrong"){
    const L=lists(o),K=o.mode==="un"?L.unK:L.wrK,G=o.mode==="un"?L.unG:L.wrG;
    set=shuffle(K.map(q=>({q})).concat(G.map(g=>({g})))).slice(0,20).map(x=>x.q||genOne({pool:[x.g]}));}
  else if(o.mode==="k")set=pickK(Q.filter(inScopeQ(o)),n);
  else if(o.mode==="g")set=Array.from({length:n||10},()=>genOne(o));
  else if(o.mode==="weak")set=weakSet(n||10);
  else if(o.mode==="fig"){// 図の問題：図つきの知識・実地問題と、図のドリルを混ぜる
    const FG=GENS.filter(g=>g.fig),FK=Q.filter(hasFig),N=n||10,nk=Math.min(FK.length,Math.round(N*0.3));
    set=shuffle(pickK(FK,nk).concat(Array.from({length:N-nk},()=>genOne({pool:FG}))));}
  else{const hasG=GENS.some(inScopeG(o)),N=n||10;
    const k=pickK(Q.filter(inScopeQ(o)),hasG?Math.ceil(N*0.6):N);
    const g=hasG?Array.from({length:N-k.length},()=>genOne(o)):[];set=shuffle(k.concat(g));}
  if(!set.length){go(backTo);return;}
  idx=0;correct=0;missed=[];hits=[];go("quiz");render();
}
function render(){
  const q=set[idx],f=FIELD[q.f],t=TOPIC[q.t];sel=[];
  const order=shuffle(q.c.map((_,i)=>i));
  let h=`<div class="meta"><span>${f.name}・${t.name}${q.x?`<span class="tag">実地</span>`:""}${q.fig?`<span class="ftag">図</span>`:""}${q.gen?`<span class="tag g">ドリル</span>`:""}</span><span>${idx+1} / ${set.length}</span></div><div class="bar"><i style="width:${idx/set.length*100}%"></i></div>
  <div class="card"><div class="mrow">${markBtn(isMarked(q),"markCur(this)")}</div>${figHtml(q)}<div class="qtext">${qHead(q)}</div>`;
  order.forEach((i,j)=>h+=`<button class="choice" data-i="${i}"><span class="no">${j+1}</span>${q.c[i]}</button>`);
  h+=`${isMulti(q)?`<button class="big" id="go2" disabled>2つ選んで解答</button>`:""}<div id="fb"></div></div><button class="link" onclick="go(backTo)">← やめる</button>`;
  $("quiz").innerHTML=h;
  document.querySelectorAll("#quiz .choice").forEach(b=>b.onclick=()=>{
    const i=+b.dataset.i;
    if(!isMulti(q))return answer(i);
    if(sel.includes(i))sel=sel.filter(x=>x!==i);else if(sel.length<need(q))sel.push(i);
    document.querySelectorAll("#quiz .choice").forEach(c=>c.classList.toggle("sel",sel.includes(+c.dataset.i)));
    $("go2").disabled=sel.length!==need(q);
  });
  if($("go2"))$("go2").onclick=()=>answer(sel.slice());
  window.scrollTo(0,0);
}
function answer(ans){
  const q=set[idx],ok=judge(q,ans),A=[].concat(q.a),P=[].concat(ans);
  if($("go2"))$("go2").remove();
  document.querySelectorAll("#quiz .choice").forEach(b=>{b.disabled=true;b.classList.remove("sel");const k=+b.dataset.i;if(A.includes(k))b.classList.add("ok");else if(P.includes(k))b.classList.add("ng");});
  record(q,ok);if(ok){correct++;hits.push(q);}else missed.push(q);save();
  const due=!q.gen&&S.srs[q.id]?S.srs[q.id][1]-today():null;
  $("fb").innerHTML=`<div class="exp ${ok?"ok":"ng"}"><b class="v">${ok?"正解":"不正解"}</b>${ok?"":`<div class="small" style="margin-bottom:4px">正解：${ansText(q,q.a)}</div>`}${q.e}
  ${due!==null?`<div class="small" style="margin-top:6px">${due<=0?"今日の復習にもう一度出ます":`次の復習：${due}日後`}</div>`:""}</div>
  <button class="big" id="nx">${idx+1<set.length?"次の問題":"結果を見る"}</button>`;
  $("nx").onclick=()=>{idx++;idx<set.length?render():result();};
  $("fb").scrollIntoView({behavior:"smooth",block:"nearest"});
}
function result(){
  const e=estimate();
  let h=`<div class="card"><p class="small" style="text-align:center;margin:0">結果</p><div class="score">${correct} / ${set.length}</div>
  <p style="text-align:center;margin:0 0 12px" class="small">正答率 ${Math.round(correct/set.length*100)}%${e.score!==undefined?`　推定得点 ${e.score}/${MAXP}点`:""}</p>`;
  if(last&&last.mode==="mark"){const r=markedList(last).length;if(r)h+=`<button class="big" id="more">もう一度チェックした問題を解く（${r}問）</button>`;}
  else if(last&&(last.mode==="un"||last.mode==="wrong")){const L=lists(last),r=last.mode==="un"?cntUn(L):cntWr(L);
    h+=r?`<button class="big" id="more">続けて解く（${last.mode==="un"?"未回答":"間違い"} 残り ${r}問）</button>`:`<p class="small" style="text-align:center;margin:0 0 10px">${last.mode==="un"?"未回答の問題はもうありません":"間違えた問題はもうありません"}</p>`;}
  else if(last&&last.mode==="daily"){const p=dailyPlan();h+=p.done<p.target?`<button class="big" id="more">今日の学習を続ける（${p.done}/${p.target}）</button>`:`<p class="small" style="text-align:center;margin:0 0 10px">今日の目標を達成しました</p>`;}
  else if(last&&last.mode!=="review")h+=`<button class="big" id="more">続けて10問</button>`;
  const hm=hits.filter(isMarked);
  if(last&&last.mode==="mark"&&hm.length)h+=`<button class="big sec" id="um">正解した ${hm.length} 問のチェックを外す</button>`;
  if(missed.length)h+=`<button class="big sec" id="rm">間違えた ${missed.length} 問をもう一度</button>`;
  h+=`<button class="big sec" onclick="go(backTo)">戻る</button></div>`;
  $("quiz").innerHTML=h;
  if($("more"))$("more").onclick=()=>start(Object.assign({},last,["un","wrong","mark","daily"].includes(last.mode)?{}:{n:10}));
  if(missed.length)$("rm").onclick=()=>{set=shuffle(missed);idx=0;correct=0;missed=[];hits=[];render();};
  if($("um"))$("um").onclick=function(){hm.forEach(q=>{if(isMarked(q))toggleMark(q);});this.outerHTML=`<p class="small" style="text-align:center;margin:0 0 10px">チェックを外しました（残り ${markedList(last).length}問）</p>`;};
  window.scrollTo(0,0);
}

// ---------- 模擬試験 ----------
// 本番1回分（午前または午後）：実地20問→理学療法の一般30問→専門基礎50問、2時間40分
const MOCKS={full:{name:"本番形式",n:100,min:160},half:{name:"ハーフ",n:50,min:80}};
let timer=null,mockSubmitArm=false;
function alloc(items,total){// 最大剰余法で total を配分
  const s=sum(items.map(x=>x.w)),base=items.map(x=>Math.floor(x.w/s*total)),rem=items.map((x,i)=>[x.w/s*total-base[i],i]).sort((a,b)=>b[0]-a[0]);
  let r=total-sum(base);for(let k=0;k<r;k++)base[rem[k][1]]++;return base;
}
function mockHome(){
  const c=S.cur,H=S.mock.slice().reverse();
  let h=`<div class="card"><p style="margin:0 0 6px"><b>模擬試験</b></p>
  <p class="small" style="margin:0 0 10px">本番と同じ並び（実地→理学療法→専門基礎）・5択（2つ選ぶ問題を含む）で出します。解答中は正誤を表示しません。一般問題は1点、実地問題は3点で採点し、${EXAM.note}</p>
  ${c?`<button class="big" onclick="mockResume()">続きから（${MOCKS[c.type].name}・残り ${fmtTime(c.start+c.ms-Date.now())}）</button><button class="big sec" id="mnew">破棄して新しく始める</button>`:
  `<button class="big" onclick="mockStart('full')">本番形式 100問・2時間40分</button><button class="big sec" onclick="mockStart('half')">ハーフ 50問・80分</button>`}</div>`;
  if(H.length){
    h+=`<div class="card"><p class="small" style="margin:0 0 6px">これまでの成績（得点率）</p><div class="trend">${S.mock.slice(-12).map(m=>`<i class="${m.pass?"ok":"ng"}" style="height:${Math.max(4,Math.round(m.s/m.max*100))}%"></i>`).join("")}<span class="line60" style="bottom:${Math.round(EXAM.passTotal*100)}%" title="合格ライン"></span></div>
    ${tblHtml(["日付","形式","得点","実地",""],H.slice(0,15).map(m=>[new Date(m.d).toLocaleDateString("ja-JP",{month:"numeric",day:"numeric"}),MOCKS[m.type]?MOCKS[m.type].name:"",`<b>${m.s}</b>/${m.max}`,`${m.js}/${m.jmax}`,m.pass?`<span class="badge s3">合格圏</span>`:`<span class="badge s1">不足</span>`]))}</div>`;
  }
  $("mockhome").innerHTML=h;
  if($("mnew"))$("mnew").onclick=function(){if(this.dataset.arm){S.cur=null;save();mockHome();}else{this.dataset.arm=1;this.textContent="もう一度押すと破棄します";}};
}
function tblHtml(head,rows){return `<table class="qt"><tr>${head.map(x=>`<th>${x}</th>`).join("")}</tr>${rows.map(r=>`<tr>${r.map(x=>`<td>${x}</td>`).join("")}</tr>`).join("")}</table>`;}
function fmtTime(ms){ms=Math.max(0,ms);const s=Math.round(ms/1000),hh=Math.floor(s/3600),mm=Math.floor(s%3600/60);return (hh?hh+":"+String(mm).padStart(2,"0"):mm)+":"+String(s%60).padStart(2,"0");}
function mockStart(type){
  const M=MOCKS[type],scale=M.n/100,nx=Math.round(JITCHI_PER*scale);
  const pt=FIELDS.filter(f=>f.kind==="pt"),base=FIELDS.filter(f=>f.kind==="base");
  const npt=alloc(pt.map(f=>({w:f.m})),Math.round(30*scale)),nb=alloc(base.map(f=>({w:f.m})),M.n-nx-Math.round(30*scale));
  const used=new Set(),out=[];
  // 実地：症例問題からランダムに（同じ問題を続けて出しにくいよう、まだ解いていない問題を先に）
  pickK(Q.filter(q=>q.x),0).slice(0,nx).forEach(q=>{used.add(q.id);out.push({kid:q.id});});
  const fill=(fs,ns)=>fs.forEach((f,i)=>{
    const K=shuffle(Q.filter(q=>q.f===f.id&&!q.x&&!used.has(q.id))),G=GENS.filter(g=>TOPIC[g.t].f===f.id);
    const nk=G.length?Math.min(K.length,Math.ceil(ns[i]*0.7)):Math.min(K.length,ns[i]);
    const part=K.slice(0,nk).map(q=>{used.add(q.id);return {kid:q.id};});
    for(let j=part.length;j<ns[i];j++)part.push(G.length?genOne({pool:G}):{kid:pick(K).id});
    out.push(...shuffle(part));
  });
  fill(pt,npt);fill(base,nb);
  out.forEach(x=>x.order=shuffle(mq(x).c.map((_,i)=>i)));
  S.cur={type,qs:out,ans:out.map(()=>null),flag:out.map(()=>false),start:Date.now(),ms:M.min*60000,idx:0};save();
  mockResume();
}
const mq=x=>x.kid!==undefined?Q[x.kid]:x;
function mockResume(){if(!S.cur)return go("mockhome");if(Date.now()-S.cur.start>=S.cur.ms)return mockFinish();go("mock");mockRender();
  clearInterval(timer);timer=setInterval(()=>{if(!S.cur){clearInterval(timer);return;}const r=S.cur.start+S.cur.ms-Date.now();const el=$("mtime");if(el){el.textContent=fmtTime(r);el.classList.toggle("warn",r<15*60*1000);}if(r<=0)mockFinish();},1000);}
const answered=a=>a!==null&&(!Array.isArray(a)||a.length>0);
function mockRender(pal){
  const M=S.cur,x=M.qs[M.idx],q=mq(x),f=FIELD[q.f],done=M.ans.filter(answered).length;mockSubmitArm=false;
  let h=`<div class="mhead"><span>問 ${M.idx+1}/${M.qs.length}　<span class="small">解答 ${done}</span></span><span id="mtime" class="mtime">${fmtTime(M.start+M.ms-Date.now())}</span></div>
  <div class="bar"><i style="width:${done/M.qs.length*100}%"></i></div>`;
  if(pal){h+=`<div class="card"><p class="small" style="margin:0 0 8px">問題の一覧（★は見直し・色付きは解答済み）</p><div class="pal">${M.qs.map((_,i)=>`<button class="${answered(M.ans[i])?"done":""} ${i===M.idx?"cur":""}" onclick="mockGo(${i})">${i+1}${M.flag[i]?"★":""}</button>`).join("")}</div>
    <button class="big" id="msub">提出する（未解答 ${M.qs.length-done}問）</button><button class="big sec" onclick="mockRender()">問題に戻る</button></div>`;
    $("mock").innerHTML=h;$("msub").onclick=function(){if(mockSubmitArm)mockFinish();else{mockSubmitArm=true;this.textContent="もう一度押すと提出します";}};return;}
  const a=M.ans[M.idx],selA=[].concat(a===null?[]:a);
  h+=`<div class="card"><p class="small" style="margin:0 0 4px">${q.x?"実地問題（3点）":FIELD[q.f].kind==="pt"?"理学療法":"専門基礎"}・${f.name}</p>${figHtml(q)}<div class="qtext">${qHead(q)}</div>`;
  x.order.forEach((i,j)=>h+=`<button class="choice ${selA.includes(i)?"sel":""}" onclick="mockPick(${i})"><span class="no">${j+1}</span>${q.c[i]}</button>`);
  h+=`</div><div class="row"><button class="big sec" onclick="mockGo(${M.idx-1})" ${M.idx?"":"disabled"}>← 前</button>
  <button class="big sec" onclick="mockFlag()">${M.flag[M.idx]?"★ 見直し中":"☆ 見直し"}</button>
  <button class="big sec" onclick="mockGo(${M.idx+1})" ${M.idx+1<M.qs.length?"":"disabled"}>次 →</button></div>
  <button class="big" onclick="mockRender(true)">問題の一覧・提出</button>
  <button class="link" onclick="clearInterval(timer);go('mockhome')">← 中断（時間は進みます）</button>`;
  $("mock").innerHTML=h;window.scrollTo(0,0);
}
function mockPick(i){const M=S.cur,q=mq(M.qs[M.idx]);
  if(!isMulti(q))M.ans[M.idx]=M.ans[M.idx]===i?null:i;
  else{let a=M.ans[M.idx]||[];a=a.includes(i)?a.filter(v=>v!==i):a.length<need(q)?a.concat(i):a;M.ans[M.idx]=a.length?a:null;}
  save();mockRender();}
function mockGo(i){const M=S.cur;if(i<0||i>=M.qs.length)return;M.idx=i;save();mockRender();}
function mockFlag(){const M=S.cur;M.flag[M.idx]=!M.flag[M.idx];save();mockRender();}
function mockFinish(){
  clearInterval(timer);const M=S.cur;if(!M)return;
  const sec=Math.min(M.ms,Date.now()-M.start)/1000,byF={};let gs=0,gn=0,js=0,jn=0;
  M.qs.forEach((x,i)=>{const q=mq(x),ok=judge(q,M.ans[i]);record(q,ok);
    if(q.x){jn++;if(ok)js++;}else{gn++;if(ok)gs++;}
    const v=byF[q.f]||[0,0];v[1]++;if(ok)v[0]++;byF[q.f]=v;});
  const s=gs+js*3,max=gn+jn*3,LT=lineTotal(max),LJ=lineJ(jn*3),pass=s>=LT&&js*3>=LJ;
  S.mock.push({d:Date.now(),type:M.type,s,max,js:js*3,jmax:jn*3,pass,sec:Math.round(sec)});if(S.mock.length>50)S.mock.shift();
  const R=M;S.cur=null;save();
  let h=`<div class="card"><p class="small" style="text-align:center;margin:0">模擬試験の結果（${MOCKS[R.type].name}）</p><div class="score ${pass?"okc":"ngc"}">${s}<small>/ ${max}点</small></div>
  <p style="text-align:center;margin:0 0 6px">${pass?`<span class="badge s3">合格基準に到達</span>`:`<span class="badge s1">合格基準まで 総得点あと${Math.max(0,LT-s)}点${js*3<LJ?`・実地あと${LJ-js*3}点`:""}</span>`}</p>
  <p class="small" style="text-align:center;margin:0 0 10px">一般 ${gs}/${gn}問・実地 ${js}/${jn}問（${js*3}/${jn*3}点）<br>合格ラインの目安：総得点 ${LT}点・実地 ${LJ}点　時間 ${fmtTime(sec*1000)}</p>
  ${tblHtml(["分野","正解",""],FIELDS.filter(f=>byF[f.id]).map(f=>{const v=byF[f.id];return [f.name,`${v[0]} / ${v[1]}`,`<span class="minibar"><i style="width:${v[0]/v[1]*100}%"></i></span>`];}))}
  <button class="big" style="margin-top:10px" onclick="go('mockhome')">模試のページへ</button></div>
  <p class="small" style="margin:12px 2px 6px">見直し（タップで解説）</p>`;
  REV=R.qs.map(mq);
  R.qs.forEach((x,i)=>{const q=mq(x),a=R.ans[i],ok=judge(q,a);
    h+=`<details class="rev ${ok?"ok":"ng"}"><summary>${ok?"○":"×"} ${i+1}. ${q.x?"［実地］":""}${FIELD[q.f].name}・${TOPIC[q.t].name}</summary><div class="mrow">${markBtn(isMarked(q),`markRev(${i},this)`)}</div>${figHtml(q)}<div class="qtext">${qHead(q)}</div>
    <p class="small">あなたの答え：${ansText(q,a)}<br>正解：<b>${ansText(q,q.a)}</b></p><div class="exp ${ok?"ok":"ng"}">${q.e}</div></details>`;});
  $("mock").innerHTML=h;go("mock");window.scrollTo(0,0);
}
let REV=[];
function markRev(i,b){const on=toggleMark(REV[i]);b.outerHTML=markBtn(on,`markRev(${i},this)`);}

// ---------- 暗記表 ----------
let ftab="rom";
function memo(){
  const T=[["rom","ROM"],["mus","筋"],["ref","反射・髄節"],["cn","脳神経"],["pn","末梢神経"],["dev","発達"],["lab","基準値"]];
  let h=`<a class="printlink" href="print.html"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 9V3h10v6M7 17H4v-7h16v7h-3"/><path d="M7 14h10v7H7z"/></svg><span>印刷用の暗記表<small>赤シート用・書き込み用にして、紙やPDFで使えます</small></span></a>
  <div class="subtabs wrap2">${T.map(([k,n])=>`<button class="${k===ftab?"on":""}" onclick="ftab='${k}';memo()">${n}</button>`).join("")}</div>`;
  if(ftab==="rom"){
    const parts=[...new Set(ROM.map(r=>r[0]))];
    h+=parts.map(p=>`<div class="card f"><h3>${p}</h3><div class="tblwrap">${tblHtml(["運動","参考可動域","基本軸","移動軸"],ROM.filter(r=>r[0]===p).map(r=>[r[1],`<b>${r[2]}°</b>`,r[3],r[4]]))}</div></div>`).join("");
    h+=`<p class="small">日本整形外科学会・日本リハビリテーション医学会「関節可動域表示ならびに測定法」（2022年改訂）の参考可動域。</p>`;
  }else if(ftab==="mus"){
    [["ue","上肢"],["le","下肢"],["tr","体幹"]].forEach(([r,n])=>{h+=`<div class="card f"><h3>${n}</h3><div class="tblwrap">${tblHtml(["筋","支配神経","主な作用"],MUSCLES.filter(m=>m.r===r).map(m=>[m.n,m.nv+(m.nv2?`<br><span class="small">（${m.nv2.join("・")}）</span>`:""),m.act.join("・")]))}</div></div>`;});
  }else if(ftab==="ref"){
    h+=`<div class="card f"><h3>反射</h3><div class="tblwrap">${tblHtml(["反射","髄節","神経","種類"],REFLEX)}</div></div>
    <div class="card f"><h3>脊髄損傷のキーマッスル（ISNCSCI）</h3>${tblHtml(["髄節","キーマッスル"],KEYM)}</div>`;
  }else if(ftab==="cn"){
    h+=`<div class="card f"><h3>脳神経のはたらき</h3><div class="tblwrap">${tblHtml(["脳神経","はたらき"],CN.map((c,i)=>[c,CN_FN.filter(x=>x[1]===i).map(x=>x[0]).join("、")]))}</div><p class="small" style="margin-top:6px">核の位置：Ⅲ・Ⅳ 中脳、Ⅴ〜Ⅷ 橋、Ⅸ〜Ⅻ 延髄（Ⅰ・Ⅱは脳幹に入らない）。</p></div>`;
  }else if(ftab==="pn"){
    h+=`<div class="card f"><h3>末梢神経の障害と所見</h3>${tblHtml(["所見","神経"],PN_SIGN)}</div>`;
  }else if(ftab==="dev"){
    h+=`<div class="card f"><h3>粗大運動の発達の目安</h3>${tblHtml(["できること","時期"],DEV)}</div>
    <div class="card f"><h3>反射・反応</h3>${tblHtml(["反射・反応","出現〜消失の目安"],DEV_RF.map(r=>[r[0],r[5]]))}<p class="small" style="margin-top:6px">時期は教科書により少し異なる。</p></div>`;
  }else{
    h+=`<div class="card f"><h3>成人の基準値・判定の目安</h3>${tblHtml(["項目","目安"],LAB)}</div><p class="small">施設・学会により基準は少し異なる。</p>`;
  }
  $("memo").innerHTML=h;
  JPW.wrap($("memo"));
}

// ---------- 設定・引き継ぎ ----------
function settings(){
  const st=Object.keys(S.st).length;
  $("settings").innerHTML=`<button class="link" onclick="go('home')">← 学習へ</button>
  <div class="card"><p style="margin:0 0 6px"><b>試験日</b></p>
   <p class="small" style="margin:0 0 8px">残り日数と「今日の目標」の計算に使います。初期値は ${EXAM.name}（${EXAM.date.replace(/-/g,"/")}）。</p>
   <input type="date" id="exd" value="${examDate()}"><div class="row" style="margin-top:8px"><button class="big sec" id="exs">保存</button><button class="big sec" id="exr">初期値に戻す</button></div></div>
  <div class="card"><p style="margin:0 0 6px"><b>記録の引き継ぎ（機種変更・別のブラウザーへ）</b></p>
   <p class="small" style="margin:0 0 8px">成績はこの端末の中にだけ保存されています。下の「コードを作る」で出た文字列をコピーし、新しい端末のこの画面で貼り付けて「読み込む」を押すと、記録を移せます。「ファイルに保存」で控えをファイルとして残しておくこともできます（ファイルを開いて中身を貼り付ければ読み込めます）。</p>
   <button class="big sec" id="bk">コードを作る</button>
   <textarea id="bkt" rows="4" placeholder="ここにコードが出ます／新しい端末ではここに貼り付け" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea>
   <div class="row"><button class="big sec" id="cp">コピー</button><button class="big sec" id="fl">ファイルに保存</button></div>
   <button class="big sec" id="rd">読み込む</button><p class="small" id="bkm" style="margin:4px 0 0"></p></div>
  <div class="card"><p style="margin:0 0 6px"><b>成績のリセット</b></p><p class="small" style="margin:0 0 8px">解いた問題 ${st}問、模試 ${S.mock.length}回分の記録をすべて消します。</p>
   <button class="big sec" id="rs">すべての記録を消す</button></div>
  <p class="small">このアプリの問題はすべて学習用に作ったオリジナルです。厚生労働省・試験の実施機関とは関係ありません。合格を保証するものではないので、厚生労働省が公開している過去問と組み合わせて使ってください。</p>`;
  $("exs").onclick=()=>{const v=$("exd").value;if(/^\d{4}-\d{2}-\d{2}$/.test(v)){S.exam=v===EXAM.date?undefined:v;save();go("home");}};
  $("exr").onclick=()=>{delete S.exam;save();settings();};
  const msg=t=>$("bkm").textContent=t,rd=$("rd"),disarm=()=>{delete rd.dataset.arm;rd.textContent="読み込む";};
  const solved=o=>Object.keys(o.st||{}).length,mocks=o=>(o.mock||[]).length;
  $("bkt").oninput=disarm;
  $("bk").onclick=()=>{$("bkt").value=btoa(unescape(encodeURIComponent(JSON.stringify(S))));disarm();msg(`コードを作りました（解いた問題 ${solved(S)}問・模試 ${mocks(S)}回）。全部コピーして新しい端末へ。`);};
  $("cp").onclick=()=>{const t=$("bkt");if(!t.value){msg("先に「コードを作る」を押してください。");return;}t.select();const done=()=>msg("コピーしました。");try{navigator.clipboard.writeText(t.value).then(done,()=>{document.execCommand("copy");done();});}catch(e){document.execCommand("copy");done();}};
  $("fl").onclick=()=>{
    if(!$("bkt").value)$("bkt").value=btoa(unescape(encodeURIComponent(JSON.stringify(S))));
    const d=new Date(),name=`pt-kokushi-record-${d.getFullYear()}${String(d.getMonth()+1).padStart(2,"0")}${String(d.getDate()).padStart(2,"0")}.txt`;
    try{const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([$("bkt").value],{type:"text/plain"}));a.download=name;document.body.appendChild(a);a.click();a.remove();msg(`${name} を保存しました（保存できない環境では「コピー」を使ってください）。`);}
    catch(e){msg("この環境ではファイルに保存できません。「コピー」を使ってください。");}
  };
  rd.onclick=()=>{
    let o;try{o=JSON.parse(decodeURIComponent(escape(atob($("bkt").value.replace(/\s+/g,"")))));if(!o||typeof o!=="object"||!o.st||typeof o.st!=="object")throw 0;}
    catch(e){disarm();msg("コードを読み込めませんでした。全部コピーできているか確かめてください。");return;}
    if(!rd.dataset.arm){rd.dataset.arm=1;rd.textContent="もう一度押すと読み込みます";
      msg(`このコードの記録（解いた問題 ${solved(o)}問・模試 ${mocks(o)}回）で、この端末の今の記録（${solved(S)}問・${mocks(S)}回）を置き換えます。`);return;}
    S=o;initS();save();disarm();msg("読み込みました。");
  };
  $("rs").onclick=function(){if(this.dataset.arm){S={};initS();save();go("home");}else{this.dataset.arm=1;this.textContent="もう一度押すとすべて消します";}};
}

// ---------- 画面切り替え ----------
const VIEWS=["home","topics","topic","mockhome","mock","memo","quiz","settings"];
const TABOF={home:"home",topics:"topics",topic:"topics",mockhome:"mockhome",mock:"mockhome",memo:"memo",quiz:null,settings:"home"};
function go(v){
  if(v!=="mock")clearInterval(timer);
  if(v==="home")home();if(v==="topics")topics();if(v==="mockhome")mockHome();if(v==="memo")memo();if(v==="settings")settings();
  VIEWS.forEach(x=>$(x).classList.toggle("hide",x!==v));
  document.body.classList.toggle("exam",v==="mock"&&!!S.cur);
  document.querySelectorAll(".tab").forEach(t=>t.classList.toggle("on",t.dataset.v===TABOF[v]));
  window.scrollTo(0,0);
}
document.querySelectorAll(".tab").forEach(t=>t.onclick=()=>go(t.dataset.v));
save();
go("home");
// オフライン対応（ホーム画面アプリ用）
if("serviceWorker" in navigator&&(location.protocol==="https:"||location.hostname==="localhost")){
  window.addEventListener("load",()=>{navigator.serviceWorker.register("sw.js").catch(()=>{});});
}

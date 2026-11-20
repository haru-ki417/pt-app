// 表から作る問題と計算問題（出題のたびに組み合わせ・数値が変わる）
// どの関数も {q:問題文, c:選択肢（先頭が正解）, a:0, e:解説} を返す。選択肢は画面で並べ替える
const ri=(a,b)=>a+Math.floor(Math.random()*(b-a+1));
const pick=a=>a[Math.floor(Math.random()*a.length)];
const sum=a=>a.reduce((s,v)=>s+v,0);
function shuffle(a){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
const uniq=a=>[...new Set(a)];
// 正解と、正解と重ならないまちがいを合わせて最大5択にする
function mk(q,ans,wrongs,e){const c=[ans];for(const w of shuffle(uniq(wrongs)))if(!c.includes(w)&&c.length<5)c.push(w);return {q,c,a:0,e};}
// 数値の選択肢：まちがいの候補から、正解と表示が同じにならないものを選ぶ
function mkN(q,ans,cands,e,unit){
  unit=unit||"";const s=v=>v+unit,c=[s(ans)];
  for(const w of uniq(cands))if(w>0&&!c.includes(s(w))&&c.length<5)c.push(s(w));
  let k=1;while(c.length<5){const w=ans+k*(k%2?1:-1)*Math.max(1,Math.round(ans*0.08));k++;if(w>0&&!c.includes(s(w)))c.push(s(w));}
  return {q,c,a:0,e};
}
const r1=v=>Math.round(v*10)/10;
const tbl=(head,rows)=>`<table class="qt"><tr>${head.map(h=>`<th>${h}</th>`).join("")}</tr>${rows.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join("")}</tr>`).join("")}</table>`;

const GENS=[];
const add=(t,k,fn)=>GENS.push({t,k,fn});

// ======== 筋：支配神経 ========
const NERVES_UE=["副神経","肩甲背神経","長胸神経","胸筋神経","胸背神経","腋窩神経","肩甲上神経","肩甲下神経","筋皮神経","橈骨神経","正中神経","尺骨神経"];
const NERVES_LE=["大腿神経","閉鎖神経","上殿神経","下殿神経","坐骨神経","深腓骨神経","浅腓骨神経","脛骨神経"];
const NERVES_TR=["横隔神経","肋間神経","副神経","胸背神経","長胸神経"];
const nvPool=r=>r==="ue"?NERVES_UE:r==="le"?NERVES_LE:NERVES_TR;
const nvOf=m=>[m.nv].concat(m.nv2||[]);
const muscleNote=m=>`${m.n}：${m.nv}${m.nv2?`（${m.nv2.join("・")}も）`:""}。作用は${m.act.join("・")}。`;
add("a_mus","m_nv",()=>{
  const m=pick(MUSCLES.filter(m=>!m.noNv));
  const wr=nvPool(m.r).filter(n=>!nvOf(m).some(x=>nvRelated(x,n)));
  return mk(`${m.n}を支配する神経はどれか。`,m.nv,wr,muscleNote(m));
});
add("a_mus","nv_m",()=>{
  const m=pick(MUSCLES.filter(m=>!m.noNv&&m.r!=="tr")),nv=m.nv;
  const wr=MUSCLES.filter(x=>x.r===m.r&&!x.noNv&&!nvOf(x).some(n=>nvRelated(n,nv))).map(x=>x.n);
  const pickW=shuffle(wr).slice(0,4).map(n=>MUSCLES.find(x=>x.n===n));
  return mk(`${nv}が支配する筋はどれか。`,m.n,wr,
    `${nv}が支配するのは ${MUSCLES.filter(x=>x.nv===nv).map(x=>x.n).join("・")}。<br>${pickW.slice(0,3).map(x=>`${x.n}は${x.nv}`).join("、")}。`);
});
// ======== 筋：作用 ========
const joint=a=>a.replace(/(屈曲|伸展|外転|内転|外旋|内旋|回内|回外|背屈|底屈|掌屈|橈屈|尺屈|内がえし|外がえし|挙上|下制|上方回旋|下方回旋)$/,"");
const ALL_ACT=uniq(MUSCLES.flatMap(m=>m.act));
function actWrongs(m){
  const bad=new Set(m.act.concat(m.x||[]));
  // 同じ関節の反対の動き → 同じ部位の別の動き の順に候補にする
  const opp=m.act.map(a=>{const mv=a.slice(joint(a).length);return OPP[mv]?joint(a)+OPP[mv]:null;}).filter(a=>a&&!bad.has(a));
  const same=ALL_ACT.filter(a=>!bad.has(a)&&m.act.some(b=>joint(b)===joint(a)));
  const region=uniq(MUSCLES.filter(x=>x.r===m.r).flatMap(x=>x.act)).filter(a=>!bad.has(a));
  return {opp:uniq(opp),same:uniq(same),region};
}
add("a_mus","m_act",()=>{
  const m=pick(MUSCLES.filter(m=>!m.noAct)),ans=pick(m.act),W=actWrongs(m);
  const wr=uniq(shuffle(W.opp).concat(shuffle(W.same),shuffle(W.region)));
  const c=[ans].concat(wr.slice(0,4));
  return {q:`${m.n}の作用はどれか。`,c,a:0,e:muscleNote(m)+(m.x?`<br>（${m.x.join("・")}に働くとする本もある）`:"")};
});
add("a_mus","act_m",()=>{
  const act=pick(ALL_ACT.filter(a=>MUSCLES.some(m=>!m.noAct&&m.act.includes(a)))),yes=MUSCLES.filter(m=>!m.noAct&&m.act.includes(act));
  const m=pick(yes),r=m.r;
  const wr=MUSCLES.filter(x=>x.r===r&&!x.noAct&&!x.act.includes(act)&&!(x.x||[]).includes(act));
  // なるべく同じ関節に働く筋をまちがいに使う
  const near=wr.filter(x=>x.act.some(a=>joint(a)===joint(act))),far=wr.filter(x=>!near.includes(x));
  const W=shuffle(near).concat(shuffle(far)).slice(0,4);
  return {q:`${act}に働く筋はどれか。`,c:[m.n].concat(W.map(x=>x.n)),a:0,
    e:`${act}に働く主な筋：${yes.map(x=>x.n).join("・")}。<br>${W.slice(0,3).map(x=>`${x.n}は${x.act.join("・")}`).join("。")}。`};
});

// ======== 関節可動域 ========
const ROM_VALS=[0,5,10,15,20,25,30,35,40,45,50,55,60,70,80,90,100,110,120,125,130,135,140,145,150,160,170,180];
add("e_rom","rom",()=>{
  const r=pick(ROM.filter(x=>x[2]>0)),v=r[2];
  const near=ROM_VALS.filter(x=>x!==v).sort((a,b)=>Math.abs(a-v)-Math.abs(b-v)).slice(0,7);
  const wr=shuffle(near).slice(0,4).map(x=>x+"°");
  const same=ROM.filter(x=>x[0]===r[0]).map(x=>`${x[1]} ${x[2]}°`).join("、");
  return {q:`${r[0]}の${r[1]}の参考可動域はどれか。`,c:[v+"°"].concat(wr),a:0,e:`${r[0]}：${same}。<br>基本軸：${r[3]}、移動軸：${r[4]}。`};
});
add("e_rom","rom_axis",()=>{
  const r=pick(ROM.filter(x=>x[0]!=="足関節・足部"&&x[4]!=="同左")),ans=r[4];
  const wr=ROM.filter(x=>x[4]!==ans&&x[3]!==ans).map(x=>x[4]);
  return mk(`関節可動域測定で、${r[0]}の${r[1]}の移動軸はどれか。`,ans,wr,`${r[0]}の${r[1]}：基本軸は${r[3]}、移動軸は${r[4]}、参考可動域は${r[2]}°。`);
});

// ======== 反射 ========
add("e_neuro","reflex_seg",()=>{
  const L=REFLEX.filter(r=>/^[CLTS]/.test(r[1])),r=pick(L);
  const wr=uniq(L.map(x=>x[1])).filter(s=>s!==r[1]);
  return mk(`${r[0]}の反射中枢（髄節）はどれか。`,r[1],wr,`${r[0]}：${r[1]}（${r[2]}、${r[3]}）。<br>深部腱反射：上腕二頭筋 C5〜6、腕橈骨筋 C5〜6、上腕三頭筋 C6〜8、膝蓋腱 L2〜4、アキレス腱 S1〜2。`);
});
add("e_neuro","reflex_nv",()=>{
  const L=REFLEX.filter(r=>r[3]==="深部腱反射"&&r[0]!=="下顎反射"),r=pick(L);
  const wr=["筋皮神経","橈骨神経","正中神経","尺骨神経","大腿神経","閉鎖神経","脛骨神経","総腓骨神経","腋窩神経"].filter(n=>!nvRelated(n,r[2]));
  return mk(`${r[0]}の求心路・遠心路となる末梢神経はどれか。`,r[2],wr,`${r[0]}：${r[2]}（${r[1]}）。`);
});

// ======== 脊髄損傷：キーマッスル ========
add("n_sci","key",()=>{
  const k=pick(KEYM);
  if(Math.random()<0.5){
    const wr=KEYM.filter(x=>x!==k).map(x=>x[0]);
    return mk(`ASIA（ISNCSCI）の運動評価で、${k[1]}をキーマッスルとする髄節はどれか。`,k[0],wr,`キーマッスル：${KEYM.map(x=>`${x[0]} ${x[1].replace(/（.*?）/,"")}`).join("、")}。`);
  }
  const wr=KEYM.filter(x=>x!==k).map(x=>x[1]);
  return mk(`ASIA（ISNCSCI）の運動評価で、${k[0]}のキーマッスルはどれか。`,k[1],wr,`キーマッスル：${KEYM.map(x=>`${x[0]} ${x[1].replace(/（.*?）/,"")}`).join("、")}。`);
});

// ======== 脳神経 ========
add("a_cns","cn",()=>{
  const f=pick(CN_FN),ans=CN[f[1]];
  const wr=CN.filter((_,i)=>i!==f[1]);
  const all=CN_FN.filter(x=>x[1]===f[1]).map(x=>x[0]).join("、");
  return mk(`「${f[0]}」に関わる脳神経はどれか。`,ans,wr,`${ans}：${all}。`);
});

// ======== 末梢神経の障害 ========
add("a_pns","pn_sign",()=>{
  const s=pick(PN_SIGN),ans=s[1];
  const wr=uniq(PN_SIGN.map(x=>x[1])).filter(n=>n!==ans&&!nvRelated(n,ans)&&!(ans==="正中神経"&&n==="前骨間神経")&&!(n==="正中神経"&&ans==="前骨間神経")&&!(ans==="橈骨神経"&&n==="後骨間神経")&&!(n==="橈骨神経"&&ans==="後骨間神経"));
  const same=PN_SIGN.filter(x=>x[1]===ans).map(x=>x[0]).join("、");
  return mk(`${s[0]}で障害される神経はどれか。`,ans,wr,`${ans}の障害：${same}。`);
});

// ======== 運動発達 ========
add("c_ped","dev",()=>{
  const i=ri(0,DEV.length-1),d=DEV[i];
  const wr=DEV.filter((_,j)=>j!==i).map(x=>x[1]);
  return mk(`定型発達で「${d[0]}」ようになるおよその時期はどれか。`,d[1],wr,`運動発達の目安：${DEV.map(x=>`${x[0]} ${x[1]}`).join("、")}。個人差がある。`);
});

// ======== 段階づけ（説明 → 段階） ========
function stageGen(t,k,title,rows,note){
  add(t,k,()=>{const i=ri(0,rows.length-1),r=rows[i];
    return mk(`${title}「${r[1]}」に当てはまるのはどれか。`,r[0],rows.filter((_,j)=>j!==i).map(x=>x[0]),note||rows.map(x=>`${x[0]}：${x[1]}`).join("<br>"));});
}
stageGen("e_rom","mmt","徒手筋力検査（Daniels）で、",[
 ["5（Normal）","重力に抗して全可動域を動かせ、最大の抵抗に抗して保持できる"],
 ["4（Good）","重力に抗して全可動域を動かせ、中等度の抵抗に抗して保持できるが、最大の抵抗には負ける"],
 ["3（Fair）","重力に抗して全可動域を動かせるが、抵抗を加えると保持できない"],
 ["2（Poor）","重力を除いた肢位なら全可動域を動かせる"],
 ["1（Trace）","筋の収縮は触知できるが、関節は動かない"],
 ["0（Zero）","筋の収縮がまったく認められない"]]);
stageGen("e_neuro","brs_ue","Brunnstrom stage（上肢）で、最も高い課題として",[
 ["Ⅱ","連合反応や共同運動の要素がわずかに出る"],
 ["Ⅲ","屈筋共同運動・伸筋共同運動を随意的に行えるが、分離した運動はできない"],
 ["Ⅳ","手を腰の後ろに回す・肘を伸ばしたまま肩を90°屈曲する・肘90°屈曲位で前腕を回内外する"],
 ["Ⅴ","肘を伸ばしたまま肩を90°外転する・腕を頭上まで挙げる・肩90°屈曲位で前腕を回内外する"],
 ["Ⅵ","各関節を分離して自由に動かせ、速さもほぼ正常"]],
 "上肢のBrunnstrom stage：Ⅰ弛緩、Ⅱ連合反応・共同運動の要素、Ⅲ共同運動を随意的に、Ⅳ手を腰の後ろへ・肘伸展位で肩90°屈曲・肘90°屈曲位で回内外、Ⅴ肘伸展位で肩90°外転・頭上挙上・肩90°屈曲位で回内外、Ⅵ分離運動が自由。");
stageGen("e_neuro","brs_hand","Brunnstrom stage（手指）で、",[
 ["Ⅱ","指の屈曲がわずかにできる"],
 ["Ⅲ","全指を同時に握れる（集団屈曲）が、自分で離せない"],
 ["Ⅳ","横つまみができ、母指の動きで離せる。指の伸展がわずかにできる"],
 ["Ⅴ","対向つまみ・円筒握り・球握りができ、指を随意的に伸ばせる"],
 ["Ⅵ","すべての握りができ、指を1本ずつ動かせる"]]);
stageGen("e_neuro","brs_le","Brunnstrom stage（下肢）で、最も高い課題として",[
 ["Ⅳ","座位で膝を90°より曲げて足を床の後方へ滑らせる・座位で踵をつけたまま足を背屈する"],
 ["Ⅴ","立位で股関節を伸ばしたまま膝を曲げる・立位で踵を前に出して足を背屈する"],
 ["Ⅵ","立位で骨盤の挙上を超えて股関節を外転する・座位で下腿を内旋・外旋する"],
 ["Ⅲ","座位や立位で股・膝・足の同時屈曲（屈筋共同運動）を随意的に行える"]]);
stageGen("e_neuro","mas","Modified Ashworth Scale で、",[
 ["0","筋緊張の亢進がない"],
 ["1","軽い亢進があり、可動域の終わりに引っかかりとその消失、またはわずかな抵抗がある"],
 ["1+","軽い亢進があり、引っかかりに続いて残りの可動域（半分以下）にわずかな抵抗がある"],
 ["2","ほぼ全可動域で亢進があるが、容易に動かせる"],
 ["3","かなりの亢進があり、他動運動が難しい"],
 ["4","固まっていて、屈曲・伸展ができない"]]);
stageGen("n_deg","hy","Hoehn & Yahr の重症度分類で、",[
 ["Ⅰ度","症状は片側だけで、機能障害はないか軽い"],
 ["Ⅱ度","両側に症状があるが、姿勢反射障害はない"],
 ["Ⅲ度","姿勢反射障害（突進現象など）が出るが、日常生活はおおむね自立"],
 ["Ⅳ度","日常生活の一部に介助が必要。歩行はなんとか自力でできる"],
 ["Ⅴ度","立つことも歩くこともできず、車椅子か寝たきりの生活"]],
 "Hoehn & Yahr：Ⅰ片側、Ⅱ両側（姿勢反射障害なし）、Ⅲ姿勢反射障害あり・自立、Ⅳ一部介助・歩行はなんとか可能、Ⅴ車椅子・寝たきり。生活機能障害度ではⅠ・Ⅱ度＝1度、Ⅲ・Ⅳ度＝2度、Ⅴ度＝3度。");
stageGen("i_card","nyha","NYHA分類で、",[
 ["Ⅰ度","心疾患はあるが、ふつうの身体活動では疲れ・動悸・息切れが出ない"],
 ["Ⅱ度","安静時は無症状だが、ふつうの身体活動（坂・階段）で症状が出る"],
 ["Ⅲ度","安静時は無症状だが、ふつう以下の軽い活動で症状が出る"],
 ["Ⅳ度","安静時にも心不全の症状があり、少しの活動で悪化する"]]);
stageGen("i_resp","hj","Hugh-Jones分類で、",[
 ["Ⅰ度","同年齢の健常者と同じように歩け、坂・階段も同じように昇れる"],
 ["Ⅱ度","平地は同じように歩けるが、坂・階段は健常者並みには昇れない"],
 ["Ⅲ度","平地でも健常者並みには歩けないが、自分のペースなら1.6 km以上歩ける"],
 ["Ⅳ度","休みながらでなければ50 m以上歩けない"],
 ["Ⅴ度","話したり服を着たりするだけで息切れがする"]]);
stageGen("n_sci","ais","ASIA機能障害尺度（AIS）で、",[
 ["A","完全損傷：仙髄 S4〜S5 に運動・感覚の機能がまったくない"],
 ["B","感覚不全：神経学的レベルより下で感覚は残る（S4〜S5を含む）が、運動機能は残らない"],
 ["C","運動不全：レベルより下に運動機能が残るが、キーマッスルの半数以上がMMT 3未満"],
 ["D","運動不全：レベルより下に運動機能が残り、キーマッスルの半数以上がMMT 3以上"],
 ["E","運動・感覚とも正常"]]);
stageGen("l_ped","gmfcs","GMFCS（6〜12歳）で、",[
 ["レベルⅠ","制限なしに歩く。走る・跳ぶもできるが、速さ・バランス・協調性は劣る"],
 ["レベルⅡ","制限を伴って歩く。手すりがあれば階段を昇れ、長い距離や不整地では制限がある"],
 ["レベルⅢ","手に持つ歩行補助具（杖・歩行器）を使って歩く"],
 ["レベルⅣ","自力での移動が制限され、電動の移動手段を使うことがある"],
 ["レベルⅤ","手動の車椅子で人に移送される。頭や体幹の姿勢を保つのが難しい"]]);
stageGen("c_neuro","jcs","Japan Coma Scale で、",[
 ["Ⅰ-1","だいたい意識清明だが、今ひとつはっきりしない"],
 ["Ⅰ-2","見当識障害がある"],
 ["Ⅰ-3","自分の名前・生年月日が言えない"],
 ["Ⅱ-10","ふつうの呼びかけで容易に開眼する"],
 ["Ⅱ-20","大きな声や体をゆさぶることで開眼する"],
 ["Ⅱ-30","痛み刺激を加えながら呼びかけを繰り返すと、かろうじて開眼する"],
 ["Ⅲ-100","痛み刺激に対して払いのける動作をする"],
 ["Ⅲ-200","痛み刺激で少し手足を動かしたり顔をしかめたりする"],
 ["Ⅲ-300","痛み刺激にまったく反応しない"]],
 "JCS：Ⅰ（刺激しなくても覚醒）1・2・3、Ⅱ（刺激で覚醒）10・20・30、Ⅲ（刺激しても覚醒しない）100・200・300。数字が大きいほど重い。");

// ======== GCS の合計 ========
const GCS_E=["開眼しない","痛み刺激で開眼する","呼びかけで開眼する","自発的に開眼している"];
const GCS_V=["発語なし","理解できない声を出す","不適当な言葉を話す","混乱した会話をする","見当識がある"];
const GCS_M=["まったく動かない","痛み刺激で四肢を伸展する（除脳硬直）","痛み刺激で異常屈曲する（除皮質硬直）","痛み刺激から四肢を引っ込める（逃避屈曲）","痛みの部位に手を持ってくる","命令に従う"];
add("c_neuro","gcs",()=>{
  const e=ri(1,4),v=ri(1,5),m=ri(1,6),s=e+v+m;
  return mkN(`意識障害の患者。${GCS_E[e-1]}。${GCS_V[v-1]}。${GCS_M[m-1]}。Glasgow Coma Scale の合計点はどれか。`,s,[s-1,s+1,s-2,s+2,s+3],
    `E${e}＋V${v}＋M${m}＝${s}点（3〜15点、8点以下は重症）。<br>E：4自発・3呼びかけ・2痛み・1なし／V：5見当識・4混乱・3不適当な言葉・2理解できない声・1なし／M：6命令に従う・5疼痛部位へ・4逃避屈曲・3異常屈曲・2伸展・1なし。`,"点");
});

// ======== 計算 ========
add("t_ex","karvonen",()=>{
  const age=ri(4,8)*10+ri(0,9),rest=ri(12,19)*5,k=pick([0.4,0.5,0.6,0.7]),mx=220-age,ans=Math.round((mx-rest)*k+rest);
  return mkN(`${age}歳、安静時心拍数 ${rest} 回/分の人に、Karvonen法（係数 k＝${k}）で運動強度を決める。最大心拍数を「220−年齢」とすると、目標心拍数（回/分）はどれか。`,
    ans,[Math.round(mx*k),Math.round((mx-rest)*k),Math.round(mx*k+rest),Math.round((220-rest)*k+rest),ans+10,ans-10],
    `最大心拍数＝220−${age}＝${mx}。目標＝(${mx}−${rest})×${k}＋${rest}＝${r1((mx-rest)*k)}＋${rest}≒${ans} 回/分。<br>まちがいやすい：安静時を足し忘れる（${Math.round((mx-rest)*k)}）、最大心拍数にkをかけるだけ（${Math.round(mx*k)}）。`," 回/分");
});
add("p_ex","mets_kcal",()=>{
  const w=ri(45,85),mets=pick([2,2.5,3,3.5,4,5,6,8]),min=pick([20,30,40,60,90]),h=min/60,ans=Math.round(1.05*mets*h*w);
  return mkN(`体重 ${w} kg の人が ${mets} METs の運動を ${min} 分行った。消費エネルギー（kcal）に最も近いのはどれか。ただし「kcal ＝ 1.05 × METs × 時間(h) × 体重(kg)」とする。`,
    ans,[Math.round(1.05*mets*min*w/10),Math.round(mets*w),Math.round(1.05*mets*w),Math.round(ans*2),Math.round(ans/2),Math.round(3.5*mets*w*min/1000*5)],
    `1.05 × ${mets} × ${r1(h)} × ${w} ≒ ${ans} kcal。分は時間（h）に直す（${min}分 ＝ ${r1(h)} 時間）。`," kcal");
});
add("p_ex","mets_vo2",()=>{
  const mets=pick([2,3,4,5,6,7,8,10]),vo2=r1(mets*3.5);
  if(Math.random()<0.5)return mkN(`${mets} METs の運動の酸素摂取量（mL/kg/分）はどれか。`,vo2,[r1(mets*2.5),r1(mets*4.5),r1(mets*3),mets*5,r1(mets*1.5)],`1 MET ＝ 3.5 mL/kg/分。${mets} × 3.5 ＝ ${vo2} mL/kg/分。`," mL/kg/分");
  return mkN(`酸素摂取量 ${vo2} mL/kg/分の運動は何 METs か。`,mets,[mets+1,mets-1,mets+2,mets*2,Math.round(vo2/2.5)],`METs ＝ 酸素摂取量 ÷ 3.5 ＝ ${vo2} ÷ 3.5 ＝ ${mets}。`," METs");
});
add("c_int","bmi",()=>{
  const hcm=ri(148,182),h=hcm/100,bmi=ri(160,340)/10,w=r1(bmi*h*h),b=r1(w/h/h);
  const cls=b<18.5?"低体重":b<25?"普通体重":b<30?"肥満（1度）":"肥満（2度）";
  const all=["低体重","普通体重","肥満（1度）","肥満（2度）","肥満（3度）"];
  if(Math.random()<0.5)return mkN(`身長 ${hcm} cm、体重 ${w} kg の人の BMI に最も近いのはどれか。`,b,[r1(w/hcm*100),r1(w/h),r1(b+3),r1(b-3),r1(w/(h*h)*1.1)],`BMI ＝ 体重(kg) ÷ 身長(m)² ＝ ${w} ÷ ${h}² ≒ ${b}。身長は m に直す。`,"");
  return mk(`身長 ${hcm} cm、体重 ${w} kg（BMI ${b}）。日本肥満学会の判定はどれか。`,cls,all.filter(x=>x!==cls),`BMI ${b}。18.5未満 低体重、18.5〜25未満 普通体重、25〜30未満 肥満1度、30〜35未満 肥満2度、35〜40未満 肥満3度、40以上 肥満4度。`);
});
add("p_circ","map",()=>{
  const d=ri(12,19)*5,s=d+ri(6,14)*5,m=Math.round(d+(s-d)/3);
  return mkN(`血圧 ${s}/${d} mmHg の平均血圧に最も近いのはどれか。`,m,[Math.round((s+d)/2),s-d,Math.round(s-(s-d)/3),d+Math.round((s-d)/2)+5],`平均血圧 ＝ 拡張期 ＋ 脈圧/3 ＝ ${d} ＋ (${s}−${d})/3 ≒ ${m} mmHg。単純な平均（${Math.round((s+d)/2)}）ではない。脈圧は ${s-d} mmHg。`," mmHg");
});
add("p_circ","co",()=>{
  const sv=ri(12,18)*5,hr=ri(12,20)*5,co=r1(sv*hr/1000);
  return mkN(`1回拍出量 ${sv} mL、心拍数 ${hr} 回/分のときの心拍出量（L/分）はどれか。`,co,[r1(sv*hr/100),r1((sv+hr)/10),r1(co*0.6),r1(co*1.5),r1(sv/hr*10)],`心拍出量 ＝ 1回拍出量 × 心拍数 ＝ ${sv} × ${hr} ＝ ${sv*hr} mL/分 ＝ ${co} L/分。`," L/分");
});
add("p_resp","alv",()=>{
  const tv=pick([350,400,450,500,550,600]),ds=150,rr=ri(10,24),va=r1((tv-ds)*rr/1000),ve=r1(tv*rr/1000);
  return mkN(`1回換気量 ${tv} mL、呼吸数 ${rr} 回/分、死腔量 ${ds} mL のとき、肺胞換気量（L/分）はどれか。`,va,[ve,r1((tv+ds)*rr/1000),r1(tv*rr/1000-ds/1000),r1((tv-ds)*rr/100)],`肺胞換気量 ＝ (1回換気量 − 死腔量) × 呼吸数 ＝ (${tv}−${ds}) × ${rr} ＝ ${(tv-ds)*rr} mL/分 ＝ ${va} L/分。分時換気量（${ve} L/分）とのちがいに注意。`," L/分");
});
add("p_resp","vent",()=>{
  const vc=ri(55,110),fev=ri(45,90);
  const cls=vc<80&&fev<70?"混合性換気障害":vc<80?"拘束性換気障害":fev<70?"閉塞性換気障害":"正常";
  const ex={"拘束性換気障害":"肺線維症（間質性肺炎）・胸郭の変形・神経筋疾患など","閉塞性換気障害":"COPD・気管支喘息など","混合性換気障害":"進行したCOPDに肺の線維化が加わったときなど","正常":"—"};
  return mk(`%肺活量 ${vc}%、1秒率 ${fev}% のスパイロメトリー結果の判定はどれか。`,cls,["正常","拘束性換気障害","閉塞性換気障害","混合性換気障害"],
    `%肺活量 80%未満＝拘束性、1秒率 70%未満＝閉塞性、両方＝混合性。この結果は「${cls}」。例：${ex[cls]}。`);
});
add("k_mech","moment",()=>{
  const W=pick([2,3,4,5,6,8,10]),d=pick([25,30,35,40]),r=pick([3,4,5]),F=W*d/r;
  const Fs=Number.isInteger(F)?F:r1(F);
  return mkN(`肘関節90°屈曲位で、手に ${W} kg の重りを持って保持している。肘関節の中心から重りまでの距離は ${d} cm、上腕二頭筋の付着部までの距離は ${r} cm。前腕と手の重さを無視すると、上腕二頭筋が出す力（kgf）はどれか。`,
    Fs,[r1(W*r/d),W*d,W+d/r,r1(F*1.5),r1(F/2)],
    `モーメントのつり合い：筋力 × ${r} ＝ ${W} × ${d}。筋力 ＝ ${W*d} ÷ ${r} ≒ ${Fs} kgf。力点が支点と荷重点の間にある第3のてこで、力では不利・速さと動く範囲で有利。`," kgf");
});

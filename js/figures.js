// 図を描く関数（すべて SVG の文字列を返す）
// 図は白い紙の上に描く前提（.fig の背景は白）。色はクラスで指定し、style.css で決める
const FIG={};
let FIG_ID=0;
const fx=v=>Math.round(v*10)/10;
const svgOpen=(w,h,label)=>`<svg viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${label||"図"}">`;
const txt=(x,y,s,o)=>`<text x="${fx(x)}" y="${fx(y)}" class="ft${o&&o.cls?" "+o.cls:""}"${o&&o.anchor?` text-anchor="${o.anchor}"`:""}${o&&o.size?` font-size="${o.size}"`:""}>${s}</text>`;
const line=(x1,y1,x2,y2,cls)=>`<line x1="${fx(x1)}" y1="${fx(y1)}" x2="${fx(x2)}" y2="${fx(y2)}" class="${cls||"fl"}"/>`;
const poly=(pts,cls)=>`<polyline points="${pts.map(p=>fx(p[0])+","+fx(p[1])).join(" ")}" class="${cls||"fc"}"/>`;
// 乱数（種を指定すると同じ図を再現できる）
function rng(seed){let a=(seed||Math.floor(Math.random()*1e9))>>>0;return ()=>{a=(a+0x6d2b79f5)>>>0;let t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return ((t^(t>>>14))>>>0)/4294967296;};}
const gauss=(t,c,w,a)=>a*Math.exp(-((t-c)*(t-c))/(2*w*w));
const smooth=(a,b,t)=>t<=a?0:t>=b?1:((t-a)/(b-a))*((t-a)/(b-a))*(3-2*(t-a)/(b-a));
function arrowHead(x,y,dir,cls){const s=9,d={up:[[0,0],[-s/1.6,s],[s/1.6,s]],down:[[0,0],[-s/1.6,-s],[s/1.6,-s]],left:[[0,0],[s,-s/1.6],[s,s/1.6]],right:[[0,0],[-s,-s/1.6],[-s,s/1.6]]}[dir];
  return `<polygon points="${d.map(p=>fx(x+p[0])+","+fx(y+p[1])).join(" ")}" class="${cls||"fa"}"/>`;}

// ===================== 心電図 =====================
// 記録速度 25 mm/秒・感度 10 mm/mV。1 mm＝4単位、1秒＝100単位、1 mV＝40単位。6秒分を描く
// 波形は「拍」ごとの関数の和。t は秒、返り値は mV
const ECG_T=6,ECG_W=600,ECG_H=150,ECG_Y0=88;
function beatNarrow(t,o){// P波・QRS（幅 約0.08秒）・T波。o.st：ST部分のずれ(mV)、o.p：P波の有無
  let v=0;
  if(o.p!==false)v+=gauss(t,0.08,0.025,0.15);
  v+=gauss(t,0.195,0.007,-0.08)+gauss(t,0.215,0.009,1.25)+gauss(t,0.238,0.008,-0.28);
  const st=o.st||0;
  if(st<0){v+=st*smooth(0.25,0.27,t)*(1-smooth(0.37,0.43,t));v+=gauss(t,0.47,0.045,0.18);}
  else if(st>0){v+=st*smooth(0.25,0.27,t)*(1-smooth(0.42,0.52,t));v+=gauss(t,0.42,0.06,0.25);}
  else v+=gauss(t,0.45,0.05,0.3);
  return v;
}
function beatWide(t,o){// 幅の広いQRS（心室由来：約0.14秒以上）と逆向きのT波
  const s=o&&o.sign||1;
  return s*(gauss(t,0.05,0.025,1.3)+gauss(t,0.12,0.03,-0.45))+gauss(t,0.3,0.06,-0.4*s);
}
function ecgSvg(fn,label,sec){
  const W=Math.round((sec||ECG_T)*100);
  const id="g"+(++FIG_ID)+Math.random().toString(36).slice(2,6);
  let s=svgOpen(W,ECG_H,label)+`<defs><pattern id="${id}s" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M4 0V4H0" class="eg1"/></pattern><pattern id="${id}" width="20" height="20" patternUnits="userSpaceOnUse"><rect width="20" height="20" fill="url(#${id}s)"/><path d="M20 0V20H0" class="eg2"/></pattern></defs>`;
  s+=`<rect width="${W}" height="${ECG_H}" fill="url(#${id})"/>`;
  const pts=[];for(let i=0;i<=W;i++){const t=i/100;pts.push([i,ECG_Y0-40*fn(t)]);}
  s+=poly(pts,"tr")+"</svg>";
  return s;
}
// 拍の開始時刻の列から波形の関数をつくる
const sumBeats=(list)=>t=>{let v=0;for(const b of list){const d=t-b.t0;if(d>-0.05&&d<0.9)v+=b.f(d,b.o||{});}return v;};
function ecgRhythm(type,seed){
  const r=rng(seed),beats=[],J=()=> (r()-0.5)*0.03;
  const regular=(rr,o,f)=>{for(let t0=0.1+r()*0.3;t0<ECG_T;t0+=rr+J())beats.push({t0,f:f||beatNarrow,o:o||{}});};
  let base=t=>0;
  switch(type){
    case "nsr":regular(0.75+r()*0.2);break;                    // 正常洞調律 63〜80/分
    case "tachy":regular(0.4+r()*0.06);break;                  // 洞性頻脈 130〜150/分
    case "brady":regular(1.25+r()*0.25);break;                 // 洞性徐脈 40〜48/分
    case "af":{for(let t0=0.1;t0<ECG_T;t0+=0.4+r()*0.6)beats.push({t0,f:beatNarrow,o:{p:false}});
      const ph=[r()*6,r()*6,r()*6];base=t=>0.05*Math.sin(2*Math.PI*6.3*t+ph[0])+0.04*Math.sin(2*Math.PI*8.1*t+ph[1])+0.03*Math.sin(2*Math.PI*10.7*t+ph[2]);break;}
    case "aflutter":{const off=r()*0.2;base=t=>{const x=((t+off)/0.2)%1;return -0.22*(x<0.8?x/0.8:1-(x-0.8)/0.2)+0.1;};
      for(let t0=0.25+off;t0<ECG_T;t0+=0.8)beats.push({t0:t0-0.2,f:beatNarrow,o:{p:false}});break;}// 4：1伝導
    case "pvc":{const rr=0.85,k=2+Math.floor(r()*3);let t0=0.1;for(let i=0;t0<ECG_T;i++){
        if(i===k){beats.push({t0:t0-rr+0.55,f:beatWide,o:{sign:1}});t0+=rr;continue;}
        beats.push({t0,f:beatNarrow,o:{}});t0+=rr;}break;}
    case "vt":for(let t0=0.05+r()*0.1;t0<ECG_T;t0+=0.34+J()*0.3)beats.push({t0,f:beatWide,o:{sign:1}});break;
    case "vf":{const ph=[...Array(5)].map(()=>r()*6);base=t=>(0.35+0.2*Math.sin(2*Math.PI*0.4*t+ph[4]))*(0.6*Math.sin(2*Math.PI*4.6*t+ph[0])+0.3*Math.sin(2*Math.PI*6.9*t+ph[1])+0.2*Math.sin(2*Math.PI*3.1*t+ph[2])+0.15*Math.sin(2*Math.PI*8.8*t+ph[3]));break;}
    case "stdep":regular(0.7+r()*0.1,{st:-0.2});break;          // 水平型ST低下 2 mm
    case "stelev":regular(0.8+r()*0.1,{st:0.35});break;         // ST上昇 3.5 mm
    case "cavb":{const pp=0.8,off=r()*0.3;base=t=>{let v=0;for(let p0=off;p0<ECG_T+0.2;p0+=pp)v+=gauss(t-p0,0.08,0.025,0.2);return v;};
      for(let t0=0.4+r()*0.3;t0<ECG_T;t0+=1.55)beats.push({t0,f:(d)=>gauss(d,0.06,0.02,1.1)+gauss(d,0.11,0.02,-0.3)+gauss(d,0.36,0.06,0.3),o:{}});break;}
  }
  const b=sumBeats(beats);
  return t=>base(t)+b(t);
}
FIG.ecg=(type,seed)=>ecgSvg(ecgRhythm(type,seed),"心電図");
// 心拍数を読む問題用：RR間隔がちょうど n 個の大きなマス目（0.2秒×n）になる洞調律
FIG.ecgRR=(n)=>{const rr=0.2*n,beats=[];for(let k=0;;k++){const R=0.4+k*rr;if(R>4.3)break;beats.push({t0:R-0.215,f:beatNarrow,o:{}});}return ecgSvg(sumBeats(beats),"心電図",4);};
FIG.ECG_NAMES={nsr:"正常洞調律",tachy:"洞性頻脈",brady:"洞性徐脈",af:"心房細動",aflutter:"心房粗動",pvc:"心室性期外収縮",vt:"心室頻拍",vf:"心室細動",stdep:"ST低下",stelev:"ST上昇",cavb:"完全房室ブロック（3度）"};

// ===================== グラフの枠 =====================
// 左下を原点とする座標 (u,v)（0〜1）を画面の座標に変える
function axes(o){
  const W=o.w||600,H=o.h||340,L=o.l||70,R=o.r||24,T=o.t||26,B=o.b||62;
  const X=u=>L+u*(W-L-R),Y=v=>H-B-v*(H-B-T);
  let s=svgOpen(W,H,o.label)+`<rect width="${W}" height="${H}" class="bg"/>`;
  s+=line(X(0),Y(0),X(1.02),Y(0),"fax")+line(X(0),Y(0),X(0),Y(1.04),"fax");
  s+=arrowHead(X(1.03),Y(0),"right","fa")+arrowHead(X(0),Y(1.05),"up","fa");
  if(o.xl)s+=txt(X(0.5),H-6,o.xl,{anchor:"middle",size:18});
  if(o.yl)s+=txt(X(0)+12,T+14,o.yl,{size:18});
  (o.xt||[]).forEach(([u,lab])=>{s+=line(X(u),Y(0),X(u),Y(0)+6,"fax")+txt(X(u),Y(0)+26,lab,{anchor:"middle",size:18});});
  (o.yt||[]).forEach(([v,lab])=>{s+=line(X(0)-6,Y(v),X(0),Y(v),"fax")+txt(X(0)-10,Y(v)+6,lab,{anchor:"end",size:18});});
  return {s,X,Y,W,H};
}
const curve=(A,f,a,b,n,cls)=>{const p=[];for(let i=0;i<=n;i++){const u=a+(b-a)*i/n;p.push([A.X(u),A.Y(f(u))]);}return poly(p,cls||"fc");};
const dot=(x,y,lab,dx,dy)=>`<circle cx="${fx(x)}" cy="${fx(y)}" r="6" class="fd"/>`+txt(x+(dx||10),y+(dy||-10),lab,{cls:"fb"});

// ===================== 肺気量分画（スパイログラム） =====================
// 全肺気量 6000 mL：残気量 1200・予備呼気量 1200・1回換気量 500・予備吸気量 3100 mL
FIG.SPIRO=[
 ["予備吸気量",2900,6000],["1回換気量",2400,2900],["予備呼気量",1200,2400],["残気量",0,1200],
 ["肺活量",1200,6000],["機能的残気量",0,2400],["最大吸気量",2400,6000],["全肺気量",0,6000]];
FIG.spirogram=(order)=>{// order：各分画に付ける記号（FIG.SPIRO と同じ順）
  const W=600,H=340,top=20,bot=315,Y=v=>bot-(bot-top)*v/6000;
  let s=svgOpen(W,H,"肺気量分画")+`<rect width="${W}" height="${H}" class="bg"/>`;
  // 呼吸の曲線：安静呼吸3回 → 最大吸気 → 最大呼気 → 安静呼吸
  const seg=[];const add=(x,v)=>seg.push([x,Y(v)]);
  let x=104;const tidal=n=>{for(let i=0;i<n;i++){for(let k=0;k<=20;k++){add(x+k*1.5,2400+500*(1-Math.cos(Math.PI*2*k/20))/2);}x+=30;}};
  tidal(3);
  for(let k=0;k<=30;k++)add(x+k*1.6,2400+3600*(1-Math.cos(Math.PI*k/30))/2);x+=48;
  for(let k=0;k<=40;k++)add(x+k*1.6,6000-4800*(1-Math.cos(Math.PI*k/40))/2);x+=64;
  for(let k=0;k<=20;k++)add(x+k*1.6,1200+1200*(1-Math.cos(Math.PI*k/20))/2);x+=32;
  tidal(2);
  // 基準の水平線（最大吸気位・安静吸気位・安静呼気位・最大呼気位）と、その名前（左の余白）
  [[6000,"最大吸気位"],[2900,"安静吸気位"],[2400,"安静呼気位"],[1200,"最大呼気位"],[0,""]].forEach(([v,lab],i)=>{s+=line(100,Y(v),x+8,Y(v),"fg");if(lab)s+=txt(96,Y(v)+(i===1?-2:i===2?14:5),lab,{size:13,anchor:"end",cls:"fs"});});
  s+=poly(seg,"fc");
  // 分画の矢印（右側に列をつくって並べる）
  const cols=[[0,1,2,3],[4],[5,6],[7]];let cx=x+30;
  cols.forEach(col=>{col.forEach(i=>{const [,a,b]=FIG.SPIRO[i],y1=Y(b),y2=Y(a);
      s+=line(cx,y1+3,cx,y2-3,"fb2")+arrowHead(cx,y1,"up","fa2")+arrowHead(cx,y2,"down","fa2")+line(cx-7,y1,cx+7,y1,"fb2")+line(cx-7,y2,cx+7,y2,"fb2");
      s+=txt(cx+8,(y1+y2)/2+8,order[i],{cls:"fb",size:21});});cx+=44;});
  return s+"</svg>";
};

// ===================== フローボリューム曲線 =====================
FIG.flowVolume=(type)=>{
  const A=axes({label:"フローボリューム曲線",xl:"肺気量 →（呼出量）",yl:"流量",h:320,xt:[[0,"0"],[0.5,"3 L"],[1,"6 L"]],yt:[]});
  // 正常の予測曲線（破線）：最大呼気流量 8 L/秒、努力肺活量 4.8 L
  const sh=(peak,fvc,pow,peakAt)=>u=>{const vL=u*6;if(vL>fvc)return 0;const rise=peakAt;if(vL<rise)return peak/10*Math.sin(Math.PI/2*vL/rise);return peak/10*Math.pow(1-(vL-rise)/(fvc-rise),pow);};
  const norm=sh(8,4.8,1.0,0.35);
  let s=A.s+curve(A,norm,0,0.8,120,"fcd");
  const pat={normal:sh(7.8,4.7,1.0,0.35),obst:sh(4.2,4.3,2.4,0.3),restr:sh(6.3,2.4,0.9,0.3)}[type];
  s+=curve(A,pat,0,type==="restr"?0.4:type==="obst"?0.72:0.79,140,"fc");
  s+=line(400,40,440,40,"fcd")+txt(448,46,"予測値",{size:17})+line(400,68,440,68,"fc")+txt(448,74,"患者",{size:17});
  return s+"</svg>";
};

// ===================== 酸素解離曲線 =====================
FIG.o2curve=(shift)=>{
  const A=axes({label:"酸素解離曲線",xl:"PaO₂（Torr）",yl:"SaO₂(%)",xt:[[0,"0"],[0.25,"25"],[0.5,"50"],[0.75,"75"],[1,"100"]],yt:[[0.5,"50"],[1,"100"]]});
  const hill=p50=>u=>{const P=u*100;return Math.pow(P,2.7)/(Math.pow(P,2.7)+Math.pow(p50,2.7));};
  let s=A.s+curve(A,hill(27),0,1,120,"fcd")+curve(A,hill(shift==="right"?36:19),0,1,120,"fc");
  s+=line(390,210,430,210,"fcd")+txt(438,216,"正常",{size:17})+line(390,238,430,238,"fc")+txt(438,244,"変化後",{size:17});
  return s+"</svg>";
};

// ===================== てこ =====================
FIG.lever=(cls)=>{
  const W=600,H=230,y=120;let s=svgOpen(W,H,"てこ")+`<rect width="${W}" height="${H}" class="bg"/>`;
  s+=`<rect x="70" y="${y-7}" width="460" height="14" rx="4" class="fbar"/>`;
  const pos={1:{F:100,P:300,W:500},2:{P:100,W:300,F:500},3:{P:100,F:300,W:500}}[cls];
  s+=`<polygon points="${pos.P},${y+8} ${pos.P-24},${y+52} ${pos.P+24},${y+52}" class="ffu"/>`+txt(pos.P,y+80,"支点",{anchor:"middle",size:19});
  s+=line(pos.F,y-12,pos.F,y-75,"far")+arrowHead(pos.F,y-82,"up","fa3")+txt(pos.F,y-92,"力点（筋の力）",{anchor:"middle",size:19});
  s+=`<rect x="${pos.W-22}" y="${y+10}" width="44" height="34" class="fwt"/>`+line(pos.W,y+44,pos.W,y+78,"far")+arrowHead(pos.W,y+85,"down","fa3")+txt(pos.W,y+108,"荷重点（重さ）",{anchor:"middle",size:19});
  return s+"</svg>";
};

// ===================== 歩行中の関節角度（矢状面） =====================
// 歩行周期 0〜100%（0＝初期接地）。屈曲（足関節は背屈）をプラスとする
const lerpPts=pts=>u=>{u=Math.max(0,Math.min(100,u));let i=1;while(i<pts.length-1&&u>pts[i][0])i++;
  const p0=pts[Math.max(0,i-2)],p1=pts[i-1],p2=pts[i],p3=pts[Math.min(pts.length-1,i+1)],k=(u-p1[0])/(p2[0]-p1[0]);
  const m1=(p2[1]-p0[1])/((p2[0]-p0[0])||1)*(p2[0]-p1[0]),m2=(p3[1]-p1[1])/((p3[0]-p1[0])||1)*(p2[0]-p1[0]);
  const k2=k*k,k3=k2*k;return (2*k3-3*k2+1)*p1[1]+(k3-2*k2+k)*m1+(-2*k3+3*k2)*p2[1]+(k3-k2)*m2;};
FIG.GAIT={
 hip:lerpPts([[0,30],[25,12],[50,-10],[62,4],[85,34],[100,30]]),
 knee:lerpPts([[0,4],[15,18],[38,4],[50,8],[62,40],[73,60],[88,22],[100,4]]),
 ankle:lerpPts([[0,0],[8,-6],[30,5],[48,10],[62,-18],[75,-2],[87,1],[100,0]])
};
FIG.gait=(joint)=>{
  const f=FIG.GAIT[joint];
  // 縦軸は −30°〜70°。v＝(角度＋30)/100 で 0〜1 に収める
  const A=axes({label:"歩行中の関節角度",xl:"歩行周期（%）",yl:"角度(°)",xt:[[0,"0"],[0.6,"60"],[1,"100"]],yt:[[0.1,"−20"],[0.3,"0"],[0.5,"20"],[0.7,"40"],[0.9,"60"]]});
  const map=deg=>(deg+30)/100;
  let s=A.s+line(A.X(0),A.Y(map(0)),A.X(1),A.Y(map(0)),"fg");
  s+=line(A.X(0.6),A.Y(0),A.X(0.6),A.Y(0.92),"fg")+txt(A.X(0.3),A.Y(0.03),"立脚期",{anchor:"middle",size:16,cls:"fs"})+txt(A.X(0.8),A.Y(0.03),"遊脚期",{anchor:"middle",size:16,cls:"fs"});
  const pts=[];for(let i=0;i<=200;i++){const u=i/2;pts.push([A.X(u/100),A.Y(map(f(u)))]);}
  s+=poly(pts,"fc");
  s+=txt(A.X(1),A.Y(0.99),"上が屈曲（足関節は背屈）",{anchor:"end",size:15,cls:"fs"});
  return s+"</svg>";
};

// ===================== 脊髄の横断面 =====================
// 上が前（腹側）、下が後（背側）。図の左が患者の右
FIG.cord=(lesion)=>{
  const W=600,H=330,cx=300,cy=160,rx=150,ry=120;
  let s=svgOpen(W,H,"脊髄の横断面")+`<rect width="${W}" height="${H}" class="bg"/>`;
  const clip="c"+(++FIG_ID)+Math.random().toString(36).slice(2,6);
  s+=`<defs><clipPath id="${clip}"><ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/></clipPath></defs>`;
  s+=`<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" class="fwm"/>`;
  // 損傷部（色をつける）
  const L={
    half:`<rect x="${cx-rx}" y="${cy-ry}" width="${rx}" height="${2*ry}" class="fles"/>`,           // 図の左＝右半側
    ant:`<rect x="${cx-rx}" y="${cy-ry}" width="${2*rx}" height="${ry*1.35}" class="fles"/>`,        // 前方2/3
    central:`<ellipse cx="${cx}" cy="${cy}" rx="${rx*0.42}" ry="${ry*0.45}" class="fles"/>`,
    post:`<path d="M${cx} ${cy+8} L${cx-48} ${cy+ry} L${cx+48} ${cy+ry} Z" class="fles"/>`}[lesion];
  s+=`<g clip-path="url(#${clip})">${L}</g>`;
  // 灰白質（H字）
  s+=`<path d="M${cx-18} ${cy-10} C${cx-60} ${cy-30} ${cx-95} ${cy-75} ${cx-70} ${cy-92} C${cx-45} ${cy-100} ${cx-30} ${cy-50} ${cx-14} ${cy-24} L${cx+14} ${cy-24} C${cx+30} ${cy-50} ${cx+45} ${cy-100} ${cx+70} ${cy-92} C${cx+95} ${cy-75} ${cx+60} ${cy-30} ${cx+18} ${cy-10} C${cx+50} ${cy+15} ${cx+70} ${cy+85} ${cx+40} ${cy+100} C${cx+22} ${cy+108} ${cx+16} ${cy+40} ${cx+10} ${cy+14} L${cx-10} ${cy+14} C${cx-16} ${cy+40} ${cx-22} ${cy+108} ${cx-40} ${cy+100} C${cx-70} ${cy+85} ${cx-50} ${cy+15} ${cx-18} ${cy-10} Z" class="fgm"/>`;
  s+=`<circle cx="${cx}" cy="${cy}" r="5" class="fcc"/>`;
  s+=txt(cx,24,"前（腹側）",{anchor:"middle",size:19})+txt(cx,H-6,"後（背側）",{anchor:"middle",size:19})+txt(40,cy+6,"右",{anchor:"middle",size:22})+txt(W-40,cy+6,"左",{anchor:"middle",size:22});
  return s+"</svg>";
};

// ===================== 視覚路 =====================
// 上から見た図。上が前（眼）、図の左が患者の左
FIG.visual=(site)=>{
  const W=600,H=360;let s=svgOpen(W,H,"視覚路")+`<rect width="${W}" height="${H}" class="bg"/>`;
  s+=`<circle cx="200" cy="58" r="36" class="feye"/><circle cx="400" cy="58" r="36" class="feye"/>`;
  s+=txt(150,64,"左眼",{anchor:"end",size:19})+txt(450,64,"右眼",{size:19});
  // 青＝左の視索へ行く線維、橙＝右の視索へ行く線維。鼻側網膜の線維だけが視交叉で交叉する
  s+=poly([[192,94],[276,150],[272,170],[190,252],[205,332]],"fnv");   // 左眼の耳側網膜 → 左
  s+=poly([[208,94],[284,150],[318,172],[410,252],[395,332]],"fnv2");  // 左眼の鼻側網膜 → 交叉して右
  s+=poly([[408,94],[324,150],[328,170],[410,252],[395,332]],"fnv2");  // 右眼の耳側網膜 → 右
  s+=poly([[392,94],[316,150],[282,172],[190,252],[205,332]],"fnv");   // 右眼の鼻側網膜 → 交叉して左
  s+=`<circle cx="190" cy="252" r="7" class="fd2"/><circle cx="410" cy="252" r="7" class="fd2"/>`;
  s+=txt(300,128,"視交叉",{anchor:"middle",size:15,cls:"fs"})+txt(178,256,"外側膝状体",{anchor:"end",size:15,cls:"fs"})+txt(422,256,"外側膝状体",{size:15,cls:"fs"})+txt(300,350,"後頭葉の視覚野へ",{anchor:"middle",size:15,cls:"fs"});
  s+=txt(130,200,"左の視索",{anchor:"end",size:14,cls:"fs"})+txt(470,200,"右の視索",{size:14,cls:"fs"})+txt(122,100,"左の視神経",{anchor:"end",size:14,cls:"fs"})+txt(478,100,"右の視神経",{size:14,cls:"fs"});
  // 損傷部位（赤い帯）
  const P={rnerve:[364,122,-35,56],chiasm:[300,161,0,26],rtract:[368,212,45,46],ltract:[232,212,-45,46]}[site];
  s+=`<rect x="${P[0]-P[3]/2}" y="${P[1]-6}" width="${P[3]}" height="12" rx="3" class="fcut" transform="rotate(${P[2]} ${P[0]} ${P[1]})"/>`;
  return s+"</svg>";
};

// ===================== 大脳（左半球の外側面） =====================
FIG.brain=(area)=>{
  const W=600,H=330;let s=svgOpen(W,H,"左大脳半球の外側面")+`<rect width="${W}" height="${H}" class="bg"/>`;
  // 輪郭（図の左が前＝前頭葉、右が後＝後頭葉）
  const BP="M95 185 C80 110 150 45 255 38 C350 30 450 45 500 100 C540 140 545 200 515 235 C495 258 470 262 450 255 C430 285 380 300 330 292 C290 305 240 300 210 280 C170 285 125 260 110 230 C100 215 96 200 95 185 Z";
  const cid="b"+(++FIG_ID)+Math.random().toString(36).slice(2,6);
  s+=`<defs><clipPath id="${cid}"><path d="${BP}"/></clipPath></defs><path d="${BP}" class="fbr"/>`;
  // 中心溝・外側溝（シルビウス裂）
  s+=`<path d="M318 40 C305 85 300 120 285 150 C280 165 272 178 268 190" class="fsul"/>`;
  s+=`<path d="M180 200 C230 190 290 195 340 205 C370 210 390 205 410 195" class="fsul"/>`;
  s+=txt(150,120,"前頭葉",{anchor:"middle",size:17,cls:"fs"})+txt(400,105,"頭頂葉",{anchor:"middle",size:17,cls:"fs"})+txt(290,262,"側頭葉",{anchor:"middle",size:17,cls:"fs"})+txt(466,232,"後頭葉",{anchor:"end",size:16,cls:"fs"});
  s+=txt(40,320,"← 前",{size:17})+txt(560,320,"後 →",{anchor:"end",size:17})+txt(300,22,"左大脳半球を外側から見た図",{anchor:"middle",size:15,cls:"fs"});
  const A={
    broca:`<ellipse cx="180" cy="178" rx="34" ry="22" class="fles2"/>`,
    wernicke:`<ellipse cx="370" cy="222" rx="40" ry="22" class="fles2"/>`,
    precentral:`<path d="M282 42 C272 90 266 125 252 155 C246 168 240 180 236 192 L258 196 C264 180 270 168 276 154 C290 122 297 88 306 40 Z" class="fles2"/>`,
    postcentral:`<path d="M328 42 C318 90 312 125 298 156 C292 170 286 182 282 194 L304 200 C310 184 316 172 322 158 C336 126 343 90 352 44 Z" class="fles2"/>`,
    occipital:`<ellipse cx="505" cy="175" rx="32" ry="48" class="fles2"/>`};
  s+=`<g clip-path="url(#${cid})">${A[area]}</g>`;
  return s+"</svg>";
};

// ===================== 乳酸と運動強度 =====================
FIG.lactate=(labels)=>{// labels：5点の記号（運動強度の低い順）
  const A=axes({label:"血中乳酸濃度",xl:"運動強度 →",yl:"乳酸",xt:[],yt:[]});
  const f=u=>0.12+0.02*u+(u>0.5?2.6*Math.pow(u-0.5,2):0);
  let s=A.s+curve(A,f,0,0.95,120,"fc");
  [0.2,0.35,0.5,0.68,0.85].forEach((u,i)=>{s+=dot(A.X(u),A.Y(f(u)),labels[i],-8,-14);});
  return s+"</svg>";
};

// ===================== 筋の長さ−張力曲線 =====================
FIG.lengthTension=(labels)=>{// labels：[自動的（能動）張力, 受動張力, 全張力] の記号
  const A=axes({label:"筋の長さと張力",xl:"筋の長さ →",yl:"張力",xt:[[0.45,"静止長"]],yt:[]});
  const act=u=>0.62*Math.exp(-Math.pow((u-0.45)/0.2,2)),pas=u=>u<0.42?0:0.95*Math.pow((u-0.42)/0.55,2.2),tot=u=>act(u)+pas(u);
  let s=A.s+curve(A,act,0.05,0.95,100,"fc")+curve(A,pas,0.3,0.95,100,"fc")+curve(A,tot,0.05,0.95,100,"fcd");
  s+=txt(A.X(0.3),A.Y(act(0.3))-12,labels[0],{cls:"fb",size:22})+txt(A.X(0.82),A.Y(pas(0.82))+28,labels[1],{cls:"fb",size:22})+txt(A.X(0.72),A.Y(tot(0.72))-14,labels[2],{cls:"fb",size:22});
  return s+"</svg>";
};

// ===================== 筋の力−速度曲線 =====================
FIG.forceVelocity=(labels)=>{// labels：[遠心性, 等尺性, 求心性] の記号
  const W=600,H=320,X=v=>300+v*240,Y=f=>285-f*220;
  let s=svgOpen(W,H,"筋の力と速度")+`<rect width="${W}" height="${H}" class="bg"/>`;
  s+=line(50,285,560,285,"fax")+line(300,285,300,30,"fax")+arrowHead(565,285,"right","fa")+arrowHead(300,24,"up","fa");
  s+=txt(560,312,"短縮する速度 →",{anchor:"end",size:17})+txt(60,312,"← 伸ばされる速度",{size:17})+txt(310,40,"力",{size:18});
  const pts=[];for(let i=0;i<=120;i++){const v=-0.9+1.8*i/120;const f=v>=0?(1-v)/(1+3*v):1+0.5*(1-Math.exp(4*v));pts.push([X(v),Y(Math.max(0,f)*0.75)]);}
  s+=poly(pts,"fc");
  s+=dot(X(-0.6),Y((1+0.5*(1-Math.exp(-2.4)))*0.75),labels[0],-4,-16)+dot(X(0),Y(0.75),labels[1],10,-12)+dot(X(0.4),Y((0.6/2.2)*0.75),labels[2],10,-12);
  return s+"</svg>";
};

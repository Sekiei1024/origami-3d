// 検査： node test/check.js
// つなぎ目のずれ / 辺の伸び / 手順の間のとび / 紙のすり抜け を、すべての動きで調べる
const THREE = require('../src/vendor/three.min.js');
const { buildOrigami } = require('../src/sim.js');
const o = buildOrigami(THREE), V3 = THREE.Vector3;
const key = p => p.map(x => Math.round(x*1e5)).join();
function cross(P,Q,tol){ // edge of P piercing Q (fan) clearly
  for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length];
    for(let k=1;k<Q.length-1;k++){const A=Q[0],B=Q[k],C=Q[k+1];
      const e1=B.clone().sub(A),e2=C.clone().sub(A),n=e1.clone().cross(e2);const ar=n.length();if(ar<1e-6)continue;n.divideScalar(ar);
      const da=a.clone().sub(A).dot(n),db=b.clone().sub(A).dot(n);
      if(!(da*db<0&&Math.min(Math.abs(da),Math.abs(db))>tol))continue;
      const h=a.clone().lerp(b,da/(da-db));const r=h.clone().sub(A);
      const u=r.clone().cross(e2).dot(n)/ar,v=e1.clone().cross(r).dot(n)/ar;const m=.04;
      if(u>m&&v>m&&u+v<1-m)return Math.min(Math.abs(da),Math.abs(db));}}
  return 0;}
let prev=null,bad=0;
const TS=Array.from({length:51},(_,i)=>i/50);
[{phases:[o.step0]},...o.steps].forEach((s,si)=>s.phases.forEach((ph,pi)=>{
  let gap=0,st=0,pier=0,pt='',np=0;
  const base=ph.faces.map(f=>f.poly);
  TS.forEach(t=>{const at=new Map();const raw=ph.faces.map(f=>f.pos(t));
    raw.forEach((pp,i)=>pp.forEach((p,k)=>{if(!isFinite(p.x+p.y+p.z))throw Error('NaN '+si+' '+t);const kk=key(base[i][k]);if(at.has(kk)){const d=at.get(kk).distanceTo(p);if(d>gap)gap=d;}else at.set(kk,p);
      const j=(k+1)%pp.length;const L=Math.hypot(base[i][k][0]-base[i][j][0],base[i][k][1]-base[i][j][1]);const d=Math.abs(p.distanceTo(pp[j])-L);if(d>st)st=d;}));
    const P=ph.faces.map(f=>o.facePoints(f,t));
    for(let i=0;i<P.length;i++)for(let j=0;j<P.length;j++)if(i!==j){const c=cross(P[i],P[j],.012);if(c){np++;if(c>pier){pier=c;pt=t+` f${i}/f${j}`;}}}
  });
  const cloud=(ph,t)=>{const b=new THREE.Box3();ph.faces.forEach(f=>f.pos(t).forEach(p=>b.expandByPoint(p)));return b;};
  let jump=0;if(prev){const a=cloud(prev,1),b=cloud(ph,0);jump=a.min.distanceTo(b.min)+a.max.distanceTo(b.max);}prev=ph;
  if(gap>1e-4||jump>1e-3||np||st>.1)bad++;
  console.log(`手順${si}-${pi} faces ${ph.faces.length} ずれ ${gap.toFixed(4)} 伸び ${st.toFixed(3)} とび ${jump.toFixed(4)} すり抜け ${np} ${pier.toFixed(3)} ${pt}`);
}));
console.log(bad?'異常あり: '+bad:'すべて正常');process.exit(bad?1:0);

import * as T from './vendor/three.module.min.js';

const geo = {
  box: new T.BoxGeometry(), ball: new T.SphereGeometry(1,16,12),
  cap: new T.SphereGeometry(1,18,9,0,Math.PI*2,0,1.25),
  tube: new T.CylinderGeometry(1,1,1,14), skirt: new T.CylinderGeometry(.58,1,1,14),
  cone: new T.ConeGeometry(1,1,9), ring: new T.TorusGeometry(1,.16,6,16)
};
const mats = new Map();
export function paint(color) {
  if (!mats.has(color)) mats.set(color,new T.MeshStandardMaterial({color,roughness:.77}));
  return mats.get(color);
}
export function group(parent,x=0,y=0,z=0) {
  const node = new T.Group(); parent.add(node); node.position.set(x,y,z); return node;
}
export function shape(parent,type,color,x,y,z,w,h,d,rx=0,ry=0,rz=0) {
  const mesh=new T.Mesh(geo[type], typeof color==='object'?color:paint(color));
  mesh.position.set(x,y,z);mesh.scale.set(w,h,d);mesh.rotation.set(rx,ry,rz);parent.add(mesh);return mesh;
}
// Bake rigid, solid-colour parts into one draw call. Animated joints and maps stay separate.
const colored = new T.MeshStandardMaterial({vertexColors:true,roughness:.8});
export function bake(node) {
  const parts=node.children.filter(m=>m.isMesh && !m.material.map && m.material.isMeshStandardMaterial && !m.material.transparent && m.material!==colored);
  if(parts.length<2)return;
  const p=[],n=[],c=[],ind=[];const v=new T.Vector3(), normal=new T.Matrix3();
  for(const m of parts){
    m.updateMatrix();normal.getNormalMatrix(m.matrix);
    const a=m.geometry.attributes, offset=p.length/3;
    for(let i=0;i<a.position.count;i++){
      v.fromBufferAttribute(a.position,i).applyMatrix4(m.matrix);p.push(v.x,v.y,v.z);
      v.fromBufferAttribute(a.normal,i).applyMatrix3(normal).normalize();n.push(v.x,v.y,v.z);
      c.push(m.material.color.r,m.material.color.g,m.material.color.b);
    }
    const index=m.geometry.index;
    if(index)for(const id of index.array)ind.push(offset+id);
    else for(let i=0;i<a.position.count;i++)ind.push(offset+i);
    node.remove(m);
  }
  const g=new T.BufferGeometry();g.setIndex(ind);
  for(const [name,array] of [['position',p],['normal',n],['color',c]])g.setAttribute(name,new T.Float32BufferAttribute(array,3));
  g.userData.baked=true;node.add(new T.Mesh(g,colored));
}
export function disposeBaked(node){node.traverse(m=>{if(m.geometry?.userData.baked)m.geometry.dispose()});}

const skin='#ffcdad', ivory='#fff7e5', ink='#332936';
const phoneGlow=new T.MeshBasicMaterial({color:'#78fff1'});
const faceCache=new Map();
function face(mood,boss=false){
  const key=mood+boss;if(faceCache.has(key))return faceCache.get(key);
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=256;
  const c=canvas.getContext('2d');c.fillStyle=skin;c.fillRect(0,0,512,256);
  const oval=(x,y,rx,ry,col)=>{c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fillStyle=col;c.fill()};
  const line=(pts,col,width)=>{c.beginPath();c.moveTo(...pts[0]);for(const p of pts.slice(1))c.lineTo(...p);c.strokeStyle=col;c.lineWidth=width;c.lineCap='round';c.lineJoin='round';c.stroke()};
  for(const side of [-1,1]){
    const x=384+side*29;oval(x+side*10,155,12,5,'#f59788');
    if(mood==='run'){
      oval(x,129,13,18,ink);oval(x,132,10,13,'#92533c');oval(x,127,7,11,'#392f3b');
      oval(x-4,121,4.4,5,'white');oval(x+4,135,2.4,2.6,'#fff1bb');
      line([[x-side*11,121],[x,112],[x+side*12,114],[x+side*16,108]],ink,4);
      line([[x-side*9,103],[x+side*6,boss?96:99],[x+side*11,101]],'#6a433c',3);
      if(boss){c.strokeStyle=ink;c.lineWidth=3;c.strokeRect(x-17,109,34,34);}
    }else if(mood==='shock')line([[x+side*9,115],[x-side*7,127],[x+side*10,137]],ink,4);
    else {const pts=[];for(let a=0;a<12;a+=.3)pts.push([x+Math.cos(a)*a,yEye(a)]);function yEye(a){return 129+Math.sin(a)*a}line(pts,ink,3)}
  }
  if(boss&&mood==='run')line([[372,119],[396,119]],ink,3);
  oval(384,159, mood==='run'?7:10,mood==='run'?7:12,'#7d3d44');oval(385,163,4,3,'#fa9b92');
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
  const m=new T.MeshStandardMaterial({map:tex});faceCache.set(key,m);return m;
}
const looks={
  ol:['#314d6a','#47312e'],foot:['#fa806e','#704539'],handbag:['#b292dd','#59394c'],
  slide:['#71bda5','#554143'],bride:[ivory,'#e5b759'],vacuum:['#82bbd8','#ee93ae'],
  box:['#eba457','#644138'],marathon:['#348e9a','#684635'],boss:['#654574','#38303e']
};
export function prop(parent,type){
  const g=group(parent);
  if(type==='handbag'||type==='boss'||type==='ol'){
    const bag=type==='handbag', color=bag?'#ed76a5':type==='boss'?'#583c48':'#bb8f60';
    shape(g,'ring',bag?'#f2ba66':color,0,.26,0,.16,.22,.065);
    shape(g,'box',color,0,0,0,.56,.39,.22);
    shape(g,'box',bag?'#f899b7':'#865c53',0,.09,-.12,.54,.15,.025);
    shape(g,'box','#eeca73',0,.015,-.14,.09,.09,.03);
  }else if(type==='foot'){
    shape(g,'ball',skin,0,.08,0,.14,.17,.18);
    shape(g,'ball','#e84e58',0,-.01,-.09,.17,.11,.31);
    shape(g,'box','#9c394e',0,-.13,.1,.09,.18,.08);
  }else{
    shape(g,'box','#ce985f',0,0,0,.93,.74,.75);
    shape(g,'box','#f0d198',0,.003,-.002,.18,.752,.758);
    shape(g,'box','#fff4d6',.26,0,-.38,.25,.18,.012);
    for(let i=0;i<5;i++)shape(g,'box',ink,.17+i*.04,0,-.39,.015,.09,.01);
  }
  bake(g);return g;
}
const blobMat=(()=>{
  const cv=document.createElement('canvas');cv.width=cv.height=64;const c=cv.getContext('2d');
  const grad=c.createRadialGradient(32,32,2,32,32,32);grad.addColorStop(0,'rgba(49,58,54,.43)');grad.addColorStop(.65,'rgba(49,58,54,.22)');grad.addColorStop(1,'rgba(49,58,54,0)');c.fillStyle=grad;c.fillRect(0,0,64,64);
  return new T.MeshBasicMaterial({map:new T.CanvasTexture(cv),transparent:true,depthWrite:false});
})();
const blobGeo=new T.PlaneGeometry(1.55,1.2);
export function character(parent,type,variant=0){
  const root=group(parent), doll=group(root), shadow=new T.Mesh(blobGeo,blobMat);shadow.rotation.x=-Math.PI/2;shadow.position.y=.018;root.add(shadow);
  let head,headMesh,disc,veil,carry;const legs=[],arms=[],tails=[];
  if(type==='goose'){
    shape(doll,'ball',ivory,0,.65,.05,.49,.45,.69,-.16);
    head=group(doll,0,.79,-.35);shape(head,'ball',ivory,0,.34,0,.145,.555,.17,-.23);
    shape(head,'ball','#fffaf0',0,.75,-.13,.25,.25,.26);
    shape(head,'ball','#f89a3f',0,.685,-.4,.16,.075,.22);
    for(const i of [-1,1]){
      shape(head,'ball',ink,i*.145,.79,-.326,.046,.057,.045);
      const wing=group(doll,i*.35,.72,0);shape(wing,'ball','#eee9d5',i*.17,.025,.12,.32,.12,.44);arms.push(wing);
      const leg=group(doll,i*.17,.36,0);shape(leg,'tube','#f29039',0,-.15,0,.042,.23,.04);shape(leg,'ball','#fa9435',0,-.27,-.09,.12,.06,.19);legs.push(leg);
    }
  }else{
    let [outfit,hair]=looks[type];if(type==='marathon')outfit=['#f37a65','#79bfa2','#afa1de','#ecb751','#75afdc'][variant%5];
    const dress=type==='bride',boss=type==='boss',vac=type==='vacuum';
    if(vac){
      disc=group(doll,0,.19,0);shape(disc,'tube','#455562',0,0,0,.73,.24,.73);shape(disc,'tube','#bad1c9',0,.14,0,.68,.06,.68);
      shape(disc,'tube','#627580',.34,.2,.18,.16,.09,.16);
      shape(disc,'box','#283f48',0,-.01,-.72,.34,.098,.035);
      shape(disc,'box','#95e2dc',0,-.008,-.742,.16,.035,.015);
      for(const i of [-1,1])shape(disc,'ball','#495964',i*.63,-.072,-.23,.26,.025,.07,0,i*.5);
    }
    const lift=vac?.24:0;
    for(const i of [-1,1]){
      const leg=group(doll,i*.2,.87+lift,0);shape(leg,'ball',skin,0,-.32,0,.115,.36,.125);
      shape(leg,'ball',type==='foot'?'#cc4d51':type==='marathon'||dress?ivory:ink,0,-.62,-.074,.14,.098,.203);legs.push(leg);
    }
    if(type==='box'){carry=prop(doll,'box');carry.position.set(0,1.09,0);carry.scale.set(1.3,1.42,1.33);}
    else{
      shape(doll,'skirt',outfit,0,1.33+lift,0,.4,.66,.28);
      shape(doll,'skirt',boss?'#483751':outfit,0,.91+lift,0,dress?.68:.45,.33,dress?.57:.31);
      if(dress){
        for(let j=0;j<3;j++){
          const w=.86-j*.14,d=.72-j*.105,y=.44+j*.26;
          shape(doll,'skirt',j%2?'#fff9f1':'#f2e3d9',0,y,0,w,.38,d);
          shape(doll,'tube','#e5cfc2',0,y-.18,0,w,.035,d);
        }
        shape(doll,'tube','#f1afaf',0,1.14,0,.38,.12,.27);
      }
      if(type==='ol'||boss){
        shape(doll,'cone',ivory,0,1.49,-.24,.16,.37,.04,0,0,Math.PI);
        shape(doll,'box','#e3c76a',-.2,1.42,-.22,.13,.045,.024);
        for(const side of [-1,1])shape(doll,'box',boss?'#93719c':'#5f7992',side*.109,1.5,-.242,.082,.27,.04,-.13,0,-side*.48);
        for(const y of [1.28,1.15])shape(doll,'ball','#efd185',0,y,-.26,.032,.032,.018);
      }
      if(type==='marathon'){shape(doll,'box',ivory,0,1.34,-.245,.36,.21,.02);for(let k=0;k<2;k++)shape(doll,'box',ink,-.055+.12*k,1.34,-.26,.03,.12,.01)}
    }
    for(const i of [-1,1]){
      const arm=group(doll,i*.35,1.54+lift,0);shape(arm,'ball',outfit,i*.055,-.11,0,.135,.195,.14);
      shape(arm,'ball',skin,i*.085,-.31,-.055,.109,.18,.11);arms.push(arm);
      if(i===1&&['ol','handbag','boss'].includes(type)){carry=prop(arm,type);carry.position.set(.08,-.55,-.05);carry.scale.setScalar(.79)}
      if(i===-1&&boss){
        arm.position.x=-.44;arm.rotation.x=2.52;shape(arm,'box','#263543',-.13,-.53,.06,.21,.39,.064);
        shape(arm,'box',phoneGlow,-.13,-.53,.097,.167,.30,.014);
      }
      if(dress&&i===-1){shape(arm,'tube','#739469',0,-.39,-.14,.045,.4,.05,.7);
        for(let k=0;k<7;k++)shape(arm,'ball',k%2?'#fa8e96':'#fbc861',Math.cos(k*2.4)*.15,-.34+.08*Math.cos(k),-.24+Math.sin(k)*.14,.13,.12,.13);}
    }
    head=group(doll,0,1.99+lift,0);
    headMesh=shape(head,'ball',face('run',boss),0,0,-.025,.56,.57,.50);
    shape(head,'ball',hair,0,.03,.145,.575,.55,.445);
    shape(head,'cap',hair,0,.035,-.03,.577,.589,.525);
    for(const i of [-1,1]){
      shape(head,'ball',hair,i*.485,-.025,-.15,.117,.338,.167,0,0,i*.085);
      shape(head,'ball',skin,i*.533,-.08,-.09,.095,.111,.08);
    }
    for(let j=0;j<4;j++)shape(head,'ball',hair,-.36+j*.225,.265+Math.abs(j-1.5)*.024,-.41+Math.abs(j-1.5)*.065,.161,.2,.091,0,.13*(j-1),-.53);
    if(boss){shape(head,'ball',hair,-.16,.565,.16,.28,.26,.25);shape(head,'ball','#c49c70',-.25,.49,.025,.116,.06,.08)}
    if(type==='foot'||type==='marathon')shape(head,'ball',hair,.34,.05,.38,.195,.38,.21,-.55,0,-.35);
    if(type==='handbag'||type==='slide'||vac||type==='box'){
      for(const i of [-1,1]){
        const tail=group(head,i*.46,.17,.15);shape(tail,'ball',hair,i*.11,-.22,.03,.205,type==='handbag'?.58:.34,.22,0,0,i*.3);tails.push(tail);
        if(type!=='handbag')shape(tail,'ball','#f8c56a',0,.015,-.035,.107,.11,.12);
      }
    }
    if(type==='marathon')shape(head,'tube',outfit,0,.23,-.013,.53,.115,.477);
    if(dress){veil=group(head,0,.37,.22);shape(veil,'ball','#f5eee5',0,-.51,.19,.68,.76,.16,-.29);bake(veil);
      for(let j=-2;j<=2;j++)shape(head,'ball',ivory,j*.156,.48-Math.abs(j)*.055,-.235,.115,.102,.111);}
    if(boss){for(let k=0;k<3;k++)shape(head,'box','#f26950',-.63-.08*Math.cos(k*1.3),.35+k*.085,0,.05,.13,.04,0,0,-.6+k*.6)}
  }
  for(const node of [doll,head,...legs,...arms,...tails,disc].filter(Boolean))bake(node);
  const baseScale=type==='boss'?1.3:type==='goose'?1.18:1.09;root.scale.setScalar(baseScale);
  return {root,doll,shadow,carry,expression(m){if(headMesh)headMesh.material=face(m,type==='boss')},
    animate(t,r){
      const stride=t*(type==='goose'?14:11.8)+variant*2.35,s=Math.sin(stride);
      const slide=type==='slide'&&r.z<11;
      legs.forEach((l,i)=>l.rotation.x=slide?.12-i*.32:(i?1:-1)*s*(type==='vacuum'?.32:type==='bride'?.36:.84));
      arms.forEach((a,i)=>{if(type==='goose')a.rotation.z=(i?1:-1)*(.4+.8*s);else if(!(type==='boss'&&i===0))a.rotation.x=(i?-1:1)*s*.8-.24});
      for(const tail of tails)tail.rotation.x=s*.17;
      head.rotation.z=s*.048;
      if(type==='goose'){head.scale.y=1+.16*s;head.rotation.y=.19*Math.sin(t*3+variant)}
      if(disc)disc.rotation.y=t*8;
      if(veil)veil.rotation.x=-.10+.16*s;
      doll.rotation.x=slide?1.13:.07;doll.rotation.y=slide?.7:type==='goose'?.21*Math.sin(t*2+variant):0;doll.position.y=slide?.29:(type==='goose'||type==='vacuum'?0:-.15)+Math.abs(s)*.08;
      doll.rotation.z=slide?-.39+.05*s:s*.045;shadow.scale.setScalar(1-Math.abs(s)*.05);
    }};
}

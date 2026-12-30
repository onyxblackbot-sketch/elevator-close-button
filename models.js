import * as T from 'three';
import {GLTFLoader} from './vendor/GLTFLoader.js';
import {DRACOLoader} from './vendor/DRACOLoader.js';
import {clone} from './vendor/SkeletonUtils.js';
import {RoundedBoxGeometry} from './vendor/RoundedBoxGeometry.js';

// The source rigs' toes, eyes, shark jaw and stork bill all point along +Z.
// Actors travel towards the camera on -Z. Keep this correction outside the rig.
const profiles = {
  hvgirl: [1.72, 'y'], 'gamer-girl': [1.72, 'y'], michelle: [1.72, 'y'],
  android: [1.78, 'y'], yeti: [2.05, 'y'], alien: [1.98, 'y'],
  shark: [2.2, 'z'], stork: [1.1, 'x']
};
const roles = {
  ol: ['hvgirl','Walking',1.9], foot: ['gamer-girl','jog',1.1],
  handbag: ['michelle','SambaDance',1.4], slide: ['gamer-girl','jog',1.2],
  marathon: ['gamer-girl','jog',1], yeti: ['yeti','Idle',1.3],
  android: ['android','jog',1.1], shark: ['shark','swimming',1],
  stork: ['stork','storkFly_B_',1.2], alien: ['alien','TwoTargetBlend',1],
  boss: ['michelle','SambaDance',.88]
};
const cache = new Map();

function normalize(gltf, name) {
  const rig = gltf.scene;
  rig.updateMatrixWorld(true);
  const box = new T.Box3().setFromObject(rig,true);
  const [target,axis] = profiles[name];
  const scale = target / box.getSize(new T.Vector3())[axis];
  const center = box.getCenter(new T.Vector3());
  const asset = new T.Group(), facing = new T.Group();
  asset.add(facing);facing.add(rig);facing.rotation.y=Math.PI;
  rig.position.set(-center.x*scale,-box.min.y*scale,-center.z*scale);
  rig.scale.setScalar(scale);

  rig.traverse(node => {
    if (!node.isMesh) return;
    if (node.isSkinnedMesh || node.morphTargetInfluences) node.frustumCulled = false;
    for (const m of [].concat(node.material)) {
      if (!m.isMeshStandardMaterial) continue;
      m.roughness = Math.max(.2,m.roughness);
      if (name === 'android') m.envMapIntensity = 1.35;
    }
  });
  // Remove horizontal root travel in each pelvis parent's own coordinate frame.
  // The gameplay runner owns travel. Keep the vertical component for footfalls.
  for (const clip of gltf.animations) {
    for (const track of clip.tracks) {
      if (!/Hips\.position$/.test(track.name)) continue;
      const hips = rig.getObjectByName(track.name.split('.')[0]);
      if (!hips) continue;
      const up = new T.Vector3(0,1,0).applyQuaternion(hips.parent.getWorldQuaternion(new T.Quaternion()).invert());
      const delta = new T.Vector3();
      for (let k=0;k<track.values.length;k+=3) {
        delta.fromArray(track.values,k).sub(hips.position).projectOnVector(up).add(hips.position).toArray(track.values,k);
      }
    }
  }
  return {asset,clips:gltf.animations};
}

export async function preloadModels(progress) {
  const decoder = new DRACOLoader().setDecoderPath('./vendor/draco/').setWorkerLimit(2);
  const loader = new GLTFLoader().setDRACOLoader(decoder);
  const names = Object.keys(profiles);
  let loaded = 0;
  progress(0);
  try {
    await Promise.all(names.map(async name => {
      const gltf = await loader.loadAsync('./models/'+name+'.glb');
      cache.set(name,normalize(gltf,name));
      progress(Math.round(++loaded*100/names.length));
    }));
  } finally { decoder.dispose(); }
}

const materials = {};
function material(key,color,roughness,metalness=0) {
  return materials[key] ||= new T.MeshStandardMaterial({color,roughness,metalness});
}
const objects = new Map();
let leatherGrain;
function leather(type) {
  if(!leatherGrain){
    const size=96,data=new Uint8Array(size*size);
    for(let i=0;i<data.length;i++)data[i]=90+Math.random()*112;
    leatherGrain=new T.DataTexture(data,size,size,T.RedFormat);
    leatherGrain.wrapS=leatherGrain.wrapT=T.RepeatWrapping;
    leatherGrain.repeat.set(2,2);leatherGrain.magFilter=T.LinearFilter;leatherGrain.needsUpdate=true;
  }
  const m=material(type,type==='handbag'?0x542b25:0x201d21,type==='foot'?.24:.46);
  m.bumpMap=leatherGrain;m.bumpScale=.0007;
  return m;
}
function propTemplate(type) {
  const g = new T.Group();
  const hide = type==='phone'?null:leather(type);
  const gold = material('gold',0xc4a15c,.22,.86);
  const trim = material('trim',0x352a28,.48);
  function mesh(geo,mat,x,y,z) {
    const m=new T.Mesh(geo,mat);m.position.set(x,y,z);g.add(m);return m;
  }
  function box(w,h,d,r,mat,x,y,z) {
    return mesh(new RoundedBoxGeometry(w,h,d,2,r),mat,x,y,z);
  }
  if (type === 'phone') {
    box(.082,.16,.014,.007,gold,0,0,0);
    box(.074,.149,.015,.006,new T.MeshStandardMaterial({color:0x292837,emissive:0x568ac0,emissiveIntensity:1.3}),0,0,0);
    mesh(new T.SphereGeometry(.009,10,8),trim,-.022,.058,.008);
  } else if (type === 'foot') {
    const toe = mesh(new T.SphereGeometry(1,24,14),hide,0,.028,-.068);
    toe.scale.set(.058,.038,.105);
    box(.093,.018,.205,.008,material('sole',0x8d1b1c,.32),0,.067,.032).rotation.x=-.54;
    box(.088,.015,.191,.007,trim,0,.078,.031).rotation.x=-.54;
    const cup=mesh(new T.SphereGeometry(1,20,12),hide,0,.139,.09);
    cup.scale.set(.05,.055,.05);
    mesh(new T.CylinderGeometry(.019,.007,.138,14),hide,0,.068,.101);
    const collar=new T.CatmullRomCurve3([[-.045,.145,.09],[-.047,.18,.12],[0,.195,.132],[.047,.18,.12],[.045,.145,.09]].map(v=>new T.Vector3(...v)));
    mesh(new T.TubeGeometry(collar,15,.007,8,false),gold,0,0,0);
    g.scale.setScalar(1.55);
  } else {
    const w=type==='boss'?.48:.38,h=type==='boss'?.32:.27,d=.14;
    const body=box(w,h,d,type==='boss'?.017:.04,hide,0,0,0);
    if(type==='handbag'){
      const vertices=body.geometry.attributes.position;
      for(let i=0;i<vertices.count;i++){
        const inset=(vertices.getY(i)/h+.5)*.18;
        vertices.setX(i,vertices.getX(i)*(1-inset));
      }
      body.geometry.computeVertexNormals();
    }
    box(w*(type==='boss'?.98:.85),h*.53,.026,.012,hide,0,h*.22,-d/2);
    box(w*.86,.006,.01,.003,trim,0,-.01,-d/2-.012);
    for(const side of [-1,1]){
      box(.018,h*.84,.012,.004,trim,side*w*.35,-.006,-d/2-.006);
      box(.021,.027,.016,.004,gold,side*w*.35,h*.17,-d/2-.019);
    }
    for (const x of type==='boss'?[-w*.28,w*.28]:[0])
      box(.047,.035,.019,.005,gold,x,.012,-d/2-.022);
    const curve=new T.CatmullRomCurve3([[-.09,h/2,0],[-.075,h/2+.08,0],[.075,h/2+.08,0],[.09,h/2,0]].map(v=>new T.Vector3(...v)));
    mesh(new T.TubeGeometry(curve,18,.012,8,false),trim,0,0,0);
    for(const x of [-.09,.09])box(.03,.024,.03,.004,gold,x,h/2,0);
  }
  return g;
}
export function prop(type) {
  if(!objects.has(type))objects.set(type,propTemplate(type));
  return objects.get(type).clone();
}

// SambaDance contains full turns. Keep the authored steps and upper-body motion
// while steering the pelvis down the corridor throughout the loop.
function faceCorridor(figure) {
  const hips=figure.getObjectByName('mixamorigHips');
  const across=figure.getObjectByName('mixamorigLeftUpLeg').position.clone()
    .sub(figure.getObjectByName('mixamorigRightUpLeg').position).normalize();
  const basis=new T.Quaternion(),rotation=new T.Quaternion(),axis=new T.Vector3();
  return ()=>{
    figure.getWorldQuaternion(basis).invert();
    hips.getWorldQuaternion(rotation).premultiply(basis);
    axis.copy(across).applyQuaternion(rotation);
    const turn=Math.atan2(axis.z,-axis.x);
    figure.rotation.y=-turn+.18*Math.sin(turn);
  };
}

// Aim Michelle's animated right arm at the handset while keeping the dance footwork.
function phonePose(figure,doll,phone) {
  const arm=figure.getObjectByName('mixamorigRightArm'),forearm=figure.getObjectByName('mixamorigRightForeArm');
  const hand=figure.getObjectByName('mixamorigRightHand');
  const wrist=new T.Vector3(),shoulder=new T.Vector3(),elbow=new T.Vector3();
  const axis=new T.Vector3(),outward=new T.Vector3(),local=new T.Vector3(),rest=new T.Vector3(),turn=new T.Quaternion();
  function aim(bone,child,target){
    bone.worldToLocal(local.copy(target)).normalize();
    turn.setFromUnitVectors(rest.copy(child.position).normalize(),local);
    bone.quaternion.multiply(turn);
  }
  return ()=>{
    phone.getWorldPosition(wrist);
    arm.getWorldPosition(shoulder);forearm.getWorldPosition(elbow);hand.getWorldPosition(local);
    const upper=shoulder.distanceTo(elbow),lower=elbow.distanceTo(local);
    axis.subVectors(wrist,shoulder);
    const reach=T.MathUtils.clamp(axis.length(),Math.abs(upper-lower)+.0001,upper+lower-.0001);
    axis.normalize();
    outward.set(.65,-1,.10).transformDirection(doll.matrixWorld);
    outward.addScaledVector(axis,-outward.dot(axis)).normalize();
    const along=(upper*upper+reach*reach-lower*lower)/(2*reach);
    elbow.copy(shoulder).addScaledVector(axis,along).addScaledVector(outward,Math.sqrt(Math.max(0,upper*upper-along*along)));
    aim(arm,forearm,elbow);aim(forearm,hand,wrist);
  };
}

export function character(type,index) {
  const [model,main,rate]=roles[type];
  const {asset,clips}=cache.get(model);
  const root=new T.Group(), doll=new T.Group(), figure=clone(asset);
  root.add(doll);doll.add(figure);
  const mixer=new T.AnimationMixer(figure);
  const steer=model==='michelle'?faceCorridor(figure):null;
  let action;
  function play(name,speed) {
    if(action?.getClip().name===name)return;
    const next=mixer.clipAction(T.AnimationClip.findByName(clips,name));
    action?.fadeOut(.14);next.reset().setEffectiveTimeScale(speed).fadeIn(.14).play();action=next;
  }
  play(main,rate);
  mixer.update(.15+index*.13);
  // Props use metre-sized siblings of the rig so source bone scales never distort them.
  const bindings=[];
  function attach(kind,boneName,offset) {
    const item=prop(kind);doll.add(item);
    bindings.push({item,bone:figure.getObjectByName(boneName),offset:new T.Vector3(...offset)});
    return item;
  }
  let carry=null;
  if(type==='boss'||type==='handbag')carry=attach(type,'mixamorigLeftHand',[0,-.18,0]);
  let holdPhone;
  if(type==='boss'){
    const phone=attach('phone','mixamorigHead',[.12,.095,-.025]);
    phone.rotation.z=-.12;phone.rotation.y=.94;
    holdPhone=phonePose(figure,doll,phone);
  }
  const point=new T.Vector3();
  function animate(dt,t,r,jamming) {
    let clip=main;
    if(type==='foot'&&jamming)clip='kick-roundhouse';
    if(type==='slide'&&r.z<8)clip='jump-2';
    if(type==='shark'&&(jamming||r.z<4))clip='bite';
    if(type==='android'&&r.z>12)clip='moonwalk';
    play(clip,clip===main?rate:1);
    mixer.update(dt);
    const beat=t*9+index;
    figure.position.y=type==='stork'?1.54+.20*Math.sin(t*3+index*1.9):
      type==='shark'?1.15+.07*Math.sin(t*3):
      type==='yeti'?.105*Math.abs(Math.sin(t*4)):
      type==='handbag'||type==='boss'?.045*Math.abs(Math.sin(beat)):0;
    figure.rotation.z=(type==='yeti'?.055:type==='stork'?.12:0)*Math.sin(type==='yeti'?t*4:t*2+index);
    if(type==='slide'&&r.z<8)figure.rotation.x=-.27;
    else figure.rotation.x=0;
    steer?.();
    for(const {item,bone,offset} of bindings) {
      bone.getWorldPosition(point);doll.worldToLocal(point);item.position.copy(point).add(offset);
    }
    holdPhone?.();
  }
  return {root,doll,carry,animate,bounce:0,dispose(){
    mixer.stopAllAction();mixer.uncacheRoot(figure);
    figure.traverse(n=>{if(n.isSkinnedMesh)n.skeleton.dispose()});
  }};
}

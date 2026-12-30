import * as T from './vendor/three.module.min.js';
import {group,shape,bake,disposeBaked,character,prop} from './models.js';

export async function makeScene(canvas) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
  const scene=new T.Scene();scene.background=new T.Color('#faebcd');scene.fog=new T.FogExp2('#fff1d8',.021);
  const camera=new T.PerspectiveCamera(48,1,.05,74);
  scene.add(new T.HemisphereLight(0xf0f9ff,0xf0d8c5,2.13));
  const sun=new T.DirectionalLight(0xffeed3,2.35);sun.position.set(-7,12,-7);scene.add(sun);
  const loader=new T.TextureLoader();
  const [tile,poster]=await Promise.all(['tex-corridor-floor','poster-safety'].map(n=>loader.loadAsync('./assets/'+n+'.webp')));
  for(const map of [tile,poster])map.colorSpace=T.SRGBColorSpace;
  tile.wrapS=tile.wrapT=T.RepeatWrapping;tile.repeat.set(4,20);tile.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),4);
  const hall=group(scene),cab=group(scene);
  function box(g,col,x,y,z,w,h,d){return shape(g,'box',col,x,y,z,w,h,d)}
  function plane(g,material,x,y,z,w,h,rx=0,ry=0){
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),material);mesh.position.set(x,y,z);mesh.rotation.set(rx,ry,0);g.add(mesh);return mesh;
  }
  plane(hall,new T.MeshStandardMaterial({map:tile,roughness:.82}),0,0,20.5,7.8,41,-Math.PI/2);
  box(hall,'#dbe7d4',3.89,2.3,18,.16,4.65,44);
  box(hall,'#fbf2df',0,4.58,18,8,.13,45);
  box(hall,'#e6d3ae',-3.88,.49,18,.14,.98,44);
  box(hall,'#e4eadc',-3.88,4.03,18,.14,1.1,44);
  box(hall,'#e0dbbf',0,2.35,40,8,4.7,.2);
  for(const i of [-1,1]){
    box(hall,'#9da99c',i*3.76,.12,18,.09,.23,44);
    box(hall,'#d69d70',i*3.75,1.04,18,.14,.11,44);
    box(hall,'#e4c8a4',i*3.77,4.32,18,.18,.14,44);
    box(hall,'#92a89c',i*3.04,.012,17,.039,.013,45);
  }
  const sky=new T.MeshBasicMaterial({color:'#c4e6e5'});
  plane(hall,sky,-6.9,2.65,17,45,5,0,Math.PI/2);
  for(let z=1;z<=39;z+=4.8){
    box(hall,'#f2efe0',-3.84,2.3,z,.19,3.6,.17);box(hall,'#b4c7b8',-3.8,2.25,z+2.35,.08,.075,4.7);
    box(hall,'#f6ecd9',-3.72,1.01,z+2.35,.35,.11,4.76);
    box(hall,'#b3bbb0',0,4.48,z,1.58,.08,.6);
    box(hall,'#fff9dd',0,4.42,z,1.44,.04,.49);
    box(hall,'#a5b5aa',2.55,4.48,z,.05,.05,4.8);
    // Warm parallelograms cast across the terrazzo by the window mullions.
    const patch=new T.BufferGeometry(),x=-3.72;
    patch.setAttribute('position',new T.Float32BufferAttribute([x,.018,z,x,.018,z+1.5,1.9,.018,z+5, x,.018,z,1.9,.018,z+5,1.9,.018,z+3.5],3));
    hall.add(new T.Mesh(patch,new T.MeshBasicMaterial({color:'#fff2bd',transparent:true,opacity:.3,depthWrite:false,side:T.DoubleSide})));
    const width=2+(1+Math.sin(z));box(hall,'#a9c4bf',-6.2,.23,z,.58,2.35+Math.cos(z),width);
    for(let k=0;k<4;k++)box(hall,'#dee9d9',-5.9,1.05,z+width*(k-1.5)/4,.03,.3,.19);
  }
  // The courtyard canopy breaks up the window silhouettes as each runner passes.
  for(const z of [5.3,12,19,26,33]){
    shape(hall,'tube','#9c8873',-5.6,1.24,z,.10,2.8,.1);
    for(let k=0;k<8;k++){
      const a=k*2.4;
      shape(hall,'ball',['#e8abb5','#f4c5cc','#e4b9bb','#bad2b3'][k%4],-5.55+Math.cos(a)*.64,2.9+.62*Math.sin(k*3.6),z+Math.sin(a)*1.24,.7,.59,.72);
    }
  }
  for(const side of [-1,1]){
    box(hall,'#669a92',side*.78,1.4,39.79,1.51,2.8,.13);
    box(hall,'#aed0ca',side*.79,1.85,39.68,1.15,1.2,.07);
  }
  box(hall,'#547b72',0,3.05,39.76,1.2,.31,.12);
  function plant(x,z){
    shape(hall,'skirt','#c18a63',x,.36,z,.39,.68,.39,Math.PI);shape(hall,'tube','#e4b28a',x,.67,z,.4,.14,.4);
    for(let k=0;k<9;k++){
      const a=k*2.4;const lx=x+Math.sin(a)*.23,lz=z+Math.cos(a)*.22,ly=1.2+(k%3)*.12;
      shape(hall,'cone',['#548263','#86af72','#488a76'][k%3],lx,ly,lz,.19,.83,.11,Math.cos(a)*.54,a,-Math.sin(a)*.49);
      shape(hall,'ball','#668e61',lx,ly-.26,lz,.053,.32,.055,Math.cos(a)*.49,0,-Math.sin(a)*.5);
    }
  }
  for(const z of [3,13,25,35])plant(-3.12,z);
  for(const z of [9,21,32])plant(3.12,z);
  for(const z of [7,17,27,36]){
    box(hall,'#ad8d75',3.72,1.42,z,.14,2.84,1.65);
    box(hall,'#b6cfc0',3.62,1.38,z,.1,2.71,1.46);
    box(hall,'#8eac9e',3.55,1.98,z,.05,.66,.7);
    box(hall,'#d9bb79',3.52,1.07,z-.5,.1,.07,.25);
  }
  for(const z of [6.1,15,26]){
    box(hall,'#956f50',3.69,2.3,z,.15,1.73,1.35);box(hall,'#fff5df',3.59,2.3,z,.04,1.64,1.26);
    plane(hall,new T.MeshBasicMaterial({map:poster}),3.56,2.3,z,1.16,1.54,0,-Math.PI/2);
  }
  for(const s of [-1,1]){
    box(cab,'#697673',s*2.27,1.85,-.05,.48,4,.43);
    box(cab,'#b2bdb5',s*2.12,1.85,-.115,.20,3.85,.4);
    box(cab,'#3d4b4c',s*2.026,1.85,-.05,.063,3.85,.4);
    box(cab,'#e5d5b4',s*2.2,1.85,-.34,.045,3.85,.035);
  }
  box(cab,'#b9c6c4',0,4.31,-.1,6,1.6,.55);box(cab,'#344848',0,3.53,-.095,5,.075,.43);
  box(cab,'#879a9f',0,-.18,-1.9,7,.33,4);
  for(const x of [-1.46,1.46]){
    box(cab,'#586b70',x,-.009,-1.8,.028,.01,3.2);
    box(cab,'#e5e3cc',x+.026,-.009,-1.8,.015,.01,3.2);
  }
  for(const side of [-1,1]){
    for(let k=0;k<6;k++)box(cab,'#788986',side*(1.02+k*.092),3.80,-.39,.037,.15,.023);
    box(cab,'#fff1c9',side*2.125,1.83,-.328,.041,2.93,.019);
  }
  box(cab,'#758987',0,4.07,-.39,4.8,.019,.019);
  box(cab,'#eee9d6',0,4.1,-.39,4.8,.011,.019);
  for(let k=-10;k<=10;k++){
    const stripe=box(cab,'#eec77d',k*.17,.005,-.51,.085,.013,.12);
    stripe.rotation.y=.39;
  }
  for(let i=0;i<5;i++)box(cab,i%2?'#646f69':'#c8cbb9',0,.011,-.36+i*.08,4.3,.018,.054);
  const ledCanvas=document.createElement('canvas');ledCanvas.width=160;ledCanvas.height=48;
  const ledTex=new T.CanvasTexture(ledCanvas);ledTex.colorSpace=T.SRGBColorSpace;
  plane(cab,new T.MeshBasicMaterial({map:ledTex}),0,3.79,-.387,.97,.29,0,Math.PI);
  function setFloor(f){const c=ledCanvas.getContext('2d');c.fillStyle='#182923';c.fillRect(0,0,160,48);c.fillStyle='#ffcb58';c.textAlign='center';c.font='bold 34px monospace';c.fillText('▲ '+String(f).padStart(2,'0'),80,36);ledTex.needsUpdate=true;}
  const doors=[-1,1].map(side=>{
    const d=group(scene);const metal='#9daead',rim='#586d6c';
    box(d,metal,0,.60,-.01,2.04,1.2,.15);box(d,metal,0,3.18,-.01,2.04,.84,.15);
    for(const i of [-1,1])box(d,metal,i*.80,1.98,-.01,.44,1.58,.15);
    for(const y of [1.21,2.75])box(d,rim,0,y,-.095,1.2,.065,.035);
    for(const i of [-1,1])box(d,rim,i*.588,1.98,-.094,.055,1.59,.035);
    box(d,new T.MeshBasicMaterial({transparent:true,opacity:.17,color:'#82c8c0',depthWrite:false}),0,1.98,-.015,1.15,1.51,.01);
    for(const y of [.16,.21,.65,.72,3.04,3.10,3.42])box(d,'#aab9b6',0,y,-.095,2.01,.018,.012);
    box(d,'#35494a',-side*1.009,1.78,-.02,.035,3.55,.18);
    bake(d);return d;
  });
  bake(hall);bake(cab);
  const star=new T.Shape();for(let k=0;k<10;k++){const a=k*Math.PI/5,r=k%2?.45:1;star[k?'lineTo':'moveTo'](r*Math.sin(a),r*Math.cos(a))}star.closePath();
  const fxGeo={star:new T.ExtrudeGeometry(star,{depth:.16,bevelEnabled:false}),feather:new T.SphereGeometry(1,6,4),spark:new T.BoxGeometry(1,1,1),dust:new T.IcosahedronGeometry(1,0)};
  const fxMat=['#ffcb48','#fff5da','#ff7963','#9bdfd0'].map(color=>new T.MeshBasicMaterial({color,side:T.DoubleSide}));
  const actors=[],particles=[];let wedge=null,shake=0,t=0,kick=0;
  function reset(){
    for(const a of actors){scene.remove(a.root);disposeBaked(a.root)}actors.length=0;
    if(wedge){scene.remove(wedge.g);disposeBaked(wedge.g);wedge=null}
    for(const p of particles)scene.remove(p.mesh);particles.length=0;
  }
  function wave(state){
    reset();setFloor(state.floor);
    state.runners.forEach((r,i)=>{const a=character(scene,r.type,i);a.root.position.set(r.x,0,r.z);actors.push(a)});
  }
  function spray(type,x,y,z,count){
    for(let i=0;i<count&&particles.length<95;i++){
      const mesh=new T.Mesh(fxGeo[type],fxMat[type==='feather'||type==='dust'?1:i%4]);
      mesh.position.set(x,y,z);const size=(type==='dust'?.13:.055)+Math.random()*.14;mesh.scale.setScalar(size);
      if(type==='feather')mesh.scale.multiply(new T.Vector3(.5,1.8,.3));if(type==='spark')mesh.scale.multiply(new T.Vector3(.26,1.8,.26));
      scene.add(mesh);particles.push({mesh,life:.38+Math.random()*.45,vx:(Math.random()-.5)*3.5,vy:1+Math.random()*3,vz:(Math.random()-.35)*4});
    }
  }
  function bounce(index,r){
    const a=actors[index];if(!a||a.bounce)return;
    a.bounce=.001;a.origin=r.z;a.expression('shock');spray(r.type==='goose'?'feather':'star',r.x,1.25,r.z,13);
  }
  function wedgeStart(type,index,fromZ){
    if(wedge){scene.remove(wedge.g);disposeBaked(wedge.g)}
    const g=prop(scene,type);g.scale.setScalar(type==='foot'?1.6:1.15);
    wedge={g,type,fromZ,x:actors[index].root.position.x,age:0,fly:0};
    if(actors[index].carry)actors[index].carry.visible=false;
  }
  function tap(jammed,amount){kick=jammed?1:.34;shake=Math.max(shake,jammed?.053:.014);spray('spark',jammed?0:(1-amount)*1.9,.8+Math.random()*.7,-.13,jammed?9:3)}
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
    renderer.setSize(w,h,false);camera.aspect=w/h;camera.fov=2*Math.atan(Math.max(1.99,2.27/camera.aspect)/5.25)*180/Math.PI;camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas);resize();
  function frame(dt,state){
    t+=dt;kick=Math.max(0,kick-dt*5);shake=Math.max(0,shake-dt*.38);
    camera.position.set(shake*Math.sin(t*85),1.81+shake*Math.cos(t*105),-5.25+shake*1.8);
    camera.lookAt(0,1.77,14);
    doors.forEach((d,i)=>{d.position.x=(i?1:-1)*(1.025+(1-state.doorClose)*2.01);});
    state.runners.forEach((r,i)=>{
      const a=actors[i];if(!a)return;
      a.animate(t,r);
      if(a.bounce){
        a.bounce+=dt;const b=a.bounce;
        a.root.position.set(r.x+Math.sin(i+3)*b,Math.max(0,b*6.9-6*b*b),a.origin+b*13);
        a.doll.rotation.z=b*(i%2?-7:7);a.doll.rotation.x=b*5;
        a.doll.scale.set(1+.4*Math.exp(-b*12),1-.55*Math.exp(-b*12),1);
        if(b>.13&&!a.dizzy){a.expression('dizzy');a.dizzy=true}
      }else{
        a.root.position.set(r.x+(r.type==='vacuum'?Math.sin(t*3)*.75:Math.sin(t*5+i)*.045),0,r.z);
        if(r.type==='slide'&&r.z<11&&Math.floor(t*12)!==a.dustTick){spray('dust',r.x,.14,r.z+.25,2);a.dustTick=Math.floor(t*12)}
      }
    });
    if(wedge){
      const w=wedge,g=w.g;w.age+=dt;
      if(w.fly){w.fly+=dt;g.position.z=w.fly*17;g.position.y=1+w.fly*5-3*w.fly*w.fly;g.rotation.x+=dt*12;g.rotation.z+=dt*8;}
      else{const p=Math.min(1,w.age/.32);
        g.position.set(w.x*(1-p)+Math.sin(t*85)*kick*.12,(w.type==='foot'?.47:1.28)+Math.sin(p*Math.PI)*1.1, w.fromZ*(1-p)-.17*p);
        g.rotation.set(kick*Math.cos(t*70)*.3,Math.PI*2*p,.17+kick*Math.sin(t*83)*.4);}
    }
    for(let i=particles.length-1;i>=0;i--){const p=particles[i],m=p.mesh;p.life-=dt;if(p.life<=0){scene.remove(m);particles.splice(i,1);continue}m.position.x+=p.vx*dt;m.position.y+=p.vy*dt;m.position.z+=p.vz*dt;p.vy-=dt*6;m.rotation.z+=dt*6;}
    renderer.render(scene,camera);
  }
  return {wave,frame,resize,reset,bounce,wedgeStart,tap,setFloor,
    recover(i){const a=actors[i];a.bounce=0;a.dizzy=false;a.expression('run');a.doll.scale.setScalar(1)},
    eject(){if(wedge)wedge.fly=.001;spray('star',0,1,.1,12);shake=.13},
    impact(){shake=.17;spray('spark',0,1.7,-.2,17)},
    get ok(){return !renderer.getContext().isContextLost()}};
}

import * as T from 'three';
import {RoomEnvironment} from './vendor/RoomEnvironment.js';
import {RoundedBoxGeometry} from './vendor/RoundedBoxGeometry.js';
import {mergeGeometries} from './vendor/BufferGeometryUtils.js';
import {character,preloadModels,prop} from './models.js';

function canvasTexture(w,h,paint) {
  const c=document.createElement('canvas');c.width=w;c.height=h;
  paint(c.getContext('2d',{willReadFrequently:true}),w,h);
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return tex;
}
function repeat(tex,x,y) {
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(x,y);return tex;
}
async function surfaces(renderer) {
  const loader=new T.TextureLoader();
  const [raw,mr,mn,marble,rr,rn]=await Promise.all(['metal_diff','metal_rough','metal_nor','marble_diff','marble_rough','marble_nor'].map(k=>loader.loadAsync('./assets/pbr/'+k+'.webp')));
  // Neutralize the warm patina in the supplied metal plate albedo to brushed stainless.
  const metal=canvasTexture(raw.image.width,raw.image.height,(ctx,w,h)=>{
    ctx.drawImage(raw.image,0,0,w,6);ctx.drawImage(ctx.canvas,0,0,w,6,0,0,w,h);const pixels=ctx.getImageData(0,0,w,h);
    for(let i=0;i<pixels.data.length;i+=4){
      const l=144+pixels.data[i+1]*.65;
      pixels.data[i]=l;pixels.data[i+1]=l+1;pixels.data[i+2]=l+3;
    }
    ctx.putImageData(pixels,0,0);
  });
  raw.dispose();
  marble.colorSpace=T.SRGBColorSpace;
  for (const tex of [metal,mr,mn])repeat(tex,4,.26);
  for (const tex of [marble,rr,rn])repeat(tex,2,10);
  for (const tex of [metal,mr,mn,marble,rr,rn])tex.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  const wood=canvasTexture(256,128,(c,w,h)=>{
    c.fillStyle='#523c30';c.fillRect(0,0,w,h);
    for(let i=0;i<w*2;i++){
      const x=i*.5;c.strokeStyle='rgba(22,10,7,'+(.15+.13*Math.sin(i*13.4))+')';
      c.beginPath();c.moveTo(x,0);c.bezierCurveTo(x+3,44,x-2,79,x+1,128);c.stroke();
    }
  });
  return {
    steel:new T.MeshPhysicalMaterial({map:metal,roughnessMap:mr,normalMap:mn,normalScale:new T.Vector2(.025,.035),metalness:.90,roughness:.26,clearcoat:.22,envMapIntensity:1.45}),
    marble:new T.MeshStandardMaterial({map:marble,roughnessMap:rr,normalMap:rn,normalScale:new T.Vector2(.32,.32),roughness:.22,metalness:.06,envMapIntensity:1.1}),
    walnut:new T.MeshStandardMaterial({map:repeat(wood,2,1),roughness:.47}),
  };
}

// Batch stationary architecture by material. Each runner keeps an independent rig.
function batch(group) {
  const buckets=new Map();
  for(const mesh of [...group.children]){
    mesh.updateMatrix();
    const geo=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone();
    geo.applyMatrix4(mesh.matrix);geo.clearGroups();
    if(!buckets.has(mesh.material))buckets.set(mesh.material,[]);
    buckets.get(mesh.material).push(geo);
    group.remove(mesh);mesh.geometry.dispose();
  }
  for(const [mat,parts] of buckets){
    group.add(new T.Mesh(mergeGeometries(parts),mat));
    for(const part of parts)part.dispose();
  }
}

export async function makeScene(canvas,onProgress) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(47,1,.04,65);
  scene.background=new T.Color('#bdc9ce');scene.fog=new T.FogExp2('#b9c1c1',.032);
  const pmrem=new T.PMREMGenerator(renderer), room=new RoomEnvironment();
  scene.environment=pmrem.fromScene(room,.04).texture;room.dispose();pmrem.dispose();
  const [m]=await Promise.all([surfaces(renderer),preloadModels(onProgress)]);
  function standard(color,roughness,metalness=0){return new T.MeshStandardMaterial({color,roughness,metalness})}
  const trim=standard('#c4c9cd',.21,.95),bronze=standard('#ae8660',.32,.84),rubber=standard('#171b20',.7),
    stone=standard('#c7b8a7',.72),slate=standard('#373b40',.39,.24),plaster=standard('#e0dbd2',.67),
    glass=new T.MeshPhysicalMaterial({color:0xbacbd1,roughness:.12,metalness:.26,transparent:true,opacity:.16,depthWrite:false}),
    strip=new T.MeshStandardMaterial({color:0xffecc3,emissive:0xffd095,emissiveIntensity:2.1}),
    daylight=new T.MeshBasicMaterial({color:0xd4e4ee});
  let architecture=new T.Group();scene.add(architecture);
  function box(mat,x,y,z,w,h,d,r=0,parent=architecture){
    const geo=r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d);
    const mesh=new T.Mesh(geo,mat);mesh.position.set(x,y,z);parent.add(mesh);return mesh;
  }
  function panel(mat,x,y,z,w,h,rx=0,ry=0){
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),mat);mesh.position.set(x,y,z);mesh.rotation.set(rx,ry,0);architecture.add(mesh);return mesh;
  }

  box(plaster,0,3.34,13,6,.16,26);
  box(stone,2.88,1.85,13,.16,3.7,26);
  box(m.walnut,2.78,.5,13,.1,.95,26);
  box(bronze,2.71,.98,13,.06,.025,26);
  box(slate,2.72,.077,13,.07,.15,26);
  box(daylight,-8,3,13,.12,15,42);
  box(glass,-2.87,1.65,13,.025,3.3,26);
  const skyline=[standard('#83969f',.85),standard('#a1afb6',.8)];
  for(let i=0;i<14;i++){
    const z=i*2.0-1,h=2+Math.sin(i*31)*1.1;
    box(skyline[i%2],-5.1-(i%3)*.7,h/2-1,z,1.2,h,1.6);
    for(let j=0;j<4;j++)box(trim,-4.48-(i%3)*.7,h-1-j*.4,z,.012,.025,1.55);
  }
  const officeGlass=new T.MeshPhysicalMaterial({color:0x283337,roughness:.16,metalness:.63,clearcoat:.65});
  const plaque=canvasTexture(240,96,(c)=>{
    c.fillStyle='#363330';c.fillRect(0,0,240,96);c.fillStyle='#f4ddbb';
    c.font='600 49px sans-serif';c.fillText('會議室',24,62);
  });
  const plaqueMat=new T.MeshBasicMaterial({map:plaque});
  for(let z=1;z<26;z+=3.1){
    box(trim,-2.82,1.68,z,.09,3.36,.065);
    box(slate,-2.78,.09,z+1.52,.16,.18,3.1);
    box(stone,2.70,1.65,z,.23,3.3,.26);
    box(slate,2.74,1.22,z+1.48,.18,2.44,1.13);
    box(m.walnut,2.71,1.18,z+1.48,.16,2.34,1.01);
    box(officeGlass,2.617,1.71,z+1.48,.018,1.09,.77);
    box(bronze,2.61,1.18,z+1.48,.018,.018,.80);
    panel(plaqueMat,2.767,1.61,z+.68,.31,.122,0,-Math.PI/2);
    // Walnut battens and brass wall washers throw a scallop of light onto each bay.
    for(let j=0;j<6;j++)box(m.walnut,2.74,1.76,z+2.22+j*.072,.085,2.98,.047);
    box(bronze,2.63,1.82,z+2.41,.095,.43,.14,.023);
    box(strip,2.629,2.04,z+2.41,.10,.016,.14);
    box(slate,-2.69,.22,z+1.52,.13,.44,3.1);
    box(bronze,2.58,1.01,z+1.15,.065,.035,.13);
    box(slate,0,3.23,z,1.45,.065,.41);
    box(strip,0,3.19,z,1.38,.014,.34);
  }
  box(trim,-2.81,1.05,13,.075,.038,26);
  for(const x of [-2.59,2.5])box(strip,x,3.20,13,.026,.02,26);
  box(stone,0,1.66,26,5.8,3.32,.2);
  for(const side of [-1,1])box(m.walnut,side*.55,1.21,25.83,1.07,2.42,.14);
  batch(architecture);
  const hall=architecture;
  architecture=new T.Group();scene.add(architecture);
  for (const x of [-2.48,2.48])box(bronze,x,.004,13,.018,.004,26);
  const floor=panel(m.marble,0,0,13,5.8,26,-Math.PI/2);
  // Cab, recessed sill and layered jamb. The camera looks out from inside the car.
  box(slate,0,-.072,-2.35,4.4,.14,4.7);
  for(const x of [-1.17,1.17])box(bronze,x,.002,-2.41,.017,.007,4.4);
  box(bronze,0,.003,-.43,2.36,.006,.016);
  box(m.steel,0,-.021,-.06,2.85,.058,.44,.012);
  for(let i=0;i<5;i++)box(rubber,0,.012,-.24+i*.083,2.7,.009,.019);
  for(const side of [-1,1]){
    box(m.walnut,side*1.65,1.4,-2.3,.15,2.8,4.6);
    for(const z of [-.54,-1.65,-2.75])box(bronze,side*1.567,1.4,z,.022,2.8,.018);
    box(trim,side*1.49,.84,-2.21,.056,.056,3.95,.027);
    for(const z of [-.44,-2.4])box(trim,side*1.54,.84,z,.1,.035,.047);
    box(m.steel,side*1.41,1.37,-.06,.31,2.74,.23,.028);
    box(trim,side*1.25,1.31,-.115,.055,2.61,.21,.011);
    box(rubber,side*1.205,1.30,-.015,.045,2.6,.08);
    box(strip,side*1.55,1.37,-.214,.012,2.56,.017);
    box(bronze,side*1.51,1.37,-.209,.021,2.66,.016);
  }
  box(m.walnut,0,2.92,-2.1,3.45,.11,4.4);
  for(const x of [-1.39,1.39])box(strip,x,2.86,-2,.032,.023,4);
  for (const x of [-.88,.88]){
    box(trim,x,2.85,-.76,.22,.04,.22,.025);box(strip,x,2.825,-.76,.15,.016,.15,.025);
  }
  box(m.steel,0,2.765,-.065,3.02,.40,.26,.024);
  box(rubber,0,2.553,-.06,2.47,.046,.16);
  box(trim,0,2.751,-.216,.79,.218,.052,.024);
  const led=canvasTexture(224,48,()=>{}),ctx=led.image.getContext('2d');
  const ledInk=new T.MeshBasicMaterial({map:led,toneMapped:false});
  panel(ledInk,0,2.75,-.245,.75,.179,0,Math.PI);
  const digits=['111101101101111','010110010010111','111001111100111','111001111001111','101101111001001','111100111001111','111100111101111','111001001001001','111101111101111','111101111001111'];
  function setFloor(f){
    ctx.fillStyle='#120f10';ctx.fillRect(0,0,224,48);
    const label=String(f).padStart(2,'0'),glyphs=['0010001110111110010000100',digits[+label[0]],digits[+label[1]]];
    for(let row=0;row<5;row++)for(let col=0;col<26;col++){
      const i=col-4;
      const on=(i>=0&&i<5&&glyphs[0][row*5+i]==='1')||(i>=8&&i<11&&glyphs[1][row*3+i-8]==='1')||(i>=13&&i<16&&glyphs[2][row*3+i-13]==='1');
      ctx.fillStyle=on?'#ffae48':'#35251f';ctx.beginPath();ctx.arc(12+col*8,8+row*8,on?3.15:1.1,0,Math.PI*2);ctx.fill();
    }
    led.needsUpdate=true;
  }
  setFloor(1);batch(architecture);
  const doors=[-1,1].map(side=>{
    const door=new T.Group();scene.add(door);
    box(m.steel,0,1.28,.07,1.23,2.56,.102,.015,door);
    box(trim,-side*.599,1.28,.005,.02,2.56,.042,.007,door);
    box(rubber,-side*.618,1.28,.038,.027,2.56,.095,.006,door);
    batch(door);return door;
  });
  scene.add(new T.HemisphereLight(0xd6e6f4,0x796454,.56));
  const sun=new T.DirectionalLight(0xffead1,1.24);sun.position.set(-7,7,-4);scene.add(sun);
  for(const z of [-2,3,11,20]){
    const light=new T.PointLight(0xffd4a6,z<0?8:15,8,2);light.position.set(.2,2.88,z);scene.add(light);
  }
  scene.environmentIntensity=.74;
  scene.environmentRotation.y=.73;
  // The lobby is static. Capture its planar reflection once per camera resize,
  // then sample it on the PBR floor, with stronger reflection at grazing angles.
  const reflectionScene=new T.Scene();
  reflectionScene.background=scene.background;reflectionScene.fog=scene.fog;
  reflectionScene.environment=scene.environment;reflectionScene.environmentIntensity=scene.environmentIntensity;
  reflectionScene.environmentRotation.copy(scene.environmentRotation);
  reflectionScene.add(hall.clone());
  scene.children.filter(o=>o.isLight).forEach(o=>reflectionScene.add(o.clone()));
  const mirrorTarget=new T.WebGLRenderTarget(192,256,{type:T.HalfFloatType});
  const mirrorCamera=new T.PerspectiveCamera(),mirrorProjection=new T.Matrix4();
  floor.material.onBeforeCompile=shader=>{
    shader.uniforms.hallReflection={value:mirrorTarget.texture};
    shader.uniforms.hallProjection={value:mirrorProjection};
    shader.vertexShader='uniform mat4 hallProjection; varying vec4 hallUV;\n'+shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\nhallUV = hallProjection * modelMatrix * vec4(transformed, 1.0);');
    shader.fragmentShader='uniform sampler2D hallReflection; varying vec4 hallUV;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 uvMirror = hallUV.xy / hallUV.w * 0.5 + 0.5;
      float grazing = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
      vec3 reflectedHall = texture2D(hallReflection, uvMirror + normal.xy * 0.0012).rgb;
      outgoingLight = mix(outgoingLight, reflectedHall, 0.13 + 0.35 * pow(grazing, 2.0));
      #include <opaque_fragment>`);
  };
  const rim=new T.SpotLight(0xfa1837,0,6,.83,.55);scene.add(rim,rim.target);
  const shadowTex=canvasTexture(64,64,(c)=>{
    const gradient=c.createRadialGradient(32,32,0,32,32,32);
    gradient.addColorStop(0,'rgba(20,12,10,.55)');gradient.addColorStop(.4,'rgba(23,16,13,.32)');
    gradient.addColorStop(1,'rgba(26,20,17,0)');c.fillStyle=gradient;c.fillRect(0,0,64,64);
  });
  const contact=new T.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false});
  const airShadow=contact.clone();airShadow.opacity=.43;
  const shadowGeo=new T.PlaneGeometry(1.02,1.04);
  const fxGeo={spark:new T.BoxGeometry(.016,.08,.014),feather:new T.SphereGeometry(.07,8,4),dust:new T.IcosahedronGeometry(.035,0)};
  const fxMat=[new T.MeshBasicMaterial({color:0xffcc70}),new T.MeshBasicMaterial({color:0xf1ede3})];
  const actors=[],particles=[];let wedge=null,shake=0,kick=0,time=0;
  const lane=x=>x*.6,depth=z=>z*.56;
  function reset(){
    for(const a of actors){scene.remove(a.root,a.shadow);a.dispose()}
    actors.length=0;
    if(wedge){scene.remove(wedge.g);wedge=null}
    for(const p of particles)scene.remove(p.mesh);
    particles.length=0;rim.intensity=0;shake=kick=0;
  }
  function wave(s){
    reset();setFloor(s.floor);
    s.runners.forEach((r,i)=>{
      const a=character(r.type,i);a.shadow=new T.Mesh(shadowGeo,r.type==='shark'||r.type==='stork'?airShadow:contact);a.shadow.rotation.x=-Math.PI/2;
      scene.add(a.root,a.shadow);actors.push(a);
    });
  }
  function spray(type,x,y,z,count){
    for(let i=0;i<count&&particles.length<50;i++){
      const mesh=new T.Mesh(fxGeo[type],fxMat[type==='spark'?0:1]);
      mesh.position.set(x,y,z);if(type==='feather')mesh.scale.set(.47,1.75,.18);
      scene.add(mesh);particles.push({mesh,life:.3+Math.random()*.5,vx:(Math.random()-.5)*2.7,vy:1+Math.random()*2.5,vz:(Math.random()-.35)*2.5});
    }
  }
  function bounce(index,r){
    const a=actors[index];if(!a||a.bounce)return;
    a.bounce=.001;a.origin=a.root.position.z;
    spray(r.type==='stork'?'feather':'spark',lane(r.x),1.15,a.origin,14);
  }
  function wedgeStart(type,index,fromZ){
    if(type==='shark')return; // Its animated nose is the wedge.
    const a=actors[index],g=prop(type);
    const origin=new T.Vector3(a.root.position.x,.14,depth(fromZ));
    if(a.carry){a.carry.getWorldPosition(origin);a.carry.visible=false}
    scene.add(g);wedge={g,type,origin,age:0,fly:0};
  }
  let lastWidth=0,lastHeight=0;
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h||(w===lastWidth&&h===lastHeight))return;
    lastWidth=w;lastHeight=h;
    renderer.setSize(w,h,false);camera.aspect=w/h;
    camera.fov=2*Math.atan(Math.max(1.6,1.57/camera.aspect)/3.6)*180/Math.PI;
    camera.updateProjectionMatrix();
    mirrorCamera.copy(camera);mirrorCamera.position.set(0,-1.40,-3.6);mirrorCamera.up.set(0,-1,0);
    mirrorCamera.lookAt(0,-1.32,11);mirrorCamera.updateMatrixWorld();
    mirrorProjection.multiplyMatrices(mirrorCamera.projectionMatrix,mirrorCamera.matrixWorldInverse);
    renderer.setRenderTarget(mirrorTarget);renderer.render(reflectionScene,mirrorCamera);renderer.setRenderTarget(null);
  }
  new ResizeObserver(resize).observe(canvas);resize();
  function frame(dt,s){
    time+=dt;kick=Math.max(0,kick-dt*5);shake=Math.max(0,shake-dt*.4);
    const rumble=s.floor===5&&s.phase==='run'?.028*Math.max(0,1-s.runners[0].z/19)*Math.pow(Math.abs(Math.cos(time*4)),8):0;
    camera.position.set(shake*Math.sin(time*85),1.40+(shake+rumble)*Math.cos(time*89),-3.6+shake);camera.lookAt(0,1.32,11);
    doors.forEach((d,i)=>d.position.x=(i?1:-1)*(.628+(1-s.doorClose)*1.20));
    s.runners.forEach((r,i)=>{
      const a=actors[i];const z=depth(r.z),x=r.type==='stork'?r.x*.81:lane(r.x);a.root.position.set(x,0,z);
      if(a.bounce){
        a.bounce+=dt;const b=a.bounce;
        a.root.position.set(x+Math.sin(i+3)*b,Math.max(0,b*5-4.7*b*b),a.origin+b*7.3);
        a.doll.rotation.set(b*4.3,0,b*(i%2?-4:4));a.doll.scale.set(1+.19*Math.exp(-b*13),1-.31*Math.exp(-b*13),1);
      }
      a.animate(dt,time,r,s.jammed&&s.jamIndex===i);
      a.shadow.position.set(a.root.position.x,.018+i*.001,a.root.position.z);
      if(r.type==='boss'){
        rim.intensity=48;rim.position.set(x+.8,2.75,z+1.1);rim.target.position.set(x,1.05,z);
      }
      if(r.type==='slide'&&r.z<8&&a.dustTick!==Math.floor(time*9)){spray('dust',x,.08,z+.3,2);a.dustTick=Math.floor(time*9)}
    });
    if(wedge){
      const w=wedge,g=w.g;w.age+=dt;
      if(w.fly){w.fly+=dt;g.position.z=w.fly*10;g.position.y=1+w.fly*4-3*w.fly*w.fly;g.rotation.x+=dt*12;g.rotation.z+=dt*8;}
      else{const p=Math.min(1,w.age/.32);
        const height=w.type==='foot'?.14:1.08;
        g.position.set(w.origin.x*(1-p)+Math.sin(time*85)*kick*.08,
          T.MathUtils.lerp(w.origin.y,height,p)+Math.sin(p*Math.PI)*.76,w.origin.z*(1-p)-.12*p);
        g.rotation.set(kick*Math.cos(time*70)*.3,Math.PI*2*p+(w.type==='foot'?1.26:.21),.12+kick*Math.sin(time*83)*.35);}
    }
    for(let i=particles.length-1;i>=0;i--){
      const p=particles[i],m=p.mesh;p.life-=dt;if(p.life<=0){scene.remove(m);particles.splice(i,1);continue}
      m.position.x+=p.vx*dt;m.position.y+=p.vy*dt;m.position.z+=p.vz*dt;p.vy-=dt*6;m.rotation.z+=dt*5;
    }
    renderer.render(scene,camera);
  }
  return {wave,frame,resize,reset,bounce,wedgeStart,setFloor,
    tap(jammed,amount){kick=jammed?1:.34;shake=jammed?.037:.012;spray('spark',(1-amount)*1.18,.7+Math.random()*.55,-.13,jammed?8:3)},
    recover(i){const a=actors[i];a.bounce=0;a.doll.scale.setScalar(1);a.doll.rotation.set(0,0,0)},
    eject(){if(wedge)wedge.fly=.001;spray('spark',0,1,.1,12);shake=.13},
    impact(){shake=.12;spray('spark',0,1.35,-.2,14)},
    get ok(){return !renderer.getContext().isContextLost()}};
}

import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {DRACOLoader} from 'three/examples/jsm/loaders/DRACOLoader.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {Reflector} from 'three/examples/jsm/objects/Reflector.js';
import {RGBELoader} from 'three/examples/jsm/loaders/RGBELoader.js';
import trackBytes from '../assets/track.hdr';
import modelBytes from '../assets/ferrari.glb';
import decoderSource from '../assets/draco_decoder.txt';
import {clamp,segment} from './story.js';

const steel=new T.MeshStandardMaterial({color:0x899399,metalness:.96,roughness:.28});
const graphite=new T.MeshStandardMaterial({color:0x12181b,metalness:.75,roughness:.33});
const copper=new T.MeshStandardMaterial({color:0x9b7052,metalness:.95,roughness:.26});
const ceramic=new T.MeshStandardMaterial({color:0x414a4e,metalness:.55,roughness:.6});
const acid=new T.MeshStandardMaterial({color:0xb8d98c,metalness:.55,roughness:.25,emissive:0x9aa85f,emissiveIntensity:.15});
const mesh=(g,m,p=[0,0,0],parent)=>{const o=new T.Mesh(g,m);o.position.set(...p);o.castShadow=true;o.receiveShadow=true;parent?.add(o);return o;};
const box=(w,h,d,m,p,g)=>mesh(new T.BoxGeometry(w,h,d),m,p,g);
const ring=(r,w,m,p,g)=>{const o=mesh(new T.TorusGeometry(r,w,12,96),m,p,g);o.rotation.y=Math.PI/2;return o;};
const cylinder=(r,h,m,p,g,n=64)=>{const o=mesh(new T.CylinderGeometry(r,r,h,n),m,p,g);o.rotation.z=Math.PI/2;return o;};
function gear(n,r,depth,m,p,parent){
  const s=new T.Shape();for(let i=0;i<n;i++)for(const [off,rad] of [[0,r*.94],[.2,r],[.55,r],[.75,r*.94]]){const a=(i+off)*2*Math.PI/n;i===0&&off===0?s.moveTo(rad*Math.cos(a),rad*Math.sin(a)):s.lineTo(rad*Math.cos(a),rad*Math.sin(a));}s.closePath();const hole=new T.Path();hole.absarc(0,0,r*.25,0,Math.PI*2,true);s.holes.push(hole);const geo=new T.ExtrudeGeometry(s,{depth,bevelEnabled:true,bevelSegments:2,bevelSize:.006,bevelThickness:.006});geo.translate(0,0,-depth/2);geo.rotateY(Math.PI/2);return mesh(geo,m,p,parent);
}

export async function makeMachine(renderer,scene){
  const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment();
  const studioEnv=pmrem.fromScene(room,.04).texture;scene.environment=studioEnv;room.dispose();
  const hdr=new RGBELoader().parse(trackBytes.buffer);
  const track=new T.DataTexture(hdr.data,hdr.width,hdr.height,T.RGBAFormat,T.HalfFloatType);track.mapping=T.EquirectangularReflectionMapping;track.colorSpace=T.LinearSRGBColorSpace;track.flipY=true;track.minFilter=T.LinearFilter;track.magFilter=T.LinearFilter;track.needsUpdate=true;
  const trackEnv=pmrem.fromEquirectangular(track).texture;pmrem.dispose();
  const rig=new T.Group();scene.add(rig);
  const decoder=new DRACOLoader().setDecoderConfig({type:'js'}).setWorkerLimit(2);
  // The decoder and GLB are bundled so double-click playback needs no fetch or CDN.
  decoder._loadLibrary=()=>Promise.resolve(decoderSource);
  const gltf=await new GLTFLoader().setDRACOLoader(decoder).parseAsync(modelBytes.buffer,'');
  decoder.dispose();
  const car=gltf.scene;rig.add(car);
  const paint=new T.MeshPhysicalMaterial({color:0x778183,metalness:.94,roughness:.23,clearcoat:1,clearcoatRoughness:.12});
  const glass=new T.MeshPhysicalMaterial({color:0x1c2b31,metalness:.25,roughness:.08,transparent:true,opacity:.62,clearcoat:1});
  car.traverse(o=>{if(!o.isMesh)return;o.castShadow=true;o.receiveShadow=true;if(o.name==='body')o.material=paint;else if(o.name==='glass')o.material=glass;else if(/brake/.test(o.name)){o.material=ceramic.clone();o.material.emissive=new T.Color(0xba2930);o.material.emissiveIntensity=0;}else if(/lights_red/.test(o.name)){o.material=o.material.clone();o.material.emissive=new T.Color(0xdc1f34);o.material.emissiveIntensity=.45;} });
  const bb=new T.Box3().setFromObject(car);car.position.y-=bb.min.y;
  const shell=car.getObjectByName('main');const shellOrigin=shell.position.clone(),shellRotation=shell.quaternion.clone();
  const wheels=['wheel_fl','wheel_fr','wheel_rl','wheel_rr'].map(n=>car.getObjectByName(n));
  const wheelOrigins=wheels.map(o=>o.position.clone()),wheelRotations=wheels.map(o=>o.rotation.x);
  const mechanical=new T.Group();rig.add(mechanical);
  const pack=new T.Group();mechanical.add(pack);pack.position.set(0,.24,.25);
  box(1.5,.12,2.5,graphite,[0,0,0],pack);
  for(let row=0;row<12;row++)for(let col=0;col<8;col++){
    const x=-.63+col*.18,z=-1.07+row*.194;
    box(.15,.10,.165,steel,[x,.1,z],pack);
    box(.125,.008,.13,acid,[x,.155,z],pack);
    for(const dz of [-.044,.044])cylinder(.011,.006,copper,[x,.161,z+dz],pack,12).rotation.set(0,0,0);
  }
  const cover=box(1.52,.035,2.52,graphite,[0,.19,0],pack);
  for(const x of [-.78,.78])for(let z=-1.1;z<1.2;z+=.19)cylinder(.018,.04,steel,[x,.04,z],pack,6).rotation.set(0,0,0);
  const motor=new T.Group();mechanical.add(motor);motor.position.set(0,.65,-.2);
  const casing=new T.Group();motor.add(casing);
  for(let i=0;i<18;i++)ring(.35,.018,steel,[-.3+i*.035,0,0],casing);
  const endA=cylinder(.38,.06,graphite,[-.4,0,0],motor),endB=cylinder(.38,.06,graphite,[.4,0,0],motor);
  for(const x of [-.44,.44])for(let i=0;i<12;i++){const a=i/12*Math.PI*2;cylinder(.023,.10,steel,[x,.3*Math.cos(a),.3*Math.sin(a)],motor,6);}
  const stator=new T.Group();motor.add(stator);
  ring(.32,.026,steel,[0,0,0],stator);
  for(let i=0;i<36;i++){
    const a=i/36*Math.PI*2;
    const coil=box(.54,.05,.05,copper,[0,.29*Math.cos(a),.29*Math.sin(a)],stator);coil.rotation.x=a;
    for(let j=0;j<5;j++){const c=ring(.036,.006,copper,[-.2+j*.10,.29*Math.cos(a),.29*Math.sin(a)],stator);c.rotation.x=a;}
  }
  const rotor=new T.Group();motor.add(rotor);cylinder(.22,.58,graphite,[0,0,0],rotor);cylinder(.055,1.5,steel,[0,0,0],rotor);
  for(let i=0;i<16;i++){const a=i*Math.PI/8;const m=box(.5,.027,.075,i%2?steel:acid,[0,.225*Math.cos(a),.225*Math.sin(a)],rotor);m.rotation.x=a;}
  const reduction=new T.Group();motor.add(reduction);reduction.position.x=.72;
  const big=gear(45,.28,.10,steel,[0,-.13,0],reduction),small=gear(15,.095,.10,copper,[0,.23,0],reduction);
  cylinder(.065,.55,steel,[.11,-.13,0],reduction);
  const bus=new T.Group();mechanical.add(bus);
  for(const x of [-.6,.6]){const pts=[new T.Vector3(x,.4,-.2),new T.Vector3(x,.35,.3),new T.Vector3(x,.34,1.3)];mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),32,.018,8,false),acid,[0,0,0],bus);}
  const wheelDetail=new T.Group();rig.add(wheelDetail);wheelDetail.position.set(.85,.35,-1.15);
  const disc=new T.Group();wheelDetail.add(disc);
  const discMat=new T.MeshStandardMaterial({color:0x636c70,roughness:.37,metalness:.92,emissive:0xde283c,emissiveIntensity:0});
  cylinder(.255,.025,discMat,[0,0,0],disc);cylinder(.105,.055,steel,[0,0,0],disc);
  for(let i=0;i<64;i++){const a=i*Math.PI/32;for(const r of [.18,.215])cylinder(.006,.027,graphite,[0,r*Math.cos(a),r*Math.sin(a)],disc,6);}
  const caliper=box(.10,.12,.29,new T.MeshStandardMaterial({color:0x591925,metalness:.6,roughness:.3}),[0,.20,0],wheelDetail);
  for(let i=0;i<6;i++)cylinder(.016,.04,steel,[.055,.16+(i%3)*.025,-.075+Math.floor(i/3)*.15],wheelDetail,12);
  const brain=new T.Group();scene.add(brain);brain.position.set(1,1.4,0);
  const plates=[];for(let i=0;i<5;i++){
    const plate=new T.Group();brain.add(plate);plates.push(plate);
    box(1.65,.045,1.35,graphite,[0,0,0],plate);
    for(let r=0;r<7;r++)for(let c=0;c<9;c++){box(.09,.015,.09,steel,[-.64+c*.16,.032,-.48+r*.16],plate);}
    for(let c=0;c<11;c++)box(.016,.004,1.18,acid,[-.7+c*.14,.025,0],plate);
    for(const x of [-.76,.76])for(const z of [-.6,.6])cylinder(.022,.10,steel,[x,.04,z],plate,6).rotation.z=0;
  }
  const particles=new T.Group();mechanical.add(particles);const sparks=[];
  for(let i=0;i<32;i++){const p=mesh(new T.SphereGeometry(.022,6,6),acid,[0,0,0],particles);sparks.push(p);}
  const floor=mesh(new T.PlaneGeometry(200,200),new T.MeshStandardMaterial({color:0x171c20,roughness:.42,metalness:.6}),[0,-.02,0],scene);floor.rotation.x=-Math.PI/2;
  const reflection=new Reflector(new T.PlaneGeometry(32,32),{textureWidth:1024,textureHeight:1024,color:0x333b40});reflection.rotation.x=-Math.PI/2;reflection.position.y=-.018;scene.add(reflection);
  // Faint physical floor marks keep the visual scale grounded in metres.
  const marks=new T.Group();scene.add(marks);for(let i=-30;i<=30;i++){box(.06,.005,1.9,ceramic,[2.8,-.005,i*3.7],marks);box(.06,.005,1.9,ceramic,[-2.8,-.005,i*3.7],marks);}
  const rails=new T.Group();scene.add(rails);
  const lum=new T.MeshBasicMaterial({color:0xb3c4d1});for(const x of [-7,7])for(let i=-3;i<=3;i++){box(.04,.04,6,lum,[x,3,i*8],rails);box(.055,3,.055,graphite,[x,1.5,i*8],rails);}
  const key=new T.DirectionalLight(0xf0f2ee,4);key.position.set(3,7,-4);key.castShadow=true;key.shadow.mapSize.set(2048,2048);Object.assign(key.shadow.camera,{left:-9,right:9,top:9,bottom:-9,near:.1,far:25});key.shadow.bias=-.0003;scene.add(key);
  const rim=new T.DirectionalLight(0x9bc4d1,2.5);rim.position.set(-5,3,4);scene.add(rim);scene.add(new T.HemisphereLight(0xc4d1da,0x11151c,1.25));
  const spot=new T.PointLight(0xd5efaf,12,7,2);spot.position.set(0,1.5,-1);scene.add(spot);
  const skid=new T.Group();scene.add(skid);const skidMat=new T.MeshStandardMaterial({color:0x050607,roughness:.95,transparent:true,opacity:.8});
  for(const x of [-.8,.8]){const points=[];for(let i=0;i<90;i++){const a=i/90*1.7;points.push(new T.Vector3(x+Math.sin(a)*4,.004,2+i/90*11));}mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),90,.07,4,false),skidMat,[0,0,0],skid);}
  const smokeGeo=new T.BufferGeometry(),smokePositions=new Float32Array(64*3);smokeGeo.setAttribute('position',new T.BufferAttribute(smokePositions,3));
  const smoke=new T.Points(smokeGeo,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{opacity:{value:0}},vertexShader:'void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=260./max(1.,-p.z);gl_Position=projectionMatrix*p;}',fragmentShader:'uniform float opacity;void main(){float r=length(gl_PointCoord-.5);float a=exp(-r*r*18.)*smoothstep(.5,.25,r)*opacity;gl_FragColor=vec4(.55,.60,.64,a);}'}));smoke.frustumCulled=false;scene.add(smoke);
  function state(mode,time){
    const explode=['explode','lab'].includes(mode)?1:0;
    return {explode:explode*segment(time,.4,5),shell:['motor','pack','brain'].includes(mode)?1:explode*segment(time,0,4),motor:mode==='motor'?segment(time,.3,6):0,pack:mode==='pack'?segment(time,.5,5):0,brain:mode==='brain'?segment(time,0,5):0,drift:mode==='drift'?1:0,heat:mode==='brake'?1:0};
  }
  function update(a,b,f,time,local){
    const from=state(a,Math.max(local,10)),to=state(b,local),v={};for(const k in to)v[k]=from[k]+(to[k]-from[k])*f;
    rig.rotation.y=v.drift*(.45+.12*Math.sin(time*.45));rig.position.x=v.drift*Math.sin(time*.33)*.45;rig.position.z=v.drift*Math.cos(time*.33)*.25;
    shell.position.copy(shellOrigin);shell.position.y+=v.shell*(2.6+Math.max(v.motor,v.pack,v.brain)*3);
    shell.quaternion.copy(shellRotation).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),v.shell*.06));
    wheels.forEach((w,i)=>{w.position.copy(wheelOrigins[i]);w.position.x+=(i===0||i===2?-1:1)*v.explode*1.05;w.position.y+=v.explode*.22;w.rotation.x=wheelRotations[i]+time*v.drift*2.6;});
    car.traverse(o=>{if(o.isMesh&&o.material.emissive&&/brake/.test(o.name))o.material.emissiveIntensity=v.heat*1.6;});
    mechanical.visible=v.shell>.05;mechanical.position.y=v.explode*.32;
    motor.position.x=v.motor*.4;motor.position.y=.65+v.motor*.65;
    casing.position.x=-v.motor*1.0;endA.position.x=-.4-v.motor*1.7;endB.position.x=.4+v.motor*1.1;
    stator.position.x=-v.motor*.40;rotor.rotation.x=time*.55;reduction.position.x=.72+v.motor*.4;big.rotation.x=-time*.18;small.rotation.x=time*.54;
    pack.position.y=.24+v.pack*.40;cover.position.y=.19+v.pack*.9;cover.rotation.z=v.pack*.13;
    disc.rotation.x=time*(v.drift*3+.08);discMat.emissiveIntensity=v.heat*1.8;wheelDetail.position.x=.85+v.explode*.7;
    brain.visible=v.brain>.001;brain.scale.setScalar(.2+.8*v.brain);plates.forEach((o,i)=>{const p=segment(local,.35+i*.35,4.5);o.position.y=i*.22+v.brain*p*(i-2)*.42;o.rotation.y=v.brain*(i-2)*.09;});
    sparks.forEach((o,i)=>{const z=((time*.24+i/32)%1)*2.4-1.2;o.position.set(.6,.43,z);o.visible=v.shell>.2&&v.brain<.1;});
    const outdoors=v.drift>.65;
    scene.background=outdoors?track:new T.Color(0x080b0f);scene.environment=outdoors?trackEnv:studioEnv;scene.backgroundIntensity=.45;
    floor.material.color.set(outdoors?0x3b3e40:0x171c20);floor.material.roughness=outdoors?.96:.42;floor.material.metalness=outdoors?.05:.6;
    reflection.visible=!outdoors&&renderer.shadowMap.enabled;rails.visible=!outdoors;
    skid.visible=v.drift>.01;marks.position.z=(time*3*v.drift)%3.7;skidMat.opacity=v.drift*.6;
    smoke.visible=v.drift>.01;smoke.material.uniforms.opacity.value=v.drift*.14;
    for(let i=0;i<64;i++){const age=(time*.17+i/64)%1;smokePositions[i*3]=(i%2?-.85:.85)+Math.sin(i*1.7+age)*age*1.8;smokePositions[i*3+1]=.35+age*1.3;smokePositions[i*3+2]=1.6+age*5;}
    smokeGeo.attributes.position.needsUpdate=true;
    paint.color.set(v.heat>.5?0x525c62:0x778183);
  }
  return {rig,car,update,reflection,key,state};
}

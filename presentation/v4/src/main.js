import * as T from 'three';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js';
import {ShaderPass} from 'three/examples/jsm/postprocessing/ShaderPass.js';
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js';
import {makeMachine} from './machine.js';
import {scenes,cameraPoses,clamp,smooth,phaseAt} from './story.js';
import {detailHTML} from './content.js';

const $=s=>document.querySelector(s),query=new URLSearchParams(location.search);
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const DURATION=reduced?.25:7.5;
const FREEZE=query.has('t')?Math.max(0,Number(query.get('t'))||0):null;
let current=clamp(Number(query.get('s'))||0,0,scenes.length-1)|0;
let previous=current,transition= DURATION,local=0,clock=0,paused=false,lite=query.has('lite');
let wheelGate=0,touchY=0,started=false,livePose=null,startPose=null;
const mouse=new T.Vector2();
const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,lite?1:1.7));renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=!lite;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.95;
document.body.prepend(renderer.domElement);renderer.domElement.setAttribute('aria-label','Cinematic automotive scene');
const world=new T.Scene();world.background=new T.Color(0x080b0f);world.fog=new T.FogExp2(0x080b0f,.022);
const camera=new T.PerspectiveCamera(42,innerWidth/innerHeight,.03,200);
const composer=new EffectComposer(renderer);composer.addPass(new RenderPass(world,camera));
const grade=new ShaderPass({uniforms:{tDiffuse:{value:null},time:{value:0}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`uniform sampler2D tDiffuse;uniform float time;varying vec2 vUv;
float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec3 c=texture2D(tDiffuse,vUv).rgb;float v=smoothstep(.85,.28,length((vUv-.5)*vec2(1.,.8)));c*=.75+.25*v;c+=(hash(gl_FragCoord.xy+fract(time)*97.)-.5)*.0006;gl_FragColor=vec4(c,1.);}`});
composer.addPass(grade);composer.addPass(new OutputPass());

function renderText(){
  const s=scenes[current];$('#story').innerHTML=`<section class="scene ${s.layout||''}"><${current===0?'h1':'h2'} class="motion">${s.title}</${current===0?'h1':'h2'}>${s.body?`<p class="motion">${s.body}</p>`:''}${detailHTML(s.detail,window.DECK)}</section>`;
  $('#chapter').textContent=s.act;$('#source').textContent=s.source;$('#counter').textContent=`${String(current+1).padStart(2,'0')} / ${scenes.length}`;
  $('#progress i').style.transform=`scaleX(${(current+1)/scenes.length})`;
  $('#speaker').textContent=s.notes;$('#prev').disabled=current===0;$('#next').disabled=current===scenes.length-1;
  if(FREEZE!==null)document.getAnimations().forEach(a=>{a.pause();a.currentTime=FREEZE*1000;});
}
function go(index){
  if(!started||(FREEZE===null&&transition<DURATION*.85))return;
  const next=clamp(index,0,scenes.length-1)|0;if(next===current)return;
  startPose=livePose?{p:livePose.p.clone(),l:livePose.l.clone(),fov:livePose.fov}:null;
  previous=current;current=next;transition=0;local=0;renderText();
  const u=new URL(location.href);u.searchParams.set('s',current);history.replaceState(null,'',u);
}
function replay(){local=0;transition=0;previous=current;startPose=livePose?{p:livePose.p.clone(),l:livePose.l.clone(),fov:livePose.fov}:null;renderText();}
$('#next').onclick=()=>go(current+1);$('#prev').onclick=()=>go(current-1);$('#home').onclick=e=>{e.preventDefault();go(0);};
$('#pause').onclick=()=>{paused=!paused;$('#pause').textContent=paused?'▶':'Ⅱ';$('#pause').ariaLabel=paused?'Resume motion':'Pause motion';document.getAnimations().forEach(a=>paused?a.pause():a.play());};
$('#notes').onclick=()=>{$('#speaker').hidden=!$('#speaker').hidden;};
$('#quality').onclick=()=>{lite=!lite;renderer.setPixelRatio(Math.min(devicePixelRatio,lite?1:1.7));renderer.shadowMap.enabled=!lite;if(machine)machine.reflection.visible=!lite;resize();};
$('#fullscreen').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen().catch(()=>{});};
$('#scene-list').innerHTML=scenes.map((s,i)=>`<button data-scene="${i}"><span>${String(i+1).padStart(2,'0')}</span>${s.title.replaceAll('<br>',' ')}</button>`).join('');
$('#index').onclick=()=>$('#scene-index').showModal();$('.close').onclick=()=>$('#scene-index').close();
$('#scene-list').onclick=e=>{const b=e.target.closest('[data-scene]');if(b){go(Number(b.dataset.scene));$('#scene-index').close();}};
addEventListener('keydown',e=>{
  if($('#scene-index').open)return;
  if(['ArrowRight','ArrowDown','PageDown',' ','Enter'].includes(e.key)){e.preventDefault();go(current+1);}
  if(['ArrowLeft','ArrowUp','PageUp','Backspace'].includes(e.key)){e.preventDefault();go(current-1);}
  if(e.key==='Home')go(0);if(e.key==='End')go(scenes.length-1);
  if(e.key.toLowerCase()==='r')replay();if(e.key.toLowerCase()==='p')$('#pause').click();
  if(e.key.toLowerCase()==='n')$('#notes').click();if(e.key.toLowerCase()==='g')$('#index').click();
  if(e.key.toLowerCase()==='q')$('#quality').click();if(e.key.toLowerCase()==='h')document.body.classList.toggle('bare');
});
addEventListener('wheel',e=>{if($('#scene-index').open)return;e.preventDefault();if(Math.abs(e.deltaY)>12&&performance.now()>wheelGate){go(current+Math.sign(e.deltaY));wheelGate=performance.now()+DURATION*1000;}},{passive:false});
addEventListener('touchstart',e=>{touchY=e.touches[0].clientY;},{passive:true});
addEventListener('touchend',e=>{if(Math.abs(e.changedTouches[0].clientY-touchY)>60)go(current+Math.sign(touchY-e.changedTouches[0].clientY));},{passive:true});
addEventListener('pointermove',e=>mouse.set(e.clientX/innerWidth-.5,e.clientY/innerHeight-.5));
function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);composer.setSize(innerWidth,innerHeight);}
addEventListener('resize',resize);
let machine;
function pose(s,time){
  const [p,l,fov]=s.shot||cameraPoses[s.mode];const pos=new T.Vector3(...p),look=new T.Vector3(...l);
  // A restrained dolly keeps the presentation readable during the held shot.
  const a=reduced?0:Math.sin(time*.075)*.10;
  pos.applyAxisAngle(new T.Vector3(0,1,0),a);pos.y+=Math.sin(time*.11)*.05;
  return {p:pos,l:look,fov};
}
let last=performance.now();
function frame(now){
  const dt=(now-last)/1000;last=now;
  if(!paused&&FREEZE===null){clock+=dt;local+=dt;transition=Math.min(DURATION,transition+dt);}
  const lt=FREEZE??local,tt=FREEZE===null?transition:DURATION;
  const f=smooth(tt/DURATION),from=startPose||pose(scenes[previous],clock),to=pose(scenes[current],clock);
  const pos=from.p.clone().lerp(to.p,f),look=from.l.clone().lerp(to.l,f);
  const sweep=Math.sin(Math.PI*f)*Math.min(2.4,from.p.distanceTo(to.p)*.35);
  pos.y+=sweep;pos.x+=Math.sin(Math.PI*f)*.65;
  if(!reduced){pos.x+=mouse.x*.08;pos.y-=mouse.y*.05;}
  camera.position.copy(pos);camera.lookAt(look);camera.fov=from.fov+(to.fov-from.fov)*f;camera.updateProjectionMatrix();livePose={p:pos,l:look,fov:camera.fov};
  machine.update(scenes[previous].mode,scenes[current].mode,f,FREEZE??clock,lt);
  const evidence=['wide'].includes(scenes[current].layout);const sameMode=scenes[previous].mode===scenes[current].mode;
  const environmentSwitch=(scenes[previous].mode==='drift')!==(scenes[current].mode==='drift');
  const opacity=tt>=DURATION?1:clamp((tt-1.6)/3.3);$('#story').style.opacity=opacity;
  // Sequential louvres punctuate evidence scenes while anatomy stays in view.
  $('#shutter').querySelectorAll('i').forEach((el,i)=>{
    const t=tt-i*.065,offset=environmentSwitch?2.1:0;
    const close=clamp((t-offset)/.8),open=clamp((t-(environmentSwitch?4.8:1.3))/1.5),cover=((evidence&&sameMode||environmentSwitch)&&tt<DURATION)?smooth(close)*(1-smooth(open)):0;
    el.style.visibility=cover>.001?'visible':'hidden';el.style.transform=`translateY(${-105+cover*105}%) rotateX(${(1-cover)*-12}deg)`;
  });
  $('#phase').textContent=paused?'PAUSED':phaseAt(tt,DURATION);
  grade.uniforms.time.value=FREEZE??clock;
  composer.render();requestAnimationFrame(frame);
}
async function start(){
  try{await Promise.all(['400 50px Merriweather','400 20px Ubuntu','400 14px Mono'].map(f=>document.fonts.load(f)));machine=await makeMachine(renderer,world);machine.reflection.visible=!lite;renderText();started=true;last=performance.now();$('#loading').classList.add('done');requestAnimationFrame(frame);window.V4={scenes,go,get current(){return current;},get ready(){return started;},renderer};}
  catch(e){console.error(e);$('#loading p').textContent='The 3D scene could not start. Enable WebGL and reload.';}
}
start();

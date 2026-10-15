// Dedicated headless Chrome only; never attach this check to a personal browser profile.
import fs from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const pages=await(await fetch('http://127.0.0.1:9224/json/list')).json();
const page=pages.find(p=>p.type==='page');if(!page)throw new Error('Start dedicated headless Chrome on port 9224 first.');
const ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise(r=>ws.addEventListener('open',r,{once:true}));
let id=0;const pending=new Map(),errors=[];
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(m.error):p.resolve(m.result);}if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text);if(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error')errors.push(m.params.args.map(a=>a.description||a.value).join(' '));});
const send=(method,params={})=>new Promise((resolve,reject)=>{const n=++id;pending.set(n,{resolve,reject});ws.send(JSON.stringify({id:n,method,params}));});
const evaluate=async expression=>(await send('Runtime.evaluate',{expression,returnByValue:true})).result.value;
await send('Runtime.enable');await send('Page.enable');await send('Emulation.setDeviceMetricsOverride',{width:1600,height:900,deviceScaleFactor:1,mobile:false});
try{
  const args=process.argv.slice(2),motion=args[0]==='motion',shots=motion?['0']:args[0]==='all'?Array.from({length:38},(_,i)=>String(i)):args.length?args:['0','6','8','10','28','31'];
  let loaded=false;
  for(const s of shots){
    const url=pathToFileURL(process.cwd()+'/index.html');url.search=`?s=${s}${motion?'':'&t=10'}`;
    if(!loaded)await send('Page.navigate',{url:url.href});else await evaluate(`V4.go(${Number(s)})`);
    let ready=false;for(let i=0;i<120;i++){if(await evaluate('Boolean(window.V4?.ready)')){ready=true;break;}await new Promise(r=>setTimeout(r,500));}
    if(!ready){console.log(await evaluate('document.body.innerText'));throw new Error('3D scene did not become ready');}
    loaded=true;await new Promise(r=>setTimeout(r,1200));
    const health=await evaluate(`(()=>{const s=document.querySelector('.scene');return {scene:V4.current,title:s.querySelector('h1,h2').innerText,overflow:s.scrollHeight>s.clientHeight,bottom:Math.max(...Array.from(s.children,c=>c.getBoundingClientRect().bottom)),ready:V4.ready};})()`);
    console.log(JSON.stringify(health));
    assert.equal(health.scene,Number(s));assert.equal(health.overflow,false);assert.ok(health.bottom<840,'Content collides with footer: '+s);
    const shot=await send('Page.captureScreenshot',{format:'png'});await fs.writeFile(`/private/tmp/regendyna-v4-${s}.png`,Buffer.from(shot.data,'base64'));
  }
  if(motion){
    await evaluate('V4.go(1);V4.go(2)');assert.equal(await evaluate('V4.current'),1,'Repeated navigation must wait for the mechanical transition');
    await evaluate('document.querySelector("#pause").click()');await new Promise(r=>setTimeout(r,700));
    assert.equal(await evaluate('document.querySelector("#phase").textContent'),'PAUSED');
    await evaluate('document.querySelector("#pause").click()');await new Promise(r=>setTimeout(r,8500));
    assert.equal(await evaluate('document.querySelector("#phase").textContent'),'HOLD');
    await evaluate('V4.go(6)');assert.equal(await evaluate('V4.current'),6);
    await new Promise(r=>setTimeout(r,8500));assert.equal(await evaluate('document.querySelector("#phase").textContent'),'HOLD');
    console.log('Motion check passed: transition lock, pause, 7.5-second hold, and anatomy navigation.');
  }
  if(errors.length)throw new Error(errors.join('\n'));
}finally{ws.close();}

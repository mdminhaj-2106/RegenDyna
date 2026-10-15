import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {scenes,cameraPoses,smooth,segment,phaseAt} from './src/story.js';
import {detailHTML} from './src/content.js';
const context={window:{}};vm.runInNewContext(fs.readFileSync('../deck_data.js','utf8'),context);const data=context.window.DECK;
test('every scene has valid content, attribution and a camera pose',()=>{
  assert.equal(scenes.length,38);
  for(const s of scenes){assert.ok(cameraPoses[s.mode],s.mode);assert.ok(s.source);assert.ok(s.notes);const html=detailHTML(s.detail,data);assert.ok(!/NaN|undefined|Infinity/.test(html),s.title);}
  assert.match(detailHTML('ranking',data),/85\.6/);assert.match(detailHTML('recovery',data),/85\.7/);assert.match(detailHTML('descent',data),/3\.7/);
  assert.match(detailHTML('replay',data),/logged policy actions/);
  assert.match(detailHTML('replay',data),/pathLength="1"/);
});
test('mechanical timing reaches stable endpoints and holds slowly',()=>{
  assert.equal(smooth(-2),0);assert.equal(smooth(3),1);assert.equal(segment(0,1,5),0);assert.equal(segment(6,1,5),1);
  assert.equal(phaseAt(0),'UNLOCK');assert.equal(phaseAt(3),'TRANSFORM');assert.equal(phaseAt(6),'SETTLE');assert.equal(phaseAt(7.5),'HOLD');
  let last=0;for(let i=0;i<=100;i++){const v=smooth(i/100);assert.ok(v>=last&&v<=1);last=v;}
});
test('v4 is independent from the old plate renderer and bundles its offline assets',()=>{
  const main=fs.readFileSync('src/main.js','utf8'),html=fs.readFileSync('index.html','utf8');
  assert.ok(!/plates-a|plates-b|MO\.drawTo|v2\/engine/.test(main+html));
  assert.ok(fs.statSync('assets/ferrari.glb').size>1e6);assert.ok(fs.statSync('assets/draco_decoder.txt').size>1e5);
});

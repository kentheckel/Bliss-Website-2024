// node --test tests/odd-atlas-feedback.cjs
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const source=require('node:fs').readFileSync(__dirname+'/../games/odd-atlas/feedback.js','utf8');

function game(){
  const state={sound:false}, document={hidden:false};
  const output=new Set();
  let now=0, contexts=0, starts=0;
  const param=()=>({setValueAtTime(){},exponentialRampToValueAtTime(){},linearRampToValueAtTime(){}});
  function node(){
    return {
      gain:param(),frequency:param(),Q:param(),
      connect(target){if(target===output)output.add(this);return target;},
      disconnect(){output.delete(this);},
      start(){starts++;},stop(){}
    };
  }
  class AudioContext {
    constructor(){contexts++;}
    state='running';
    sampleRate=44100;
    destination=output;
    get currentTime(){return now/1000;}
    createGain=node;
    createBiquadFilter=node;
    createBufferSource=node;
    createOscillator=node;
    createBuffer(channels,size){return {getChannelData:()=>new Float32Array(size)};}
  }
  const window={OddEngine:{state},AudioContext};
  vm.runInNewContext(source,{window,document},{filename:'feedback.js'});
  return {window,state,document,output,feedback:window.AtlasFeedback,
    advance:ms=>{now+=ms;},contexts:()=>contexts,starts:()=>starts};
}

test('muted or unavailable audio leaves the game playable',()=>{
  const {window,state,feedback,contexts}=game();
  assert.equal(feedback.prepare(),false);
  feedback.play('reward');
  assert.equal(contexts(),0);
  state.sound=true;
  delete window.AudioContext;
  assert.equal(feedback.prepare(),false);
  feedback.play('lucky');
  window.AudioContext=class {constructor(){throw new Error('blocked');}};
  feedback.play('favorite');
  feedback.silence();
});

test('effects share a context, disconnect on silence and stay quiet when hidden',()=>{
  const {feedback,document,state,output,contexts,starts,advance}=game();
  state.sound=true;
  for(const cue of ['browse','lucky','favorite','unfavorite','inspect','foil','reward','discover','slide','rip','file']){
    const before=starts();
    feedback.play(cue);
    assert.ok(starts()>before,cue);
    advance(1000);
  }
  assert.equal(output.size,1);
  state.sound=false;
  feedback.silence();
  feedback.play('foil');
  assert.equal(output.size,0);
  state.sound=true;
  feedback.play('foil');
  assert.equal(output.size,1);
  document.hidden=true;
  feedback.silence();
  const before=starts();
  feedback.play('reward');
  assert.equal(output.size,0);
  assert.equal(starts(),before);
  assert.equal(contexts(),1);
});

test('rapid swipes and flips limit repeated sounds independently',()=>{
  const {feedback,state,starts,advance}=game();
  state.sound=true;
  function check(cue,expected){
    const before=starts();
    feedback.play(cue);
    assert.equal(starts()>before,expected,cue);
  }
  check('shuffle',true);
  check('turn',true);
  advance(60);
  check('shuffle',false);
  check('turn',false);
  advance(25);
  check('shuffle',true);
  check('turn',false);
  advance(55);
  check('turn',true);
});

test('the brass desk bell follows mute and visibility settings',()=>{
  const {feedback,starts,state,document}=game();
  feedback.play('deskBell');assert.equal(starts(),0);
  state.sound=true;feedback.play('deskBell');assert.equal(starts(),3);
  document.hidden=true;feedback.play('deskBell');assert.equal(starts(),3);
});

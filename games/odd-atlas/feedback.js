// Short, local game effects. Keep one Web Audio graph for the whole collection.
(() => {
  'use strict';
  let audio, output, paperNoise;
  const last=new Map();
  const spacing={crinkle:.045,shuffle:.075,turn:.13,browse:.1,slide:.06};

  function prepare() {
    if (!window.OddEngine.state.sound || document.hidden) return false;
    try {
      const Audio=window.AudioContext || window.webkitAudioContext;
      if(!Audio)return false;
      audio ||= new Audio();
      if(!output){
        output=audio.createGain();
        output.connect(audio.destination);
      }
      if(audio.state!=='running') audio.resume().catch(()=>{});
      return true;
    } catch { return false; }
  }

  // Detach even notes scheduled for later. Re-enabling gets a fresh output.
  function silence(){
    output?.disconnect();
    output=null;
    last.clear();
  }

  const paperSounds={
    shuffle:{duration:.085,frequency:2800,level:.068},
    browse:{duration:.135,frequency:1650,level:.064},
    inspect:{duration:.13,frequency:2200,level:.076},
    turn:{duration:.11,frequency:3100,level:.082},
    crinkle:{duration:.048,frequency:3900,level:.055},
    rip:{duration:.24,frequency:4600,level:.14},
    flip:{duration:.083,frequency:2400,level:.10},
    draw:{duration:.20,frequency:1450,level:.09},
    slide:{duration:.11,frequency:1900,level:.07},
    paper:{duration:.075,frequency:3400,level:.065},
    seal:{duration:.14,frequency:850,level:.16}
  };
  function paperSound(type) {
    const {duration,frequency,level}=paperSounds[type];
    const t=audio.currentTime;
    if(!paperNoise) {
      paperNoise=audio.createBuffer(1,Math.ceil(audio.sampleRate*.8),audio.sampleRate);
      const data=paperNoise.getChannelData(0);
      for(let i=0;i<data.length;i++) data[i]=Math.random()*2-1;
    }
    const source=audio.createBufferSource(),band=audio.createBiquadFilter(),gain=audio.createGain();
    source.buffer=paperNoise;
    band.type='bandpass';
    band.Q.value=type==='rip' ? .9 : 1.3;
    band.frequency.setValueAtTime(frequency*(.92+Math.random()*.16),t);
    band.frequency.exponentialRampToValueAtTime(frequency*.48,t+duration);
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.exponentialRampToValueAtTime(level,t+.009);
    if(type==='rip') {
      for(let i=1;i<7;i++) {
        const beat=t+.012+i*.026;
        gain.gain.linearRampToValueAtTime(level*.19,beat);
        gain.gain.linearRampToValueAtTime(level*(.48+Math.random()*.45),beat+.008);
      }
    }
    gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
    source.connect(band);band.connect(gain);gain.connect(output);
    source.start(t,Math.random()*.46,duration);
    source.onended=()=>{source.disconnect();band.disconnect();gain.disconnect();};
  }

  // A pitch drop gives the short wooden taps a different attack from the bells.
  function strike(hz,level,duration,delay=0,end=hz) {
    const osc=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime+delay;
    osc.type='sine';
    osc.frequency.setValueAtTime(hz,t);
    if(end!==hz)osc.frequency.exponentialRampToValueAtTime(end,t+duration*.65);
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.exponentialRampToValueAtTime(level,t+Math.min(.012,duration*.1));
    gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
    osc.connect(gain);gain.connect(output);
    osc.start(t);osc.stop(t+duration+.01);
    osc.onended=()=>{osc.disconnect();gain.disconnect();};
  }
  const bells={
    page:[392],checkout:[659.25,987.77],box:[523.25,659.25,783.99,1046.5],
    foil:[523.25,659.25,987.77],file:[440,554.37],reward:[659.25,880,1318.5],
    favorite:[783.99,1174.66],unfavorite:[523.25]
  };

  function play(type='page'){
    if(!prepare())return;
    try {
      const t=audio.currentTime;
      if(Object.hasOwn(spacing,type)){
        if(last.has(type) && t-last.get(type)<spacing[type])return;
        last.set(type,t);
      }
      if(Object.hasOwn(paperSounds,type))paperSound(type);
      switch(type){
        case 'shuffle': strike(480,.023,.052,0,190); break;
        case 'turn': strike(320,.034,.082,.025,115); break;
        case 'inspect': strike(245,.036,.12,.042,125); break;
        case 'deskBell':
          // Brass service bell. A spring click, then two overlapping partials.
          strike(285,.022,.055,0,103);
          strike(1155,.032,.74,.028);
          strike(2718,.007,.32,.028);
          break;
        case 'discover':
          strike(880,.024,.23);
          strike(1760,.008,.16,.012);
          break;
        case 'lucky':
          // Three bounces of the die, then the preview settles.
          strike(720,.046,.07,0,310);
          strike(980,.033,.052,.078,430);
          strike(790,.024,.045,.132,355);
          strike(1046.5,.026,.28,.175);
          break;
      }
      if(Object.hasOwn(bells,type)){
        const soft=type==='favorite'||type==='unfavorite';
        bells[type].forEach((hz,i)=>strike(hz,soft ? .028 : .042,soft ? .17 : .24,i*.07));
      }
    } catch { /* Audio is optional, including when Safari suspends its context. */ }
  }

  function accent(type,node,frames,duration){
    play(type);
    if(node?.isConnected && !window.matchMedia('(prefers-reduced-motion: reduce)').matches){
      node.animate?.(frames,{duration,easing:'ease-out'});
    }
  }
  function reward(balance){
    accent('reward',balance,[
      {scale:1,boxShadow:'0 0 0 0 #ffdb8200'},
      {scale:1.07,color:'#fff3bf',boxShadow:'0 0 0 3px #ffdb8280',offset:.26},
      {scale:1,boxShadow:'0 0 0 10px #ffdb8200'}
    ],520);
  }
  function lucky(art){
    accent('lucky',art,[
      {translate:'0 10%',scale:.82,rotate:'-8deg',opacity:.4},
      {translate:'0 -2%',scale:1.03,rotate:'2deg',opacity:1,offset:.55},
      {translate:'0 0',scale:1,rotate:'0deg'}
    ],340);
  }
  window.AtlasFeedback={prepare,play,silence,reward,lucky};
})();

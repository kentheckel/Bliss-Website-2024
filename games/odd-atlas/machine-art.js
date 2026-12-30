// Small enameled automata. Keep paint servers local so the shelf, workshop
// and detail view can all display the same machine at once.
(() => {
  let serial = 0;
  const colors = {
    gold: ['#fff7b3','#f5bc55','#b56127','#904529','#e59e39'],
    brass: ['#bb702f','#ffe89a','#ffcc69','#c47629','#733522'],
    copper: ['#ffc177','#bb4e29','#773029'],
    iron: ['#839497','#42525d','#172437','#12202b'],
    silver: ['#fefff9','#bcdfea','#7985a2','#e4ebf6'],
    cherry: ['#ff8869','#db4638','#8b2631','#5f2432'],
    pine: ['#9ffabc','#269878','#136059','#123c43'],
    cream: ['#fffbd0','#ffda88','#ce8449'],
    lilac: ['#eca8ff','#995cdc','#533086','#332351'],
    sky: ['#7be7ff','#4777cc','#30438f','#271d55'],
    ribbon: ['#ffbae4','#c8b1ff','#82eeff','#a0ffca','#fff4a8','#ffb38d','#ffadf4'],
    heat: ['#db3522','#ff7c18','#fff668']
  };

  window.machineArt = (id,active=true) => {
    const key = 'oaToy'+(++serial);
    const paints = new Set();
    const ink = '#101323', light = '#ffeda1', glow = '#fffadd', red = '#ed5441';
    const paint = f => {
      if (!Object.hasOwn(colors,f)) return f;
      paints.add(f);
      return 'url(#'+key+f+')';
    };
    const path = (d,f='none',s=ink,w=2.3) =>
      `<path d="${d}" fill="${paint(f)}" stroke="${s}" stroke-width="${w}"/>`;
    const line = (d,s=ink,w=2) => path(d,'none',s,w);
    const box = (x,y,w,h,f,r=3,s=ink,b=2.3) =>
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${paint(f)}" stroke="${s}" stroke-width="${b}"/>`;
    const dot = (x,y,r,f,s=ink,w=2) =>
      `<circle cx="${x}" cy="${y}" r="${r}" fill="${paint(f)}" stroke="${s}" stroke-width="${w}"/>`;
    const group = (t,svg) => `<g transform="${t}">${svg}</g>`;
    const at = (x,y,svg) => group(`translate(${x} ${y})`,svg);
    const turn = (angle,x,y,svg) => group(`rotate(${angle} ${x} ${y})`,svg);
    const times = (n,draw) => Array.from({length:n},(_,i)=>draw(i)).join('');
    const pin = (x,y) => dot(x,y,2.7,'gold',ink,1.2);
    const gem = (x,y,r,f=light,s=ink) => group(`translate(${x} ${y}) scale(${r/10})`,
      path('M0 -12 9 0 0 12 -9 0Z',f,s)+line('M-4 0 0 -6',glow,2));
    const spark = (x,y,r,f=light) => group(`translate(${x} ${y}) scale(${r/10})`,
      path('M0 -12Q1 -2 9 0Q1 2 0 12Q-1 2 -9 0Q-1 -2 0 -12',f,'none'));
    let css='', motion=0;
    function animate(svg,to,duration,origin='0 0',loop='ease-in-out infinite alternate') {
      if (!active) return svg;
      const k=key+'m'+(++motion);
      css+=`@keyframes ${k}{to{${to}}}.${k}{transform-origin:${origin};animation:${k} ${duration}s ${loop}}`;
      return `<g class="${k}">${svg}</g>`;
    }
    const twinkle = svg => animate(svg,'opacity:.22',1.35);
    const spin = (svg,x,y,d) => animate(svg,'transform:rotate(360deg)',d,`${x}px ${y}px`,'linear infinite');
    function plinth(x,w,color) {
      return box(x+9,135,w-18,10,'brass',4)+box(x,119,w,20,color,5)+
        box(x-2,116,w+4,7,'gold',3)+line(`M${x+16} 130h${w-32}`,'#ffd888',1.3)+
        pin(x+8,131)+pin(x+w-8,131)+gem(x+w/2,131,6,'gold');
    }
    function flywheel(x,y,r) {
      return at(x,y,dot(0,0,r,'gold')+dot(0,0,r-5,ink)+
        spin(times(6,i=>turn(60*i,0,0,line(`M0 -${r-5}V0`,'#e9a844',4)))+
          dot(0,0,9,'brass')+dot(0,0,4,'cherry')+dot(0,7-r,5,'silver'),0,0,8));
    }
    function press() {
      const piston = box(92,16,16,47,'brass')+
        times(6,i=>line(`M93 ${19+5*i}l14 -4`,'#8c3d2b',1.7))+
        box(79,12,42,8,'gold',4)+dot(78,16,5,'cherry')+dot(122,16,5,'cherry')+
        path('M90 54H110L115 68L130 72V82H70V72L85 68Z','cherry')+
        box(65,76,70,9,'iron')+line('M71 79H128','#aec7cc',1.5);
      return plinth(34,172,'cherry')+
        box(49,47,14,67,'iron')+box(136,47,14,67,'iron')+
        line('M53 52V101M140 52V101','#ffcf70',3)+
        animate(piston,'transform:translateY(11px)',1.2)+
        path('M42 54V42Q42 35 51 35H73Q100 14 127 35H149Q158 35 158 42V54Z','cherry')+
        line('M48 44H74Q100 23 126 44H152','#ffb66b',2.8)+
        box(40,50,120,7,'gold')+dot(100,43,13,'brass')+gem(100,43,8,'cherry')+
        box(45,99,135,17,'cherry')+box(41,96,119,8,'gold')+
        path('M78 96H122L114 112H70Z','cream')+line('M82 101H109M79 106H95','#ab512c',1.7)+
        box(161,81,25,35,'iron')+flywheel(171,78,34)+
        times(3,i=>box(24+(i%2)*3,111-i*6,39,6,'cream',1,ink,1.6))+
        twinkle(spark(28,63,7)+spark(182,25,9))+spark(196,35,4);
    }
    function foil() {
      const roll = y=>box(60,y,120,19,'silver',8)+box(72,y,96,19,'lilac',6)+
        line(`M77 ${y+5}H163`,'#efbeff',3);
      return plinth(41,159,'lilac')+
        path('M49 116V61L80 30H160L191 61V116Z','iron')+
        path('M49 115V57L80 26H160L191 57V115H171V60H69V115Z','lilac')+
        line('M55 106V60L83 33H157L185 60V106','#ffc187',3)+
        box(68,43,104,14,'gold',4)+
        times(3,i=>gem(88+32*i,42,i===1?17:9,i===1?'ribbon':'lilac'))+
        roll(61)+roll(91)+
        path('M87 81H153Q179 86 165 106L144 130Q133 143 149 149H74Q55 142 70 126L94 100Q105 86 87 81Z','ribbon')+
        line('M101 85Q110 91 99 104L76 129Q67 139 77 144M155 88Q168 92 155 107L137 129Q130 138 137 144',glow,1.8)+
        '<g opacity=".38">'+line('M91 121L120 87M108 126L137 88','#fff',9)+'</g>'+
        gem(115,115,12,'lilac','#fff9de')+
        times(2,i=>at(i*121,0,box(49,57,21,60,'silver',6)+box(45,79,29,38,'lilac',4)+
          dot(59.5,72,10,'gold')+pin(59.5,72)+gem(59.5,98,7,'ribbon')))+
        twinkle(spark(34,66,9,glow)+spark(200,38,7,'#cba6ff')+spark(130,93,9,glow))+
        animate(spark(103,125,6,glow)+spark(185,29,12,'#ffcdfe')+spark(48,41,5),'transform:translate(7px,-9px);opacity:.25',1.6);
    }
    function research() {
      const book = (x,y,w,f)=>box(x,y,w,12,f,2)+box(x+9,y+2,w-10,8,'cream',1,ink,1)+line(`M${x+5} ${y+3}v6`,light,1.8);
      const glass = line('M148 75L184 111',ink,14)+line('M148 75L184 111','#ce7137',9)+
        dot(145,72,27,'gold')+dot(145,72,21,'pine')+
        line('M130 69Q132 60 142 57',glow,4)+line('M162 96L170 88','#ffdc74',5)+spark(150,75,6,glow);
      return box(36,122,20,24,'copper')+box(184,122,20,24,'copper')+
        box(26,114,188,21,'copper',4)+times(2,i=>at(i*89,0,box(33,117,85,14,'copper',3,ink,1.5)+box(65,120,21,7,'gold')))+
        box(20,108,200,8,'gold')+
        path('M42 100V39Q42 23 57 23H81V30H57Q50 30 50 39V100Z','brass')+
        box(30,100,36,8,'pine')+box(74,14,15,16,'gold')+
        dot(82,47,12,'cream')+'<g opacity=".2">'+animate(path('M65 46L40 106H146L99 46Z','#ffe679','none'),'opacity:.55',1)+'</g>'+
        path('M53 47Q53 21 73 21H91Q111 21 111 47Z','pine')+line('M63 36Q64 28 75 27','#bcffd9',3.2)+
        box(49,43,66,7,'gold')+line('M55 50V68','#ffc568',1.8)+pin(55,70)+
        book(157,96,53,'pine')+book(164,84,51,'cherry')+book(159,72,51,'sky')+
        path('M170 72V59L164 49H197L191 59V72Z','pine')+
        path('M179 54Q184 15 214 10Q218 28 209 37L202 38L205 42Q199 48 179 54Z','cream')+
        line('M179 54L205 24','#ac562a',2)+
        path('M50 96L61 73Q83 66 103 79Q125 66 147 73L158 96V106L111 108Q103 114 95 108L50 106Z','cherry')+
        path('M50 100L62 69Q83 65 103 78Q123 65 144 69L156 100Q127 94 103 106Q79 94 50 100Z','cream')+
        line('M103 78V105M64 79Q78 76 94 84M61 87Q78 84 93 91M113 84L132 77M113 92L132 85','#9f5e34',2)+
        animate(glass,'transform:translate(-24px,8px)',2.5)+twinkle(spark(125,31,7)+spark(139,18,4));
    }
    function time() {
      const coil = box(34,65,19,57,'pine')+line('M40 70V112','#88ffe1',4)+
        times(5,i=>line(`M32 ${82+i*7}l23 -6`,'#efae51',4))+
        box(30,61,27,12,'brass')+dot(43,54,10,'gold');
      return plinth(27,186,'pine')+at(0,-7,coil)+at(153,-7,coil)+
        dot(120,24,18,'brass')+dot(120,24,11,ink)+box(107,16,26,14,'gold')+
        dot(120,79,58,'brass')+dot(120,79,51,'iron')+
        dot(120,79,39,'pine','#fdd55b',2)+
        times(12,i=>turn(i*30,120,79,line('M120 32V37',i%3?light:'#a1fff3',i%3?2.5:5)))+
        spin(times(8,i=>turn(i*45,120,79,gem(120,48,4,'gold')))+
          line('M120 90V41','#fffbd3',3),120,79,18)+
        spin(path('M115 79L147 71L156 79L147 87Z','gold'),120,79,54)+
        dot(120,79,9,'gold')+dot(120,79,4,'sky')+
        line('M60 83Q12 127 100 105Q190 81 207 35Q211 23 168 39','#aefce7',3.2)+
        animate(dot(70,110,4,glow,'#66eccf',1),'transform:translate(80px,-22px);opacity:.1',2)+
        twinkle(spark(55,25,10)+spark(194,101,8)+spark(171,16,6,glow));
    }
    function foundry() {
      const fire = path('M75 109Q55 100 72 76Q72 87 81 87Q88 78 83 60Q104 65 105 85L112 75Q126 94 105 109Z','heat','#ff9147',1)+
        path('M83 109Q77 100 92 84Q89 96 97 97L101 92Q108 103 101 109Z','#fffbb2','none');
      return plinth(22,197,'iron')+
        box(42,20,23,61,'copper')+box(38,16,31,11,'iron')+
        box(125,33,18,41,'copper')+box(121,26,26,11,'iron')+
        path('M31 116V78L59 45H121L149 78V116Z','iron')+
        box(55,41,71,14,'cherry')+line('M62 46H119','#ffa263',2.4)+
        path('M51 114V91A39 39 0 0 1 129 91V114Z','copper')+
        path('M61 115V91A29 29 0 0 1 119 91V115Z','#641b19')+
        animate(fire,'transform:scale(.93,.75)','0.48','91px 108px')+
        box(47,108,86,10,'iron')+times(5,i=>line(`M${67+i*12} 111v4`,'#ff9f3c',4))+
        box(147,104,68,18,'iron')+box(145,100,72,9,'copper')+line('M152 103H210',light,3.5)+
        path('M143 61Q164 60 165 82V102H155V79Q155 73 143 73Z','heat','#fe8e40',2)+
        animate(line('M161 79V91',glow,2),'transform:translateY(9px);opacity:.1',.53)+
        turn(-22,180,66,path('M145 40H210L203 79Q180 93 159 79L157 50Z','copper')+
          box(142,37,71,11,'iron')+line('M147 42H206','#ffe267',4)+
          line('M162 74H201','#ffae4c',3)+dot(181,60,10,'iron')+pin(181,60))+
        animate(spark(83,26,6)+spark(173,31,5)+spark(195,89,6,red)+spark(114,90,4),'transform:translate(-6px,-16px);opacity:0',1.1)+
        spark(109,15,6,'#ff984c')+spark(22,63,8);
    }
    function observatory() {
      const scope = box(26,64,104,12,'gold')+box(17,60,28,20,'iron')+
        box(45,58,55,24,'sky')+box(55,55,9,30,'brass')+
        path('M89 54L181 47V93L89 86Z','sky')+
        line('M101 60L180 55','#9bd6ed',3.5)+gem(125,70,9,'gold')+
        box(81,50,16,40,'brass')+box(152,45,11,50,'brass')+
        box(175,40,24,60,'gold',6)+box(189,44,13,52,'pine',6)+line('M195 49V70','#d8fff9',4);
      return path('M45 40Q16 35 25 13Q1 23 14 45Q25 60 45 40Z','cream')+
        line('M68 40L88 16L99 28L120 17','#8adcef',1.1)+
        dot(68,40,2,glow,'none')+dot(99,28,2,glow,'none')+spark(88,16,5,glow)+spark(120,17,4)+
        box(67,127,106,15,'brass')+box(56,119,128,19,'sky')+
        path('M61 121Q65 76 120 76Q175 76 179 121Z','sky')+
        line('M90 120Q91 76 120 76Q149 76 150 120M120 78V120','#ecae52',4)+
        box(50,116,140,9,'gold')+
        times(6,i=>box(66+20*i,128,8,7,'cream',2,ink,1.2))+
        animate(turn(-23,112,70,scope),'transform:rotate(10deg)',4,'112px 70px')+
        dot(118,86,16,'brass')+dot(118,86,11,'iron')+gem(118,86,7,'gold')+
        twinkle(spark(210,84,11)+spark(185,105,6,glow)+spark(56,22,6))+spark(222,60,4,glow);
    }
    function travel() {
      const plane = path('M0 6L12 2L2 -12L9 -14L28 0L43 -2Q57 -2 53 5L28 10L15 28L8 28L12 11L-1 12L-9 -1L-4 -1Z','cream');
      const globe = dot(0,0,21,'sky',glow,3)+path('M-16 -9L-10 -15L-4 -15L1 -9L-4 -4L5 1L1 9L-4 15L-9 4L-14 -4ZM10 -12L17 -5L14 7L8 2L5 -7Z','pine','#abeb9c',1.2);
      return `<path d="M21 75Q21 14 62 21T136 28T176 19" fill="none" stroke="#ffe79f" stroke-width="2" stroke-dasharray="5 7"/>`+
        animate(turn(-5,175,26,at(164,20,plane)),'transform:translate(10px,-5px)',2.4)+
        box(60,126,15,17,'iron')+box(165,126,15,17,'iron')+
        box(93,37,54,28,'brass',10)+box(103,46,34,15,ink)+
        box(32,55,176,82,'copper',12)+box(38,61,164,70,'copper',7,'#f4ae60',1.8)+
        times(2,i=>at(i*112,0,box(55,54,18,84,'cherry')+
          line('M59 59V133','#ffab72',2)+box(51,78,26,22,'gold',4)+box(57,83,14,12,'copper',1)+line('M64 84V91',light,2)))+
        turn(-14,89,94,at(89,94,globe))+
        turn(12,137,89,box(117,70,42,34,'cream',2,glow,3)+
          dot(145,79,5,red,'none')+path('M119 98L130 78L139 91L148 85L157 98Z','pine','none'))+
        turn(-7,127,114,box(100,108,58,14,'pine',5,glow,2)+times(3,i=>spark(113+i*16,115,4,glow)))+
        turn(20,191,99,box(180,81,22,39,'cream')+dot(191,87,3,'copper')+gem(191,104,7,'cherry'))+
        twinkle(spark(47,38,6)+spark(220,94,8)+spark(24,116,5,glow));
    }
    const draw = {press,foil,research,time,foundry,observatory,travel};
    const art = (Object.hasOwn(draw,id)?draw[id]:press)();
    const defs = [...paints].map(f=>{
      const list=colors[f], vertical=f!=='brass' && f!=='ribbon';
      return `<linearGradient id="${key+f}" x2="${vertical?0:1}" y2="${vertical?1:0}">${list.map((color,i)=>`<stop offset="${i/(list.length-1)}" stop-color="${color}"/>`).join('')}</linearGradient>`;
    }).join('');
    return `<svg class="workshop-art" width="100%" viewBox="0 0 240 160" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" stroke-linejoin="round" stroke-linecap="round"><defs>${defs}</defs>${css?`<style>@media (prefers-reduced-motion:no-preference){${css}}</style>`:''}<ellipse cx="120" cy="143" rx="99" ry="8" fill="#030b15" opacity=".45"/>${art}</svg>`;
  };
})();

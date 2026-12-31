// WikiTCG workshop figures. Coordinates are shared by the moving parts, their
// section lines and the leaders in the enlarged view. No external image loads.
(() => {
  'use strict';
  let serial = 0;
  const ink='#192d2b', sheet='#fff9e9', bone='#e6dac0', steel='#a1b2a6';
  const red='#ae422c', rust='#733125', gold='#d49a47', teal='#256459', blue='#275272';
  const repeat=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('');
  const group=(t,body)=>`<g transform="${t}">${body}</g>`;
  const at=(x,y,body)=>group(`translate(${x} ${y})`,body);
  const rotate=(a,x,y,body)=>group(`rotate(${a} ${x} ${y})`,body);
  const part=(name,body)=>`<g class="wk-${name}">${body}</g>`;
  const path=(d,fill='none',stroke=ink,w=1.45)=>
    `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`;
  const line=(d,color=ink,w=1)=>path(d,'none',color,w);
  const rect=(x,y,w,h,fill,r=0,stroke=ink,b=1.4)=>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${b}"/>`;
  const ring=(x,y,r,fill='none',stroke=ink,w=1.4)=>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`;
  const oval=(x,y,rx,ry,fill='none',stroke=ink,w=1)=>
    `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`;
  const type=(x,y,text,size,fill=ink,style='')=>
    `<text x="${x}" y="${y}" font-family="Georgia,serif" text-anchor="middle" font-size="${size}" fill="${fill}" ${style}>${text}</text>`;
  const bolt=(x,y,r=2.4)=>ring(x,y,r,bone,ink,.95)+line(`M${x-r*.55} ${y+r*.55}l${r*1.1} -${r*1.1}`,ink,.85);
  const ticks=(x,y,r,n,major,stroke=ink)=>repeat(n,i=>rotate(i*360/n,x,y,
    line(`M${x} ${y-r}v${i%major?2:4}`,stroke,i%major?.65:1.25)));
  const footing=(x,y,width,color)=>rect(x+4,y-4,width-8,5,color,1)+
    rect(x,y,width,5,ink,1)+line(`M${x+2} ${y+1.25}h${width-4}`,bone,.8);
  const shadow=(x,y,r)=>repeat(6,i=>{
    const half=r*(1-Math.abs(i-2.7)*.13);
    return line(`M${x-half} ${y+i*1.6}h${half*2}`,'#918a74',.65);
  });
  const star=(x,y,s,c)=>at(x,y,group(`scale(${s})`,
    path('M0-9 1.7-2 6-6 2 0 8 1 2 2 5 6 1 3 0 10-1.5 3-6 6-3 2-9 1-2-1-5-6-1-3Z',c,'none')));

  // Two column press with a threaded spindle and a cast flywheel.
  function press({hatch,shade}) {
    const column=x=>at(x,0,
      rect(-6,41,12,76,teal)+rect(0,41,6,76,shade,0,'none')+
      line('M-3 42v72',bone,1.4)+line('M3 46v68',ink,1.2)+
      [46,104].map(y=>rect(-8,y,16,6,gold,1)+rect(-8,y+2,16,3,hatch,0,'none')).join(''));
    const spindle=rect(92,8,12,64,steel)+
      repeat(13,i=>line(`M92 ${16+i*4.6}l12-4`,ink,1.65))+
      rect(62,10,72,4,bone,2)+ring(61,12,4,ink)+ring(135,12,4,ink)+rect(90,6,16,11,gold,2)+
      path('M89 66H107L112 76 130 82V86H66V82L84 76Z',teal)+
      path('M98 67H107L112 76 130 82V86H98Z',shade,'none')+
      rect(60,84,76,6,ink,1)+line('M62 85.5h72',steel,1);
    const spokes=repeat(6,i=>rotate(60*i,174,88,
      path('M171 86Q176 68 168 59L174 58Q183 72 176 88Z',red)))+
      ring(174,88,8,gold)+bolt(174,88,4)+ring(195,71,3.8,ink);
    return shadow(117,142,104)+
      footing(33,139,153,teal)+path('M40 137V111H173V137H146L140 127H73L67 137Z',teal)+
      path('M40 137V111H173V137H146L140 127H73L67 137Z',hatch)+
      column(47)+column(148)+part('platen',spindle)+
      path('M33 45V35Q35 29 45 29H65Q98 7 131 29H151Q162 29 162 37V45Z',teal)+
      path('M33 45V38H65Q98 15 131 38H162V45Z',shade,'none')+
      line('M38 37Q38 33 45 33H66Q98 11 130 33H152Q158 33 158 37',bone,1.3)+
      rect(32,43,131,5,gold)+bolt(47,38)+bolt(148,38)+
      oval(98,36,18,12,bone,ink,2)+type(98,42,'W',17,ink,'font-weight="bold"')+
      rect(30,101,133,10,ink,1)+rect(28,100,135,4,gold)+
      path('M68 99H133L109 133H40Z',bone)+path('M68 98H132L106 128H38Z',sheet)+
      group('matrix(1 0 -.92 1 71 101)',rect(0,0,54,24,sheet,0,ink,.7)+
        type(12,17,'W',16)+line('M24 7H50M24 10H46M24 13H50M24 16H43M4 20H48',teal,1.15))+
      ring(174,88,35,'none',ink,7)+ring(174,88,35,'none',red,4.5)+ring(174,88,36,'none',bone,1)+
      part('wheel',spokes)+path('M167 95L159 134H189L181 95Z',teal)+
      path('M174 96L173 134H189L181 95Z',shade)+bolt(169,128)+bolt(180,128);
  }

  // Cutaway of two pressure rollers. The foil keeps its borders as it feeds.
  function foil({hatch,shade,foilBands}) {
    const drum=(x,y,w,r,c)=>at(x,y,
      rect(0,-r,w,2*r,c)+rect(0,2,w,r-2,hatch,0,'none')+
      line(`M1 ${3-r}h${w-2}M1 ${6-r}h${w-2}`,sheet,1.25)+
      line(`M1 ${r-3}h${w-2}`,ink,.8)+oval(w,0,6,r,bone)+oval(w,0,3.4,r-3,ink));
    const bearing=(x,y)=>at(x,y,path('M-10 42V0A10 10 0 0 1 10 0V42Z',blue)+
      rect(1,4,8,37,shade,0,'none')+ring(0,0,7,gold)+bolt(0,0,3.8));
    const web='M80 88H160Q172 96 163 108L140 135Q132 145 145 150H63Q52 145 60 134L82 107Q91 96 80 88Z';
    return shadow(118,134,100)+footing(29,130,178,blue)+
      path('M47 117V54L71 24H167L190 54V117Z',steel)+
      path('M47 117V54L71 24H167L190 54V117Z',hatch)+
      path('M78 20H160V67H78Z',bone)+
      drum(73,28,91,17,'#b0b8c8')+rect(84,11,68,34,foilBands)+rect(84,30,68,15,hatch,0,'none')+
      bearing(68,28)+bearing(170,28)+
      rect(41,53,155,8,ink)+rect(38,49,161,7,blue)+line('M41 51h155',steel,1.4)+
      drum(51,104,137,14,steel)+rect(33,117,164,10,blue)+rect(33,121,164,6,hatch)+
      path(web,foilBands)+path('M81 89H160Q171 96 163 107H82Q88 96 81 89Z',hatch,'none')+
      line('M87 90Q98 97 87 110L65 137Q62 142 68 146H133M154 90Q164 96 157 106L134 133Q127 142 133 146',ink,1.1)+
      part('emboss',group('matrix(1 0 -.8 1 114 121)',ring(0,0,13,sheet,ink,1.1)+
        ring(0,0,10.5,'none',blue,.75)+star(0,0,.95,blue)))+
      drum(51,74,137,15,blue)+
      [45,192].map(x=>at(x,0,rect(-11,60,22,59,blue,3)+rect(1,61,9,56,shade,0,'none')+
        [74,104].map(y=>ring(0,y,10,gold)+ring(0,y,7,ink)+bolt(0,y,4)).join('')+
        rect(-4,42,8,19,steel)+rect(-12,40,24,4,gold,2)+bolt(0,91))).join('')+
      line('M192 74l22-14',ink,5)+line('M192 74l22-14',bone,2)+rect(210,55,16,8,red,3);
  }

  // An open natural history volume. The second, enlarged moth is clipped to the
  // glass and counter-translates as the lens tracks over the right-hand page.
  function research({key,hatch,shade}) {
    const wing=path('M1-6Q14-16 28-14Q35-12 32-7L24 6Q18 10 5 4L2 0Z','#a1be98')+
      path('M4 3Q19 3 23 10C28 20 16 22 26 34Q13 31 11 19Q2 16 3 5Z','#88ad87')+
      line('M2-6Q19-16 30-12M4-5 27-10 23 4M6 2 21 5M7 7Q20 11 19 25M4 5 13 17',teal,.75)+
      path('M1-6Q15-16 30-14L32-11Q20-13 3-4Z',rust,'none')+
      ring(15,-4,3.4,gold,ink,.85)+ring(15,-4,1.5,ink)+ring(11,11,2.7,gold,ink,.85)+
      line('M1-7Q4-17 9-15',ink,1.1);
    const moth=wing+group('scale(-1 1)',wing)+oval(0,1,2.8,12,ink);
    const page=path('M0 0Q32-16 79-6L92 88Q43 78 0 95Z',sheet)+
      line('M5 3Q36-9 75-3L86 82Q40 74 5 90ZM9 9Q43-2 71 3M12 83Q43 74 80 77','#817a63',.75);
    const glass=line('M176 92l38 41',ink,12)+line('M176 92l38 41',red,8)+
      line('M184 98l31 34',gold,1.3)+line('M184 93l-8 8M189 99l-8 8M219 129l-9 9',ink,3)+
      ring(154,67,36,gold,ink,2)+ring(154,67,32,ink)+ring(154,67,30,'#e4ebcf')+
      `<clipPath id="${key}glass"><circle cx="154" cy="67" r="30"/></clipPath>`+
      `<g clip-path="url(#${key}glass)">${part('specimen',group('translate(154 66) scale(1.24)',moth))}</g>`+
      line('M130 60Q134 47 148 43',sheet,3.2)+line('M122 64Q125 43 142 37',sheet,1);
    return shadow(119,139,106)+
      path('M32 39L116 42L202 32L220 131L133 144Q116 156 100 144L13 133Z',red,ink,2)+
      path('M34 37H200L215 128Q152 123 123 141H111Q70 122 18 130Z',bone)+
      path('M34 37H200L215 128Q152 123 123 141H111Q70 122 18 130Z',hatch)+
      path('M101 28L96 9 111 8 114 28',red)+path('M118 122L109 154 101 146 94 151 103 117Z',red)+
      at(117,32,group('scale(-1 1)',page)+page)+
      path('M117 32L121 29 123 125 117 127Z',shade,'none')+
      rotate(6,75,70,type(77,57,'Luna moth',13)+line('M47 61H106',rust,1)+
        type(54,79,'A',19)+line('M63 68H100M63 72H96M63 76H100M46 81H100M46 85H100M46 89H86',ink,1)+
        line('M46 96H100M46 100H97M46 104H84',teal,1.15))+
      group('translate(154 66) scale(.75)',moth)+
      type(159,109,'Actias luna',8,ink,'font-style="italic"')+
      part('glass',glass);
  }

  // A terrestrial globe in an inclined meridian ring, with a cancelled stamp.
  function travel({hatch,shade}) {
    const land='M-29-17L-27-21-22-23-16-26-8-27-6-24 0-23 1-21 4-23 9-22 14-13 20-8 26-9 23-3 16 4 14 9 14 13 8 17 6 22 0 25-4 25-7 20-9 12-8 5-12 0-12-3-18-4-23-3-28-5-28-9-31-11ZM20 14L23 10 22 18 19 20 18 17ZM-17-30L-21-30-22-25-18-26-15-30-10-32-6-29-4-29-9-34-3-32 2-29 2-32 8-31 9-29 3-29 2-26 10-27 12-23 19-11 24-13 30-17 25-21 19-22 18-25 23-23 29-22 33-16 37-7 40-16 41-18 34-27 27-33 20-38 11-41-1-42-7-42-14-38-13-35-8-37-3-40-6-35-12-35ZM-18-34L-19-38-16-37-15-34Z';
    const atlas=ring(0,0,45,'#94b8b7')+path(land,'#e9bd74',ink,1.1)+path(land,hatch,'none')+
      oval(0,0,17,45,'none',teal,.7)+oval(0,0,34,45,'none',teal,.7)+
      line('M0-45V45M-45 0H45M-42-15H42M-34-29H34M-42 15H42M-34 29H34',teal,.8)+
      path('M-41-18Q-41 31 11 34Q32 34 44 10A45 45 0 0 1-41-18Z',shade,'none');
    const stamp=rect(-2,-2,50,63,sheet,1,ink,1)+rect(2,2,42,55,red,0,rust)+
      rect(5,5,36,49,'none',0,sheet,.85)+type(23,19,'W',14,sheet,'font-weight="bold"')+
      path('M7 44L18 25 25 35 31 28 39 44Z',bone,ink,.9)+path('M14 32L18 25 22 32 18 30Z',sheet,'none')+
      line('M9 47H37M11 50H35',bone,1)+
      `<path d="M0 0H46V59H0Z" stroke="${ink}" stroke-dasharray="1 3" stroke-width="1.4" fill="none"/>`+
      ring(47,24,17,'none',blue,1.4)+ring(47,24,13,'none',blue,.8)+
      repeat(3,i=>line(`M16 ${22+i*4}q9-6 18-1t24 1`,blue,1.15));
    return shadow(114,141,97)+footing(44,138,106,teal)+
      path('M92 103H102L106 126Q111 132 136 132V136H58V132Q83 132 88 126Z',gold)+
      path('M97 106H102L106 126Q111 132 136 132V136H97Z',shade)+rect(83,119,28,6,teal,1)+
      at(97,64,ring(0,0,53,'none',ink,7)+ring(0,0,53,'none',gold,4.5)+
        ticks(0,0,55,72,3)+rotate(24,0,0,rect(-3,-64,6,128,gold,1))+rotate(24,0,0,atlas+
        `<path d="M-22-6Q-3-46 35-13" fill="none" stroke="${red}" stroke-width="2.8" stroke-dasharray="4 4"/>`+
        ring(-22,-6,3,red,sheet)+ring(35,-13,3,red,sheet)))+
      line('M43 62C43 78 150 78 151 62',ink,4)+line('M43 62C43 78 150 78 151 62',gold,1.9)+
      rotate(10,170,100,at(145,77,stamp))+
      part('post',rotate(-18,174,56,rect(151,49,46,10,teal,2)+rect(157,44,34,6,gold)+
        path('M165 44Q173 38 166 31A12 12 0 1 1 182 31Q175 38 183 44Z',red)+
        path('M174 12Q192 15 182 31Q175 38 183 44H174Z',shade,'none')+line('M166 22Q167 16 173 16',bone,2)));
  }

  function foundry({hatch,shade}) {
    const arch='M31 128V89A45 45 0 0 1 121 89V128Z';
    const fire=path('M56 119Q43 102 59 86Q56 99 66 97C61 83 83 81 74 66Q95 78 86 94Q93 95 95 83Q112 103 95 119Z','#e0712c',red)+
      path('M66 119Q58 110 65 100L72 107Q73 94 82 89Q80 99 89 104L93 100Q97 111 89 119Z','#ffe3a1','none');
    const ladle=path('M135 33H207L196 76Q170 88 150 76L143 47Z',teal)+
      path('M172 33H207L196 76Q183 81 172 81Z',shade)+
      line('M145 36L154 72Q172 79 193 72M151 42H202',bone,1.3)+
      rect(135,29,74,8,ink,1)+rect(136,30,69,3,gold)+
      ring(174,56,10,ink)+ring(174,56,6,gold)+bolt(174,56,3.5)+
      line('M147 51H198M151 67H196',ink,2)+
      repeat(5,i=>bolt(156+i*9,71,1.6));
    return shadow(117,141,105)+
      rect(40,16,28,63,red)+rect(55,16,13,63,shade)+
      repeat(6,i=>line(`M40 ${23+i*6}h28m-${i%2?7:19} 0v6`,ink,.95))+
      rect(36,11,36,8,ink)+line('M38 14h32',bone,1.1)+
      path(arch,red)+path(arch,hatch)+line('M31 90H121M31 100H121M31 110H121',rust,2)+
      path('M42 120V91A34 34 0 0 1 110 91V120Z',gold)+
      repeat(11,i=>rotate(18*i-90,76,91,line('M76 57V66',ink,1.15)))+
      path('M49 121V91A27 27 0 0 1 103 91V121Z',ink)+part('fire',fire)+
      rect(27,118,100,13,teal)+rect(29,120,96,4,gold)+
      repeat(9,i=>line(`M${37+i*10} 127h4`,bone,1.5))+
      rect(37,131,80,9,shade)+footing(27,138,100,ink)+
      path('M127 119L149 101H215L193 119Z',steel)+path('M127 119V139H193L215 120V101L193 119Z',ink)+
      path('M193 119V139L215 120V101Z',hatch)+line('M129 121H193L213 104M191 137V123',steel)+
      path('M140 115L152 106H202L190 115Z',red)+
      bolt(135,128)+bolt(184,128)+
      path('M132 52Q120 55 127 68Q136 76 145 77Q156 80 156 89L158 106 180 111H144L151 106 150 89Q150 84 141 82Q121 78 119 64Q118 55 128 51Z','#e56625',rust,1)+
      part('metal',line('M129 54Q118 59 126 70Q131 75 143 79Q154 82 154 91L155 107 166 110','#ffcf6d',1.5))+
      rotate(-31,174,56,ladle)+
      part('cinders',line('M133 104l-3-4M175 99l4-7M166 95l1-5M142 97l-3-6',red,1.9));
  }

  // A reversing chronometer with a pair of meshing gears and archived issues.
  function time({hatch,shade}) {
    function gear(x,y,r,teeth){
      return at(x,y,part(teeth===12?'gear':'pinion',
        repeat(teeth,i=>rotate(i*360/teeth,0,0,rect(-2,-r-3,4,5,teal,0,ink,1)))+
        ring(0,0,r,gold)+ring(0,0,r-4,ink)+
        repeat(5,i=>rotate(72*i,0,0,line(`M0 0V-${r-3}`,gold,3)))+bolt(0,0,r/4)));
    }
    const issue=rect(0,0,51,74,sheet,1)+rect(4,4,43,66,bone,0,ink,.75)+
      type(25,23,'W',19,ink,'font-weight="bold"')+line('M7 27H44M7 29H44M7 61H44',ink,1)+
      rect(7,33,18,23,hatch)+repeat(6,i=>line(`M29 ${34+i*4}h14`));
    const numerals=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'];
    return shadow(119,142,104)+
      rotate(-16,61,98,at(32,55,issue))+rotate(-5,61,98,at(43,67,issue))+
      ring(119,18,14,'none',ink,5)+ring(119,18,14,'none',gold,2.7)+
      rect(108,13,22,12,gold,2)+rect(108,13,22,12,hatch,2)+rect(104,21,30,6,ink,2)+
      ring(119,84,61,gold,ink,2)+ring(119,84,59,hatch)+
      ring(119,84,55,gold,ink,1)+ring(119,84,52,sheet,ink,2.5)+
      ticks(119,84,49,60,5)+ring(119,84,32,bone,ink,.8)+ring(119,84,30,sheet,ink,.7)+
      numerals.map((s,i)=>rotate(i*30,119,84,type(119,49,s,10,ink,'font-weight="bold"'))).join('')+
      ring(119,101,10,bone)+ticks(119,101,9,12,3)+line('M119 101l4-4',red,1.7)+
      path('M116 85L92 68 101 69 120 81 128 89Z',teal)+
      path('M116 86L143 58 139 67 121 86 114 91Z',ink)+
      part('rewind',line('M119 40V95',red,1.7)+ring(119,94,3,red,rust,1))+
      bolt(119,84,4.5)+
      path('M186 96A68 68 0 0 0 144 21', 'none',red,1.7)+path('M138 19L150 18 146 26Z',red,red)+
      path('M145 139L181 98 204 131V140Z',shade)+gear(197,91,12,8)+gear(181,120,18,12);
  }

  function observatory({hatch,shade}) {
    const field=ring(120,78,70,bone,ink,1.1)+ticks(120,78,68,96,4)+ring(120,78,63,blue)+
      [19,38,55].map(r=>ring(120,78,r,'none','#7c9dad',.55)).join('')+
      repeat(12,i=>rotate(30*i,120,78,line('M120 78V16','#7c9dad',.5)))+
      repeat(66,i=>{
        const a=i*2.4,r=60*Math.sqrt(i/66);
        return ring(120+r*Math.cos(a),78+r*Math.sin(a),i%7?.74:1.35,sheet,'none');
      })+
      line('M65 55L78 56 87 43 98 41 102 30 117 29 118 45 98 41',bone,.8)+
      [[65,55],[78,56],[87,43],[98,41],[102,30],[117,29],[118,45]].map(([x,y])=>ring(x,y,1.65,sheet,'none')).join('')+
      path('M156 89A16 16 0 1 0 172 110Q151 112 156 89Z',bone,'none')+star(147,80,.55,sheet);
    const tube=rect(22,63,67,9,ink,1)+rect(26,60,8,15,gold,1)+rect(37,60,28,15,steel)+
      rect(55,57,50,21,teal,1)+rect(60,69,44,9,shade)+
      path('M81 55L193 48V87L81 80Z',gold)+path('M81 69H193V87L81 80Z',hatch)+
      path('M81 75L193 78V87L81 80Z',shade)+line('M83 59L190 52M83 61L190 54',sheet,1.25)+
      [80,107,148,181].map((x,i)=>rect(x,53-i*2.4,7,29+i*4.8,ink,1)+line(`M${x+2} ${55-i*2.4}v${24+i*4.8}`,bone,.9)).join('')+
      rect(189,44,14,47,teal,1)+oval(203,67.5,5.5,23.5,bone)+oval(204,67.5,3.5,20,ink)+
      line('M205 57Q207 63 205 75',steel,1.7)+
      rect(108,41,44,7,ink)+rect(146,39,6,11,gold)+line('M115 48v5M139 48v5',ink,3);
    const leg=path('M113 96L66 146H76L124 100Z',gold)+
      path('M120 100L71 146H76L124 100Z',hatch)+line('M79 133l7 6',ink,4);
    return shadow(120,144,88)+field+
      line('M82 131H158L120 123Z',ink,3)+leg+group('translate(240 0) scale(-1 1)',leg)+
      rect(116,92,8,58,gold)+rect(114,139,12,9,teal)+rect(96,92,48,8,ink,1)+
      path('M103 92L109 65H129L137 92Z',teal)+
      part('scope',rotate(-26,120,68,tube))+ring(120,68,12,teal,ink,2)+ring(120,68,8,gold)+bolt(120,68,4);
  }

  // [label, leader height, anchor x, anchor y], left then right.
  const figures={
    press:[press,['Platen',68,69,86,'platen'],['Flywheel',39,201,66]],
    foil:[foil,['Supply roll',21,96,23],['Roller',96,177,104]],
    research:[research,['Article',34,49,67],['Lens',20,174,43]],
    travel:[travel,['Meridian',32,47,48],['Postmark',79,188,104]],
    foundry:[foundry,['Firebox',70,65,89],['Crucible',85,195,61]],
    time:[time,['Back issue',35,36,67],['Gears',61,197,91]],
    observatory:[observatory,['Star chart',30,79,54],['Objective',69,195,33]]
  };
  function leader([name,y,ax,ay,motion],right) {
    const bend=right?219:21;
    const stroke=d=>line(d,sheet,2.4)+line(d,rust,.9);
    const tip=stroke('M'+bend+' '+y+'L'+ax+' '+ay),dot=ring(ax,ay,2.5,rust,sheet,1);
    return type(right?255:-15,y-5,name,14,ink,'font-style="italic"')+
      stroke('M'+(right?286:-46)+' '+y+'H'+bend)+
      (motion?part(motion+'-line',tip)+part(motion+'-dot',dot):tip+dot);
  }

  window.machineArt=(id,active=true,detail=false)=>{
    const kind=Object.hasOwn(figures,id)?id:'press';
    const [draw,left,right]=figures[kind];
    // A press can appear in every slot at once. Keep each pattern and clip local.
    const key='wkFig'+(++serial);
    const hatch=(name,angle,size,width)=>`<pattern id="${key+name}" width="${size}" height="${size}" patternUnits="userSpaceOnUse" patternTransform="rotate(${angle})"><path d="M0 1H${size}" stroke="${ink}" stroke-width="${width}" opacity=".72"/></pattern>`;
    const foil=kind!=='foil'?'':`<pattern id="${key}bands" width="57" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(32)">${['#7b9ca9','#99bba9','#f4d489','#ce8c79','#958fae','#abc9ca'].map((c,i)=>rect(9.5*i,0,9.7,6,c,0,'none')).join('')}${line('M9 0V6M34 0V6',sheet,2)}</pattern>`;
    const drawing=draw({key,hatch:`url(#${key}h)`,shade:`url(#${key}s)`,foilBands:`url(#${key}bands)`});
    return `<svg class="workshop-art${active?' wk-running':''}" data-machine="${kind}" viewBox="${detail?'-55 -4 350 168':'0 0 240 160'}" width="100%" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" stroke-linejoin="round" stroke-linecap="round"><defs>${hatch('h',-46,3.5,.8)}${hatch('s',48,2.4,1.2)}${foil}</defs>${drawing}${detail?leader(left,false)+leader(right,true):''}</svg>`;
  };
})();

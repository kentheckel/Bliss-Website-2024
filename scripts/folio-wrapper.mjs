import vm from 'node:vm';
import {read} from './atlas-fixture.mjs';

// Natural History. Six original cut-paper plates on a common foil wrapper.
// The drawings use a 240 × 210 print area and no fonts or images fetched from the web.
const ink='#14292e', paper='#fff0cd', gold='#edc884';
const path=(d,fill,stroke='none',width=1)=>`<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
const line=(d,stroke=ink,width=1)=>path(d,'none',stroke,width);
const dot=(x,y,r,fill)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const repeat=(count,draw)=>Array.from({length:count},(_,i)=>draw(i)).join('');
const mirror=shape=>shape+'<g transform="translate(240 0) scale(-1 1)">'+shape+'</g>';
const leaf=(x,y,angle,size,fill)=>`<g transform="translate(${x} ${y}) rotate(${angle}) scale(${size})">`+
  path('M0 0Q-20 -24 0 -47Q17 -15 0 0Z',fill)+line('M0 0Q-3 -19 0 -39',ink,1.2)+'</g>';
const star=(x,y,r)=>`<g transform="translate(${x} ${y}) scale(${r})">`+
  path('M0 -1Q.11 -.12 .8 0Q.11 .12 0 1Q-.11 .12 -.8 0Q-.11 -.12 0 -1',paper)+'</g>';

function fox(){
  const pine=(x,y,s)=>`<g transform="translate(${x} ${y}) scale(${s})">`+
    path('M0 0L-11 29L-6 26L-18 47L-10 44L-23 68L-4 64L-3 100H3L4 64L23 68L10 44L18 47L6 26L11 29Z','#172b43')+'</g>';
  return dot(151,86,71,'#f5d59b')+dot(151,86,69,'url(#stipple)')+
    star(55,71,7)+star(69,46,3)+star(192,32,4)+star(24,111,4)+star(209,153,6)+
    path('M0 165L19 152L38 158L70 124L125 167L178 133L200 148L240 123V210H0Z','#688294')+
    path('M0 176L58 153L123 183L181 160L214 186L240 154V210H0Z','#36516b')+
    pine(21,115,1.1)+pine(49,148,.8)+pine(204,144,.92)+pine(230,106,1.4)+
    path('M125 94Q129 58 145 35Q156 61 155 89Z','#973a26',ink,2)+
    path('M138 73L145 44L152 79Z',ink)+
    path('M43 210L64 176L56 180L78 148L70 151L89 116L79 118L94 95L87 95L99 82Q81 52 85 24Q110 31 128 63L147 70Q166 75 175 94L195 108L213 112Q218 115 203 125L176 137Q141 146 145 169L162 211Z','#ce592b',ink,2.4)+
    path('M43 210L68 176L56 180L78 148L70 151L89 116L82 118L102 88L129 88L108 108L115 108L97 131L109 128L78 174L84 173L68 210Z','#993424')+
    path('M64 210L92 167L85 170L116 125L106 128L128 104L124 120L150 147L152 211Z','url(#hatch)')+
    path('M119 79Q88 62 87 29Q112 40 126 69L112 57Z',ink)+
    path('M113 64Q94 51 94 39L107 47L104 42Q119 52 121 72Z','#eb9e74')+
    path('M128 65Q152 69 161 78L172 94L201 112L169 101L161 91L153 89L150 99L138 91L143 82L128 76Z','#faac52')+
    path('M116 105L129 108L124 99Q145 97 175 116L205 116L198 126L164 139Q147 145 147 160L153 173L147 171L164 184L156 182L173 211H108L118 189L109 194L122 169L113 176L128 145L110 151L124 130L103 132L122 117L111 116Z',paper)+
    path('M145 145L135 158L138 151L124 161L135 139L128 140L146 128L152 133L186 125Z','#dbaf82')+
    path('M140 86Q153 84 163 94L153 97Z',ink)+dot(153,91,4.8,ink)+dot(154,90,1.7,gold)+
    path('M202 110Q210 108 216 112Q219 116 208 121Z',ink)+
    line('M201 121Q177 126 164 118M133 72L142 76M132 77L138 80M101 78L110 85M98 83L105 88M86 142L106 116M91 142L101 130M160 112L170 117',ink,1.6)+
    line('M180 117L154 106M182 119L150 114M185 121L162 123M138 169L132 187M143 171L137 193M144 185L143 194','#9d6142',.85);
}

function bird(){
  const plume=(i,blue)=>`<g transform="rotate(${i*6.2} 110 121)">`+
    path('M113 122Q77 88 11 89Q49 118 113 127Z',blue[i%blue.length],ink,1.5)+
    line('M25 94Q62 109 108 123','#efd698',.9)+'</g>';
  return dot(116,97,76,'#f8d88c')+dot(116,97,75,'url(#stipple)')+
    path('M0 195Q21 170 51 177Q115 128 179 168Q209 163 240 178V210H0Z','#97bca1')+
    leaf(227,208,-45,1.1,'#277260')+leaf(230,206,12,1.1,'#3b8d75')+
    line('M213 210Q234 143 206 103M224 153L243 126','#275c4c',4)+
    path('M207 108Q198 85 177 74Q190 70 203 86Q203 66 179 58Q208 54 215 82Q217 65 229 66L218 102L208 110Z','#af4046',ink,1.5)+
    path('M201 93Q215 111 207 80L217 92L216 104L209 111Z','#f47d4a')+
    line('M209 100Q198 70 180 66M190 82L176 77','#fed683',2)+dot(179,65,2.1,'#df603f')+
    path('M107 126Q83 63 124 13L124 29L130 17L134 39L141 25Q153 71 122 119Z','#245967',ink,2)+
    line('M120 28L110 98M128 38L116 95M138 41L123 93','#84b4a3',2)+
    path('M90 136L23 158L40 164L10 186Q68 182 105 150Z','#173952',ink,2)+
    line('M28 179L82 151M50 164L82 150','#69b7b0',2)+
    path('M82 144Q92 125 108 120L132 95Q152 66 169 89L205 95L168 96Q167 123 144 136Q116 160 79 168L95 153L81 158Z','#268977',ink,2)+
    path('M87 163Q129 140 146 105Q158 94 167 98Q167 121 144 136Q117 157 87 163Z',paper)+
    path('M145 104L168 94Q164 120 149 127L146 122L141 129L139 113Z','#a62c4a')+
    path('M149 101L167 96L158 113L155 108L151 117L146 115Z','#e85149')+
    path('M135 94Q151 76 167 90L151 88Z','#abd498')+
    path('M158 93L206 95L164 97Z',ink)+dot(157,93,5,paper)+dot(158,93,3.8,ink)+dot(159,92,1,paper)+
    repeat(7,i=>plume(i,['#2b6270','#327e81','#568d83']))+
    path('M63 91Q120 89 129 120Q111 143 82 140L92 134L72 132L83 126L61 120L76 118L53 109L71 110L58 100L72 102Z','#239686',ink,1.8)+
    path('M87 96L121 108L127 118L115 115L112 121L105 113L98 115L99 106L88 108Z','#a3d094')+
    line('M75 107L90 114M81 118L96 122M92 128L104 129M109 134L116 129M127 142L111 150',ink,1.4);
}

function lizard(){
  return dot(121,87,74,'#fbd986')+dot(121,87,74,'url(#stipple)')+
    repeat(10,i=>`<g transform="rotate(${i*18-90} 121 87)">`+line('M121 26V15','#d7794a',1.5)+'</g>')+
    leaf(20,209,28,1.25,'#53835c')+leaf(12,201,-9,1.8,'#345743')+
    leaf(218,204,16,2,'#415d47')+leaf(215,196,-26,1.2,'#588158')+
    path('M0 125Q69 145 119 136L199 130L212 114L236 98L212 125L240 117V132L120 152Q61 158 0 142Z','#6f4130',ink,2)+
    line('M8 132L50 142M78 142Q142 144 193 134M207 132L222 128',gold,1.4)+
    line('M94 116C53 107 17 146 40 178C57 201 96 187 91 162C87 145 61 147 60 160C58 170 68 174 74 167',ink,16)+
    line('M94 116C53 107 17 146 40 178C57 201 96 187 91 162C87 145 61 147 60 160C58 170 68 174 74 167','#559354',11)+
    line('M79 117C42 116 22 160 51 180Q72 194 87 174','#bad264',3)+
    path('M51 122Q56 88 87 69L91 60L96 63L103 54L111 57L118 48L124 53L130 44L137 52L145 45L153 51L160 38L170 49Q187 68 193 85L219 100Q210 118 179 114L149 123L85 121L67 123L52 130Z','#76a547',ink,2.4)+
    path('M58 110Q92 49 155 58Q129 78 153 101Q110 121 58 110Z','#aec958')+
    path('M72 110Q76 86 95 74L92 96L99 85L97 108ZM103 74L119 62L117 89L126 78L124 109L111 105ZM134 60L148 58L143 81L148 102L137 104L130 84Z','#377a55')+
    path('M64 114Q93 105 129 108Q175 114 209 108L194 114Q145 130 64 114Z','#f2d578')+
    path('M164 49L174 68L190 84L175 102L158 96L147 76Z','#497d43')+
    dot(175,84,17,ink)+dot(175,84,15,'#d5933d')+dot(175,84,11,gold)+dot(179,84,7,ink)+dot(181,82,2,paper)+
    line('M207 95L209 97M178 104Q199 110 217 101M157 79L150 71M161 70L158 64M166 67L164 61',ink,1.7)+
    path('M90 94Q110 100 98 116L86 128L110 135L120 142L106 140L112 146L100 143L79 138Q59 136 70 114Z','#8bb649',ink,2)+
    path('M164 103Q148 116 151 131L173 132L184 139L177 131L187 134L175 124L164 124L174 110Z','#8bb649',ink,2)+
    line('M75 128L87 111M79 129L92 115M155 127L162 114','#dbdc78',2)+
    repeat(8,i=>dot(78+i*9,99-i%2*5,2.2,'#f4df85'))+
    repeat(6,i=>dot(101+i*8,66-i*1.2,1.5,paper));
}

function fish(){
  return dot(118,91,73,'#89c3b9')+dot(118,91,73,'url(#stipple)')+
    line('M7 111Q43 87 77 100T157 99T238 89M10 118Q44 94 80 107T157 106T233 98','#bfe3c9',1.2)+
    path('M0 136Q23 197 19 122Q42 140 30 180Q47 181 45 148Q65 166 45 198L77 210H0ZM240 110Q207 147 212 183Q202 179 204 156L183 170L201 208H240Z','#12394a')+
    path('M0 205Q28 202 57 185Q80 171 94 182Q155 218 203 184L240 189V210H0Z','#24616b')+
    line('M35 188Q104 170 131 191T215 184M49 191Q104 176 131 197T215 192','#76b2ab',1.4)+
    repeat(4,i=>dot(191+i%2*13,43+i*9,4-i*.45,'#e1e9c9')+dot(192+i%2*13,43+i*9,2.7-i*.45,'#528d98'))+
    path('M81 103Q52 87 41 74Q25 63 6 68Q32 96 20 106L12 107L26 115L8 150Q31 152 49 133L83 118ZM72 89Q74 51 127 31L126 39L138 34L137 43L146 41L157 74ZM72 117Q57 135 64 154L93 140L113 159L130 141Z','#e56743',ink,2.4)+
    line('M27 78L60 106M20 73L49 100M23 139L58 119M27 119L53 114M25 145L61 121M85 81L111 45M96 79L119 46M107 81L125 47M115 84L135 50M127 77L141 57M135 79L147 62',ink,1.3)+
    path('M51 101Q68 96 84 80Q119 45 169 71Q199 85 219 105L211 109L217 114Q193 137 160 143Q111 155 71 122L53 116Z','#ed7746',ink,2.5)+
    path('M63 109Q100 84 126 80Q155 77 178 87Q129 80 96 101L137 93L110 111Z','#ffbc64')+
    path('M68 113Q113 144 164 123L199 117Q174 148 132 143Q98 141 68 113Z',paper)+
    path('M82 117Q105 136 160 130L175 133Q154 149 114 139Z','url(#hatch)')+
    repeat(4,row=>line('M'+(84+row%2*6)+' '+(95+row*7)+'q6 8 12 0t12 0q6 8 12 0t12 0q6 8 12 0','#a94230',1.3))+
    path('M156 113Q116 114 103 162Q130 157 156 113Z','#b94632',ink,2)+
    line('M115 151L148 117M125 147L143 127','#ffc576',1.7)+
    path('M154 78Q142 106 165 116Q179 120 195 113L183 128L159 126Q142 109 154 78Z','#c44937')+
    line('M160 78Q143 98 164 121M205 107L213 108M183 120L191 118',ink,2)+
    dot(181,98,11,ink)+dot(181,98,9,gold)+dot(184,97,6,ink)+dot(186,95,2,paper);
}

function moth(){
  return dot(120,97,75,'#ce965b')+dot(120,97,74,'url(#stipple)')+
    mirror(star(44,45,4)+star(64,31,2)+star(22,141,6)+star(52,166,3)+star(93,184,5)+
      path('M118 109Q72 85 36 113Q38 142 57 150L66 147L75 157Q65 169 68 189Q91 158 92 156L99 160Q117 148 118 109Z','#7da386',ink,2)+
      path('M113 105Q96 134 84 142L69 144L74 139L63 141L55 129L52 110Z','#d5d985')+
      path('M91 154L67 188L67 196L77 191L98 151Z','#79b2a0',ink,1.5)+
      line('M112 111L86 149L79 168M108 110L62 146M84 118L53 132',ink,1.3)+
      dot(82,130,10,ink)+dot(82,130,8,'#d47a53')+dot(83,129,6,gold)+dot(85,128,4,ink)+dot(84,126,1.9,paper)+
      path('M117 88Q85 45 28 45L12 49Q7 73 36 103Q71 122 117 112Z','#cfe1a1',ink,3)+
      path('M116 90Q79 46 19 53Q17 82 41 102L28 97L14 75L11 49L26 42Q96 45 117 84Z','#9c4a48',ink,1.5)+
      path('M116 101Q76 66 32 59L47 68L37 70L62 81L50 84L80 90L75 95L104 103Z','#eef1b4')+
      path('M114 105L92 109L62 108L45 101L57 101L55 96L73 102Z','#73a691')+
      line('M24 57L63 73L97 94L110 99M23 76L50 69M33 90L66 74M47 103L79 84M63 110L91 93M84 111L100 97M39 55L60 70M66 60L79 81','#365459',1.05)+
      dot(72,85,11,ink)+dot(72,85,9,'#a45046')+dot(72,85,6.6,gold)+dot(74,84,4.6,ink)+dot(72,83,2,paper)+
      path('M119 81Q114 55 103 43L88 32L89 39L85 39Q94 54 112 62Z','#914638',ink,1.6)+
      line('M92 39L111 56M94 43L105 54M97 38L111 53',gold,1.4))+
    path('M121 147Q113 139 112 110Q103 96 115 78L125 78Q136 94 127 111Q126 139 121 147Z','#594039',ink,2)+
    path('M121 136L117 100L121 83L125 103Z',gold)+dot(120,78,7,ink)+dot(120,77,4.8,paper)+
    line('M115 116H125M116 122H124M117 128H124',ink,1.6);
}

function frog(){
  const eye=(x,y)=>dot(x,y,25,ink)+dot(x,y,22,'#e66a3b')+dot(x,y,17,'#bb3532')+
    path(`M${x} ${y-17}q-15 15 0 34q14 -18 0 -34`,ink)+dot(x+6,y-9,4,paper)+dot(x+11,y-3,1.5,paper);
  return dot(119,89,71,'#9ecbb0')+dot(119,89,71,'url(#stipple)')+
    repeat(9,i=>line('M'+(19+i*26)+' '+(i%3*12+22)+'l-13 30m-5 9l-6 14M'+(39+i*26)+' 110l-13 30','#d2e9c1',1.5))+
    path('M0 141Q51 146 68 180Q57 129 104 157Q171 194 240 114V210H0Z','#185446')+
    mirror(path('M46 154Q17 135 39 106Q69 82 98 119L102 156Z','#4e9c55',ink,2)+
      path('M43 146Q41 114 63 113L86 131L76 161Z','#184769',ink,2)+
      line('M49 126L56 138M62 117L72 136',gold,4))+
    '<g transform="translate(-19 0)">'+
    path('M74 154Q75 107 80 83Q64 39 104 36Q120 36 127 54L150 57Q180 25 204 59Q220 85 193 103L170 148Z','#94bc4d',ink,2.6)+
    path('M75 91Q101 53 137 78Q167 61 199 87Q202 121 138 151L92 134Z','#b5cc61')+
    path('M79 95Q134 127 199 93L185 124L162 146L114 153L92 136Z',paper,ink,2)+
    line('M106 120Q143 129 168 117M117 129Q136 135 148 130','#b9985a',1.2)+
    eye(100,68)+eye(179,69)+dot(132,91,2.4,ink)+dot(146,91,2.4,ink)+'</g>'+
    path('M-5 160Q87 113 250 148Q190 214 12 230Z','#529555',ink,2)+
    path('M-4 188Q86 148 248 148Q147 164 105 209L0 213Z','#287154')+
    line('M-4 186Q135 138 245 149M35 173L12 154M60 167L28 143M101 158L62 134M139 154L108 132M130 154L86 206M169 150L118 209M202 148L161 190','#b2ce74',1.5)+
    mirror(path('M64 116Q45 142 82 154L95 144L74 131L79 115Z','#84b14d',ink,2)+
      line('M83 147L64 160M87 149L84 167M90 147L105 160','#ef8a3f',6)+
      dot(64,160,5.6,'#f7ac54')+dot(84,167,5.6,'#f7ac54')+dot(105,160,5.6,'#f7ac54'))+
    dot(126,182,6,'#a0dbb4')+dot(123,181,2,paper)+dot(109,191,3,'#a0dbb4');
}

const plates={
  mammals:['I','#131f38','#33476a','#3e5d80',fox],
  birds:['II','#13363d','#246663','#a0d2c0',bird],
  reptiles:['III','#632e1e','#ad5430','#e79651',lizard],
  fishes:['IV','#103047','#175077','#347e93',fish],
  insects:['V','#412538','#783d56','#582b42',moth],
  amphibians:['VI','#163d30','#487342','#447766',frog]
};
const xml=text=>text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
export function wrapper(pack){
  const {slug,title}=pack;
  if(!Object.hasOwn(plates,slug))return stacksWrapper(pack);
  const [plate,base,edge,sky,draw]=plates[slug];
  const label=(y,text,size,spacing,fill=gold,font='Georgia,serif')=>
    `<text x="150" y="${y}" letter-spacing="${spacing}" font-size="${size}" font-family="${font}" font-weight="bold" text-anchor="middle" fill="${fill}">${text}</text>`;
  const arch='M0 210V109A120 108 0 0 1 240 109V210Z';
  const top=repeat(36,i=>'l4 -3 4 3');
  const cut='M6 4'+top+'V426'+repeat(36,()=> 'l-4 3 -4 -3')+'Z';
  const seal=repeat(57,i=>'M'+(10+5*i)+' 5v14m0 392v14');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="430" viewBox="0 0 300 430" role="img">
<title>WikiTCG · ${xml(title)} · Natural History</title>
<defs>
  <linearGradient id="cover" x1="0" y1="0" x2=".7" y2="1"><stop stop-color="${edge}"/><stop offset=".65" stop-color="${base}"/><stop offset="1" stop-color="${edge}"/></linearGradient>
  <linearGradient id="fold"><stop stop-color="#000" stop-opacity=".32"/><stop offset=".04" stop-color="white" stop-opacity=".14"/><stop offset=".08" stop-opacity="0"/><stop offset=".9" stop-opacity="0"/><stop offset=".965" stop-color="white" stop-opacity=".15"/><stop offset="1" stop-opacity=".28"/></linearGradient>
  <pattern id="stipple" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 0h1M2 2h1" stroke="${ink}" opacity=".22"/></pattern>
  <pattern id="hatch" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 4L4 0" stroke="${ink}" opacity=".62"/></pattern>
  <clipPath id="print">${path(arch,sky)}</clipPath>
</defs>
<g stroke-linejoin="round" stroke-linecap="round">
  ${path(cut,'url(#cover)',gold,.7)}
  <g opacity=".48">${line(seal,gold,2)}</g>
  ${line('M6 21H294M6 409H294',gold)}
  ${line('M27 29H273Q273 37 282 37V393Q273 393 273 401H27Q27 393 18 393V37Q27 37 27 29Z',gold,1.1)}
  ${label(56,'WikiTCG',19,1.4,paper)}
  <g transform="translate(30 0)">${mirror(line('M2 49H59M4 45H39M4 53H39',gold)+star(61,49,5))}</g>
  <g transform="translate(30 68)">
    ${path(arch,sky,gold,7)}
    <g clip-path="url(#print)">${draw()}</g>
    ${line(arch,ink,1.7)}
  </g>
  ${label(303,'PLATE '+plate,11,2,gold)}
  ${line('M32 299H99M201 299H268',gold,1)}
  ${star(102,299,4)+star(198,299,4)}
  ${label(337,xml(title),title.length>=13?28:31,0,paper)}
  ${label(360,'NATURAL HISTORY',12,2.2,gold,'Arial,sans-serif')}
  ${line('M48 371H252',gold,.8)}
  ${label(389,'SEVEN ARTICLE CARDS',10,1.4,paper,'Arial,sans-serif')}
  ${path(cut,'url(#fold)')}
</g></svg>`;
}

// The rest of the collection uses the game's original bookplate illustrations.
// Keep the artwork self-contained for offline use. A slug seeds each plate so
// adding another volume never changes an earlier printing.
const topicNames={
  'Artists, musicians, and composers':'Artists & musicians',
  'Basics and measurement':'Measurement',
  'Computing and communication':'Computing & media',
  'Entertainers, directors, producers, and screenwriters':'Stage & screen',
  'Military personnel, revolutionaries, and activists':'Military & activists',
  'Optical, navigation and astronomical':'Optics & navigation',
  'Philosophers, historians, political and social scientists':'Thinkers & scholars',
  'Philosophy and religion':'Faith & ideas',
  'Physical':'Physical geography',
  'Politicians and leaders':'Political leaders',
  'Politics and economics':'Politics & economics',
  'Regions and countries':'Regions & countries',
  'Scientists, inventors, and mathematicians':'Science & invention',
  'Sports, games and recreation':'Sports & recreation',
  'Writers and journalists':'Writers & journalists'
};
const symbols={
  Agriculture:'Plants, fungi, and other organisms', 'Audiovisual arts':'Captured in Time',
  'Computing and communication':'Messages Across Time', 'Narrative arts':'Social studies',
  'Optical, navigation and astronomical':'Basics and measurement', 'Transportation':'Steam and Steel',
  'Weapons':'Technology', 'Miscellaneous':'People'
};
let illustrations;
function plateArt({slug,title,topic,category}){
  if(!illustrations){
    const window={};
    vm.runInNewContext(read('atlas-illustrations.js'),{window},{filename:'atlas-illustrations.js'});
    illustrations=window.OddAtlasIllustrations;
  }
  const data=illustrations.draw({id:slug,title,atlas:{category:symbols[topic]||category}});
  const svg=decodeURIComponent(data.slice(data.indexOf(',')+1));
  const colors=[...svg.matchAll(/stop-color="(#[a-f0-9]{6})"/gi)].map(m=>m[1]);
  if(colors.length<2 || !svg.startsWith('<svg '))throw Error('Missing bookplate art for '+slug);
  // Embed the original landscape as vector paths and crop the margins. Keep
  // the emblem, foil and coast at their native proportions.
  const art=svg.slice(svg.indexOf('>')+1,svg.lastIndexOf('</svg>'));
  return {base:colors[0],edge:colors[1],art};
}

// Approximate serif text widths at one em. Prefer a balanced pair of lines
// over shrinking a long pack name into the space of a short title.
const em=text=>[...text].reduce((sum,c)=>sum+(/[ ilI.,’':]/.test(c)?.33:/[MWmw]/.test(c)?.95:/[A-Z&]/.test(c)?.78:.58),0);
function titleLines(title){
  const words=title.split(' ');
  if(em(title)<9.4 || words.length===1)return [title];
  return words.slice(1).map((_,i)=>[words.slice(0,i+1).join(' '),words.slice(i+1).join(' ')])
    .sort((a,b)=>Math.max(...a.map(em))-Math.max(...b.map(em)))[0];
}

function stacksWrapper(pack){
  const {title,topic,category}=pack;
  const {base,edge,art}=plateArt(pack);
  const subject=(topicNames[topic]||topic||category).toUpperCase();
  const lines=titleLines(title);
  const size=Math.min(lines.length===1?31:25,Math.floor(230/Math.max(...lines.map(em))));
  const label=(y,text,px,spacing=0,color=paper,face='Georgia,serif')=>
    `<text y="${y}" x="150" font-family="${face}" font-size="${px}" letter-spacing="${spacing}" fill="${color}">${xml(text)}</text>`;
  const emblem='M26 270V89Q46 89 46 69H254Q254 89 274 89V270Z';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="430" viewBox="0 0 300 430" role="img">
<title>WikiTCG · ${xml(title)} · Open Stacks</title>
<defs>
<linearGradient id="spine" x2="0" y2="1"><stop stop-color="${edge}"/><stop offset=".7" stop-color="${base}"/><stop offset="1" stop-color="${edge}"/></linearGradient>
<pattern id="seam" width="5" height="6" patternUnits="userSpaceOnUse"><path d="M0 0V6" stroke="${gold}" stroke-width="3" opacity=".45"/></pattern>
<clipPath id="plate"><path d="${emblem}"/></clipPath>
</defs>
<g stroke-linejoin="round" stroke-linecap="round">
<rect x="5" y="2" width="290" height="426" rx="4" stroke="${gold}" fill="url(#spine)"/>
<path d="M6 4H294V21H6ZM6 409H294V426H6Z" fill="url(#seam)"/>
${line('M6 21H294M6 409H294M28 29H272Q272 39 282 39V391Q272 391 272 401H28Q28 391 18 391V39Q28 39 28 29Z',gold)}
${line('M32 49H91M209 49H268M32 292H85M215 292H268M48 373H252',gold)}
<g clip-path="url(#plate)"><g transform="translate(150 170) scale(.51)">${art}</g></g>
${line(emblem,gold,2)}
<g font-weight="bold" text-anchor="middle">
${label(56,'WikiTCG',19,1)}
${label(296,'OPEN STACKS',12,2,gold)}
${lines.map((line,i)=>label(lines.length===1?338:322+i*25,line,size)).join('')}
${label(365,subject,Math.min(12,Math.floor(230/subject.length)),1.3,gold,'Arial,sans-serif')}
${label(391,'SEVEN ARTICLE CARDS',10,1.4,paper,'Arial,sans-serif')}
</g></g></svg>`;
}

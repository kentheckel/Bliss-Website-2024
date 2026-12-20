// Second printings have their own IDs. A saved first printing always keeps its original pockets.
(() => {
  'use strict';
  const editions = [
    ['after-dark','After Dark','Night flights, points of light and the way home.',
      'luna firefly q25222 q27244 q190691 q179924 aurora noctilucentcloud q575 q405 q44235 q105000 q23054 pulsar q321 q3409 q13969 q14271 q4213 lighthouse q39715 q45585'],
    ['natural-history','Natural History','Trace the fossil record from ancient seas to the creatures in your backyard.',
      'ammonite amber opal q43010 q40614 q430 q36715 dodo coelacanth nautilus q171446 q74363 q80378 q25349 axolotl q15343 wombat q80005 q43142 luna firefly q25222 q179924 q120490'],
    ['human-ingenuity','Human Ingenuity','The machines we built to measure, move, remember and send a message.',
      'astrolabe orrery q179430 q34735 q179904 q227467 q4213 q912313 camera cyanotype q15328 q11034 q46335 jacquard q68 q446 q12760 q12757 q335225 q47616 q872 balloonmail pigeonpost voyager'],
    ['desk-drawer','Desk Drawer','Paper scraps, pocket tools and small distractions.',
      'paperclip q11472 q165447 q127418 q40847 q104555 q37930 pennyblack letterlocking q160464 q41207 q31087 q267298 q228039 q6293 bubblewrap origami q83207 cube slinky q183621 q138865 q3921032 q625122 q1172965'],
    ['field-trip','Field Trip','A day away from school, from the station to the canyon rim.',
      'q628179 q12014035 q1042490 q34735 q46169 q351 q83471 q118841 q34221 q35509 q305949 q306216 q160409 q1107656 q33506 q132783 q194195 funicular aerialtramway hotair sailingstones q39715 q263040 q378445 q15089865 q661561 q693398 q1798093'],
    ['side-quests','Side Quests','Try a new trick at the rink, the game table or the open mic.',
      'curling q41466 q38108 q842284 q159992 q108429 q12100 q3177899 q131471 q3930 q718 q11413 q142714 q44914 q191024 q181008 q625122 cube origami q42861 q183621 q148442 q193036 theremin q8350 q41425'],
    ['mammal-diversity','Mammal Diversity','From the smallest shrews to the open sea. Every pocket belongs to a mammal.',
      'q41631 q6120 q47542 q9394 q200184 q104840543 q2191516 q46212 q972452 q2274076 q53099 q971343 q190691 q28425 q15343 wombat q5070208 q23907 q19939 q140 q8331 q33609 q36611 q185939 q862089 q35517 q7378 q36715 q34505 q81214 q623173 q28997']
  ];
  const cards = new Map(window.ODD_CARDS.map(c => [c.id,c]));
  for (const [slug,name,description,list] of editions) {
    const id = slug+'-ii';
    const print = {id,title:name+' · II',description,second:true};
    window.ODD_SETS.push(print);
    print.checklist = list.split(' ').map(key => {
      const card=cards.get(key);
      if (!card) throw Error('Unknown second printing subject '+key);
      return card;
    });
  }
})();

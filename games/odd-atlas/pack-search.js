(() => {
  'use strict';

  const aliases = new Map();
  const roles = new Set(['filmmaker', 'director', 'producer', 'screenwriter', 'actor', 'founder', 'founder_business', 'athlete', 'scientist', 'musician', 'writer', 'artist', 'inventor']);
  const phrases = {
    filmmaker: ['filmmaker', 'filmmakers', 'film maker', 'film makers', 'movie maker', 'movie makers'],
    director: ['film director', 'film directors', 'movie director', 'movie directors', 'director', 'directors'],
    producer: ['film producer', 'film producers', 'producer', 'producers'],
    screenwriter: ['screenwriter', 'screenwriters', 'screen writer', 'screen writers'],
    actor: ['actor', 'actors', 'actress', 'actresses', 'film actor', 'film actors', 'movie star', 'movie stars'],
    founder: ['business founder', 'business founders', 'company founder', 'company founders', 'founder', 'founders', 'co founder', 'co founders'],
    founder_business: ['businessperson', 'businesspersons', 'businesspeople', 'business people', 'business leaders'],
    athlete: ['athlete', 'athletes'], scientist: ['scientist', 'scientists'],
    musician: ['musician', 'musicians'], writer: ['writer', 'writers'], artist: ['artist', 'artists'],
    inventor: ['inventor', 'inventors'], person: ['person', 'people'],
    place: ['place', 'places'], organism: ['organism', 'organisms'], fictional: ['fictional character', 'fictional characters'],
    organization: ['organization', 'organizations', 'organisation', 'organisations'], company: ['company', 'companies'],
    film: ['film', 'films', 'movie', 'movies'],
    animation: ['animation'], jazz: ['jazz'], basketball: ['basketball'], tennis: ['tennis'],
    football: ['football'], ice_hockey: ['ice hockey']
  };
  for (const [tag, names] of Object.entries(phrases)) for (const name of names) aliases.set(name, tag);

  function text(value) {
    return String(value).normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  }
  function parse(query, index) {
    const normalized = text(query);
    const words = normalized ? normalized.split(' ') : [];
    const tags = [], terms = [];
    for (let i = 0; i < words.length; i++) {
      const pair = words.slice(i, i + 2).join(' ');
      if (index && i + 1 < words.length && aliases.has(pair)) {
        tags.push(aliases.get(pair));
        i++;
      } else if (index && aliases.has(words[i])) {
        tags.push(aliases.get(words[i]));
      } else {
        terms.push(words[i]);
      }
    }
    return {normalized, tags, terms, index};
  }

  const subjectCache = new WeakMap();
  function subject(card) {
    let item = subjectCache.get(card);
    if (!item) {
      const title = card.article || card.title;
      item = {title, words:text(title).split(' '), qid:card.atlas?.qid, id:card.canonicalId || card.id};
      subjectCache.set(card, item);
    }
    return item;
  }
  function fields(pack, historical, topic) {
    const extra=pack.folio?[pack.family,pack.articles[0].atlas.category]:[];
    return [pack.title, ...historical.map(p => p.title), topic, ...extra].map(text);
  }
  function matchesWords(words, terms) {
    return terms.every(term => words.some(word => word.startsWith(term)));
  }

  function match(row, query) {
    const {tags, terms, normalized, index} = query;
    const matches = [], seen = new Set();
    for (const item of row.subjects) {
      if (tags.length && !tags.every(tag => index[item.qid]?.includes(tag))) continue;
      if (!matchesWords(item.words, terms)) continue;
      const key = item.qid || item.id;
      if (!seen.has(key)) {
        seen.add(key);
        matches.push(item.title);
      }
    }
    const exact = row.fields[0] === normalized;
    const metadata = !tags.length && row.fields.some(field => matchesWords(field.split(' '), terms));
    const namedEdition = exact && terms.length && !tags.some(tag => roles.has(tag));
    if (!matches.length && !metadata && !namedEdition) return null;
    return {exact, matches, count:matches.length, fraction:matches.length / Math.max(1, row.pool.length)};
  }
  function compare(a, b, query) {
    if (!query.tags.length && a.exact !== b.exact) return Number(b.exact) - Number(a.exact);
    return b.fraction - a.fraction || b.count - a.count;
  }
  window.OddPackSearch = {parse, subject, fields, match, compare};
})();

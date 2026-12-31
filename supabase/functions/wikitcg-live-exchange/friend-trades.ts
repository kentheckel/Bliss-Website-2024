import type {Fields, Validate} from './index.ts';
// Keep transfers on the same signed market-hold path as listings. The only
// inventory this request may remove is the caller's latest synced collection.
export function prepareFriendTrade(save:Fields, input:Fields, validate:Validate) {
  const fail = (why = 'Review this private trade again.') => { throw new RangeError(why); };
  const serial = (value:unknown) => typeof value === 'string' && /^[a-z0-9]{12,36}$/.test(value);
  const copy = (value:Fields) => {
    const {subject, finish, grade, serial: id} = value || {};
    if (!serial(id) || typeof subject !== 'string' || !/^[a-z0-9-]{1,100}$/.test(subject) ||
        !['Standard','Holographic','Illustrator','Full Art'].includes(finish) ||
        !Number.isInteger(grade) || grade < 0 || grade > 999999) fail();
    return {subject, finish, serial:id, grade};
  };

  const {verb, id} = input;
  if (verb === 'collect') {
    if (!serial(input.serial)) fail();
    for (const item of Object.values<any>(save.collection || {})) {
      if (Object.values<any>(item.serials || {}).some(ids => Array.isArray(ids) && ids.includes(input.serial)))
        fail('You already have that exact print. Check your collection.');
    }
    return {verb, serial:input.serial};
  }
  if (verb !== 'send' && (typeof id !== 'string' || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id))) fail();
  if (verb === 'decline' || verb === 'withdraw') return {verb, id};
  if (verb !== 'send' && verb !== 'accept') fail();

  const wanted = copy(input.wanted);
  let selected = [wanted];
  if (verb === 'send') {
    if (typeof input.seller !== 'string' || !/^[0-9a-f]{32}$/.test(input.seller) ||
        !Array.isArray(input.give) || input.give.length < 1 || input.give.length > 3) fail();
    selected = input.give.map(copy);
    if (new Set([wanted.serial, ...selected.map(p => p.serial)]).size !== selected.length + 1) fail();
  }

  // The listing validator reads the actual grade, pack provenance, binder
  // slots and favorite protection. No price or marketplace listing is created.
  const copies = selected.map(p => {
    const real = validate(save, 'list', {copies:[p], ask:1}).copies[0];
    if (real.grade !== p.grade) fail('The print changed. Review its condition again.');
    const holding = save.collection[p.subject];
    if (holding[p.finish] !== holding.serials[p.finish].length ||
        holding[p.finish] !== holding.prints[p.finish].length) fail('Sync this card before trading.');
    return {...p, packPurchase:real.packPurchase};
  });
  return verb === 'send' ? {verb, seller:input.seller, wanted, copies} : {verb, id, wanted, copies};
}

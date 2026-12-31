// One codec for the browser, the exchange and the one-time preview transfer.
// The shared arcade store takes a v7 envelope. Restore the real version before
// interpreting the collection or allowing a trade to change it.
import '../../../games/odd-atlas/save-codec.js';

const versions = [8, 9, 10];
function toStorage(state) {
  if (!versions.includes(state?.version)) return state;
  return {...state, version:7, collectorFormat:state.version};
}

function fromStorage(state) {
  if (state?.version !== 7 || !versions.includes(state.collectorFormat)) return state;
  const {collectorFormat, ...rest} = state;
  return {...rest, version:collectorFormat};
}

// Preserve snapshot bytes across a round trip for exact revision/digest checks.
// Neither compact rows nor serial references should be rewritten by the gateway.
export function translateSnapshot(record, toStore) {
  if (typeof record?.snapshot !== 'string') return record;
  const state = JSON.parse(record.snapshot);
  const translated = toStore ? toStorage(state) : fromStorage(state);
  return translated === state ? record : {...record, snapshot:JSON.stringify(translated)};
}

export class SaveCapacityError extends RangeError {
  constructor() {
    super('This update would exceed the save limit. Try a smaller transaction.');
  }
}

// The outgoing record must also fit the client's backup and sync limits.
// Don't apply new write limits when recovering a prior save.
function checkWritable(state) {
  if (state.version === 10 && !globalThis.OASaveCodec.fits(JSON.stringify(state))) {
    throw new SaveCapacityError();
  }
}

export function readSnapshot(snapshot, {writing = false} = {}) {
  const state = fromStorage(JSON.parse(snapshot));
  if (!Number.isInteger(state?.version) || state.version < 1 || state.version > 10 ||
      state.collectorFormat !== undefined) throw Error('Unsupported save version');
  if (writing) checkWritable(state);
  return globalThis.OASaveCodec.decode(state);
}

export function writeSnapshot(state) {
  const encoded = globalThis.OASaveCodec.encode(state);
  checkWritable(encoded);
  return JSON.stringify(toStorage(encoded));
}

// Test BOTH limits on the actual outgoing payload. A signed hold can contain
// thousands of escaped serials. Reject it before starting any ledger operation.
export function saveBody({owner,revision,snapshot}, reserve = 0) {
  const body = JSON.stringify({owner,revision,snapshot});
  if (snapshot.length + reserve > 3_000_000 ||
      new TextEncoder().encode(body).length + reserve > 4_400_000) {
    throw new SaveCapacityError();
  }
  return body;
}

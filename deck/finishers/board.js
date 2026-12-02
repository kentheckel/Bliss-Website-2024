const entries = document.querySelector('#entries');
const placeholder = document.querySelector('#placeholder');
const statusLine = document.querySelector('#status');
const more = document.querySelector('#more');
const refresh = document.querySelector('#refresh');
let next = null;

async function load(append) {
  refresh.disabled = more.disabled = true;
  statusLine.textContent = 'Connecting…';
  try {
    const query = append && next ? '?before=' + encodeURIComponent(next) : '';
    const response = await fetch('/api/bliss-finishers' + query, {
      headers:{Accept:'application/json'}, cache:'no-store', signal:AbortSignal.timeout(9000)
    });
    if (!response.ok) throw Error('offline');
    const data = await response.json();
    if (!Array.isArray(data.entries)) throw Error('unexpected data');
    const rows = document.createDocumentFragment();
    for (const person of data.entries) {
      const row = document.createElement('tr');
      for (const value of [String(person.rank).padStart(3,'0'),person.name,person.message]) {
        const cell = document.createElement('td');
        cell.textContent = value;
        row.append(cell);
      }
      rows.append(row);
    }
    if (!append) entries.replaceChildren();
    entries.append(rows);
    next = data.nextBefore;
    more.hidden = !next;
    placeholder.textContent = 'The register is open. The first finder to sign will appear here.';
    placeholder.hidden = entries.children.length > 0;
    statusLine.textContent = data.total + (data.total === 1 ? ' finder' : ' finders');
  } catch {
    statusLine.textContent = 'Connection interrupted';
    if (!entries.children.length) {
      placeholder.hidden = false;
      placeholder.textContent = 'The ridge station could not be reached. Choose Refresh to try again.';
    }
  } finally {
    refresh.disabled = more.disabled = false;
  }
}
refresh.addEventListener('click', () => load(false));
more.addEventListener('click', () => load(true));
load(false);

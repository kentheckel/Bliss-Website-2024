(() => {
  'use strict';

  const fragment = new URLSearchParams(location.hash.slice(1));
  const name = Array.from((fragment.get('name') || '').replace(/[\u0000-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069]/g, '').trim()).slice(0, 40).join('');
  if (name) document.getElementById('address-name').textContent = name;

  const issueDate = fragment.get('date') || '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(issueDate)) {
    const date = new Date(issueDate + 'T12:00:00Z');
    if (Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === issueDate) {
      const time = document.getElementById('issued');
      time.dateTime = issueDate;
      time.textContent = new Intl.DateTimeFormat('en-US', {dateStyle:'long', timeZone:'UTC'}).format(date);
      document.getElementById('date-line').hidden = false;
    }
  }

  const front = document.getElementById('front');
  const reverse = document.getElementById('reverse');
  const flip = document.getElementById('flip');
  const print = document.getElementById('print');
  const sideLabel = document.getElementById('side-label');
  let backVisible = false;

  function display() {
    front.hidden = backVisible;
    reverse.hidden = !backVisible;
    sideLabel.textContent = backVisible ? 'Message side · 2 of 2' : 'Picture side · 1 of 2';
    flip.textContent = backVisible ? 'Show picture side' : 'Turn postcard over';
  }

  flip.hidden = false;
  print.hidden = false;
  flip.addEventListener('click', () => { backVisible = !backVisible; display(); });
  print.addEventListener('click', () => window.print());
  display();
})();

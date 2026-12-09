(() => {
  const byId = id => document.getElementById(id);
  const form = byId('credentials');
  const fromMarket = new URLSearchParams(location.search).get('from') === 'marketplace';
  const gameHome = fromMarket ? '../#packs/marketplace' : '../';
  const preview = location.hostname.endsWith('.vercel.app');
  byId('preview-note').hidden = !preview;
  const requested = new URLSearchParams(location.search).get('mode');
  let mode = ['link','register','recover','recovery-code'].includes(requested) ? requested : 'login';
  const titles = {login:'Sign in',register:'Create a player account',link:'Add a player login',recover:'Reset your password','recovery-code':'Get a new recovery code'};
  const descriptions = {
    login:'Open your saved collection on this device.',
    register:'Choose a username and password for your collection.',
    link:'Use these credentials to open your current binder on another device.',
    recover:'Enter your username, recovery code and a new password. Other devices will need to sign in again.',
    'recovery-code':'Confirm your current password. This replaces any previous recovery code for your collection.'
  };
  function render() {
    const issue = mode === 'recovery-code', reset = mode === 'recover';
    const create = mode==='register' || mode==='link';
    byId('title').textContent = titles[mode];
    byId('submit').textContent = titles[mode];
    byId('intro').textContent = descriptions[mode];
    byId('switch').hidden = mode==='link' || issue;
    byId('switch').textContent = mode==='login' ? 'Create a player account' : 'Back to sign in';
    byId('forgot').hidden = mode!=='login';
    byId('user-field').hidden = issue;
    byId('username').disabled = issue;
    byId('code-field').hidden = !reset;
    byId('recovery').disabled = !reset;
    byId('recovery').required = reset;
    byId('pass-label').textContent = reset ? 'New password' : issue ? 'Current password' : 'Password';
    byId('password').autocomplete = create || reset ? 'new-password' : 'current-password';
    byId('password').minLength = create || reset ? 12 : 1;
    byId('password-rule').textContent = create || reset ? 'Use 12–128 characters.' : '';
    byId('message').textContent = '';
    form.action = '/api/odd-atlas?op=' + (mode === 'link' ? 'register' : mode);
  }
  function change(next) {
    byId('password').value = byId('recovery').value = '';
    mode = next;
    render();
    (mode==='recovery-code' ? byId('password') : byId('username')).focus();
  }
  byId('switch').onclick = () => change(mode==='login'?'register':'login');
  byId('forgot').onclick = () => change('recover');
  byId('copy').onclick = async () => {
    try { await navigator.clipboard.writeText(byId('secret').textContent); byId('message').textContent='Recovery code copied.'; }
    catch { const range=document.createRange();range.selectNodeContents(byId('secret'));const selection=getSelection();selection.removeAllRanges();selection.addRange(range);byId('message').textContent='Select and copy the code.'; }
  };
  byId('continue').onclick = () => {
    byId('secret').textContent = '';
    location.replace(mode==='recover'?(fromMarket?'./?from=marketplace':'./'):gameHome);
  };
  form.onsubmit = async event => {
    event.preventDefault();
    if (byId('submit').disabled) return;
    const controls = [byId('submit'),byId('switch'),byId('forgot')];
    controls.forEach(b=>b.disabled=true);
    byId('message').textContent = 'Working…';
    const data = {password:byId('password').value};
    if (mode!=='recovery-code') data.username = byId('username').value.trim();
    if (mode==='link') data.linkCurrent = true;
    if (mode==='recover') data.recoveryCode = byId('recovery').value.trim();
    try {
      const response = await fetch(form.action,{method:'POST',credentials:'same-origin',cache:'no-store',
        headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
      const result = await response.json().catch(()=>({}));
      if (!response.ok || !result.ok) throw new Error(result.error || 'Unable to complete this request. Please try again.');
      if (!result.recoveryCode) {location.replace(gameHome);return;}
      byId('password').value = byId('recovery').value = '';
      form.hidden = byId('switch').hidden = byId('forgot').hidden = true;
      byId('title').textContent = result.transferred ? 'Your binder is ready' : mode==='recover' ? 'Password updated' : mode==='recovery-code' ? 'Recovery code ready' : 'Player account ready';
      byId('intro').textContent = result.transferred ? 'Your preview cards and game cash are in your public binder. Save this recovery code for your public account.' : 'This code is shown once. Your binder stays with this account.';
      byId('receipt-user').textContent = data.username ? 'Username · '+data.username : '';
      byId('secret').textContent = result.recoveryCode;
      byId('receipt').hidden = false; byId('message').textContent='';
      byId('receipt-title').focus();
    } catch (error) { byId('message').textContent=error.message;controls.forEach(b=>b.disabled=false); }
  };
  // Discard a displayed secret if the browser restores this document from its history cache.
  window.addEventListener('pageshow',e=>{if(e.persisted && !byId('receipt').hidden)location.reload();});
  render();
})();

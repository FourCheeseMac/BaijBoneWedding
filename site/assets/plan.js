import { supabase, el, mount, daysUntil, shortDate, safeUrl, icons } from './ui.js';

const app = document.getElementById('app');
let me = null;           // { email, name }
let planners = [];       // [{ email, name }]
let settings = null;     // site_settings row

// ---------- helpers ----------
const nameOf = (email) => planners.find((p) => p.email === email)?.name || (email ? email.split('@')[0] : '?');
const initial = (name) => (name || '?').trim().charAt(0).toUpperCase();

function statusOf(d) {
  if (d.picked_option) return 'decided';
  return (d.options?.length || 0) > 0 ? 'considering' : 'open';
}
function chip(kind, label) { return el('span', { class: `chip ${kind}` }, label || kind); }

function header() {
  return el('div', { class: 'topbar' },
    el('span', { class: 'eyebrow' }, `${settings?.couple || 'Nate & Kori'} · Plan`),
    el('span', { class: 'row', style: 'gap: 12px' },
      el('div', { class: 'avatars', role: 'img', 'aria-label': `${planners.length} planners: ${planners.map((p) => p.name).join(', ')}` },
        planners.map((p) => el('div', { class: 'avatar', title: p.name }, initial(p.name)))),
      el('button', { class: 'btn link small', type: 'button', onclick: () => supabase.auth.signOut().then(() => location.reload()) }, 'Sign out')));
}
function nav(current) {
  return el('nav', { class: 'nav push', 'aria-label': 'Sections' },
    el('a', { href: '#/', 'aria-current': current === 'decisions' ? 'page' : null }, 'THE PLAN'),
    el('a', { href: '#/guests', 'aria-current': current === 'guests' ? 'page' : null }, 'GUESTS'));
}
function backLink(href, label, icon = icons.back) {
  return el('a', { class: 'btn link', href, style: 'align-self: flex-start' }, icon(), label);
}
function showError(err) {
  console.error(err);
  return el('div', { class: 'error', role: 'alert' }, 'Something went wrong: ', err?.message || String(err));
}
async function run(promise) {
  const { data, error } = await promise;
  if (error) throw error;
  return data;
}

// ---------- screens ----------
async function decisionsScreen() {
  const items = await run(supabase.from('decisions')
    .select('id, kind, title, picked_option, done_at, decide_by, owners, sort, created_at, options!options_decision_id_fkey(id, name)')
    .order('sort').order('created_at'));
  const decide = items.filter((d) => d.kind !== 'todo');
  const todo = items.filter((d) => d.kind === 'todo');
  const complete = decide.filter((d) => d.picked_option).length + todo.filter((d) => d.done_at).length;
  const pct = items.length ? Math.round((complete / items.length) * 100) : 0;
  const left = settings ? daysUntil(settings.wedding_date) : null;

  const decideRow = (d) => {
    const picked = d.options.find((o) => o.id === d.picked_option);
    const n = d.options.length;
    const sub = picked ? picked.name : n ? `${n} option${n === 1 ? '' : 's'}` : d.decide_by ? `Decide by ${shortDate(d.decide_by)}` : 'No options yet';
    return el('a', { class: 'list-row', href: `#/d/${d.id}` },
      el('span', { class: 'stack', style: 'gap: 0; min-width: 0' }, el('span', { class: 'title' }, d.title), el('span', { class: 'sub' }, sub)),
      chip(statusOf(d)));
  };
  const todoRow = (d) => {
    const done = !!d.done_at;
    const sub = done ? 'Done' : d.decide_by ? `Due ${shortDate(d.decide_by)}` : d.owners?.length ? d.owners.map(nameOf).join(', ') : 'Not done yet';
    return el('div', { class: `list-row${done ? ' done' : ''}`, style: 'padding-left: 6px' },
      checkButton(d),
      el('a', { href: `#/d/${d.id}`, class: 'stack', style: 'gap: 0; min-width: 0; flex: 1; text-decoration: none; min-height: 44px; justify-content: center' },
        el('span', { class: 'title' }, d.title), el('span', { class: 'sub' }, sub)));
  };
  const section = (title, kind, rows, empty) => el('section', { class: 'stack', style: 'gap: 6px', 'aria-label': title },
    el('div', { class: 'row', style: 'margin-top: 4px' },
      el('h2', { class: 'h2' }, title),
      el('a', { class: 'btn link small', href: `#/new/${kind}` }, '+ Add')),
    rows.length ? rows : el('p', { class: 'muted small', style: 'margin: 0' }, empty));

  mount(app,
    header(),
    el('div', { class: 'row' },
      el('h1', { class: 'h1' }, 'The Plan'),
      el('a', { class: 'btn solid', href: '#/new' }, '+ New')),
    el('div', { class: 'stack' },
      el('div', { class: 'row small', style: 'font-weight: 600; font-size: 14px' },
        el('span', {}, `${complete} of ${items.length} done`),
        left !== null ? el('span', {}, left >= 0 ? `${left} days left` : 'Married!') : null),
      el('div', { class: 'progress', role: 'progressbar', 'aria-valuenow': pct, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-label': 'Plan progress' },
        el('div', { style: `width: ${pct}%` }))),
    section('To decide', 'decide', decide.map(decideRow), 'Nothing to decide yet.'),
    section('To do', 'todo', [...todo.filter((d) => !d.done_at), ...todo.filter((d) => d.done_at)].map(todoRow), 'Nothing to do yet.'),
    nav('decisions'));
}

function checkButton(d, after) {
  const done = !!d.done_at;
  const ns = 'http://www.w3.org/2000/svg';
  const tick = document.createElementNS(ns, 'svg');
  tick.setAttribute('width', '20'); tick.setAttribute('height', '20'); tick.setAttribute('viewBox', '0 0 24 24');
  tick.setAttribute('fill', 'none'); tick.setAttribute('stroke', 'currentColor'); tick.setAttribute('stroke-width', '3'); tick.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(ns, 'path'); p.setAttribute('d', 'M5 12l5 5L20 7'); tick.append(p);
  return el('button', {
    class: 'check-btn', type: 'button', 'aria-pressed': done ? 'true' : 'false', 'aria-label': `${d.title}: ${done ? 'done' : 'not done'}`,
    onclick: async (e) => {
      e.preventDefault(); e.stopPropagation();
      e.currentTarget.disabled = true;
      await run(supabase.from('decisions').update({ done_at: done ? null : new Date().toISOString() }).eq('id', d.id));
      after ? after() : route();
    }
  }, tick);
}

async function todoScreen(d) {
  const done = !!d.done_at;
  let notes = d.notes || '';
  mount(app,
    backLink('#/', 'The plan'),
    el('div', {},
      el('div', { class: 'eyebrow' }, 'To do'),
      el('h1', { class: 'h1', style: 'overflow-wrap: anywhere; margin-top: 6px' }, d.title),
      el('div', { class: 'row', style: 'justify-content: flex-start; flex-wrap: wrap; margin-top: 10px' },
        done ? chip('decided', 'Done') : chip('open', 'Not done'),
        d.owners?.length ? el('span', { class: 'small' }, `Owner: ${d.owners.map(nameOf).join(', ')}`) : null,
        d.decide_by ? el('span', { class: 'small' }, `Due ${shortDate(d.decide_by)}`) : null)),
    el('button', { class: `btn big${done ? '' : ' solid'}`, type: 'button', onclick: async () => {
      await run(supabase.from('decisions').update({ done_at: done ? null : new Date().toISOString() }).eq('id', d.id));
      route();
    } }, done ? 'Mark not done' : 'Mark done'),
    done ? el('p', { class: 'small', style: 'margin: 0' }, `Checked off ${new Date(d.done_at).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}.`) : null,
    el('label', { class: 'field' }, 'Notes',
      el('textarea', { class: 'textarea', maxlength: '4000', oninput: (e) => { notes = e.target.value; } }, notes)),
    el('div', { class: 'row' },
      el('button', { class: 'btn danger', type: 'button', onclick: async () => {
        if (!confirm(`Delete "${d.title}"?`)) return;
        await run(supabase.from('decisions').delete().eq('id', d.id));
        location.hash = '#/';
      } }, 'Delete'),
      el('button', { class: 'btn', type: 'button', onclick: async (e) => {
        await run(supabase.from('decisions').update({ notes: notes.trim() || null }).eq('id', d.id));
        e.target.textContent = 'Saved';
      } }, 'Save notes')));
}

async function decisionScreen(id) {
  const d = await run(supabase.from('decisions')
    .select('*, options!options_decision_id_fkey(*, option_likes(email))')
    .eq('id', id).maybeSingle());
  if (!d) return mount(app, header(), backLink('#/', 'The plan'), el('div', { class: 'error' }, 'That item was deleted.'), nav('decisions'));
  if (d.kind === 'todo') return todoScreen(d);
  d.options.sort((a, b) => a.created_at.localeCompare(b.created_at));
  const st = statusOf(d);
  let adding = false;

  const optionCard = (o) => {
    const likers = o.option_likes.map((l) => l.email);
    const iLike = likers.includes(me.email);
    const picked = d.picked_option === o.id;
    const link = o.link ? safeUrl(o.link) : null;
    const facts = [o.cost ? `Cost ${o.cost}` : null].filter(Boolean);
    return el('div', { class: `card${picked ? ' picked' : ''}` },
      el('div', { class: 'row', style: 'align-items: baseline' },
        el('span', { class: 'serif', style: 'font-weight: 600; font-size: 21px; line-height: 1.15; overflow-wrap: anywhere' }, o.name),
        el('span', { class: 'small', style: 'font-weight: 600; flex-shrink: 0' }, likers.length ? `Liked by ${likers.map(nameOf).join(', ')}` : 'No likes yet')),
      facts.length || link ? el('div', { class: 'small', style: 'margin-top: 2px' },
        facts.join(' · '), facts.length && link ? ' · ' : '', link ? el('a', { href: link, target: '_blank', rel: 'noopener noreferrer' }, 'Link') : null) : null,
      o.notes ? el('p', { class: 'small', style: 'margin: 6px 0 0; white-space: pre-wrap' }, o.notes) : null,
      el('div', { style: 'display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin-top: 10px' },
        el('button', { class: 'btn soft', type: 'button', 'aria-pressed': iLike ? 'true' : 'false', onclick: () => toggleLike(o.id, iLike) }, iLike ? 'Liked' : 'Like'),
        el('button', { class: 'btn', type: 'button', 'aria-pressed': picked ? 'true' : 'false', onclick: () => pick(picked ? null : o.id) }, picked ? 'Picked' : 'Pick this')),
      el('button', { class: 'btn link small', type: 'button', style: 'margin-top: 4px', onclick: () => removeOption(o) }, 'Remove option'));
  };

  const addForm = () => {
    const f = { name: '', cost: '', link: '', notes: '' };
    const input = (key, label, attrs = {}) => el('label', { class: 'field' }, label,
      el('input', { class: 'input', type: 'text', oninput: (e) => { f[key] = e.target.value; }, ...attrs }));
    return el('form', { class: 'card stack-lg', onsubmit: async (e) => {
      e.preventDefault();
      if (!f.name.trim()) return;
      await run(supabase.from('options').insert({ decision_id: d.id, name: f.name.trim(), cost: f.cost.trim() || null, link: f.link.trim() || null, notes: f.notes.trim() || null }));
      route();
    } },
      input('name', 'Option', { required: true, maxlength: '200', autofocus: true }),
      input('cost', 'Cost (optional)', { maxlength: '100', placeholder: '$' }),
      input('link', 'Link (optional)', { type: 'url', maxlength: '1000', placeholder: 'https://' }),
      el('label', { class: 'field' }, 'Notes (optional)', el('textarea', { class: 'textarea', maxlength: '4000', oninput: (e) => { f.notes = e.target.value; } })),
      el('div', { class: 'row' },
        el('button', { class: 'btn', type: 'button', onclick: () => { adding = false; draw(); } }, 'Cancel'),
        el('button', { class: 'btn solid', type: 'submit' }, 'Add option')));
  };

  async function toggleLike(optionId, liked) {
    if (liked) await run(supabase.from('option_likes').delete().eq('option_id', optionId).eq('email', me.email));
    else await run(supabase.from('option_likes').insert({ option_id: optionId }));
    route();
  }
  async function pick(optionId) {
    await run(supabase.from('decisions').update({ picked_option: optionId }).eq('id', d.id));
    route();
  }
  async function removeOption(o) {
    if (!confirm(`Remove "${o.name}"?`)) return;
    await run(supabase.from('options').delete().eq('id', o.id));
    route();
  }
  async function removeDecision() {
    if (!confirm(`Delete "${d.title}" and all its options?`)) return;
    await run(supabase.from('decisions').delete().eq('id', d.id));
    location.hash = '#/';
  }

  let notes = d.notes || '';
  function draw() {
    mount(app,
      backLink('#/', 'The plan'),
      el('div', {},
        el('h1', { class: 'h1', style: 'overflow-wrap: anywhere' }, d.title),
        el('div', { class: 'row', style: 'justify-content: flex-start; flex-wrap: wrap; margin-top: 10px' },
          chip(st),
          d.owners?.length ? el('span', { class: 'small' }, `Owner: ${d.owners.map(nameOf).join(', ')}`) : null,
          d.decide_by ? el('span', { class: 'small' }, `Decide by ${shortDate(d.decide_by)}`) : null)),
      d.options.map(optionCard),
      adding ? addForm() : el('button', { class: 'btn dashed', type: 'button', onclick: () => { adding = true; draw(); } }, '+ Add an option'),
      el('label', { class: 'field' }, 'Notes',
        el('textarea', { class: 'textarea', maxlength: '4000', oninput: (e) => { notes = e.target.value; } }, notes)),
      el('div', { class: 'row' },
        el('button', { class: 'btn danger', type: 'button', onclick: removeDecision }, 'Delete decision'),
        el('button', { class: 'btn', type: 'button', onclick: async (e) => {
          await run(supabase.from('decisions').update({ notes: notes.trim() || null }).eq('id', d.id));
          e.target.textContent = 'Saved';
        } }, 'Save notes')),
      el('p', { class: 'small center push' }, `Picking an option marks ${d.title} as decided for all ${planners.length} planners.`));
  }
  draw();
}

function newDecisionScreen(startKind) {
  const f = { kind: startKind === 'todo' ? 'todo' : 'decide', title: '', owners: new Set([me.email]), decide_by: '', notes: '' };
  let error = '';
  function draw() {
    const todo = f.kind === 'todo';
    mount(app,
      backLink('#/', 'Cancel', icons.close),
      el('h1', { class: 'h1' }, todo ? 'New to-do' : 'New decision'),
      el('form', { class: 'stack-lg', onsubmit: save },
        el('div', { class: 'field', role: 'group', 'aria-label': 'Type' }, 'Type',
          el('div', { class: 'seg' },
            el('button', { class: 'btn', type: 'button', style: 'flex: 1', 'aria-pressed': todo ? 'false' : 'true', onclick: () => { f.kind = 'decide'; draw(); } }, 'To decide'),
            el('button', { class: 'btn', type: 'button', style: 'flex: 1', 'aria-pressed': todo ? 'true' : 'false', onclick: () => { f.kind = 'todo'; draw(); } }, 'To do'))),
        el('label', { class: 'field' }, todo ? 'What needs doing?' : 'What needs deciding?',
          el('input', { class: 'input', type: 'text', required: true, maxlength: '120', placeholder: todo ? 'Book the hotel block' : 'Balloons', value: f.title, oninput: (e) => { f.title = e.target.value; } })),
        el('div', { class: 'field', role: 'group', 'aria-label': 'Who is on it' }, 'Who’s on it?',
          el('div', { class: 'pills' }, planners.map((p) => el('button', {
            class: 'pill', type: 'button', 'aria-pressed': f.owners.has(p.email) ? 'true' : 'false',
            onclick: () => { f.owners.has(p.email) ? f.owners.delete(p.email) : f.owners.add(p.email); draw(); }
          }, p.name)))),
        el('label', { class: 'field' }, todo ? 'Due (optional)' : 'Decide by (optional)',
          el('input', { class: 'input', type: 'date', value: f.decide_by, oninput: (e) => { f.decide_by = e.target.value; } })),
        el('label', { class: 'field' }, 'Notes',
          el('textarea', { class: 'textarea', maxlength: '4000', oninput: (e) => { f.notes = e.target.value; } }, f.notes)),
        error ? el('div', { class: 'error', role: 'alert' }, error) : null,
        el('button', { class: 'btn solid big', type: 'submit' }, 'Add to the plan')),
      el('p', { class: 'small center' }, todo ? 'It shows up under To do, ready to check off.' : 'It shows up as Open. Anyone can add options to it.'));
  }
  async function save(e) {
    e.preventDefault();
    if (!f.title.trim()) { error = 'Give it a name.'; return draw(); }
    try {
      const row = await run(supabase.from('decisions').insert({
        kind: f.kind, title: f.title.trim(), owners: [...f.owners], decide_by: f.decide_by || null, notes: f.notes.trim() || null
      }).select('id').single());
      location.hash = f.kind === 'todo' ? '#/' : `#/d/${row.id}`;
    } catch (err) { error = err.message; draw(); }
  }
  draw();
}

async function guestsScreen() {
  const households = await run(supabase.from('households')
    .select('id, name, token, plus_one, plus_one_name, opened_at, responded_at, guests(id, name, attending)')
    .order('created_at'));
  const answered = households.filter((h) => h.responded_at);
  const coming = households.reduce((n, h) => n + h.guests.filter((g) => g.attending).length, 0);
  const plusOnes = households.filter((h) => h.plus_one).length;

  const rowFor = (h) => {
    const yes = h.guests.filter((g) => g.attending).length;
    let status, detail;
    if (h.responded_at && (yes || h.plus_one)) { status = 'yes'; detail = `${yes} coming${h.plus_one ? ' + plus-one' : ''}`; }
    else if (h.responded_at) { status = 'no'; detail = 'Can’t make it'; }
    else { status = 'waiting'; detail = h.opened_at ? 'Opened, no answer' : 'Not opened yet'; }
    const copyBtn = el('button', { class: 'btn', type: 'button', 'aria-label': `Copy RSVP link for ${h.name}`, onclick: async (e) => {
      e.preventDefault(); e.stopPropagation();
      const url = `${location.origin}/rsvp/${h.token}`;
      try { await navigator.clipboard.writeText(url); copyBtn.textContent = 'Copied'; copyBtn.setAttribute('aria-pressed', 'true'); }
      catch { prompt('Copy this RSVP link:', url); }
    } }, 'Link');
    return el('div', { class: 'list-row' },
      el('a', { href: `#/h/${h.id}`, class: 'stack', style: 'gap: 0; min-width: 0; flex: 1; text-decoration: none; min-height: 44px; justify-content: center' },
        el('span', { class: 'title' }, h.name), el('span', { class: 'sub' }, detail)),
      el('span', { class: 'row', style: 'gap: 6px; flex-shrink: 0' }, chip(status, status === 'yes' ? 'Yes' : status === 'no' ? 'No' : 'Waiting'), copyBtn));
  };

  mount(app,
    header(),
    el('div', { class: 'row' }, el('h1', { class: 'h1' }, 'Guests'), el('a', { class: 'btn solid', href: '#/h/new' }, '+ Add')),
    el('div', { class: 'stats' },
      [[households.length, 'HOMES'], [answered.length, 'ANSWERED'], [coming + plusOnes, 'COMING'], [plusOnes, 'PLUS-ONES']]
        .map(([n, label]) => el('div', { class: 'stat' }, el('b', {}, n), el('span', {}, label)))),
    el('div', { class: 'stack', style: 'gap: 6px' },
      households.length ? households.map(rowFor) : el('p', { class: 'muted' }, 'No households yet. Add one, then send them their link.')),
    el('p', { class: 'small muted' }, 'Coming counts plus-ones.'),
    nav('guests'));
}

async function householdScreen(id) {
  const isNew = id === 'new';
  let h = { name: '', plus_one_allowed: true, guests: [{ name: '' }, { name: '' }] };
  if (!isNew) {
    h = await run(supabase.from('households').select('*, guests(id, name, attending, sort)').eq('id', id).maybeSingle());
    if (!h) return mount(app, backLink('#/guests', 'Guests'), el('div', { class: 'error' }, 'That household was deleted.'));
    h.guests.sort((a, b) => a.sort - b.sort);
  }
  const originalIds = new Set(h.guests.filter((g) => g.id).map((g) => g.id));
  let error = '';

  function draw() {
    mount(app,
      backLink('#/guests', 'Guests'),
      el('h1', { class: 'h1' }, isNew ? 'Add household' : 'Household'),
      el('form', { class: 'stack-lg', onsubmit: save },
        el('label', { class: 'field' }, 'Name on the invite',
          el('input', { class: 'input', type: 'text', required: true, maxlength: '200', placeholder: 'Tim & Renee Bone', value: h.name, oninput: (e) => { h.name = e.target.value; } })),
        el('div', { class: 'field' }, 'People in this household',
          h.guests.map((g, i) => el('div', { class: 'row' },
            el('input', { class: 'input', type: 'text', maxlength: '200', placeholder: 'Full name', 'aria-label': `Guest ${i + 1}`, value: g.name, oninput: (e) => { g.name = e.target.value; } }),
            g.attending === true ? chip('yes', 'Going') : g.attending === false ? chip('no', 'Can’t') : null,
            el('button', { class: 'btn', type: 'button', 'aria-label': `Remove guest ${i + 1}`, onclick: () => { h.guests.splice(i, 1); draw(); } }, icons.close()))),
          el('button', { class: 'btn dashed', type: 'button', onclick: () => { h.guests.push({ name: '' }); draw(); } }, '+ Add a person')),
        el('label', { class: 'check' },
          el('input', { type: 'checkbox', checked: h.plus_one_allowed, onchange: (e) => { h.plus_one_allowed = e.target.checked; } }),
          'Can bring a plus-one'),
        !isNew && h.responded_at ? el('div', { class: 'notice' },
          el('div', { style: 'font-weight: 600' }, 'Their RSVP'),
          h.plus_one ? el('div', {}, `Plus-one: ${h.plus_one_name || 'yes'}`) : null,
          h.note ? el('div', { style: 'white-space: pre-wrap; margin-top: 4px' }, `“${h.note}”`) : el('div', { class: 'muted' }, 'No note.')) : null,
        error ? el('div', { class: 'error', role: 'alert' }, error) : null,
        el('button', { class: 'btn solid big', type: 'submit' }, isNew ? 'Add household' : 'Save')),
      !isNew ? el('button', { class: 'btn danger', type: 'button', onclick: remove }, 'Delete household') : null);
  }

  async function save(e) {
    e.preventDefault();
    const people = h.guests.map((g, i) => ({ ...g, name: g.name.trim(), sort: i })).filter((g) => g.name);
    if (!h.name.trim()) { error = 'Add the name on the invite.'; return draw(); }
    if (!people.length) { error = 'Add at least one person.'; return draw(); }
    try {
      let hid = h.id;
      if (isNew) {
        hid = (await run(supabase.from('households').insert({ name: h.name.trim(), plus_one_allowed: h.plus_one_allowed }).select('id').single())).id;
      } else {
        await run(supabase.from('households').update({ name: h.name.trim(), plus_one_allowed: h.plus_one_allowed }).eq('id', hid));
        const kept = new Set(people.filter((g) => g.id).map((g) => g.id));
        const removed = [...originalIds].filter((gid) => !kept.has(gid));
        if (removed.length) await run(supabase.from('guests').delete().in('id', removed));
        for (const g of people.filter((p) => p.id)) await run(supabase.from('guests').update({ name: g.name, sort: g.sort }).eq('id', g.id));
      }
      const fresh = people.filter((g) => !g.id).map((g) => ({ household_id: hid, name: g.name, sort: g.sort }));
      if (fresh.length) await run(supabase.from('guests').insert(fresh));
      location.hash = '#/guests';
    } catch (err) { error = err.message; draw(); }
  }
  async function remove() {
    if (!confirm(`Delete ${h.name}? Their RSVP link will stop working.`)) return;
    await run(supabase.from('households').delete().eq('id', h.id));
    location.hash = '#/guests';
  }
  draw();
}

// ---------- auth + routing ----------
function signInScreen() {
  mount(app,
    el('div', { class: 'topbar eyebrow' }, el('span', {}, 'Nate & Kori · Plan')),
    el('h1', { class: 'h1' }, 'The Plan'),
    el('p', {}, 'This part is just for the planning crew. Sign in with the Google account Nate added.'),
    el('button', { class: 'btn solid big', type: 'button', onclick: () => supabase.auth.signInWithOAuth({
      provider: 'google', options: { redirectTo: `${location.origin}/plan/` }
    }) }, 'Sign in with Google'),
    el('a', { class: 'btn link push', href: '/' }, 'Back to the homepage'));
}
function notInvitedScreen(email) {
  mount(app,
    el('div', { class: 'topbar eyebrow' }, el('span', {}, 'Nate & Kori · Plan')),
    el('h1', { class: 'h1' }, 'Not on the list'),
    el('div', { class: 'error' }, `${email} isn’t one of the planners. If it should be, ask Nate to add it.`),
    el('button', { class: 'btn', type: 'button', onclick: () => supabase.auth.signOut().then(() => location.reload()) }, 'Use a different account'));
}

async function route() {
  const hash = location.hash.replace(/^#/, '') || '/';
  const parts = hash.split('/').filter(Boolean);
  try {
    if (parts[0] === 'new') newDecisionScreen(parts[1]);
    else if (parts[0] === 'd' && parts[1]) await decisionScreen(parts[1]);
    else if (parts[0] === 'guests') await guestsScreen();
    else if (parts[0] === 'h' && parts[1]) await householdScreen(parts[1]);
    else await decisionsScreen();
  } catch (err) {
    mount(app, header(), showError(err), el('button', { class: 'btn', type: 'button', onclick: route }, 'Try again'), nav());
  }
}

async function start() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return signInScreen();
  const email = (session.user.email || '').toLowerCase();
  const [{ data: list }, { data: s }] = await Promise.all([
    supabase.from('planners').select('email, name').order('name'),
    supabase.from('site_settings').select('*').maybeSingle()
  ]);
  planners = list || [];
  settings = s;
  me = planners.find((p) => p.email === email);
  if (!me) return notInvitedScreen(email);
  window.addEventListener('hashchange', () => { route(); window.scrollTo(0, 0); });
  route();
}

supabase.auth.onAuthStateChange((event) => { if (event === 'SIGNED_OUT') signInScreen(); });
start();

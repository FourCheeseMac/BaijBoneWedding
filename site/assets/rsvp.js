import { supabase, el, mount, longDate } from './ui.js';

const app = document.getElementById('app');
const token = (location.pathname.split('/')[2] || new URLSearchParams(location.search).get('t') || '').trim();

const state = { invite: null, answers: {}, plusOne: false, plusOneName: '', note: '', saving: false, error: '', justSent: false };

function topbar() {
  return el('div', { class: 'topbar eyebrow' }, el('span', {}, state.invite?.couple || 'Nate & Kori'), el('span', {}, '06.12.2027'));
}

function stamp() {
  const ns = 'http://www.w3.org/2000/svg';
  const s = document.createElementNS(ns, 'svg');
  s.setAttribute('width', '44'); s.setAttribute('height', '44'); s.setAttribute('viewBox', '0 0 44 44'); s.setAttribute('aria-hidden', 'true');
  s.innerHTML = '<circle cx="22" cy="22" r="20" fill="none" stroke="#B9572A" stroke-width="2"></circle><path d="M10 30 L18 18 L23 25 L27 19 L34 30 Z" fill="#B9572A"></path>';
  return s;
}

function notFound() {
  mount(app, topbar(),
    el('h1', { class: 'h1' }, 'Hmm.'),
    el('div', { class: 'error' }, 'We couldn’t find that RSVP link. Check that you copied the whole link from your invite, or text Nate or Kori.'),
    el('a', { class: 'btn push', href: '/' }, 'Go to the homepage'));
}

function render() {
  const inv = state.invite;
  const guests = inv.guests;
  const firstName = (n) => n.split(' ')[0];

  const rows = guests.map((g) => {
    const a = state.answers[g.id];
    const choose = (v) => () => { state.answers[g.id] = v; state.error = ''; render(); };
    return el('div', { class: 'guest-row', role: 'group', 'aria-label': g.name },
      el('span', { style: 'font-weight: 600' }, guests.length > 1 ? firstName(g.name) : g.name),
      el('span', { class: 'seg' },
        el('button', { class: 'btn', type: 'button', 'aria-pressed': a === true ? 'true' : 'false', onclick: choose(true) }, 'Going'),
        el('button', { class: 'btn', type: 'button', 'aria-pressed': a === false ? 'true' : 'false', onclick: choose(false) }, 'Can’t')));
  });

  const plusOne = inv.plus_one_allowed ? el('div', { class: 'stack' },
    el('label', { class: 'check' },
      el('input', { type: 'checkbox', checked: state.plusOne, onchange: (e) => { state.plusOne = e.target.checked; render(); } }),
      'Bringing a plus-one'),
    state.plusOne ? el('input', {
      class: 'input', type: 'text', maxlength: '200', placeholder: 'Their name', 'aria-label': 'Plus-one name',
      value: state.plusOneName, oninput: (e) => { state.plusOneName = e.target.value; }
    }) : null) : null;

  const answered = inv.responded_at ? el('div', { class: 'notice', role: 'status' },
    state.justSent ? 'Got it, thank you! ' : 'We have your RSVP. ',
    'You can change it here anytime before the big day.') : null;

  mount(app,
    topbar(),
    answered,
    el('div', { class: 'ticket' },
      el('div', { class: 'ticket-head' },
        el('div', {},
          el('div', { class: 'eyebrow', style: 'color: #8A4320' }, `RSVP · Party of ${guests.length}`),
          el('h1', { class: 'ticket-title' }, inv.household)),
        stamp()),
      el('div', { class: 'ticket-body' },
        el('p', { class: 'small', style: 'margin: 8px 0 0' }, inv.wedding_date ? longDate(inv.wedding_date) : ''),
        rows)),
    plusOne,
    el('label', { class: 'field' }, 'Notes for us',
      el('textarea', {
        class: 'textarea', rows: '3', maxlength: '2000', placeholder: 'Allergies, song requests, trail mix opinions…',
        oninput: (e) => { state.note = e.target.value; }
      }, state.note)),
    state.error ? el('div', { class: 'error', role: 'alert' }, state.error) : null,
    el('button', { class: 'btn solid big push', type: 'button', disabled: state.saving, onclick: submit }, state.saving ? 'Sending…' : 'Send RSVP'),
    el('div', { class: 'small center' }, 'Plans change. This link works until the big day.'));
}

async function submit() {
  const missing = state.invite.guests.filter((g) => typeof state.answers[g.id] !== 'boolean');
  if (missing.length) {
    state.error = `Let us know about ${missing.map((g) => g.name.split(' ')[0]).join(' and ')} too.`;
    return render();
  }
  if (state.plusOne && !state.plusOneName.trim()) {
    state.error = 'What’s your plus-one’s name?';
    return render();
  }
  state.saving = true; state.error = ''; render();
  const { data, error } = await supabase.rpc('rsvp_submit', {
    p_token: token,
    p_answers: state.invite.guests.map((g) => ({ id: g.id, attending: state.answers[g.id] })),
    p_plus_one: state.plusOne,
    p_plus_one_name: state.plusOneName,
    p_note: state.note
  });
  state.saving = false;
  if (error || !data) {
    state.error = 'That didn’t go through. Check your connection and try again.';
    return render();
  }
  load(data);
  state.justSent = true;
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function load(inv) {
  state.invite = inv;
  state.answers = Object.fromEntries(inv.guests.filter((g) => g.attending !== null).map((g) => [g.id, g.attending]));
  state.plusOne = !!inv.plus_one;
  state.plusOneName = inv.plus_one_name || '';
  state.note = inv.note || '';
}

if (!/^[a-f0-9]{32}$/.test(token)) {
  notFound();
} else {
  const { data, error } = await supabase.rpc('rsvp_lookup', { p_token: token });
  if (error || !data) notFound();
  else { load(data); render(); }
}

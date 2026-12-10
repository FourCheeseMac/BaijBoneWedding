import { supabase, el, mount, shortDate } from './ui.js';

const app = document.getElementById('app');
const token = (location.pathname.split('/')[2] || new URLSearchParams(location.search).get('t') || '').trim();

const state = { invite: null, answers: {}, plusOne: false, plusOneName: '', note: '', saving: false, error: '', justSent: false };

function strip() {
  return el('img', { class: 'watercolor strip', src: '/assets/watercolor.webp', alt: '' });
}

function notFound() {
  mount(app, strip(),
    el('div', { class: 'center stack' },
      el('div', { class: 'eyebrow' }, 'Nate & Kori · June 12, 2027'),
      el('h1', { class: 'h1' }, 'Hmm.')),
    el('div', { class: 'error' }, 'We couldn’t find that RSVP link. Check that you copied the whole link from your invitation, or text Nate or Kori.'),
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
      el('span', { class: 'who' }, guests.length > 1 ? firstName(g.name) : g.name),
      el('span', { class: 'seg' },
        el('button', { class: 'btn quiet', type: 'button', 'aria-pressed': a === true ? 'true' : 'false', onclick: choose(true) }, 'Accepts'),
        el('button', { class: 'btn quiet', type: 'button', 'aria-pressed': a === false ? 'true' : 'false', onclick: choose(false) }, 'Declines')));
  });

  const plusOne = inv.plus_one_allowed ? el('div', { class: 'stack', style: 'padding-bottom: 12px' },
    el('label', { class: 'check' },
      el('input', { type: 'checkbox', checked: state.plusOne, onchange: (e) => { state.plusOne = e.target.checked; render(); } }),
      'Bringing a plus-one'),
    state.plusOne ? el('input', {
      class: 'input', type: 'text', maxlength: '200', placeholder: 'Their name', 'aria-label': 'Plus-one name',
      value: state.plusOneName, oninput: (e) => { state.plusOneName = e.target.value; }
    }) : null) : null;

  const answered = inv.responded_at ? el('div', { class: 'notice center', role: 'status' },
    state.justSent ? 'Got it, thank you! ' : 'We have your RSVP. ',
    'You can change it here anytime before the big day.') : null;

  mount(app,
    strip(),
    el('div', { class: 'center' },
      el('div', { class: 'eyebrow' }, `Nate & Kori · ${inv.wedding_date ? shortDate(inv.wedding_date) : 'June 12, 2027'}`),
      el('h1', { class: 'h1', style: 'font-size: 34px; margin-top: 8px' }, inv.household),
      el('p', { class: 'serif', style: 'margin: 6px 0 0; font-size: 19px; letter-spacing: 0.03em' },
        guests.length > 1 ? `Will you join us? Party of ${guests.length}.` : 'Will you join us?')),
    answered,
    el('div', { class: 'ruled' }, rows, plusOne),
    el('label', { class: 'field' }, 'Notes for us',
      el('textarea', {
        class: 'textarea', rows: '3', maxlength: '2000', placeholder: 'Allergies, song requests, trail mix opinions…',
        oninput: (e) => { state.note = e.target.value; }
      }, state.note)),
    state.error ? el('div', { class: 'error', role: 'alert' }, state.error) : null,
    el('button', { class: 'btn solid big push', type: 'button', disabled: state.saving, onclick: submit }, state.saving ? 'Sending…' : 'Send RSVP'),
    el('div', { class: 'serif center', style: 'font-size: 17px' }, 'Plans change. This link works until the big day.'));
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

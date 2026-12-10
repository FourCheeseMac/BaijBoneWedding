import { supabase, el, mount, daysUntil, parseDay } from './ui.js';

const fallback = { wedding_date: '2027-06-12', venue: 'Wagner Falls, Munising, MI' };

function render(s) {
  const day = parseDay(s.wedding_date);
  const mm = String(day.getMonth() + 1).padStart(2, '0');
  const dd = String(day.getDate()).padStart(2, '0');
  document.getElementById('stamp').textContent = `${mm} · ${dd} · ${day.getFullYear()}`;

  mount(document.getElementById('when'),
    day.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
    el('br'), el('small', {}, day.toLocaleDateString('en-US', { weekday: 'long' })));

  // "Wagner Falls, Munising, MI" -> place on the first line, town on the second
  if (s.venue) {
    const [place, ...rest] = s.venue.split(',').map((x) => x.trim());
    mount(document.getElementById('where'), place, rest.length ? [el('br'), el('small', {}, rest.join(', '))] : null);
  } else {
    mount(document.getElementById('where'), 'Venue', el('br'), el('small', {}, 'to be announced'));
  }

  const n = daysUntil(s.wedding_date);
  document.getElementById('days').textContent = n >= 0 ? n : '♥';
  document.getElementById('days-label').textContent = n > 1 ? 'days to go' : n === 1 ? 'day to go' : n === 0 ? 'today!' : 'happily married';
}

render(fallback);
const { data } = await supabase.from('site_settings').select('wedding_date, venue').maybeSingle();
if (data) render(data);

import { supabase, el, mount, daysUntil, parseDay } from './ui.js';

const fallback = { couple: 'Nate & Kori', wedding_date: '2027-06-12', venue: null };

function render(s) {
  const day = parseDay(s.wedding_date);
  document.getElementById('couple').textContent = s.couple;
  document.getElementById('date').textContent =
    day.toLocaleDateString('en-US', { month: 'long', day: 'numeric' }).toUpperCase() + ' · ' + day.getFullYear();

  const n = daysUntil(s.wedding_date);
  document.getElementById('days').textContent = n >= 0 ? n : '♥';
  document.getElementById('days-label').textContent = n > 1 ? 'DAYS' : n === 1 ? 'DAY' : n === 0 ? 'TODAY!' : 'MARRIED';

  document.getElementById('weekday').textContent = day.toLocaleDateString('en-US', { weekday: 'long' });
  mount(document.getElementById('where'),
    s.venue ? ['At ', el('strong', {}, s.venue), '. '] : null, 'We can’t wait to celebrate with you.');
}

render(fallback);
const { data } = await supabase.from('site_settings').select('couple, wedding_date, venue').maybeSingle();
if (data) render(data);

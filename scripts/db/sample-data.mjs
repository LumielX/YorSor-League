// Deterministic synthetic sample data (spec §12–13). Every row is marked is_sample.
import { randomUUID } from 'node:crypto';

function mulberry32(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const NICKNAMES = ['ฉลามน้ำเงิน', 'พยัคฆ์ส้ม', 'ใบไม้เขียว', 'ม่วงมหากาฬ', 'หงส์แดง', 'อินทรีดำ', 'ฟ้าคะนอง', 'สิงห์ทอง',
  'ม้าเหล็ก', 'กระทิงเพลิง', 'นาคราช', 'เหยี่ยวเวหา', 'ช้างศึก', 'เสือดาว', 'ฉลามคลั่ง', 'ทะเลคราม',
  'ชมพูพิฆาต', 'สายฟ้า', 'พายุทราย', 'ดาวเหนือ', 'กิเลน', 'หมาป่า', 'ไฟป่า', 'ภูผา'];
const COLORS = ['#1E5FB8', '#D9822B', '#2E8B57', '#7B3FA0', '#B8323A', '#3A3F47', '#0E9AA7', '#C79A00',
  '#6B4E2E', '#A23B1E', '#2F6F4E', '#4B5BA6', '#8A2D5B', '#5C7C1A', '#1F4E79', '#0F7C8C',
  '#C2185B', '#E0A21B', '#8D6E63', '#283593', '#AD1457', '#546E7A', '#D84315', '#37474F'];
const LONG_NAME = 'ม.1/1 ฉลามน้ำเงินแห่งลุ่มน้ำอู่ตะเภาตะวันออก';

const GRADES = { 'futsal-lower': [1, 2, 3], 'futsal-upper': [4, 5, 6], 'basketball-lower': [1, 2, 3], 'basketball-upper': [4, 5, 6], 'basketball-women': [4, 5, 6] };

export function logoSvg(color, label) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><circle cx="64" cy="64" r="62" fill="${color}"/>` +
    `<circle cx="64" cy="64" r="54" fill="none" stroke="#ffffff" stroke-opacity=".55" stroke-width="4"/>` +
    `<text x="64" y="76" text-anchor="middle" font-family="Arial, sans-serif" font-size="34" font-weight="700" fill="#ffffff">${label}</text></svg>`;
}

/** Bangkok wall-clock date+time → ISO (UTC). dayOffset relative to `today` (YYYY-MM-DD in Bangkok). */
function bkk(today, dayOffset, hhmm) {
  const d = new Date(`${today}T${hhmm}:00+07:00`);
  d.setUTCDate(d.getUTCDate() + dayOffset);
  return d.toISOString();
}

export function buildSample(today, nowIso) {
  const rand = mulberry32(2569);
  const pick = (n) => Math.floor(rand() * n);
  const teams = [];
  const matches = [];

  for (const [division, grades] of Object.entries(GRADES)) {
    const list = [];
    let i = 0;
    for (const g of grades) for (let room = 1; room <= 8; room++, i++) {
      const name = division === 'futsal-lower' && i === 0 ? LONG_NAME : `ม.${g}/${room} ${NICKNAMES[i]}`;
      const id = randomUUID();
      list.push({ id, division_id: division, name, color: COLORS[i], label: `${g}/${room}`, logo_path: `sample/${id}.svg`,
        eliminated: division === 'futsal-lower' && (i === 22 || i === 23) });
    }
    teams.push(...list);
  }

  const byDiv = (d) => teams.filter((t) => t.division_id === d);
  const basketball = (d) => d.startsWith('basketball');
  const score = (d) => (basketball(d) ? 20 + pick(50) : pick(6));
  const SLOTS = ['15:30', '16:15', '17:00', '17:45'];

  function plan(division, counts) {
    const ts = byDiv(division);
    let n = 0;
    const pair = () => {
      const a = pick(ts.length);
      let b = pick(ts.length - 1); if (b >= a) b++;
      return [ts[a].id, ts[b].id];
    };
    const add = (m) => matches.push({ id: randomUUID(), division_id: division, number: ++n, kickoff_at: null,
      away_team_id: null, home_score: null, away_score: null, kind: 'normal', forfeit_team_id: null, ...m });

    // finished, oldest first: 4 per day going back from yesterday
    const days = Math.ceil(counts.finished / SLOTS.length);
    let f = 0;
    for (let d = -days; d < 0; d++) for (const slot of SLOTS) {
      if (f >= counts.finished) break;
      const [h, a] = pair();
      let hs = score(division); let as = score(division);
      if (!basketball(division) && f % 7 === 3) as = hs;              // some futsal draws
      if (basketball(division) && hs === as) as += 1;                  // never a basketball draw
      add({ kickoff_at: bkk(today, d, slot), home_team_id: h, away_team_id: a, home_score: hs, away_score: as, status: 'finished' });
      f++;
      if (f === 5 && counts.bye) for (let k = 0; k < counts.bye; k++) add({ home_team_id: pair()[0], status: 'finished', kind: 'bye' });
      if (f === 9 && counts.forfeit) for (let k = 0; k < counts.forfeit; k++) {
        const [h2, a2] = pair();
        add({ kickoff_at: bkk(today, d, slot), home_team_id: h2, away_team_id: a2, status: 'finished', kind: 'forfeit', forfeit_team_id: k % 2 ? h2 : a2 });
      }
    }
    for (let k = 0; k < counts.live; k++) {
      const [h, a] = pair();
      add({ kickoff_at: new Date(Date.parse(nowIso) - 20 * 60000).toISOString(), home_team_id: h, away_team_id: a,
        home_score: basketball(division) ? 31 : 2, away_score: basketball(division) ? 28 : 1, status: 'in_progress' });
    }
    for (let k = 0; k < counts.postponed; k++) {
      const [h, a] = pair();
      add({ kickoff_at: k === 0 ? null : bkk(today, 5, '16:00'), home_team_id: h, away_team_id: a, status: 'postponed' });
    }
    for (let k = 0; k < counts.scheduled; k++) {
      const [h, a] = pair();
      add({ kickoff_at: bkk(today, Math.floor(k / 3), ['18:30', '19:15', '20:00'][k % 3]), home_team_id: h, away_team_id: a, status: 'scheduled' });
    }
  }

  plan('futsal-lower', { finished: 24, bye: 2, forfeit: 2, live: 1, postponed: 2, scheduled: 9 });   // 40
  plan('futsal-upper', { finished: 12, bye: 1, forfeit: 0, live: 0, postponed: 1, scheduled: 6 });   // 20
  plan('basketball-lower', { finished: 12, bye: 1, forfeit: 1, live: 1, postponed: 0, scheduled: 5 }); // 20
  plan('basketball-upper', { finished: 12, bye: 0, forfeit: 1, live: 0, postponed: 1, scheduled: 6 }); // 20
  // basketball-women: 24 teams, no matches (empty-fixtures case)

  return { teams, matches };
}

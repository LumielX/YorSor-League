// Deterministic synthetic sample data (spec §12–13): groups, group-stage matches and knockout brackets.
// Every row is marked is_sample so `npm run db:wipe-sample` removes it all.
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
const LETTERS = 'ABCDEFGH';

export function logoSvg(color, label) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><circle cx="64" cy="64" r="62" fill="${color}"/>` +
    `<circle cx="64" cy="64" r="54" fill="none" stroke="#ffffff" stroke-opacity=".55" stroke-width="4"/>` +
    `<text x="64" y="76" text-anchor="middle" font-family="Arial, sans-serif" font-size="34" font-weight="700" fill="#ffffff">${label}</text></svg>`;
}

/** Bangkok wall-clock → ISO (UTC); dayOffset relative to `today` (YYYY-MM-DD, Bangkok). */
function bkk(today, dayOffset, hhmm) {
  const d = new Date(`${today}T${hhmm}:00+07:00`);
  d.setUTCDate(d.getUTCDate() + dayOffset);
  return d.toISOString();
}

const pairsOf = (ids) => ids.flatMap((a, i) => ids.slice(i + 1).map((b) => [a, b]));

/**
 * Division plans:
 *  futsal-lower     8 groups × 3, all played (group C: circular tie → needs decision), bracket 16 part-played
 *  futsal-upper     6 groups × 4, in progress (postponed, forfeit, live)
 *  basketball-lower 4 groups × 6, about half played, one bye
 *  basketball-upper 8 groups × 3 (1 qualifier each), not started, bracket 8 of placeholders only
 *  basketball-women 24 teams, no groups, no matches
 */
export function buildSample(today, nowIso) {
  const rand = mulberry32(2569);
  const pick = (n) => Math.floor(rand() * n);
  const groups = [];
  const teams = [];
  const matches = [];
  const brackets = [];
  const nextNumber = new Map();
  const SLOTS = ['15:30', '16:15', '17:00', '17:45'];

  const addMatch = (division, m) => {
    const number = (nextNumber.get(division) ?? 0) + 1;
    nextNumber.set(division, number);
    const row = { id: randomUUID(), division_id: division, number, stage: 'group', round: null, slot: null, kickoff_at: null,
      home_team_id: null, away_team_id: null, home_score: null, away_score: null, home_penalties: null, away_penalties: null,
      home_label: null, away_label: null, status: 'scheduled', kind: 'normal', forfeit_team_id: null, ...m };
    matches.push(row);
    return row;
  };

  function makeTeams(division, grades, groupCount, groupSize, qualifiers) {
    const list = [];
    const gs = [];
    for (let g = 0; g < groupCount; g++) {
      const id = randomUUID();
      const group = { id, division_id: division, name: LETTERS[g], qualifiers, sort: g, tiebreak_order: null };
      groups.push(group);
      gs.push(group);
    }
    let i = 0;
    for (const grade of grades) for (let room = 1; room <= 8; room++, i++) {
      const id = randomUUID();
      const group = groupCount ? gs[Math.floor(i / groupSize)] : null;
      list.push({ id, division_id: division, group_id: group?.id ?? null,
        name: division === 'futsal-lower' && i === 0 ? LONG_NAME : `ม.${grade}/${room} ${NICKNAMES[i]}`,
        color: COLORS[i], label: `${grade}/${room}`, logo_path: `sample/${id}.svg` });
    }
    teams.push(...list);
    return { list, groups: gs, members: (g) => list.filter((t) => t.group_id === g.id).map((t) => t.id) };
  }

  const score = (division) => (division.startsWith('basketball') ? 30 + pick(50) : pick(5));
  const finishedScores = (division, drawAllowed = true) => {
    let hs = score(division);
    let as = score(division);
    if (division.startsWith('basketball') && hs === as) as += 2;
    if (!drawAllowed && hs === as) as = hs + 1;
    return { home_score: hs, away_score: as };
  };

  // ---- futsal-lower: groups done, knockout of 16 under way ----------------------------------
  {
    const d = 'futsal-lower';
    const { groups: gs, members } = makeTeams(d, [1, 2, 3], 8, 3, 2);
    gs.forEach((g, gi) => {
      const ids = members(g);
      pairsOf(ids).forEach(([h, a], k) => {
        const when = bkk(today, -6 + Math.floor((gi * 3 + k) / 4) % 4, SLOTS[(gi * 3 + k) % 4]);
        if (g.name === 'C') {
          // circular 1-0 results → three-way tie across the qualification line (needs an admin decision)
          addMatch(d, { kickoff_at: when, home_team_id: h, away_team_id: a, home_score: k === 1 ? 0 : 1, away_score: k === 1 ? 1 : 0, status: 'finished' });
        } else if (g.name === 'E' && k === 2) {
          addMatch(d, { kickoff_at: when, home_team_id: h, away_team_id: a, status: 'finished', kind: 'forfeit', forfeit_team_id: a });
        } else {
          // the earlier member always wins, so member order == table order and the bracket seeding below is true
          const hs = 2 + pick(3);
          addMatch(d, { kickoff_at: when, home_team_id: h, away_team_id: a, status: 'finished', home_score: hs, away_score: pick(hs) });
        }
      });
    });
    brackets.push({ division_id: d, size: 16 });
    const seed = (g, pos) => members(gs[LETTERS.indexOf(g)])[pos]; // pos 0 = 1st, 1 = 2nd of that group
    const r16 = [['A', 'B'], ['B', 'A'], ['C', 'D'], ['D', 'C'], ['E', 'F'], ['F', 'E'], ['G', 'H'], ['H', 'G']];
    const r16Teams = [];
    r16.forEach(([g1, g2], k) => {
      const slot = k + 1;
      const base = { stage: 'knockout', round: 'r16', slot, kickoff_at: bkk(today, -1, SLOTS[k % 4]),
        home_label: `ที่ 1 สาย ${g1}`, away_label: `ที่ 2 สาย ${g2}` };
      if (g1 === 'C' || g2 === 'C') {
        // group C is undecided: slot stays as labels, one side known where possible
        addMatch(d, { ...base, kickoff_at: bkk(today, 1, '15:30'), home_team_id: g1 === 'C' ? null : seed(g1, 0), away_team_id: null });
        r16Teams.push(null);
        return;
      }
      const h = seed(g1, 0); const a = seed(g2, 1);
      if (slot === 2) {
        addMatch(d, { ...base, home_team_id: h, away_team_id: a, home_score: 2, away_score: 2, home_penalties: 3, away_penalties: 4, status: 'finished' });
        r16Teams.push(a);
      } else {
        const s = finishedScores(d, false);
        addMatch(d, { ...base, home_team_id: h, away_team_id: a, ...s, status: 'finished' });
        r16Teams.push(s.home_score > s.away_score ? h : a);
      }
    });
    // quarterfinals (slots 9–12)
    addMatch(d, { stage: 'knockout', round: 'qf', slot: 9, kickoff_at: bkk(today, 0, '13:00'), home_team_id: r16Teams[0], away_team_id: r16Teams[1],
      home_score: 1, away_score: 1, home_penalties: 5, away_penalties: 4, status: 'finished' });
    addMatch(d, { stage: 'knockout', round: 'qf', slot: 11, kickoff_at: new Date(Date.parse(nowIso) - 15 * 60000).toISOString(),
      home_team_id: r16Teams[4], away_team_id: r16Teams[5], home_score: 2, away_score: 1, status: 'in_progress' });
    addMatch(d, { stage: 'knockout', round: 'qf', slot: 12, kickoff_at: bkk(today, 1, '17:00'), home_team_id: r16Teams[6], away_team_id: r16Teams[7] });
    // slot 10 (winners of 3 and 4) is not entered yet → shown as "ผู้ชนะคู่ที่ 3/4"; semis, final, third: placeholders
  }

  // ---- futsal-upper: 6 groups × 4 in progress ------------------------------------------------
  {
    const d = 'futsal-upper';
    const { groups: gs, members } = makeTeams(d, [4, 5, 6], 6, 4, 2);
    let n = 0;
    gs.forEach((g) => {
      pairsOf(members(g)).forEach(([h, a], k) => {
        n++;
        if (k < 3) addMatch(d, { kickoff_at: bkk(today, -3 + (n % 3), SLOTS[n % 4]), home_team_id: h, away_team_id: a, status: 'finished', ...finishedScores(d) });
        else if (g.name === 'A' && k === 3) addMatch(d, { home_team_id: h, away_team_id: a, status: 'postponed' });
        else if (g.name === 'B' && k === 3) addMatch(d, { kickoff_at: bkk(today, -1, '16:00'), home_team_id: h, away_team_id: a, status: 'finished', kind: 'forfeit', forfeit_team_id: h });
        else if (g.name === 'C' && k === 3) addMatch(d, { kickoff_at: new Date(Date.parse(nowIso) - 10 * 60000).toISOString(), home_team_id: h, away_team_id: a, home_score: 1, away_score: 1, status: 'in_progress' });
        else addMatch(d, { kickoff_at: bkk(today, 1 + (n % 3), ['18:30', '19:15', '20:00'][n % 3]), home_team_id: h, away_team_id: a });
      });
    });
  }

  // ---- basketball-lower: 4 groups × 6, about half played, one bye -------------------------------
  {
    const d = 'basketball-lower';
    const { groups: gs, members } = makeTeams(d, [1, 2, 3], 4, 6, 2);
    let n = 0;
    gs.forEach((g) => {
      pairsOf(members(g)).forEach(([h, a], k) => {
        n++;
        if (k < 8) addMatch(d, { kickoff_at: bkk(today, -4 + (n % 4), SLOTS[n % 4]), home_team_id: h, away_team_id: a, status: 'finished', ...finishedScores(d) });
        else addMatch(d, { kickoff_at: bkk(today, n % 5, ['18:30', '19:15', '20:00'][n % 3]), home_team_id: h, away_team_id: a });
      });
    });
    addMatch(d, { home_team_id: members(gs[3])[0], status: 'finished', kind: 'bye' });
  }

  // ---- basketball-upper: 8 groups × 3 (1 qualifier), not started, bracket of labels -----------------
  {
    const d = 'basketball-upper';
    const { groups: gs, members } = makeTeams(d, [4, 5, 6], 8, 3, 1);
    let n = 0;
    gs.forEach((g) => pairsOf(members(g)).forEach(([h, a]) => {
      n++;
      addMatch(d, { kickoff_at: bkk(today, 2 + (n % 5), SLOTS[n % 4]), home_team_id: h, away_team_id: a });
    }));
    brackets.push({ division_id: d, size: 8 });
    [['A', 'B'], ['C', 'D'], ['E', 'F'], ['G', 'H']].forEach(([g1, g2], k) =>
      addMatch(d, { stage: 'knockout', round: 'qf', slot: k + 1, home_label: `ที่ 1 สาย ${g1}`, away_label: `ที่ 1 สาย ${g2}` }));
  }

  // ---- basketball-women: teams only ------------------------------------------------------------
  makeTeams('basketball-women', [4, 5, 6], 0, 0, 2);

  return { groups, teams, brackets, matches };
}

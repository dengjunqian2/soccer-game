// Grand Soccer — data: clubs, stadiums, formations, name pools. All fictional.
// Ratings are 70-90; attack/defence derive from rating with a small spread.

export const TEAMS = [
  { id: 0, name: 'Royal Falcons', short: 'RFL', primary: '#c8102e', secondary: '#ffffff', rating: 88, blurb: 'Five-time league champions. Fast wings, ruthless in the air.' },
  { id: 1, name: 'Azure Sharks', short: 'AZS', primary: '#0b5fa5', secondary: '#7fd4ff', rating: 87, blurb: 'Press high, hunt in packs, and never let the ball breathe.' },
  { id: 2, name: 'Golden Eagles', short: 'GDE', primary: '#e8b90f', secondary: '#1a1a1a', rating: 86, blurb: 'Patient build-up, then one golden pass that splits the defence.' },
  { id: 3, name: 'Emerald Rovers', short: 'EMR', primary: '#0a7a3d', secondary: '#d6ffd6', rating: 85, blurb: 'The green machine: tireless midfield, set-piece specialists.' },
  { id: 4, name: 'Crimson Wolves', short: 'CRW', primary: '#7a0d1d', secondary: '#c8c8c8', rating: 84, blurb: 'Howl at the back, bite up front. Counter-attacks in a blink.' },
  { id: 5, name: 'Silver Foxes', short: 'SLF', primary: '#9aa5b1', secondary: '#123a6b', rating: 83, blurb: 'Clever, slippery, and always two passes ahead of you.' },
  { id: 6, name: 'Thunder Bolts', short: 'THB', primary: '#f5d90a', secondary: '#111111', rating: 82, blurb: 'Lightning on the break. Their striker has the hardest shot in the league.' },
  { id: 7, name: 'Ocean Mariners', short: 'OCM', primary: '#0e7c7b', secondary: '#ffffff', rating: 81, blurb: 'Sailors of the short pass. They keep the ball like it is treasure.' },
  { id: 8, name: 'Desert Scorpions', short: 'DSS', primary: '#e07b1f', secondary: '#3a1c00', rating: 80, blurb: 'Sting late. Nine of their last ten goals came after the 70th minute.' },
  { id: 9, name: 'Northern Lights', short: 'NOL', primary: '#6a3fb5', secondary: '#aef2ff', rating: 79, blurb: 'Beautiful football under the aurora. Style first, always.' },
  { id: 10, name: 'Iron Giants', short: 'IRG', primary: '#4a4a4a', secondary: '#ff3b30', rating: 78, blurb: 'Six-foot-four across the back line. Good luck getting past them.' },
  { id: 11, name: 'Coral Pirates', short: 'CRP', primary: '#ff7f6b', secondary: '#10243a', rating: 77, blurb: 'They steal points on the road and celebrate like they stole gold.' },
  { id: 12, name: 'Mountain Goats', short: 'MTG', primary: '#8a6d3b', secondary: '#f2e8d5', rating: 76, blurb: 'Sure-footed at altitude. Nobody enjoys the trip up the mountain.' },
  { id: 13, name: 'Storm Riders', short: 'STR', primary: '#1d2f57', secondary: '#ffd75e', rating: 75, blurb: 'Ride the storm, then ride the counter. Direct and dangerous.' },
  { id: 14, name: 'Velvet Panthers', short: 'VLP', primary: '#141414', secondary: '#ff5fa2', rating: 74, blurb: 'Silent, sleek, sudden. Their kit is black velvet with a pink claw.' },
  { id: 15, name: 'Highland Rovers', short: 'HLR', primary: '#2e7d32', secondary: '#ffffff', rating: 72, blurb: 'The underdogs everybody loves. Heart bigger than their budget.' },
];

export const STADIUMS = [
  { name: 'Grand Arena', capacity: 65000, night: false },
  { name: 'Riverside Bowl', capacity: 48000, night: false },
  { name: 'Northern Dome', capacity: 52000, night: true },
  { name: 'Coastal Park', capacity: 31000, night: false },
  { name: 'Mountain View', capacity: 27000, night: false },
  { name: 'Old Falcon Nest', capacity: 22000, night: true },
];

export const WEATHERS = {
  clear: { label: 'Clear', rain: false, night: false, ballSlow: 1.0 },
  rain: { label: 'Rain', rain: true, night: false, ballSlow: 0.94 },
  night: { label: 'Night · floodlights', rain: false, night: true, ballSlow: 1.0 },
};

export const DIFFICULTIES = {
  amateur: { label: 'Amateur', aiSpeed: 0.8, aiError: 0.26, reaction: 0.55, gkSave: 0.42, shotPower: 0.85 },
  pro: { label: 'Pro', aiSpeed: 0.95, aiError: 0.14, reaction: 0.28, gkSave: 0.55, shotPower: 0.95 },
  world: { label: 'World Class', aiSpeed: 1.1, aiError: 0.07, reaction: 0.12, gkSave: 0.68, shotPower: 1.05 },
};

export const MATCH_LENGTHS = {
  120: { label: 'Short · 2 min', seconds: 120 },
  240: { label: 'Standard · 4 min', seconds: 240 },
  360: { label: 'Long · 6 min', seconds: 360 },
};

// Formation layouts: [role, x, y] in pitch fractions (x: -0.5..0.5 from centre, y: -0.5..0.5).
// x is depth (negative = own half), y is width. Mirrored for the away team.
export const FORMATIONS = {
  '4-4-2': [
    ['GK', -0.46, 0], ['DF', -0.32, -0.3], ['DF', -0.34, -0.1], ['DF', -0.34, 0.1], ['DF', -0.32, 0.3],
    ['MF', -0.12, -0.32], ['MF', -0.13, -0.11], ['MF', -0.13, 0.11], ['MF', -0.12, 0.32],
    ['FW', 0.1, -0.14], ['FW', 0.1, 0.14],
  ],
  '4-3-3': [
    ['GK', -0.46, 0], ['DF', -0.32, -0.3], ['DF', -0.34, -0.1], ['DF', -0.34, 0.1], ['DF', -0.32, 0.3],
    ['MF', -0.14, -0.22], ['MF', -0.12, 0], ['MF', -0.14, 0.22],
    ['FW', 0.08, -0.3], ['FW', 0.12, 0], ['FW', 0.08, 0.3],
  ],
  '3-5-2': [
    ['GK', -0.46, 0], ['DF', -0.33, -0.24], ['DF', -0.35, 0], ['DF', -0.33, 0.24],
    ['MF', -0.16, -0.36], ['MF', -0.14, -0.16], ['MF', -0.12, 0], ['MF', -0.14, 0.16], ['MF', -0.16, 0.36],
    ['FW', 0.1, -0.14], ['FW', 0.1, 0.14],
  ],
  '5-3-2': [
    ['GK', -0.46, 0], ['DF', -0.32, -0.38], ['DF', -0.33, -0.19], ['DF', -0.35, 0], ['DF', -0.33, 0.19], ['DF', -0.32, 0.38],
    ['MF', -0.13, -0.24], ['MF', -0.11, 0], ['MF', -0.13, 0.24],
    ['FW', 0.1, -0.14], ['FW', 0.1, 0.14],
  ],
};

export const FIRST_NAMES = [
  'Alex', 'Bruno', 'Carlos', 'Diego', 'Emil', 'Felix', 'Gabriel', 'Hugo', 'Ivan', 'Jonas',
  'Kai', 'Leo', 'Marco', 'Nico', 'Oscar', 'Pablo', 'Quinn', 'Rafael', 'Samuel', 'Theo',
  'Victor', 'Wesley', 'Yusuf', 'Zane', 'Adrian', 'Ben', 'Dario', 'Enzo', 'Finn', 'Gus',
];
export const LAST_NAMES = [
  'Almeida', 'Bakker', 'Costa', 'Dube', 'Ellis', 'Fontaine', 'Garcia', 'Haddad', 'Iversen', 'Jansen',
  'Kovac', 'Larsen', 'Moreau', 'Novak', 'Osei', 'Petrov', 'Quintero', 'Rossi', 'Silva', 'Tanaka',
  'Umar', 'Vargas', 'Weber', 'Xu', 'Yilmaz', 'Zielinski', 'Andersen', 'Barros', 'Costa', 'Diallo',
];

export const COMMENTARY = {
  goal: [
    'What a finish! The crowd is on its feet!',
    'Clinical! That one was never in doubt.',
    'A thunderbolt! The keeper had no chance!',
    'Pure class — top corner, unstoppable!',
    'The stadium erupts! A goal for the ages!',
  ],
  save: ['What a save! The keeper denies them!', 'Brilliant stop! That was heading in!'],
  halfTime: 'The whistle blows for half-time.',
  fullTime: 'Full-time! What a match that was.',
};

/** Quick simulated result for non-user tournament ties, from ratings and a seeded RNG. */
export function quickResult(home, away, rng) {
  const hd = (home.rating - away.rating) / 6;
  const base = 1.25;
  const goals = (mean) => {
    let g = 0;
    let p = Math.exp(-mean);
    let r = rng.next();
    let k = 0;
    while (r > p && k < 8) { r -= p; p *= mean / (k + 1); k++; }
    g = k;
    return Math.min(g, 6);
  };
  return { home: goals(Math.max(0.2, base + hd)), away: goals(Math.max(0.2, base - hd)) };
}

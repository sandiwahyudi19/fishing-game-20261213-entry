// Dawnwater Angler data: the twelve species, three fishing spots, baits,
// rods, reels, lines, daily weather and the sky palettes for each hour.
// Everything the rules and the renderer need to know about the world lives
// here as plain tables, so the logic files stay about behaviour.

// Rarity tiers: 0 common, 1 uncommon, 2 rare, 3 legendary.
export const RARITY_NAMES = ['Common', 'Uncommon', 'Rare', 'Legendary'];
export const RARITY_COLORS = ['#b8c9c4', '#7fd08c', '#6db7ff', '#ffd166'];

// Each species: where it lives (spots, depth 0 shallow / 1 mid / 2 deep),
// when it feeds (hours it favours), the bait it cannot resist, how hard it
// fights, what it is worth, and the colours and markings fish-art.js paints.
export const SPECIES = [
  { id: 'sunperch', name: 'Sunperch', rarity: 0, spots: ['pond', 'channel'], depth: 0,
    hours: [6, 18], bait: 'worm', fight: 0.35, value: 9, weight: [0.1, 0.6], length: [14, 26],
    body: '#f2b04e', belly: '#ffe3ae', fin: '#e07b39', pattern: 'stripes', mark: '#b85c22',
    shape: 'deep', note: 'Bold at first light, gone by lunch.' },
  { id: 'mudminnow', name: 'Mudminnow', rarity: 0, spots: ['pond', 'channel', 'cove'], depth: 1,
    hours: [6, 20], bait: 'dough', fight: 0.25, value: 6, weight: [0.05, 0.3], length: [9, 18],
    body: '#8a7a5c', belly: '#d8c9a3', fin: '#6e5f45', pattern: 'speckle', mark: '#57492f',
    shape: 'slim', note: 'Every angler meets this one first.' },
  { id: 'willowcarp', name: 'Willow Carp', rarity: 0, spots: ['pond'], depth: 1,
    hours: [7, 19], bait: 'dough', fight: 0.55, value: 16, weight: [0.8, 3.4], length: [30, 58],
    body: '#a8a04c', belly: '#e8e0b0', fin: '#7d7434', pattern: 'scales', mark: '#6d6428',
    shape: 'round', note: 'Slow, heavy, and fond of dough balls.' },
  { id: 'reedpike', name: 'Reed Pike', rarity: 1, spots: ['channel', 'pond'], depth: 0,
    hours: [6, 11], bait: 'lure', fight: 0.8, value: 34, weight: [1.2, 4.6], length: [45, 82],
    body: '#5d7d4a', belly: '#cfd8a8', fin: '#47603a', pattern: 'spots', mark: '#e6e2b8',
    shape: 'pike', note: 'An ambush with teeth. Watch the reeds.' },
  { id: 'copperbream', name: 'Copper Bream', rarity: 1, spots: ['channel', 'cove'], depth: 1,
    hours: [10, 18], bait: 'worm', fight: 0.6, value: 28, weight: [0.6, 2.2], length: [26, 44],
    body: '#c47a4a', belly: '#f0c9a0', fin: '#9c5a30', pattern: 'scales', mark: '#8a4e24',
    shape: 'deep', note: 'Flashes copper when it turns in the sun.' },
  { id: 'jadetrout', name: 'Jade Trout', rarity: 1, spots: ['channel'], depth: 1,
    hours: [6, 10], bait: 'lure', fight: 0.85, value: 42, weight: [0.5, 2.6], length: [28, 52],
    body: '#4f9d8a', belly: '#d9f0e2', fin: '#35705f', pattern: 'spots', mark: '#e86a92',
    shape: 'slim', note: 'Runs upstream the moment it feels the hook.' },
  { id: 'nightcatfish', name: 'Night Catfish', rarity: 1, spots: ['pond', 'cove'], depth: 2,
    hours: [16, 21], bait: 'shrimp', fight: 0.95, value: 48, weight: [2.0, 7.5], length: [50, 95],
    body: '#4a4e6e', belly: '#a8abc4', fin: '#353856', pattern: 'plain', mark: '#2c2f4a',
    shape: 'catfish', note: 'Whiskers first. It owns the deep holes.' },
  { id: 'glasseel', name: 'Glass Eel', rarity: 2, spots: ['cove', 'channel'], depth: 2,
    hours: [17, 21], bait: 'shrimp', fight: 0.7, value: 75, weight: [0.4, 1.4], length: [55, 90],
    body: '#bfe3e8', belly: '#eefbfd', fin: '#8fc4ce', pattern: 'plain', mark: '#6fa8b4',
    shape: 'eel', note: 'Nearly see-through, entirely stubborn.' },
  { id: 'moonfish', name: 'Moonfish', rarity: 2, spots: ['cove'], depth: 0,
    hours: [18, 21], bait: 'lure', fight: 0.75, value: 88, weight: [0.7, 2.4], length: [30, 50],
    body: '#cfd6f2', belly: '#f4f6ff', fin: '#9aa6d8', pattern: 'spots', mark: '#7d8cc9',
    shape: 'deep', note: 'Rises to the surface when the lanterns light.' },
  { id: 'lanternkoi', name: 'Lantern Koi', rarity: 2, spots: ['cove', 'pond'], depth: 1,
    hours: [17, 21], bait: 'dough', fight: 0.9, value: 110, weight: [1.0, 3.8], length: [38, 66],
    body: '#f6f0e6', belly: '#ffffff', fin: '#e8a13c', pattern: 'patches', mark: '#e86a3c',
    shape: 'round', note: 'Its patches glow like paper lanterns at dusk.' },
  { id: 'stormsturgeon', name: 'Storm Sturgeon', rarity: 3, spots: ['channel', 'cove'], depth: 2,
    hours: [6, 21], bait: 'shrimp', fight: 1.5, value: 220, weight: [6.0, 16.0], length: [90, 150],
    body: '#5c6e7d', belly: '#c3ced6', fin: '#43525f', pattern: 'plates', mark: '#33414d',
    shape: 'sturgeon', note: 'Only feeds when the rain drums the surface.' },
  { id: 'dawnfish', name: 'Golden Dawnfish', rarity: 3, spots: ['pond', 'cove'], depth: 0,
    hours: [6, 8], bait: 'lure', fight: 1.25, value: 260, weight: [0.9, 2.8], length: [34, 58],
    body: '#ffd94e', belly: '#fff3c4', fin: '#f0a832', pattern: 'scales', mark: '#d98a1e',
    shape: 'slim', note: 'One golden rise at sunrise, then it is gone.' },
];

export const SPOTS = [
  { id: 'pond', name: 'Willow Pond', unlock: 0,
    blurb: 'Still water under the willows. Carp and perch, kind to beginners.',
    sky: 'pond', structure: 'the sunken log' },
  { id: 'channel', name: 'Reed Channel', unlock: 180,
    blurb: 'A slow current between reed beds. Pike and trout hunt the edges.',
    sky: 'channel', structure: 'the reed edge' },
  { id: 'cove', name: 'Lantern Cove', unlock: 420,
    blurb: 'Deep water by the old lantern posts. Strange fish after dark.',
    sky: 'cove', structure: 'the lantern rocks' },
];

export const BAITS = [
  { id: 'worm', name: 'Garden Worms', price: 2, pack: 5,
    blurb: 'Honest bait. Everything nibbles, perch commit.' },
  { id: 'dough', name: 'Honey Dough', price: 3, pack: 5,
    blurb: 'Sweet dough balls. Carp and koi cannot leave them alone.' },
  { id: 'lure', name: 'Shiny Lure', price: 6, pack: 3,
    blurb: 'Flashes like a fleeing fry. Pike, trout and dawnfish strike it.' },
  { id: 'shrimp', name: 'Glow Shrimp', price: 8, pack: 3,
    blurb: 'Faintly luminous. Deep and nocturnal fish find it in the dark.' },
];

// Gear tiers. Rod widens the cast and softens tension spikes, reel speeds
// the retrieve, line raises the tension ceiling before it snaps.
export const RODS = [
  { name: 'Bamboo Rod', price: 0, cast: 1.0, cushion: 1.0, blurb: 'Your grandfather\u2019s. Bends like a reed.' },
  { name: 'Carbon Rod', price: 150, cast: 1.14, cushion: 0.82, blurb: 'Lighter, longer casts, softer hands.' },
  { name: 'Moonwood Rod', price: 380, cast: 1.28, cushion: 0.64, blurb: 'Pale wood that hums near big fish.' },
];
export const REELS = [
  { name: 'Tin Reel', price: 0, speed: 1.0, blurb: 'Clicks, rattles, works.' },
  { name: 'Brass Reel', price: 120, speed: 1.3, blurb: 'Smooth drag, faster retrieve.' },
  { name: 'Tide Reel', price: 320, speed: 1.62, blurb: 'Sealed gears. Wins races with trout.' },
];
export const LINES = [
  { name: 'Cotton Line', price: 0, strength: 100, blurb: 'Snaps if you bully a big fish.' },
  { name: 'Silk Line', price: 100, strength: 122, blurb: 'Forgives a hard surge.' },
  { name: 'Spider Line', price: 280, strength: 148, blurb: 'Nearly invisible, nearly unbreakable.' },
];

export const WEATHERS = [
  { id: 'calm', name: 'Calm', blurb: 'Glass water. Fish rise where they please.' },
  { id: 'breeze', name: 'Breeze', blurb: 'A side wind pushes every cast a little right.' },
  { id: 'rain', name: 'Rain', blurb: 'Rain drums the surface: bites come fast, deep fish stir.' },
  { id: 'golden', name: 'Golden Day', blurb: 'Warm light all day. Every catch is worth more.' },
];

// Sky and water palettes keyed by hour; scene.js blends between neighbours.
export const SKY_KEYS = [
  { hour: 5.5, top: '#2c3e63', mid: '#7d6a8f', low: '#f2a56b', sun: '#ffd9a0', waterTop: '#3d6e8a', waterDeep: '#17384d', hill: '#31455c' },
  { hour: 8, top: '#5fa8d8', mid: '#a8d4ec', low: '#fdeec9', sun: '#fff3c4', waterTop: '#4d97b4', waterDeep: '#1d4e63', hill: '#4a7057' },
  { hour: 13, top: '#4a9ad6', mid: '#9fd0f0', low: '#e8f6fd', sun: '#ffffff', waterTop: '#3f92b8', waterDeep: '#18506b', hill: '#527a5c' },
  { hour: 17.5, top: '#5b7fb8', mid: '#e8a56b', low: '#ffd9a0', sun: '#ffb35c', waterTop: '#3d7d99', waterDeep: '#163d52', hill: '#3d5a4a' },
  { hour: 19.5, top: '#2e3560', mid: '#8a5a7d', low: '#f28a5c', sun: '#ff9a5c', waterTop: '#2e5f7d', waterDeep: '#122e42', hill: '#2a3d47' },
  { hour: 21, top: '#141c38', mid: '#2c3a63', low: '#4a5a8a', sun: '#e8ecff', waterTop: '#1e4258', waterDeep: '#0b2233', hill: '#1a2c33' },
];

export const VIEW = { width: 1280, height: 720, surfaceY: 302, pierEndX: 318 };
export const DEPTH_NAMES = ['the shallows', 'mid-water', 'the deep'];
export const DEPTH_Y = [392, 505, 618];

export function speciesById(id) {
  return SPECIES.find((s) => s.id === id) || SPECIES[0];
}
export function spotById(id) {
  return SPOTS.find((s) => s.id === id) || SPOTS[0];
}
export function baitById(id) {
  return BAITS.find((b) => b.id === id) || BAITS[0];
}

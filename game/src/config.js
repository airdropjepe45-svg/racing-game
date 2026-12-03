// Apex Circuit: shared constants for the world, the cars and the race.
// Everything is in world pixels and seconds unless a name says otherwise.

export const VIEW = { width: 1280, height: 800 };
export const WORLD = { width: 2600, height: 1800 };

/** Fixed simulation step; the race always advances in slices of this size. */
export const STEP = 1 / 60;

export const TRACK = {
  halfWidth: 56,
  /** Beyond this lateral distance from the centreline a car meets the barrier. */
  barrier: 96,
  sampleGap: 9,
};

export const CAR = {
  length: 36,
  width: 19,
  radius: 17,
  topSpeed: 355,
  reverseSpeed: 90,
  accel: 285,
  brake: 460,
  drag: 0.32,
  rollingDrag: 26,
  steerRate: 2.55,
  grip: 7.5,
  driftGrip: 2.1,
  grassDrag: 1.15,
  grassTopFactor: 0.55,
};

/** Display conversion: world px/s to the km/h the speedometer shows. */
export const KMH_PER_PX = 0.52;

export const RACE = {
  laps: 3,
  fieldSize: 6,
  countdown: 3.2,
  gridGap: 52,
  gridRowGap: 30,
};

export const COLOURS = {
  grass: '#4d8f3f',
  grassDark: '#437c36',
  asphalt: '#3c4048',
  asphaltEdge: '#e8e8e8',
  kerbRed: '#c73a30',
  kerbWhite: '#f2f2f2',
  line: '#d8d8d8',
  panel: 'rgba(12,16,24,0.78)',
  panelEdge: 'rgba(255,255,255,0.22)',
  text: '#f5f7fa',
  accent: '#ffb02e',
  good: '#53d769',
  bad: '#ff5b4d',
};

/** The field: the player first, then the five rivals, each a silhouette and a paint job. */
export const FIELD = [
  { name: 'YOU', colour: '#ffb02e', roof: '#20242c', stripe: '#20242c', skill: 1.0, aggression: 0.5 },
  { name: 'VEX', colour: '#e0453a', roof: '#f2f2f2', stripe: '#7d1f18', skill: 0.985, aggression: 0.8 },
  { name: 'MIRA', colour: '#3a7de0', roof: '#101820', stripe: '#dceaff', skill: 0.97, aggression: 0.45 },
  { name: 'OTTO', colour: '#39b56a', roof: '#f2f2f2', stripe: '#14532d', skill: 0.955, aggression: 0.6 },
  { name: 'SABLE', colour: '#8b5cf6', roof: '#17102a', stripe: '#e9ddff', skill: 0.94, aggression: 0.7 },
  { name: 'JUN', colour: '#e8e3d8', roof: '#b03024', stripe: '#b03024', skill: 0.925, aggression: 0.35 },
];

/**
 * The one mutable object the page and the 3D scene share.
 * The page writes it, the scene reads it each frame; React never re-renders for it.
 */
export const field = {
  /** 0 = empty lungs, 1 = full */
  breath: 0,
  /** how many full breaths have been taken; the third one brings the light back */
  breaths: 0,
  /** 0 = storm, 1 = clear */
  mood: 0.5,
  /** -1..1 pointer position, and whether there is one */
  pointer: { x: 0, y: 0, active: false },
  /** set to true on press; the scene consumes it */
  pressed: false,
  /** how much of the scene is loaded, 0..1, whether it is on screen, or never will be */
  load: 0,
  ready: false,
  failed: false,
  /** the opening: full stop to brain, night to paper, and the turn it makes on the way */
  arrive: 1,
  dawn: 1,
  spin: 0,
};

/** Order matters: scrolling moves through these one after another. */
export const SCENES = [
  'seed',
  'brain',
  'carry',
  'hippocampus',
  'amygdala',
  'synapse',
  'breath',
  'weather',
  'assessment',
  'mood',
  'meditation',
  'training',
  'community',
  'rest',
] as const;
export type SceneName = (typeof SCENES)[number];

export interface Pose {
  x: number;
  y: number;
  scale: number;
  rx: number;
  ry: number;
  /** 0 = paper, 1 = night */
  night: number;
  /** how badly the field is shaking apart */
  unrest: number;
}

const pose = (x: number, y: number, scale: number, rx: number, ry: number, night = 0, unrest = 0): Pose => ({
  x, y, scale, rx, ry, night, unrest,
});

/** x is a share of half the screen width, y of half the height, so poses hold at any aspect. */
const WIDE: Record<SceneName, Pose> = {
  seed: pose(0, 0, 1.2, 0, 0),
  brain: pose(0, 0.3, 1.15, 0.05, -0.55),
  carry: pose(0.52, 0, 1.38, 0.1, 0.9, 0, 0.12),
  hippocampus: pose(0.47, 0, 1.5, 0.15, 1.25, 1, 0.1),
  amygdala: pose(-0.48, -0.02, 1.5, 0.05, 0.45, 1, 0.3),
  synapse: pose(0.46, 0, 1.35, 0.1, 0.35, 1, 0),
  breath: pose(0, -0.05, 0.98, 0, 0, 1, 0),
  weather: pose(0, -0.3, 1.5, 0.3, 0, 0, 0),
  assessment: pose(0.47, 0, 1.18, 0, -0.25),
  mood: pose(0.5, -0.05, 1.15, 0.55, -0.4),
  meditation: pose(0.52, 0, 1.12, 0.95, 0),
  training: pose(0.52, 0, 1.0, 0.5, 0.7),
  community: pose(0.52, 0, 1.15, 0.15, 0.4),
  rest: pose(0, 0, 1.2, 0, 0),
};

/** Phones: the field sits above, the words below. */
const TALL: Record<SceneName, Pose> = {
  ...WIDE,
  brain: pose(0, 0.42, 0.78, 0.05, -0.55),
  carry: pose(0, 0.42, 0.8, 0.1, 0.9, 0, 0.12),
  hippocampus: pose(0, 0.4, 0.8, 0.15, 1.25, 1, 0.1),
  amygdala: pose(0, 0.4, 0.86, 0.05, 0.45, 1, 0.3),
  synapse: pose(0, 0.44, 0.62, 0.1, 0.35, 1, 0),
  breath: pose(0, 0.04, 0.6, 0, 0, 1, 0),
  weather: pose(0, -0.42, 1.5, 0.36, 0, 0, 0),
  assessment: pose(0, 0.5, 0.62, 0, -0.25),
  mood: pose(0, 0.48, 0.6, 0.55, -0.4),
  meditation: pose(0, 0.5, 0.62, 0.95, 0),
  training: pose(0, 0.5, 0.56, 0.5, 0.7),
  community: pose(0, 0.5, 0.64, 0.15, 0.4),
};

export const poseFor = (name: SceneName, tall: boolean): Pose => (tall ? TALL : WIDE)[name];

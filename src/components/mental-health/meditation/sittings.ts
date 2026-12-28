import type { CreateMeditationSessionData } from '../../../services/firebase.meditation.service';
import type { Figure } from '../../field/figures';

export interface Sitting {
  id: string;
  name: string;
  about: string;
  /** Rough length for the list. The player reads the real one from the recording. */
  minutes: number;
  figure: Figure;
  type: CreateMeditationSessionData['type'];
  audio?: string;
  timer?: 'quiet' | 'breath';
  /** Written guidance, for a sitting without a recording: [seconds, words] */
  lines?: [number, string][];
}

export const SITTINGS: Sitting[] = [
  {
    id: 'breathing-1',
    name: 'Calm breathing',
    about: 'Follow the rise and fall of your breath, one breath at a time.',
    minutes: 9,
    figure: 'ripples',
    type: 'breathing',
    audio: '/meditations/Calm Breathing.mp3',
  },
  {
    id: 'body-scan-1',
    name: 'Body scan',
    about: 'Move your attention slowly through your body. Notice where you’re holding tension.',
    minutes: 10,
    figure: 'seated',
    type: 'body-scan',
    audio: '/meditations/Body Scan.mp3',
  },
  {
    id: 'sleep-1',
    name: 'Sleep',
    about: 'Settle into bed and follow the voice for as long as you’re awake.',
    minutes: 11,
    figure: 'moon',
    type: 'custom',
    audio: '/meditations/Sleep Meditation.mp3',
  },
  {
    id: 'mindfulness-1',
    name: 'Mindful awareness',
    about: 'Notice what is here, and let it be here.',
    minutes: 11,
    figure: 'lotus',
    type: 'mindfulness',
    audio: '/meditations/Mindful Awareness.mp3',
  },
  {
    id: 'concentration-1',
    name: 'Concentration',
    about: 'One point of attention. Wander off, come back, repeat.',
    minutes: 11,
    figure: 'flame',
    type: 'mindfulness',
    audio: '/meditations/Concentration Practice.mp3',
  },
  {
    id: 'grounding-1',
    name: 'Grounding',
    about: 'For when you feel far away. Back to the floor, the chair, the room.',
    minutes: 9,
    figure: 'roots',
    type: 'mindfulness',
    audio: '/meditations/Grounding Technique.mp3',
  },
  {
    id: 'loving-kindness-1',
    name: 'Loving-kindness',
    about: 'Read a few kind words for yourself, then for someone else. The words change as you sit.',
    minutes: 5,
    figure: 'heart',
    type: 'loving-kindness',
    lines: [
      [0, 'Sit however is comfortable. Let your eyes rest here.'],
      [14, 'Take one slow breath, and let the next one come by itself.'],
      [30, 'Picture yourself on an ordinary day. Not your best one.'],
      [46, 'May I be safe.'],
      [58, 'May I be well.'],
      [70, 'May I go easy on myself.'],
      [86, 'If it feels strange to say, that is common. Say it anyway.'],
      [102, 'Now someone who is simple to love. A friend, a grandparent, a cat.'],
      [118, 'May you be safe.'],
      [130, 'May you be well.'],
      [142, 'May today be light on you.'],
      [158, 'Now someone you barely know. The person at the shop, the driver this morning.'],
      [174, 'They have days like yours.'],
      [186, 'May you be safe. May you be well.'],
      [202, 'If you are ready, someone you find difficult. If not, stay where you are.'],
      [220, 'You don’t have to forgive anything. Only wish them a quieter mind.'],
      [236, 'Now everyone in your building. Your street. Everyone awake at this hour.'],
      [252, 'May we be safe. May we be well.'],
      [268, 'And back to you, sitting here.'],
      [280, 'May I go easy on myself.'],
    ],
  },
  {
    id: 'relaxation-1',
    name: 'Deep relaxation',
    about: 'Find a place to lie down and let each part of your body rest in turn.',
    minutes: 19,
    figure: 'waves',
    type: 'custom',
    audio: '/meditations/Deep Relaxation.mp3',
  },
];

export function quietTimer(minutes: number, cues: boolean): Sitting {
  return {
    id: cues ? 'breath-timer-1' : 'quiet-timer-1',
    name: cues ? 'Follow your breath' : 'Quiet timer',
    about: cues ? 'Follow the words at your own pace.' : 'Sit in silence. The timer ends quietly.',
    type: cues ? 'breathing' : 'custom',
    timer: cues ? 'breath' : 'quiet',
    figure: cues ? 'ripples' : 'hourglass',
    minutes,
  };
}

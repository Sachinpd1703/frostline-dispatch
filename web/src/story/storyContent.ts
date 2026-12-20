import type { AudioSpeakerId } from '../audio/soundEngine';

export interface StoryCharacter {
  id: AudioSpeakerId;
  name: string;
  role: string;
  location: string;
  accent: string;
}

export interface DialogueLine {
  id: string;
  key: string;
  speaker: AudioSpeakerId;
  text: string;
  priority: 'normal' | 'high';
  holdMs?: number;
}

export const STORY_CHARACTERS: Record<AudioSpeakerId, StoryCharacter> = {
  asha: {
    id: 'asha',
    name: 'Asha',
    role: 'Dispatch Coordinator',
    location: 'H0 Hub',
    accent: '#f59e0b',
  },
  rohan: {
    id: 'rohan',
    name: 'Rohan',
    role: 'Sanctuary Caretaker',
    location: 'S1 Pine Ridge',
    accent: '#2dd4bf',
  },
  meera: {
    id: 'meera',
    name: 'Dr. Meera',
    role: 'Night-Shift Nurse',
    location: 'S2 Civic Square',
    accent: '#38bdf8',
  },
  kavita: {
    id: 'kavita',
    name: 'Nani Kavita',
    role: 'Family Host',
    location: 'S3 Crescent',
    accent: '#fb7185',
  },
};

export const LOBBY_STORY_LINES = [
  'Tonight the mercury fell past −4°C across the river valley.',
  'Families, elders, and night-shift workers are waiting at three open shelters.',
  'Your team packs donated woolens at H0 and carries warmth straight to their doors.',
];

interface PoolEntry {
  speaker: AudioSpeakerId;
  text: string;
  priority?: 'normal' | 'high';
  holdMs?: number;
}

const DIALOGUE_POOLS: Record<string, PoolEntry[]> = {
  shift_start: [
    {
      speaker: 'asha',
      text: 'Radio check, Unit 04. Neighbors dropped off fresh woolens all afternoon—let’s get them to the shelters before the frost bites deeper.',
      priority: 'high',
      holdMs: 7200,
    },
  ],
  first_pack: [
    {
      speaker: 'asha',
      text: 'A retired teacher emptied two trunks of blankets for tonight. Every bundle we strap leaves someone shivering a little less.',
    },
  ],
  first_claim: [
    {
      speaker: 'asha',
      text: 'Cargo’s locked in the bay. Take it smooth over the bridges—hot chai and warm faces are waiting on the other side.',
    },
  ],
  deliver_S1: [
    {
      speaker: 'rohan',
      text: 'Thank goodness you made the ridge climb. Two travelers and an elderly couple just walked in from the highway—these will keep them sleeping warm.',
      priority: 'high',
      holdMs: 7400,
    },
  ],
  deliver_S2: [
    {
      speaker: 'meera',
      text: 'Right on time, Unit 04. A night-shift bus cleaner came in with soaked sleeves—a dry jacket like this stops the chill before it turns serious.',
      priority: 'high',
      holdMs: 7400,
    },
  ],
  deliver_S3: [
    {
      speaker: 'kavita',
      text: 'Bless your team, dear. The little ones were playing near the brazier in thin sweaters—wait till they see these bright winter coats.',
      priority: 'high',
      holdMs: 7400,
    },
  ],
  deliver_repeat_S1: [
    {
      speaker: 'rohan',
      text: 'Stove’s crackling and the soup pot’s full. That crate goes straight to the upstairs bunks—stay safe on the turns.',
    },
    {
      speaker: 'rohan',
      text: 'Folks up here don’t ask for much, just a dry roof and a wool layer. Appreciate every trip you make.',
    },
  ],
  deliver_repeat_S2: [
    {
      speaker: 'meera',
      text: 'Warm hands heal faster. Passing this straight to the folks resting by the front heaters.',
    },
    {
      speaker: 'meera',
      text: 'You volunteers turn a freezing clinic shift into something hopeful. Thank you.',
    },
  ],
  deliver_repeat_S3: [
    {
      speaker: 'kavita',
      text: 'You should see how fast kids smile when a coat actually fits their shoulders. Grab a cup of chai next time you stop!',
    },
    {
      speaker: 'kavita',
      text: 'The whole courtyard clapped when they heard your beacon turn the corner. Drive gently, beta.',
    },
  ],
  cold_wave: [
    {
      speaker: 'asha',
      text: 'Heads up, everyone—Cold Wave just rolled over the peaks! Shelters lit their red beacons. Every extra delivery counts double tonight.',
      priority: 'high',
      holdMs: 7800,
    },
  ],
  walkin_full: [
    {
      speaker: 'meera',
      text: 'A sudden group of walk-in families just filled our beds! Redirect incoming vans to another open shelter so nobody’s left waiting.',
      priority: 'high',
      holdMs: 7800,
    },
  ],
  reroute_done: [
    {
      speaker: 'asha',
      text: 'Clean reroute! That’s how teamwork works—zero wasted miles, zero cold shoulders.',
    },
  ],
  streak_3: [
    {
      speaker: 'asha',
      text: 'Three deliveries back to back! You’ve got the whole valley glowing brighter on the board.',
      holdMs: 6500,
    },
  ],
  deliveries_6: [
    {
      speaker: 'kavita',
      text: 'Asha says your team just crossed six drop-offs! Somewhere tonight a family is sleeping peacefully because you showed up.',
      priority: 'high',
      holdMs: 7400,
    },
  ],
  halfway_shift: [
    {
      speaker: 'rohan',
      text: 'Halfway through the watch. The aurora’s out above Pine Ridge—feels like the sky’s cheering us on.',
    },
  ],
  final_30s: [
    {
      speaker: 'asha',
      text: 'Thirty seconds left on the shift bell! Bring in one last warm layer if you’re close—every coat matters.',
      priority: 'high',
      holdMs: 6500,
    },
  ],
};

const poolCursor: Record<string, number> = {};

export function pickDialogueLine(key: string): DialogueLine | null {
  const pool = DIALOGUE_POOLS[key];
  if (!pool || pool.length === 0) return null;
  const idx = (poolCursor[key] ?? 0) % pool.length;
  poolCursor[key] = idx + 1;
  const entry = pool[idx];
  return {
    id: `${key}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    key,
    speaker: entry.speaker,
    text: entry.text,
    priority: entry.priority ?? 'normal',
    holdMs: entry.holdMs ?? 6200,
  };
}

export function getShiftEpilogue(deliveries: number, warmthPct: number, coldWaveActive: boolean): string {
  if (deliveries === 0) {
    return 'The heaters at S1, S2, and S3 stay lit through the night. Another volunteer shift will roll out at dawn—every warm layer helps.';
  }
  if (deliveries < 3) {
    return `You carried ${deliveries} warm bundle${deliveries === 1 ? '' : 's'} across the snow. Around the braziers tonight, neighbors are sharing hot chai and resting easier because you drove out.`;
  }
  if (deliveries < 6) {
    const waveNote = coldWaveActive ? ' even as the Cold Wave swept the peaks' : '';
    return `With ${deliveries} bundles delivered and shelters averaging ${warmthPct}% warmth${waveNote}, families and night-shift workers have dry coats, thick blankets, and a community that showed up.`;
  }
  return `An extraordinary night: ${deliveries} bundles reached all corners of the valley, lifting average shelter warmth to ${warmthPct}%. Children are asleep in dry winter coats, elders are warmed by the fire, and Unit 04 is a legend on the radio.`;
}

import { test, expect } from 'bun:test';
import {
  durations,
  resolveStyles,
  sanitizeAndPadEpisode,
  omniPrompt,
  estimateSpeechDuration,
  scheduleDialogueEvents,
  validateShotPlan,
  compileOmniPromptFromPlan,
  ShotPlan,
} from './director';

test('episode has exactly 60 mapped seconds with auto padding and sanitation', () => {
  const episode = sanitizeAndPadEpisode(
    {
      title: 'Satu menit',
      summary: 'Ringkas',
      shots: durations.map((duration) => ({
        storyChange: 'Rahasia terbuka',
        storyboard: 'Dua tokoh di meja',
        action: 'Satu tokoh menggeser amplop',
        dialogue: 'Aku tahu.',
        camera: 'OTS dari tokoh A ke B',
        dialogueTurns: [{ speaker: 'Alya', addressee: 'Bara', line: 'Aku tahu.', delivery: 'Tegas' }],
        beats: Array.from({ length: duration }, (_, second) => ({
          action: `Reaksi ${second}`,
          speaker: second === 2 ? 'Alya' : '',
          dialogue: second === 2 ? 'Aku tahu.' : '',
        })),
      })),
    },
    ['Alya', 'Bara'],
  );
  expect(episode.shots.length).toBe(7);
  expect(durations.reduce((sum, value) => sum + value, 0)).toBe(60);
  expect(episode.shots[0].beats.length).toBe(durations[0]);
});

test('auto lens selection and manual maximum', () => {
  expect(resolveStyles('Komedi romantis tentang keluarga', [])).toContain(
    'comedy-beats',
  );
  expect(
    resolveStyles('Apa saja', ['emotional-realism', 'cinematography']),
  ).toEqual(['emotional-realism', 'cinematography']);
  expect(() =>
    resolveStyles('Apa saja', Array(6).fill('cinematography')),
  ).toThrow();
});

test('OmniFlash prompt includes master, storyboard and anti glitch constraints', () => {
  const shot = {
    storyChange: 'Fakta baru',
    storyboard: 'A duduk di kiri',
    action: 'A meraih surat',
    dialogue: 'Ini dia.',
    camera: 'OTS dari kiri',
    startState: 'A duduk',
    endState: 'A berdiri',
    dialogueTurns: [{ speaker: 'A', addressee: 'B', line: 'Ini dia.', delivery: 'Normal' }],
    beats: Array.from({ length: 8 }, (_, second) => ({
      second,
      action: `Aksi ${second}`,
      speaker: '',
      dialogue: '',
    })),
  };
  const prompt = omniPrompt(
    shot,
    1,
    7,
    52,
    8,
    [{ name: 'A', description: 'Jaket biru, rambut pendek' }, { name: 'B', description: 'Kemeja' }],
    'Cahaya jendela',
  );
  expect(prompt).toContain('8s, 9:16');
  expect(prompt).toContain('MASTER REFERENCES');
  expect(prompt).toContain('@CHAR_A_01');
  expect(prompt).toContain('@VOICE_A_01');
  expect(prompt).toContain('STORYBOARD REFERENCE');
  expect(prompt).toContain('subtitles');
  expect(prompt).toContain('No background music');
  expect(prompt).toContain('spatial resets');
});

test('scheduleDialogueEvents never produces negative or zero duration', () => {
  const entries = Array.from({ length: 2 }, (_, i) => ({
    speaker: 'Siska',
    addressee: 'Bara',
    line: `Dasar anak jalanan ${i}!`,
  }));
  const events = scheduleDialogueEvents(entries, 9, [
    { name: 'Siska', description: 'Siska' },
    { name: 'Bara', description: 'Bara' }
  ]);
  for (const event of events) {
    expect(event.endTimeMs).toBeGreaterThan(event.startTimeMs);
    expect(event.endTimeMs - event.startTimeMs).toBeGreaterThanOrEqual(400);
  }
  const plan: ShotPlan = {
    shotId: 'test_neg_01',
    durationSeconds: 9,
    dramaticIntent: 'Argument',
    characterRefs: ['@CHAR_SISKA_01', '@CHAR_BARA_01'],
    locationRef: 'LOC_SCENE_01',
    propRef: 'PROP_DEFAULT_01',
    voiceProfiles: [
      { voiceId: 'VOICE_SISKA_01', description: 'Clear' },
      { voiceId: 'VOICE_BARA_01', description: 'Deep' }
    ],
    startState: 'Standing',
    endState: 'Gone',
    blocking: 'Facing off',
    actionTimeline: ['Shouting'],
    cameraPlan: 'Medium shot',
    coverageMode: 'SINGLE_CONTINUOUS_SHOT',
    dialogueEvents: events,
    storyboardPanels: Array.from({ length: 5 }, (_, i) => ({
      panelIndex: i + 1,
      startTime: i * 1.8,
      endTime: (i + 1) * 1.8,
      description: `Panel ${i + 1}`,
      dialogueIds: events.filter(e => e.startTimeMs < (i + 1) * 1800 && e.endTimeMs > i * 1800).map(e => e.dialogueId)
    })),
  };
  const validation = validateShotPlan(plan);
  expect(validation.valid).toBe(true);
});


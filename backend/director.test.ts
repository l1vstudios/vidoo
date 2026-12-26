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
  normalizeShotForRecovery,
  resolveCanonicalCharacterId,
  ShotPlan,
} from './director';

test('episode has exactly 56 mapped seconds with auto padding and sanitation', () => {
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
  expect(durations.reduce((sum, value) => sum + value, 0)).toBe(56);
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
  expect(prompt).toContain('NEGATIVE CONSTRAINTS');
  expect(prompt).toContain('identity drift');
});

test('scheduleDialogueEvents never produces negative or zero duration', () => {
  const entries = Array.from({ length: 2 }, (_, i) => ({
    speaker: 'Siska',
    addressee: 'Bara',
    line: `Dasar anak jalanan ${i}!`,
  }));
  const events = scheduleDialogueEvents(entries, 8, [
    { name: 'Siska', description: 'Siska' },
    { name: 'Bara', description: 'Bara' }
  ]);
  for (const event of events) {
    expect(event.endTimeMs).toBeGreaterThan(event.startTimeMs);
    expect(event.endTimeMs - event.startTimeMs).toBeGreaterThanOrEqual(400);
  }
  const plan: ShotPlan = {
    shotId: 'test_neg_01',
    durationSeconds: 8,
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
      startTime: i * 1.6,
      endTime: (i + 1) * 1.6,
      description: `Panel ${i + 1}`,
      dialogueIds: events.filter(e => e.startTimeMs < (i + 1) * 1600 && e.endTimeMs > i * 1600).map(e => e.dialogueId)
    })),
  };
  const validation = validateShotPlan(plan);
  expect(validation.valid).toBe(true);
});

test('normalization rejects a position delta when only an ambiguous base entity key exists', () => {
  const shot = {
    storyChange: 'Aris bergerak',
    storyboard: 'Aris berdiri',
    action: 'Aris berdiri dari kursi',
    dialogue: 'Halo',
    camera: 'Medium shot',
    startState: 'Aris duduk di kursi',
    endState: 'Aris berdiri',
    worldState: { Aris: 'duduk di kursi' },
    actionEvents: [
      { id: 'ae_1_1', startMs: 0, endMs: 9000, description: 'Aris berdiri', stateAfter: { Aris_position: 'berdiri' } }
    ],
    dialogueTurns: [{ speaker: 'Aris', addressee: 'Bara', line: 'Halo', delivery: 'Ramah' }],
    beats: Array.from({ length: 9 }, (_, second) => ({ second, action: `Reaksi ${second}`, speaker: '', dialogue: '' })),
  };
  expect(() => normalizeShotForRecovery(shot, 9)).toThrow('unknown key');
});

test('resolveCanonicalCharacterId correctly strips parenthetical annotations like Maya (Audio & Live)', () => {
  const roster = [{ name: 'Maya', description: 'Main character' }];
  const resolvedId = resolveCanonicalCharacterId('Maya (Audio & Live)', roster);
  expect(resolvedId).toBe('CHAR_MAYA_01');
});

test('scheduleDialogueEvents rejects undeliverable dialogue rather than truncating it', () => {
  const longDialogue = Array.from({ length: 12 }, (_, i) => ({
    speaker: 'Maya',
    addressee: 'Bara',
    line: `Ini adalah kalimat panjang nomor ${i + 1} yang menguji anggaran durasi ucapan agar otomatis pas dalam 8 detik.`,
    delivery: 'Tegas',
    vocalEventType: 'speech' as const,
  }));
  const roster = [{ name: 'Maya', description: 'Hero' }, { name: 'Bara', description: 'Counter' }];
  expect(() => scheduleDialogueEvents(longDialogue, 8, roster)).toThrow('DIALOGUE_DURATION_OVERFLOW');
});


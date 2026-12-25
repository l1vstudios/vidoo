import { test, expect } from 'bun:test';
import {
  durations,
  resolveStyles,
  validateEpisode,
  omniPrompt,
} from './director';

test('episode has exactly 60 mapped seconds with no empty action', () => {
  const episode = validateEpisode(
    {
      title: 'Satu menit',
      summary: 'Ringkas',
      shots: durations.map((duration) => ({
        storyChange: 'Rahasia terbuka',
        storyboard: 'Dua tokoh di meja',
        action: 'Satu tokoh menggeser amplop',
        dialogue: 'Aku tahu.',
        camera: 'OTS dari tokoh A ke B',
        beats: Array.from({ length: duration }, (_, second) => ({
          action: `Reaksi ${second}`,
          speaker: second === 2 ? 'Alya' : '',
          dialogue: second === 2 ? 'Aku tahu.' : '',
        })),
      })),
    },
    ['Alya'],
  );
  expect(episode.shots.length).toBe(7);
  expect(durations.reduce((sum, value) => sum + value, 0)).toBe(60);
  expect(() =>
    validateEpisode({
      ...episode,
      shots: episode.shots.map((shot, index) =>
        index === 0
          ? {
              ...shot,
              beats: [...shot.beats.slice(0, -1), { action: '', dialogue: '' }],
            }
          : shot,
      ),
    }),
  ).toThrow();
  expect(() =>
    validateEpisode({
      ...episode,
      shots: episode.shots.map((shot, index) =>
        index === 0
          ? {
              ...shot,
              beats: [
                { ...shot.beats[0], action: 'diam' },
                ...shot.beats.slice(1),
              ],
            }
          : shot,
      ),
    }),
  ).toThrow('dead air');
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
    [{ name: 'A', description: 'Jaket biru, rambut pendek' }],
    'Cahaya jendela',
  );
  expect(prompt).toContain('Duration 8s');
  expect(prompt).toContain('MASTER CHARACTERS');
  expect(prompt).toContain('START FRAME VISUAL REFERENCE');
  expect(prompt).toContain('No subtitles');
  expect(prompt).toContain('no overlapping dialogue');
  expect(prompt).toContain('No SFX');
  expect(prompt).toContain('never teleport');
});

import { join } from 'node:path';

const root = join(import.meta.dir, 'super-director', 'skills');
const lensFiles: Record<string, { skill: string; methods: string[] }> = {
  'commercial-hooks': {
    skill: 'wong-jing-commercial-hooks',
    methods: ['references/method.md'],
  },
  'emotional-realism': {
    skill: 'ang-lee-emotional-realism',
    methods: ['references/method.md'],
  },
  cinematography: {
    skill: 'peter-pau-cinematography',
    methods: ['references/cinematography-method.md'],
  },
  'staging-tension': {
    skill: 'johnnie-to-staging',
    methods: ['references/method.md'],
  },
  'mood-longing': {
    skill: 'wong-kar-wai-emotion',
    methods: ['references/method.md'],
  },
  'comedy-beats': {
    skill: 'zhou-xingchi-director',
    methods: [
      'references/director-method.md',
      'references/comedy-mechanics.md',
    ],
  },
  'black-comedy': {
    skill: 'ning-hao-black-comedy',
    methods: ['references/method.md'],
  },
  'fantasy-action': {
    skill: 'tsui-hark-fantasy-action',
    methods: ['references/method.md'],
  },
  'visual-ritual': {
    skill: 'zhang-yimou-visual-ritual',
    methods: ['references/method.md'],
  },
};

export async function loadSuperDirectorSource(selected: string[]) {
  const names = [
    'cinema-director',
    'ai-short-drama-director-kit',
    ...selected.map((id) => lensFiles[id]?.skill),
  ];
  if (names.some((name) => !name))
    throw new Error('Lensa SuperDirector tidak dikenal.');
  const paths = [
    'cinema-director/SKILL.md',
    'ai-short-drama-director-kit/SKILL.md',
    ...selected.flatMap((id) => {
      const lens = lensFiles[id];
      return [
        `${lens.skill}/SKILL.md`,
        ...lens.methods.map((method) => `${lens.skill}/${method}`),
      ];
    }),
  ];
  const entries = await Promise.all(
    paths.map(async (path) => {
      const file = Bun.file(join(root, path));
      if (!(await file.exists()))
        throw new Error(`Sumber SuperDirector tidak lengkap: ${path}`);
      return `--- SUPER DIRECTOR SOURCE: ${path} ---\n${await file.text()}`;
    }),
  );
  return { names, text: entries.join('\n\n') };
}

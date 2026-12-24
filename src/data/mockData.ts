export interface ExampleCardItem {
  id: string;
  title: string;
  imageUrl: string;
  prompt: string;
}

import scriptImg from '../assets/script-cover.webp';
import characterImg from '../assets/character-cover.webp';
import storyboardImg from '../assets/storyboard-cover.webp';
import viralImg from '../assets/viral-cover.webp';

export const exampleCardsData: ExampleCardItem[] = [
  {
    id: '1',
    title: 'Script to Drama',
    imageUrl: scriptImg,
    prompt:
      'Create a cinematic script breakdown and dramatic scene progression for a sci-fi short film.',
  },
  {
    id: '2',
    title: 'Character to Reference',
    imageUrl: characterImg,
    prompt:
      'Generate detailed visual reference descriptions and consistency guidelines for anime character design.',
  },
  {
    id: '3',
    title: 'Storyboard to Scene',
    imageUrl: storyboardImg,
    prompt:
      'Design a 6-panel detailed storyboard sequence with camera angles and motion notes.',
  },
  {
    id: '4',
    title: 'Video to Viral',
    imageUrl: viralImg,
    prompt:
      'Draft high-retention hook ideas, pacing strategy, and viral caption templates for short-form video.',
  },
];

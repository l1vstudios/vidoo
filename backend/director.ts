export const styles = [
  {
    id: 'commercial-hooks',
    label: 'Commercial Hooks',
    instruction:
      'Buka dengan perubahan yang memancing rasa ingin tahu; akhiri episode dengan konsekuensi atau cliffhanger yang jelas.',
  },
  {
    id: 'emotional-realism',
    label: 'Emotional Realism',
    instruction:
      'Tunjukkan subteks lewat pilihan tindakan, jeda singkat, dan reaksi fisik yang manusiawi.',
  },
  {
    id: 'cinematography',
    label: 'Cinematography',
    instruction:
      'Kamera dan cahaya memperjelas fokus emosi serta hubungan ruang antar tokoh.',
  },
  {
    id: 'staging-tension',
    label: 'Staging & Tension',
    instruction:
      'Jarak, arah pandang, dan posisi tokoh menegaskan perubahan kuasa.',
  },
  {
    id: 'mood-longing',
    label: 'Mood & Longing',
    instruction:
      'Gunakan detail tempat dan ingatan visual untuk memberi bobot pada kerinduan.',
  },
  {
    id: 'comedy-beats',
    label: 'Comedy Beats',
    instruction:
      'Bangun harapan, gag visual, dan perubahan status dengan sebab akibat yang terbaca.',
  },
  {
    id: 'black-comedy',
    label: 'Black Comedy',
    instruction:
      'Buat akibat yang ironis dari keputusan karakter yang masuk akal.',
  },
  {
    id: 'fantasy-action',
    label: 'Fantasy Action',
    instruction:
      'Koreografi aksi mengikuti geografi ruang dan konsekuensi fisik yang jelas.',
  },
  {
    id: 'visual-ritual',
    label: 'Visual Ritual',
    instruction:
      'Palet dan komposisi kelompok mengungkap makna adegan secara konsisten.',
  },
] as const;

export const durations = [9, 9, 9, 9, 8, 8, 8] as const;
export function resolveStyles(brief: string, requested: unknown): string[] {
  if (
    !Array.isArray(requested) ||
    requested.length > 5 ||
    new Set(requested).size !== requested.length ||
    !requested.every((id) => styles.some((style) => style.id === id))
  ) {
    throw new Error(
      'Pilih Auto atau maksimal 5 lensa SuperDirector yang valid.',
    );
  }
  if (requested.length) return requested;
  const value = brief.toLowerCase();
  const selected = ['commercial-hooks', 'emotional-realism', 'cinematography'];
  if (/komedi|comedy|lucu|humor/.test(value))
    selected.splice(
      1,
      1,
      /gelap|black|satir/.test(value) ? 'black-comedy' : 'comedy-beats',
    );
  if (/aksi|action|fantasi|fantasy|wuxia|sihir/.test(value))
    selected.splice(2, 1, 'fantasy-action');
  if (/kriminal|crime|mafia|tegang|thriller/.test(value))
    selected.splice(1, 1, 'staging-tension');
  if (/romantis|romance|rindu|cinta/.test(value))
    selected.splice(2, 1, 'mood-longing');
  if (/ritual|warna simbol|ceremony/.test(value))
    selected.splice(2, 1, 'visual-ritual');
  return selected;
}

function styleInstructions(selected: string[]) {
  return selected
    .map((id) => styles.find((item) => item.id === id))
    .filter(Boolean)
    .map((item) => `${item!.label}: ${item!.instruction}`)
    .join(' ');
}
export type Beat = {
  second: number;
  action: string;
  speaker: string;
  dialogue: string;
};
export type ShotDraft = {
  storyChange: string;
  storyboard: string;
  action: string;
  dialogue: string;
  camera: string;
  beats: Beat[];
};
export type CharacterDraft = { name: string; description: string };

export function parseJson(text: string): any {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');
  return JSON.parse(cleaned);
}

function nonempty(value: unknown, label: string): string {
  if (typeof value !== 'string' || !value.trim())
    throw new Error(`Hasil AI tidak memuat ${label}.`);
  return value.trim();
}

export function validateBible(value: any): {
  visualBible: string;
  characters: CharacterDraft[];
} {
  const visualBible = nonempty(value?.visualBible, 'visual bible');
  if (
    !Array.isArray(value?.characters) ||
    value.characters.length < 1 ||
    value.characters.length > 8
  ) {
    throw new Error('Hasil AI harus memuat 1–8 master karakter.');
  }
  return {
    visualBible,
    characters: value.characters.map((item: any) => ({
      name: nonempty(item?.name, 'nama karakter'),
      description: nonempty(item?.description, 'deskripsi karakter'),
    })),
  };
}

export function validateEpisode(
  value: any,
  characterNames: string[] = [],
): {
  title: string;
  summary: string;
  shots: ShotDraft[];
} {
  const title = nonempty(value?.title, 'judul episode');
  const summary = nonempty(value?.summary, 'ringkasan episode');
  if (!Array.isArray(value?.shots) || value.shots.length !== 7)
    throw new Error('Setiap episode harus memiliki tepat 7 shot.');
  const shots = value.shots.map((item: any, index: number) => {
    const duration = durations[index];
    if (!Array.isArray(item?.beats) || item.beats.length !== duration)
      throw new Error(
        `Shot ${index + 1} harus memiliki ${duration} beat per detik.`,
      );
    const beats = item.beats.map((beat: any, second: number) => {
      const dialogue =
        typeof beat?.dialogue === 'string' ? beat.dialogue.trim() : '';
      const speaker =
        typeof beat?.speaker === 'string' ? beat.speaker.trim() : '';
      const action = nonempty(beat?.action, `aksi detik ${second}`);
      if (
        /^(diam|tidak ada aksi|no action|idle|still|hold|pause)[.! ]*$/i.test(
          action,
        )
      )
        throw new Error(
          `Shot ${index + 1} detik ${second}: dead air tidak diizinkan.`,
        );
      if (
        dialogue &&
        (!speaker ||
          (characterNames.length && !characterNames.includes(speaker)))
      )
        throw new Error(
          `Shot ${index + 1} detik ${second}: dialog harus punya satu pembicara master.`,
        );
      if (dialogue.split(/\s+/).length > 4 || /[\n\r|]/.test(dialogue))
        throw new Error(
          `Shot ${index + 1} detik ${second}: dialog terlalu padat atau bertabrakan.`,
        );
      return {
        second,
        action,
        speaker,
        dialogue,
      };
    });
    if (
      typeof item?.dialogue === 'string' &&
      item.dialogue.trim() &&
      !beats.some((beat: Beat) => beat.dialogue)
    )
      throw new Error(`Shot ${index + 1}: dialog belum dipetakan ke detik.`);
    return {
      storyChange: nonempty(item?.storyChange, 'perubahan cerita'),
      storyboard: nonempty(item?.storyboard, 'storyboard'),
      action: nonempty(item?.action, 'aksi'),
      dialogue: beats
        .filter((beat: Beat) => beat.dialogue)
        .map((beat: Beat) => `${beat.speaker}: ${beat.dialogue}`)
        .join(' '),
      camera: nonempty(item?.camera, 'kamera'),
      beats,
    };
  });
  return { title, summary, shots };
}

export function masterPrompt(character: CharacterDraft, visualBible: string) {
  return `MASTER CHARACTER REFERENCE. One consistent person, single body and face. ${character.name}: ${character.description}. Visual bible: ${visualBible}. Full body and close facial detail in one clean reference composition. Keep identity, wardrobe, color, materials, and proportions stable. No text, watermark, duplicate person, or production equipment.`;
}

export function storyboardPrompt(
  shot: ShotDraft,
  episode: number,
  shotNumber: number,
  characters: CharacterDraft[],
  visualBible: string,
) {
  return `STORYBOARD KEYFRAME — episode ${episode}, shot ${shotNumber}. Visual bible: ${visualBible}. MASTER CHARACTERS: ${characters.map((c) => `${c.name}: ${c.description}`).join(' | ')}. Scene: ${shot.storyboard}. Action and physical state: ${shot.action}. Camera and spatial continuity: ${shot.camera}. Render one single cinematic frame representing the start state, without panel borders or storyboard layout; preserve faces, wardrobe, props, light direction, and screen axis. Use an over-the-shoulder angle only when it clarifies the speaker and listener. Natural facial expression and restrained body acting. No captions, subtitles, text, watermark, extra limbs, or visible film equipment.`;
}

export function omniPrompt(
  shot: ShotDraft,
  episode: number,
  shotNumber: number,
  start: number,
  duration: number,
  characters: CharacterDraft[],
  visualBible: string,
) {
  const timeline = shot.beats
    .map(
      (beat) =>
        `${beat.second}-${beat.second + 1}s: ${beat.action}${beat.dialogue ? ` Dialogue — ${beat.speaker}: ${beat.dialogue}` : ''}`,
    )
    .join('\n');
  return `OMNI FLASH — VIDEO PROMPT\nEpisode ${episode}, shot ${shotNumber}. Duration ${duration}s. Episode timeline ${start}-${start + duration}s of 60s.\nVISUAL BIBLE: ${visualBible}\nMASTER CHARACTERS: ${characters.map((c) => `${c.name}: ${c.description}`).join(' | ')}\nSTART FRAME VISUAL REFERENCE: ${shot.storyboard}. Recreate it as one natural live scene, never show a storyboard sheet, panels, borders, or reference image in the video frame.\nSTORY CHANGE: ${shot.storyChange}\nACTION: ${shot.action}\nDIALOGUE: ${shot.dialogue || 'No spoken line.'}\nCAMERA & CONTINUITY: ${shot.camera}. Preserve the same face, wardrobe, blocking, props, light direction and screen axis from the master reference and start frame. Use over-the-shoulder framing only when it makes speaker and listener spatially clear. Show natural restrained expressions, motivated eye lines, breathing, reactions, and continuous body movement. Characters may move only through explicitly described continuous physical actions; never teleport, swap places, morph, or suddenly enter another position. Maintain stable hands, faces, objects, and background without flicker or visual glitches. Each second contains purposeful action, reaction, or expression; no dead air.\nSECOND-BY-SECOND TIMELINE:\n${timeline}\nAUDIO: Only specified spoken dialogue and natural location ambience. One speaker at a time, with no overlapping dialogue. Non-speakers keep their mouths closed while breathing naturally. Each line begins and ends inside its assigned second. No SFX, glitch effects, backsound, soundtrack, score, or music. Keep each action and spoken line synchronized with its assigned second. No subtitles, captions, text, logos, or storyboard graphics in frame.`;
}

export function bibleInstruction(brief: string, selected: string[]) {
  return `You are Vidoo SuperDirector. Develop an original compact visual story from this Indonesian or English brief: ${brief}\nSelected directing lenses: ${styleInstructions(selected)}. Use only the 2–3 most relevant lenses for each scene while preserving all user-selected lenses as available guidance.\nReturn JSON only: {"visualBible":"render domain, palette, lighting, aspect ratio, spatial continuity and visual motif", "characters":[{"name":"...","description":"unique face, body, wardrobe, voice and continuity details"}]}. Use 1–8 characters. No film production equipment inside the scene. Make character details precise enough to repeat in every image and video prompt.`;
}

export function episodeInstruction(
  brief: string,
  selected: string[],
  bible: { visualBible: string; characters: CharacterDraft[] },
  episode: number,
  total: number,
  previousSummary: string,
) {
  return `You are Vidoo SuperDirector. Brief: ${brief}\nSelected directing lenses: ${styleInstructions(selected)}. Apply only 2–3 relevant lenses per scene.\nSeries episode ${episode} of ${total}; exactly 60 seconds. Prior episode: ${previousSummary || 'none'}. Visual bible: ${bible.visualBible}. Master characters: ${JSON.stringify(bible.characters)}.\nReturn JSON only with {"title":"...","summary":"...","shots":[{"storyChange":"specific new information or change in power","storyboard":"single start frame, character positions, props, light and space","action":"dense visible action and reaction","dialogue":"concise full spoken dialogue","camera":"motivated angle and movement, fixed spatial axis; OTS only when useful","beats":[{"action":"physical action or meaningful facial change in this exact second","speaker":"exact master character name, or empty string when silent","dialogue":"up to four spoken words in this second, or empty string"}]}]}. Exactly 7 shots. Shot durations in order: 9,9,9,9,8,8,8 seconds, totaling 60. Each shot's beats array MUST have exactly its duration in items, ordered second 0 onward. Every second has concrete action; no dead air. Dialogue must be concise and speakable at natural speed within allocated seconds; one speaker at a time and no overlapping lines. Do not duplicate the full line across beats. Maintain character identity, wardrobe, prop positions and physical handoff between shots. Any movement must be visible and continuous; no sudden position jumps or teleporting. Use natural expressions, restrained acting, correct eye lines and motivated OTS framing. Episode begins with a hook and ends with a clear consequence or cliffhanger. Do not introduce SFX, glitch effects, music, backsound, subtitles, storyboard panels, production equipment, or unattached characters.`;
}

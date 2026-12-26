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

export const durations = [8, 8, 8, 8, 8, 8, 8] as const;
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
export type Beat = { second: number; action: string; speaker: string; dialogue: string };
export type VoiceProfile = { language: string; accent: string; vocalAge: string; register: string; timbre: string; resonance: string; articulation: string; baselinePace: string };
export type CharacterDraft = { name: string; description: string; voiceId?: string; voiceProfile?: VoiceProfile };
export type DialogueDraft = { speaker: string; addressee?: string; line: string; delivery?: string; vocalEventType?: 'speech' | 'singing'; startMs?: number };
export type CoverageMode = 'SINGLE_CONTINUOUS_SHOT' | 'MULTI_COVERAGE' | 'CROSS_SHOT_COVERAGE';
export type ActionEvent = { id:string; startMs:number; endMs:number; description:string; stateAfter?:Record<string,string>; panelProgress?:Record<string,string> };
export type Panel = { panelIndex: number; startTime: number; endTime: number; description: string; dialogueIds?: string[]; camera?:string; finalState?:string; worldStateAfter?:Record<string,string> };
export type ShotDraft = { storyChange: string; storyboard: string; action: string; dialogue: string; camera: string; beats: Beat[]; dialogueTurns?: DialogueDraft[]; startState?: string; endState?: string; panels?: Panel[]; activeCharacters?: string[]; locationRef?: string; propRef?: string; storyboardRef?: string; coverageMode?:CoverageMode; actionEvents?:ActionEvent[]; worldState?:Record<string,string>; continuity?:'CONTINUOUS'|'CONNECTED_TRANSITION'|'NEW_SCENE'; lightingState?:string };
export type DialogueEvent = { dialogueId: string; speakerCharacterId: string; persistentSpeakerId: string; persistentVoiceId: string; addresseeId: string; exactLine: string; emotionalDelivery: string; estimatedDurationMs: number; minimumFeasibleDurationMs?: number; startTimeMs: number; endTimeMs: number; vocalEventType?: 'speech' | 'singing' };
export type ShotPlan = { shotId: string; durationSeconds: number; dramaticIntent: string; characterRefs: string[]; locationRef: string; propRef: string; voiceProfiles: {voiceId:string; description:string}[]; startState:string; endState:string; blocking:string; actionTimeline:string[]; cameraPlan:string; dialogueEvents:DialogueEvent[]; storyboardPanels:Panel[]; storyboardRef?:string; coverageMode?:CoverageMode; actionEvents?:ActionEvent[]; finalPanelState?:string; initialWorldState?:Record<string,string>; finalWorldState?:Record<string,string>; lightingState?:string; lightingInherited?:boolean };
export class DirectorValidationError extends Error {
  constructor(public readonly code:string, public readonly detail:string) {
    super(`${code}: ${detail}`);
    this.name='DirectorValidationError';
  }
}
const fail = (code:string, detail:string): never => { throw new DirectorValidationError(code,detail); };
const required = (v:unknown, label:string):string => typeof v === 'string' && v.trim() ? v.trim() : fail('MISSING_DATA',label);
const token = (v:string) => v.trim().toUpperCase().replace(/[^A-Z0-9]+/g,'_').replace(/^_|_$/g,'');
const charId = (c:CharacterDraft) => `CHAR_${token(c.name)}_01`;
const ref = (v:string) => '@'+v.replace(/^@/,'');
const voiceId = (c:CharacterDraft) => (c.voiceId || `VOICE_${token(c.name)}_01`).replace(/^@/,'');
const voiceKeys: (keyof VoiceProfile)[] = ['language','accent','vocalAge','register','timbre','resonance','articulation','baselinePace'];
export function parseJson(text:string):any { return JSON.parse(text.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'')); }
export type MasterAsset = {id:string; name:string; description:string};
export type StoryBible = {visualBible:string; characters:CharacterDraft[]; properties?:MasterAsset[]; locations?:MasterAsset[]};
function readAssets(value:any, prefix:string):MasterAsset[] {
  if (!Array.isArray(value)) return [];
  const assets:MasterAsset[]=value.map((a:any)=>{const name=required(a.name,'asset name'); return {id:`${prefix}_${token(name)}_01`,name,description:required(a.description,'asset description')};});
  if(new Set(assets.map(a=>a.id)).size!==assets.length) fail('DUPLICATE_ID',prefix);
  return assets;
}
export function resolveShotAssets(shot:ShotDraft,bible:StoryBible):ShotDraft {
  const resolve=(raw:string|undefined,assets:MasterAsset[],kind:string)=>{
    if(raw!=null&&typeof raw!=='string') fail('INVALID_ASSET_REFERENCE',kind+': expected registered ID');
    const key=token((raw||'').replace(/^@/,''));
    const found=assets.filter(a=>token(a.id)===key||token(a.name)===key);
    if(found.length===1)return found[0].id;
    if(!key&&kind==='PROP')return '';
    if(!key&&assets.length===1)return assets[0].id;
    return fail('INVALID_ASSET_REFERENCE',`${kind}: ${raw||'(missing)'}`);
  };
  const rawProps:unknown=shot.propRef;
  const propText=Array.isArray(rawProps)&&rawProps.every(x=>typeof x==='string')?rawProps.join(','):typeof rawProps==='string'?rawProps:rawProps==null?'':fail('INVALID_ASSET_REFERENCE','PROP: expected registered IDs');
  const props=propText.split(/[,;\n]+/).map(x=>x.trim()).filter(Boolean).map(x=>resolve(x,bible.properties||[],'PROP'));
  const context=token([shot.storyboard,shot.action,shot.startState,shot.endState,JSON.stringify(shot.worldState||{}),...(Array.isArray(shot.actionEvents)?shot.actionEvents:[]).map(a=>a?.description)].filter(Boolean).join(' '));
  for(const asset of bible.properties||[]) if(('_'+context+'_').includes('_'+token(asset.name)+'_')||('_'+context+'_').includes('_'+token(asset.id)+'_')) props.push(asset.id);
  return {...shot,locationRef:resolve(shot.locationRef,bible.locations||[],'LOC'),propRef:[...new Set(props)].join(',')};
}
// A location change needs evidence in the established registry or on-screen movement.
// An uncertain change remains a validation error for semantic repair.
export function reconcileLocation(shot:ShotDraft, previous:ShotPlan|undefined, locations:MasterAsset[]=[]):ShotDraft {
  if(!previous || !shot.locationRef) return shot;
  if(shot.locationRef===previous.locationRef) return shot.continuity==='CONNECTED_TRANSITION'?{...shot,continuity:'CONTINUOUS'}:shot;
  if(shot.continuity==='NEW_SCENE') return shot;
  const from=locations.find(x=>x.id===previous.locationRef);
  const to=locations.find(x=>x.id===shot.locationRef);
  const story=[shot.storyChange,shot.storyboard,shot.action,shot.startState,shot.beats?.map(b=>b.action).join(' ')].filter(Boolean).join(' ').toLowerCase();
  const mentions=(place:MasterAsset)=>[place.name.toLowerCase(),place.id.toLowerCase()].some(x=>x.length>2&&story.includes(x));
  const movement=/(?:walk|step|move|cross|enter|exit|leave|through|doorway|berjalan|melangkah|masuk|keluar|melewati|menuju|pindah|melintasi)/i.test(story);
  const declaredLink=!!from&&!!to&&(
    from.description.toLowerCase().includes(to.name.toLowerCase()) ||
    to.description.toLowerCase().includes(from.name.toLowerCase()) ||
    from.description.toLowerCase().includes(to.id.toLowerCase()) ||
    to.description.toLowerCase().includes(from.id.toLowerCase())
  );
  const words=(value:string)=>value.toLowerCase().match(/[\p{L}\p{N}]+/gu)||[];
  const storyWords=new Set(words(story));
  const otherLocationWords=new Set(locations.filter(x=>x.id!==to?.id).flatMap(x=>words(x.name)));
  const destinationMentioned=!!to&&words(to.name).some(word=>word.length>=4&&
    !['rumah','mewah','house','home','room','ruang','lokasi'].includes(word)&&
    !otherLocationWords.has(word)&&storyWords.has(word));
  const previousDoorActions=(previous.actionEvents||[]).map(event=>event.description).join(' ');
  const previousAtThreshold=Object.entries(previous.finalWorldState||{}).some(([key,value])=>
    /(?:POS|POSISI|POSITION)$/i.test(key)&&/(?:ambang pintu|doorway|threshold|pintu masuk)/i.test(value)&&storyWords.has(key.replace(/^CHAR_/i,'').split('_')[0].toLowerCase()));
  const entryDoor=(value:string)=>/(?:pintu utama|pintu depan|front door|main door|entrance door)/i.test(value);
  const portalSupported=!!to&&previousAtThreshold&&destinationMentioned&&
    /(?:pintu|door)/i.test(previousDoorActions)&&/(?:pintu|door)/i.test(story)&&/(?:pintu|door)/i.test(to.description)&&
    entryDoor(previousDoorActions)===entryDoor(to.description)&&
    /(?:buka|terbuka|open|dorong|push|keluar|exit)/i.test(previousDoorActions)&&
    /(?:melangkah|berjalan|masuk|keluar|jatuh|terhuyung|berlutut|step|walk|enter|exit|fall|stumble)/i.test(story);
  if(from&&to&&((movement&&((mentions(from)&&mentions(to))||(declaredLink&&mentions(to))))||portalSupported))
    return {...shot,continuity:'CONNECTED_TRANSITION'};
  if(from&&mentions(from)&&(!to||!mentions(to))&&!movement) return {...shot,locationRef:previous.locationRef};
  return fail('CONTINUITY_LOCATION_CONFLICT',`${previous.locationRef} -> ${shot.locationRef}: no established physical connection or supported scene change`);
}
export function validateBible(value:any): StoryBible {
  if (!Array.isArray(value?.characters) || value.characters.length<1 || value.characters.length>8) fail('INVALID_BIBLE','Expected 1–8 characters');
  const characters:CharacterDraft[] = value.characters.map((c:any)=>({name:required(c.name,'name'),description:required(c.description,'description'),voiceId:typeof c.voiceId==='string'?c.voiceId:undefined,voiceProfile:c.voiceProfile ? Object.fromEntries(voiceKeys.map(k=>[k,required(c.voiceProfile[k],k)])) as VoiceProfile:undefined}));
  if(new Set(characters.map(charId)).size!==characters.length || new Set(characters.map(voiceId)).size!==characters.length) fail('DUPLICATE_ID','Character or voice');
  const properties=readAssets(value.properties,"PROP"), locations=readAssets(value.locations,"LOC");
  if(!locations.length) fail("INVALID_BIBLE","At least one location master required");
  return {visualBible:required(value.visualBible,'visualBible'),characters,properties,locations};
}
// Absence markers are valid only in optional participant fields, never as speakers.
const absentParticipant = (value:unknown):boolean => value == null || (typeof value==='string' && /^(?:none|null|n\/?a|no characters?|tidak ada|tanpa karakter|-)$/i.test(value.trim()));
export function resolveCanonicalCharacterId(name:string, roster:CharacterDraft[]=[]):string {
  if (!name || typeof name !== 'string' || absentParticipant(name)) return fail('INVALID_CHARACTER_REFERENCE', String(name));
  const raw = name.trim().replace(/^@/, '');
  // Strip common appearance/audio parenthetical annotations safely (e.g. "Maya (Audio & Live)" -> "Maya")
  const cleaned = raw.replace(/\s*\([^)]*\)\s*$/, '').trim();
  const key = token(cleaned.replace(/^OFFSCREEN\s*:\s*/i, ''));
  const rosterMatches = roster.filter(c => token(c.name) === key || charId(c) === key);
  if (rosterMatches.length === 1) return charId(rosterMatches[0]);
  if (rosterMatches.length > 1) {
    const exact = rosterMatches.find(c => token(c.name) === key || charId(c) === key);
    if (exact) return charId(exact);
    return fail('INVALID_CHARACTER_REFERENCE', `Ambiguous: ${name}`);
  }
  // Fallback: if roster is empty or no match, generate a deterministic canonical ID from cleaned name
  if (roster.length === 0 && cleaned) {
    return `CHAR_${token(cleaned)}_01`;
  }
  return fail('INVALID_CHARACTER_REFERENCE', name);
}
export function resolveCanonicalVoiceId(id:string):string { return id.replace(/^@?CHAR_/,'VOICE_'); }
export function resolveCanonicalSpeakerId(id:string):string { return id.replace(/^@?CHAR_/,'SPEAKER_'); }
export function normalizeDialogueLines<T extends DialogueDraft>(entries:T[]):T[] { return entries.filter(e=>e.line?.trim()).map(e=>({...e,speaker:required(e.speaker,'speaker'),line:e.line.trim()})); }
// Conservative text-only estimate, not measured speech. Both word and syllable budgets apply.
export function estimateSpeechDuration(line:string, speakingRateWpm=175):number {
  if(!line.trim()) return 0;
  const words=line.trim().split(/\s+/).length;
  const syllables=(line.toLowerCase().match(/[aeiou]+/g)||[]).length;
  const pauses=(line.match(/[,;:.!?]/g)||[]).length;
  return Math.ceil(Math.max(words*60000/Math.min(195,Math.max(100,speakingRateWpm)),syllables*145)+pauses*65);
}
const OPEN_MS=150, END_MS=250, GAP_MS=120;
// Text-only singing estimate: syllables occupy musical beats, not spoken WPM.
export function estimateSingingDuration(line:string,bpm=100,syllablesPerBeat=2):number {
  if(!line.trim()) return 0;
  const syllables=Math.max(1,(line.toLowerCase().match(/[aeiou]+/g)||[]).length);
  const tempo=Math.min(180,Math.max(60,Number.isFinite(bpm)?bpm:100));
  const density=Math.min(3,Math.max(1,Number.isFinite(syllablesPerBeat)?syllablesPerBeat:2));
  return Math.ceil(syllables*60000/tempo/density+300+(line.match(/[,;!?]/g)||[]).length*150);
}
const minimumSpeechMs=(line:string,type?:'speech'|'singing')=>Math.max(400,type==='singing'?estimateSingingDuration(line):estimateSpeechDuration(line));
export function dialogueTimingBudgets(entries:DialogueDraft[], seconds:number) {
  const limit=Math.round(seconds*1000);
  return entries.map((entry,index)=>{
    const startMs=Number.isInteger(entry.startMs)?entry.startMs!:undefined;
    const next=entries[index+1];
    const latestEndMs=Number.isInteger(next?.startMs)?next.startMs!-GAP_MS:limit-END_MS;
    return {turn:index+1,startMs,latestEndMs,maxSpeechMs:startMs===undefined?undefined:Math.max(0,latestEndMs-startMs),estimatedMs:minimumSpeechMs(entry.line,entry.vocalEventType)};
  });
}
export function scheduleDialogueEvents(entries:DialogueDraft[], seconds:number, rosterInput:(string|CharacterDraft)[]=[]):DialogueEvent[] {
  const roster=rosterInput.map(c=>typeof c==='string'?{name:c,description:''}:c);
  const turns=normalizeDialogueLines(entries);
  const limit=Math.round(seconds*1000);
  if(!Number.isFinite(limit)||limit<=0) fail('INVALID_SHOT_DURATION',String(seconds));
  const estimates=turns.map(e=>minimumSpeechMs(e.line,e.vocalEventType));
  const needed=OPEN_MS+END_MS+estimates.reduce((a,b)=>a+b,0)+Math.max(0,turns.length-1)*GAP_MS;

  if (turns.length && needed > limit) fail('DIALOGUE_DURATION_OVERFLOW',`needs ${needed}ms, shot ${limit}ms, deficit ${needed-limit}ms`);
  // Reserve the full minimum duration of all remaining turns before honoring a preferred start.
  const latestStarts = new Array<number>(turns.length);
  let latestEnd = limit - END_MS;
  for (let i = turns.length - 1; i >= 0; i--) {
    latestStarts[i] = latestEnd - estimates[i];
    latestEnd = latestStarts[i] - GAP_MS;
  }
  let cursor=OPEN_MS;
  return turns.map((e,i)=>{
    const id=resolveCanonicalCharacterId(e.speaker,roster);
    const c=roster.find(x=>charId(x)===id)!;
    if (!c) fail('INVALID_CHARACTER_REFERENCE',e.speaker);
    const target=e.addressee && !absentParticipant(e.addressee) ? (/^(AUDIENCE|OFFSCREEN)\s*:\s*\S/i.test(e.addressee.trim())?e.addressee.trim().replace(/^(AUDIENCE|OFFSCREEN)\s*:\s*/i,(_,kind:string)=>kind.toUpperCase()+': '):resolveCanonicalCharacterId(e.addressee,roster)) : fail('UNRESOLVED_ADDRESSEE',e.line);

    const preferred=e.startMs;
    // Explicit draft timestamps are preferred, not immutable screenplay anchors.
    if(preferred!==undefined && (!Number.isInteger(preferred)||preferred<0||preferred>=limit)) fail('INVALID_DIALOGUE_WINDOW',`turn ${i+1}: invalid requested start ${preferred}`);
    if(preferred!==undefined && preferred>latestStarts[i]) fail('INVALID_DIALOGUE_WINDOW',`turn ${i+1}: requested start ${preferred}ms exceeds feasible latest start ${latestStarts[i]}ms; shorten dialogue while preserving its onset`);
    const start=Math.max(cursor,preferred??cursor);
    if(!Number.isInteger(start)||start<cursor||start+estimates[i]>limit-END_MS) fail('INVALID_DIALOGUE_WINDOW',`turn ${i+1}: requested start ${start}, earliest ${cursor}, duration ${estimates[i]}`);
    const end=start+estimates[i];
    cursor=end+GAP_MS;

    return {
      dialogueId:`LINE_${String(i+1).padStart(2,'0')}`,
      speakerCharacterId:id,
      persistentSpeakerId:resolveCanonicalSpeakerId(id),
      persistentVoiceId:voiceId(c),
      addresseeId:target,
      exactLine:e.line,
      emotionalDelivery:e.delivery?.trim()||'Natural, context-appropriate delivery.',
      estimatedDurationMs:end - start,
      minimumFeasibleDurationMs:estimates[i],
      startTimeMs:start,
      endTimeMs:end,
      vocalEventType:e.vocalEventType||'speech'
    };
  });
}

export function sanitizeAndPadEpisode(value:any, characterNames:string[]=[]):{title:string;summary:string;shots:ShotDraft[]} {
  if(!Array.isArray(value?.shots)||value.shots.length!==7) fail('INVALID_SHOT_COUNT','Exactly seven shots required; regenerate plan instead of duplicating shots');
  const shots:ShotDraft[]=value.shots.map((s:any,i:number)=>{
    const duration=durations[i];
    let beats=Array.isArray(s.beats)?[...s.beats]:[];
    if(beats.length!==duration) {
      if(beats.length<duration) {
        while(beats.length<duration) beats.push({action:'Maintain the current physical state; no new action.'});
      } else {
        beats=beats.slice(0,duration);
      }
    }
    const formattedBeats=beats.map((b:any,second:number)=>({second,action:typeof b==='string'?b:(b?.action||'Maintain the current physical state; no new action.'),speaker:'',dialogue:''}));
    
    let dialogueTurns:DialogueDraft[]=[];
    if(Array.isArray(s.dialogueTurns)) {
      dialogueTurns=s.dialogueTurns.map((e:any)=>({speaker:typeof e?.speaker==='string'?e.speaker.trim():'',addressee:typeof e?.addressee==='string'?e.addressee.trim():'',line:typeof e?.line==='string'?e.line.trim():'',delivery:typeof e?.delivery==='string'?e.delivery.trim():'',vocalEventType:e?.vocalEventType==='singing'?'singing':'speech',startMs:e?.startMs}));
    } else if(typeof s.dialogue==='string'&&s.dialogue.trim()) {
      fail('LEGACY_SHOT','Provide structured dialogueTurns with explicit speaker and addressee');
    } else {
      dialogueTurns=[];
    }
    
    const startState=typeof s.startState==='string'&&s.startState.trim()?s.startState:'';
    const endState=typeof s.endState==='string'&&s.endState.trim()?s.endState:'';
    const storyboard=typeof s.storyboard==='string'&&s.storyboard.trim()?s.storyboard:'Komposisi sinematik standar.';
    const storyChange=typeof s.storyChange==='string'&&s.storyChange.trim()?s.storyChange:'Perkembangan adegan.';
    const action=typeof s.action==='string'&&s.action.trim()?s.action:'Interaksi tokoh dan observasi lingkungan.';
    const camera=typeof s.camera==='string'&&s.camera.trim()?s.camera:'Medium close-up stabil.';
    
    const defaultPanels=Array.from({length:5},(_,pIdx)=>{
      const a=Number((duration*pIdx/5).toFixed(2));
      const b=Number((duration*(pIdx+1)/5).toFixed(2));
      return {panelIndex:pIdx+1,startTime:a,endTime:b,description:formattedBeats.filter(x=>x.second<b && x.second+1>a).map(x=>x.action).join("; ")};
    });
    const panels=Array.isArray(s.panels)&&s.panels.length===5?s.panels:defaultPanels;

    return {...s,storyChange,storyboard,action,camera,startState,endState,beats:formattedBeats,dialogueTurns,panels,dialogue:dialogueTurns.map(e=>`${e.speaker}: ${e.line}`).join(' ')};
  });
  return {title:required(value.title,'title'),summary:required(value.summary,'summary'),shots};
}
const describeVoice=(c:CharacterDraft)=>c.voiceProfile?voiceKeys.map(k=>`${k}: ${c.voiceProfile![k]}`).join('; '):`language: Indonesian; accent: standar; vocalAge: dewasa muda; register: natural; timbre: jernih; resonance: dada; articulation: jelas; baselinePace: sedang`;
export function masterPrompt(c:CharacterDraft, _visualBible:string):string {
  return `MASTER REFERENCES:
${ref(charId(c))}

CHARACTER_MASTER_SIX_VIEW_LOCK_V2

CHARACTER IDENTITY:
${c.name}: ${c.description}
Use the supplied description as the canonical identity and wardrobe specification. Treat any scene, lighting, action or handheld prop mentioned in it as context only, not part of this portrait. Do not invent contradictory physical traits or change approved details.

WARDROBE LOCK:
Preserve identical clothing cut, colors, materials, fit, wear patterns, footwear, and worn identity accessories such as glasses or hijab across all views. Preserve side-specific details; never mirror them.

SHEET LAYOUT:
One 16:9 horizontal reference sheet, exactly six distinct panels in a single row. Make facial close-ups large and readable. Full-body views must show the entire person from head to shoes, uncropped, with clear panel separators.

ONE PERSON — SIX VIEWS:
Panel 01: Large frontal facial close-up showing detailed facial identity, looking directly at camera.
Panel 02: Large three-quarter facial close-up, clearly showing facial geometry and hair or headwear.
Panel 03: Full-body front view from head to footwear, standing naturally.
Panel 04: Full-body LEFT profile view, showing the character's actual left side from head to footwear.
Panel 05: Full-body RIGHT profile view, showing the character's actual right side from head to footwear.
Panel 06: Full-body BACK view from head to footwear, showing the back of the head, clothing, and posture.

IDENTITY LOCK:
All six panels show the exact same individual. Preserve face geometry, eyes, nose, lips, jawline, ears, complexion, age, hairline, hairstyle or headwear, height, body proportions, wardrobe and accessories. No redesign or beautification between views.

POSE & EXPRESSION:
Neutral standing posture, relaxed arms, natural composed expression, closed mouth. Preserve characteristic facial features without exaggerated acting.

LIGHTING & BACKGROUND:
Uniform neutral light-gray studio background. Soft neutral-white studio lighting, consistent exposure, white balance, skin tone, fabric colors and shadow softness across all panels. No scene lighting, environmental palette, dramatic rim lighting or cinematic color grading.

PROP SEPARATION:
Exclude handheld and scene-interaction props; establish those through independent Master Prop references. Retain canonical worn identity accessories and essential wearable or mobility aids.

VISUAL QUALITY:
Photorealistic live-action human character, natural skin texture, realistic anatomy, detailed hair and fabric, sharp facial detail.

MASTER STATUS:
Once generated and approved, this sheet establishes the canonical visual identity of ${ref(charId(c))}. Preserve this identity and wardrobe in subsequent storyboard and video generations regardless of pose, expression, camera angle, location or lighting.

NEGATIVE CONSTRAINTS:
No different individuals, identity drift, age changes, wardrobe changes, mirrored details, extra limbs, cropped feet, additional characters, handheld props, environmental backgrounds, text, labels, logos or watermarks.`;
}

export function propertyMasterPrompt(name: string, description: string, propRef: string): string {
  return `MASTER REFERENCES:
${ref(propRef)}

PROPERTY_MASTER_SIX_VIEW_LOCK_V1

PROPERTY IDENTITY:
${name}: ${description}
Use the supplied description as the canonical property specification and appearance.

SHEET LAYOUT:
One 16:9 horizontal reference sheet, exactly six distinct panels in a single row with clear panel separators.

ONE OBJECT — SIX VIEWS:
Panel 01: Large detailed close-up of the property's defining surface, texture, and structural characteristics.
Panel 02: Complete three-quarter perspective view showing depth and form.
Panel 03: Complete front view showing exact proportions and features.
Panel 04: Complete LEFT side view.
Panel 05: Complete RIGHT side view.
Panel 06: Complete BACK view.

OBJECT IDENTITY LOCK:
All six panels show the exact same physical object. Preserve shape, dimensions, construction, proportions, material, surface texture, color, finish, wear patterns, scratches, cracks, and asymmetric components.

LIGHTING & BACKGROUND:
Professional photorealistic product photography. Solid neutral light-gray studio background. Soft and uniform studio lighting, sharp material and surface details, consistent white balance and exposure across all panels.

VISUAL QUALITY:
Extremely clear and sharp material details, complete object visibility, clean silhouette.

MASTER STATUS:
Once generated and approved, this sheet establishes the canonical reference of ${ref(propRef)}. Preserve this object appearance across all relevant scenes and shots.

NEGATIVE CONSTRAINTS:
No human hands, characters, unrelated objects, decorative backgrounds, text, labels, logos, or watermarks.`;
}

export function locationMasterPrompt(name: string, description: string, locationRef: string): string {
  return `MASTER REFERENCES:
${ref(locationRef)}

LOCATION_MASTER_THREE_VIEW_SPATIAL_LOCK_V1

LOCATION IDENTITY:
${name}: ${description}
Use the supplied description as the canonical spatial and architectural specification.

SHEET LAYOUT:
One 16:9 horizontal reference sheet, exactly three large panels side-by-side in a single row with neutral light-gray sheet framing and panel separators.

ONE ENVIRONMENT — THREE CAMERA ANGLES:
Panel 01: Wide establishing view showing the primary layout and architectural geometry of the entire room or environment.
Panel 02: Wide view from a second camera position, approximately 90 degrees from the primary view, showing spatial layout and side walls.
Panel 03: Wide view from an opposing or complementary camera position showing depth, opposing walls, and environmental details not visible in previous panels.

SPATIAL & ARCHITECTURAL LOCK:
All three panels represent the exact same physical environment. Preserve room dimensions, architectural geometry, floor plan, wall materials and colors, doors, windows, furniture placement and orientation, ceiling design, floor materials, fixed decorations, lighting fixtures, and environmental landmarks. Never relocate furniture, doors, windows, or architectural elements between panels.

LIGHTING & ENVIRONMENT:
Photorealistic architectural reference photography. Extremely clear and readable environmental details, sharp architectural geometry, wide framing with minimal perspective distortion, balanced exposure, consistent lighting across all panels. The neutral light-gray background applies only to the reference sheet framing and panel separators; preserve the actual room or exterior environment inside every panel.

MASTER STATUS:
Once generated and approved, this sheet establishes the canonical spatial reference of ${ref(locationRef)}. Preserve this architectural geometry and spatial layout across all scenes and shots taking place here.

NEGATIVE CONSTRAINTS:
No characters, crowds, motion blur, cinematic depth-of-field blur, unnecessary effects, text, labels, logos, or watermarks.`;
}
const stamp=(ms:number)=> (ms/1000).toFixed(3).replace(/0+$/,'').replace(/\.$/,'');
const placeholder=/@CHAR_LISTENER_01|Action development & blocking\.|Active speaker performance & primary dramatic beat\.|Dialogue continuation & listener reaction\.|Final action & validated end state\.|Inherit previous validated END_STATE|The final physical and emotional state resulting from this shot|Engaging dialogue event/i;
const modes: CoverageMode[] = ['SINGLE_CONTINUOUS_SHOT','MULTI_COVERAGE','CROSS_SHOT_COVERAGE'];
const modePattern = /\b(?:SINGLE_CONTINUOUS_SHOT|MULTI_COVERAGE|CROSS_SHOT_COVERAGE)\b/g;
// Movement and optical focus changes are not editorial cuts.
function hasEditorialCut(camera:string):boolean {
  return /\b(?:cut to|hard cut|reverse cut|jump cut|match cut|smash cut|potong ke)\b/i.test(camera.replace(/\b(?:no|without|avoid) (?:any )?(?:hard |reverse |jump |match |smash )?cuts?\b/gi,''));
}
function resolveCamera(shot: ShotDraft): {mode:CoverageMode; camera:string} {
  const raw = typeof shot.camera === 'string' && shot.camera.trim() ? shot.camera.trim() : 'Medium shot stabil';
  const camera = raw.replace(/COVERAGE_MODE\s*:\s*/gi,'').replace(modePattern,'').replace(/^[\s,.;:]+/,'').trim() || 'Medium shot stabil';
  const mode:CoverageMode = hasEditorialCut(camera) ? 'MULTI_COVERAGE' : 'SINGLE_CONTINUOUS_SHOT';
  return {mode,camera};
}
function stateText(state:Record<string,string>):string {return Object.entries(state).map(([k,v])=>`${k}: ${v}`).join('; ');}
function stateAt(initial:Record<string,string>, actions:ActionEvent[], ms:number):Record<string,string> {
  const state={...initial};
  for(const a of [...actions].sort((x,y)=>x.endMs-y.endMs||x.startMs-y.startMs)) if(a.endMs<=ms) Object.assign(state,a.stateAfter||{});
  return state;
}
function isGenericState(_value:unknown):boolean {
  return typeof _value !== 'string' || !_value.trim() || placeholder.test(_value) || /^Aktif dan stabil di area adegan/i.test(_value);
}
function concreteState(value:unknown,label:string):string {
  if (typeof value !== 'string' || !value.trim()) {
    return fail('MISSING_DATA',label);
  }
  return value.trim();
}
function mergeInheritedState(previous:Record<string,string>,current?:Record<string,string>):Record<string,string> {
  for(const [key,value] of Object.entries(current||{})) if(key in previous && previous[key]!==value) fail('CONTINUITY_STATE_CONFLICT',key);
  return {...previous,...current};
}
function persistentState(previous?:Record<string,string>):Record<string,string> {
  return Object.fromEntries(Object.entries(previous||{}).filter(([key])=>
    /(?:IDENTITY|WARDROBE|CLOTHING|COSTUME|VOICE|INJURY|WOUND|EMOTION|MOOD|OWNERSHIP|OWNER|CONDITION|DAMAGE)/i.test(key)
    && !/(?:POSITION|ORIENTATION|CONTACT|LOCATION|DOOR|WINDOW|LIGHT|CAMERA|FURNITURE)/i.test(key)
  ));
}
function validateStateSnapshot(expected:Record<string,string>,actual:Record<string,string>,label:string):void {
  for(const [key,value] of Object.entries(actual)) if(!(key in expected)||expected[key]!==value) fail('STATE_SNAPSHOT_CONFLICT',`${label}: ${key}`);
}
// Reject mixed vocal/physical descriptions rather than guessing new choreography.
function concreteProgress(action:ActionEvent,panel:number,startMs:number,endMs:number):string {
  const value=action.panelProgress?.[String(panel)];
  if(typeof value==='string' && value.trim() && !/^(?:progress of|continue the same action|continue without restarting)/i.test(value.trim()) && !hasVocalAction(value)) return value.trim();
  const description=required(action.description,`action ${action.id} description`);
  if(hasVocalAction(description)) fail('VOCAL_ACTION_MIXED',action.id);
  const span=action.endMs-action.startMs;
  if(!Number.isFinite(span)||span<=0) fail('INVALID_ACTION_WINDOW',action.id);
  const from=Math.round(100*(Math.max(startMs,action.startMs)-action.startMs)/span);
  const to=Math.round(100*(Math.min(endMs,action.endMs)-action.startMs)/span);
  return `Physical action already underway: ${description}. Show only the ${from}%–${to}% elapsed-time portion of this single event, preserving established blocking; do not replay its onset or complete it before ${stamp(action.endMs)}s.`;
}
function hasVocalAction(text:string):boolean {
  return /\b(?:sing(?:s|ing)?|sang|speak(?:s|ing)?|speaks|talk(?:s|ing)?|shout(?:s|ing)?|bernyanyi|menyanyi|berbicara|mengucapkan|berteriak)\b/i.test(text);
}
// Only strip a trailing vocal clause when its exact utterance is already scheduled.
// Ambiguous descriptions remain invalid and go to targeted recovery.
export function normalizeMixedVocalAction(description:string, turns:DialogueDraft[]):string {
  if(!hasVocalAction(description)) return description;
  const match=description.match(/^(.+?)(?:,?\s+(?:while|and|sambil|seraya|lalu|dan)\s+)(?:(?:he|she|dia|ia)\s+)?(?:speaks?|speaking|talks?|talking|shouts?|shouting|berbicara|mengucapkan|berteriak)\s*[: ,]*["“]([^"”]+)["”]\s*[.!]?$/i);
  if(!match || hasVocalAction(match[1])) return description;
  const normalize=(v:string)=>v.trim().replace(/[.!?]+$/,'').toLowerCase();
  const matches=turns.filter(t=>normalize(t.line)===normalize(match[2]));
  return matches.length===1 ? match[1].trim() : description;
}
function legacyPanelDescription(shot:ShotDraft,index:number,startMs:number,endMs:number,actions:ActionEvent[]):string {
  const parts:string[]=[];
  if(index===0) parts.push(`Opening state: ${required(shot.startState,'startState')}`);
  const current=actions.filter(a=>a.startMs<endMs&&a.endMs>startMs);
  if(current.length) {
    parts.push(`Visual focus on the timed action progression: ${current.map(a=>a.id).join(', ')}. Preserve established blocking and prop contact.`);
  } else {
    const previous=[...actions].filter(a=>a.endMs<=startMs).sort((a,b)=>b.endMs-a.endMs)[0];
    parts.push(previous?`Hold the physical result of ${previous.id}; no new action.`:`Maintain opening state: ${required(shot.startState,'startState')}`);
  }
  if(index===4) parts.push(`Closing state: ${required(shot.endState,'endState')}`);
  return parts.join('. ');
}
// The model may emit nested JSON although the compiled schema is flat.
// Normalize only unambiguous representations, never fabricate a physical state.
type StateLeaf = { key: string; value: unknown };
const own = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o,k);
const isRecord = (v:unknown):v is Record<string,unknown> =>
  v !== null && typeof v === 'object' && !Array.isArray(v);
const safeStateKey = (k:string,label:string) => {
  const key=k.trim();
  if(!key || /(?:^|[.])(?:__proto__|prototype|constructor)(?:[.]|$)/i.test(key))
    fail('INVALID_STATE_TRANSITION',label+': unsafe or empty key');
  return key;
};
function flattenState(raw:unknown,label:string):StateLeaf[] {
  if(!isRecord(raw)) return fail('INVALID_STATE_TRANSITION',label+': expected a state object');
  const result:StateLeaf[]=[];
  const visit=(value:unknown,key:string,depth:number)=>{
    if(depth>12) fail('INVALID_STATE_TRANSITION',label+'.'+key+': nesting too deep');
    if(isRecord(value) && Object.keys(value).length) {
      const entries=Object.entries(value);
      // Single "value" wrapper denotes the same scalar, not a new state dimension.
      if(entries.length===1 && /^value$/i.test(entries[0][0])) {
        visit(entries[0][1],key,depth+1); return;
      }
      for(const [part,next] of entries) visit(next,key+'_'+safeStateKey(part,label),depth+1);
    } else result.push({key,value});
  };
  for(const [key,value] of Object.entries(raw)) visit(value,safeStateKey(key,label),0);
  return result;
}
function stateScalar(value:unknown):string|undefined {
  if(typeof value==='string') return value.trim() || undefined;
  if(typeof value==='boolean'||(typeof value==='number'&&Number.isFinite(value))) return String(value);
  return undefined;
}
function stateKeyToken(key:string,roster:CharacterDraft[]=[]):string {
  let value=key.trim().toUpperCase().replace(/[^\p{L}\p{N}]+/gu,'_').replace(/^_+|_+$/g,'');
  // Only registered character IDs may alias a name; never use edit-distance guessing.
  for(const c of roster) {
    const id=charId(c), name=token(c.name);
    if(value===id||value.startsWith(id+'_')) {value=name+value.slice(id.length);break;}
  }
  value=value.replace(/_(?:POS|POSITION)$/,'_POSITION').replace(/_(?:FACING|ORIENTATION)$/,'_ORIENTATION');
  return value.replace(/_/g,'');
}
function matchingStateKey(key:string,keys:string[],roster:CharacterDraft[]=[]):string|undefined {
  if(keys.includes(key)) return key;
  const normalized=stateKeyToken(key,roster);
  const matches=keys.filter(k=>stateKeyToken(k,roster)===normalized);
  if(matches.length>1) fail('INVALID_STATE_TRANSITION',key+': ambiguous state key ('+matches.join(', ')+')');
  return matches[0];
}
function normalizeInitialState(raw:unknown,previous:Record<string,string>|undefined,roster:CharacterDraft[]):Record<string,string> {
  const initial:Record<string,string>={...previous};
  const assigned=new Map<string,string>();
  if(raw===undefined||raw===null) return initial;
  for(const {key,value} of flattenState(raw,'worldState')) {
    const resolved=matchingStateKey(key,Object.keys(initial),roster)||key;
    // The prior validated shot is authoritative at a continuous handoff.
    if(previous && own(previous,resolved)) continue;
    const concrete=stateScalar(value);
    if(concrete===undefined) fail('MISSING_STATE_VALUE','worldState.'+key+' (expected concrete value)');
    if(assigned.has(resolved)&&assigned.get(resolved)!==concrete) fail('INVALID_STATE_TRANSITION','worldState.'+key+': conflicting aliases');
    initial[resolved]=concrete!;
    assigned.set(resolved,concrete!);
  }
  return initial;
}
function normalizeStateDeltas(initial:Record<string,string>, actions:ActionEvent[], roster:CharacterDraft[]=[], panels:Panel[]=[]):ActionEvent[] {
  const keys=Object.keys(initial);
  // An exact-time snapshot can supply a missing cell, not an unrelated value.
  const snapshotValue=(event:ActionEvent,key:string):string|undefined=>{
    const candidates=new Set<string>();
    for(const other of actions) {
      if(other===event||other.endMs!==event.endMs||!isRecord(other.stateAfter)) continue;
      if(flattenState(other.stateAfter,other.id).some(x=>matchingStateKey(x.key,keys,roster)===key)) return undefined;
    }
    for(const panel of panels) {
      if(!panel||Math.round(panel.endTime*1000)!==event.endMs||!isRecord(panel.worldStateAfter)) continue;
      for(const entry of flattenState(panel.worldStateAfter,'panel '+panel.panelIndex)) {
        if(matchingStateKey(entry.key,keys,roster)!==key) continue;
        const value=stateScalar(entry.value);
        if(value!==undefined) candidates.add(value);
      }
    }
    return candidates.size===1?[...candidates][0]:undefined;
  };
  return actions.map(a=>{
    const raw:unknown=a.stateAfter;
    if(raw!=null && !isRecord(raw)) fail('INVALID_STATE_TRANSITION',a.id+': stateAfter must be an object');
    const delta:Record<string,string>={};
    for(const {key,value} of flattenState(raw??{},a.id+'.stateAfter')) {
      const resolved=matchingStateKey(key,keys,roster);
      if(!resolved) fail('INVALID_STATE_TRANSITION',a.id+'.'+key+': unknown key; approved keys: '+keys.join(', '));
      const k=resolved!;
      const concrete=stateScalar(value)??snapshotValue(a,k);
      if(concrete===undefined) fail('MISSING_STATE_VALUE',a.id+'.'+k+' (no concrete value or exact-time snapshot; repair this event)');
      if(own(delta,k)&&delta[k]!==concrete) fail('INVALID_STATE_TRANSITION',a.id+'.'+k+': conflicting aliases');
      delta[k]=concrete!;
    }
    // A missing delta is not proof that a moving character kept the same position.
    if(raw==null && !/^(?:[\w@]+\s+){0,4}(?:remains? (?:still|stationary|motionless)|stands? still|holds? (?:still|position|the pose)|maintains? (?:eye contact|position|posture)|waits? motionless|tetap diam|tetap di tempat|tidak bergerak)[.!]?$/i.test(a.description.trim())) {
      fail('INVALID_STATE_TRANSITION',a.id+': missing stateAfter; supply changed keys or explicit {} for no persistent change');
    }
    return {...a,stateAfter:delta};
  });
}
// Only derive fields from authoritative state and timed events. Never invent actions or dialogue.
export function normalizeShotForRecovery(input:ShotDraft, duration:number, previous?:ShotPlan, roster:CharacterDraft[]=[], locations:MasterAsset[]=[]):ShotDraft {
  let shot:ShotDraft=structuredClone(input);
  shot=reconcileLocation(shot,previous,locations);
  if (absentParticipant(shot.activeCharacters)) shot.activeCharacters=[];
  if (shot.activeCharacters!==undefined && !Array.isArray(shot.activeCharacters)) fail('INVALID_CHARACTER_REFERENCE','activeCharacters must be an array');
  if (shot.activeCharacters) shot.activeCharacters=shot.activeCharacters.filter(x=>!absentParticipant(x));
  if(shot.actionEvents!==undefined && !Array.isArray(shot.actionEvents)) fail('INVALID_ACTION','actionEvents must be an array');
  if(shot.actionEvents) shot.actionEvents=shot.actionEvents.map((a,i)=>{
    if(!a||typeof a!=='object') return fail('INVALID_ACTION','event '+(i+1)+' must be an object');
    const id=typeof a.id==='string'&&a.id.trim()?a.id.trim():'ACT_'+(i+1);
    const asMs=(v:unknown)=>typeof v==='string'&&/^\d+$/.test(v.trim())?Number(v):v;
    const startMs=asMs(a.startMs),endMs=asMs(a.endMs);
    if(typeof startMs!=='number'||typeof endMs!=='number'||!Number.isInteger(startMs)||!Number.isInteger(endMs)||startMs<0||endMs>duration*1000||startMs>=endMs)
      return fail('INVALID_ACTION_WINDOW',id+': expected integer milliseconds within 0–'+duration*1000);
    return {...a,id,startMs,endMs,description:normalizeMixedVocalAction(required(a.description,'action '+id+' description'),shot.dialogueTurns||[])};
  });
  if(shot.dialogueTurns!==undefined) {
    if(!Array.isArray(shot.dialogueTurns)) fail('MISSING_DATA','dialogueTurns.array');
    for(const [i,t] of shot.dialogueTurns.entries()) {
      for(const key of ['speaker','addressee','line'] as const) required(t?.[key],'dialogueTurns.'+i+'.'+key);
    }
  }
  const camera=resolveCamera(shot);
  shot.camera=camera.camera; shot.coverageMode=camera.mode;
  if(previous && shot.continuity==='CONTINUOUS') {
    if(shot.locationRef && shot.locationRef!==previous.locationRef) fail('CONTINUITY_LOCATION_CONFLICT',shot.locationRef);
    shot.locationRef=previous.locationRef;
    shot.startState=previous.endState;
  }
  const inherited=previous?(shot.continuity==='CONTINUOUS'?previous.finalWorldState:persistentState(previous.finalWorldState)):undefined;
  const initial=normalizeInitialState(shot.worldState,inherited,roster);
  if(Object.keys(initial).length) {
    shot.worldState=initial;
    const actionEvents=shot.actionEvents;
    if(!actionEvents || actionEvents.length===0) return fail('INVALID_STATE_TRANSITION','structured worldState requires timed actionEvents; do not discard state transitions');
    const normalizedEvents=normalizeStateDeltas(initial,actionEvents,roster,Array.isArray(shot.panels)?shot.panels:[]);
    shot.actionEvents=normalizedEvents;
    // Snapshots are derived data, not independent state writes.
    shot.startState=stateText(initial);
    shot.endState=stateText(stateAt(initial,normalizedEvents,duration*1000));
    if(shot.panels?.length===5) shot.panels=shot.panels.map((p,i)=>({...p,finalState:undefined,worldStateAfter:stateAt(initial,normalizedEvents,Math.round(duration*1000*(i+1)/5))}));
  } else if(shot.actionEvents?.some(a=>isRecord(a.stateAfter)&&Object.keys(a.stateAfter).length)) {
    fail('MISSING_STATE_VALUE','worldState: action deltas require a concrete opening state');
  }
  return shot;
}
// Lighting is scene-level continuity, independent of camera coverage and actor state.
function resolveLighting(shot:ShotDraft, previous?:ShotPlan): {lightingState?:string; lightingInherited:boolean} {
  const sameScene=!!previous && shot.continuity!=='NEW_SCENE' && (!shot.locationRef || shot.locationRef===previous.locationRef);
  const explicit=typeof shot.lightingState==='string'?shot.lightingState.trim():'';
  return {lightingState:sameScene?previous!.lightingState:explicit||undefined,lightingInherited:sameScene};
}
function lightingLock(p:ShotPlan):string {
  const basis=p.lightingInherited?'Preserve the previous shot’s established lighting and environment exactly.':'Establish lighting from the approved location reference, storyboard and scene visual design.';
  return `LIGHTING & ENVIRONMENT LOCK:\n${basis}${p.lightingState?'\nScene lighting: '+p.lightingState:''}\nPreserve established lighting except for explicitly scheduled physical light-source changes; allow only their physically motivated effects. Keep unaffected sources and time of day consistent. Camera movement, OTS reversal, reframing and rack focus must not relight the scene. Natural view-dependent shadows and reflections may change with camera position. No automatic lighting reset between panels or continuous shots.`;
}
export function buildShotPlan(shot:ShotDraft,episode:number,shotNumber:number,duration:number,characters:CharacterDraft[],previousPlan?:ShotPlan,locations:MasterAsset[]=[]):ShotPlan {
  shot=normalizeShotForRecovery(shot,duration,previousPlan,characters,locations);
  if(previousPlan && shot.continuity==='CONTINUOUS') {
    if(shot.locationRef && shot.locationRef!==previousPlan.locationRef) fail('CONTINUITY_LOCATION_CONFLICT',shot.locationRef);
    shot={...shot,startState:previousPlan.endState,worldState:previousPlan.finalWorldState?mergeInheritedState(previousPlan.finalWorldState,shot.worldState):shot.worldState};
  } else if(previousPlan && previousPlan.finalWorldState) {
    const inherited=persistentState(previousPlan.finalWorldState);
    shot={...shot,worldState:mergeInheritedState(inherited,shot.worldState)};
  }
  const turns=shot.dialogueTurns ?? (shot.dialogue?.trim()?fail('LEGACY_SHOT','Structured dialogueTurns required'):[]);
  const events=scheduleDialogueEvents(turns,duration,characters);
  const active=new Set(events.map(e=>e.speakerCharacterId));
  const visible=new Set<string>(active);
  for(const e of events) if(!/^(AUDIENCE|OFFSCREEN):/.test(e.addresseeId)) visible.add(e.addresseeId);
  for(const name of shot.activeCharacters||[]) {
    // Context-only participants are not visual master references. Registered speakers
    // remain mandatory through scheduleDialogueEvents, including offscreen voices.
    if (absentParticipant(name)) continue;
    if (typeof name !== 'string' || !name.trim()) fail('INVALID_CHARACTER_REFERENCE',String(name));
    if (/^(AUDIENCE|OFFSCREEN)\s*:\s*\S/i.test(name.trim())) continue;
    visible.add(resolveCanonicalCharacterId(name.trim(),characters));
  }
  const sceneText=[shot.storyChange,shot.startState,shot.endState,shot.storyboard,shot.action,...shot.beats.map(b=>b.action),...(shot.actionEvents||[]).map(a=>a.description),...(shot.panels||[]).map(p=>p.description)].join(' ');
  for(const c of characters) if((' '+token(sceneText)+'_').includes('_'+token(c.name)+'_') || token(sceneText).startsWith(token(c.name)+'_')) visible.add(charId(c));
  let actionEvents:ActionEvent[] = shot.actionEvents?.length
    ? shot.actionEvents.map((a, idx) => ({
        ...a,
        id: a.id || `ACT_${idx + 1}`,
        description: (a.description || '').trim() || (shot.beats?.[idx]?.action || shot.storyboard || 'Aksi fisik sinematik standar')
      }))
    : shot.beats?.length
      ? shot.beats.map((b, i) => ({ id: `ACT_${i + 1}`, startMs: b.second * 1000, endMs: (b.second + 1) * 1000, description: b.action || shot.storyboard || 'Aksi fisik sinematik standar' }))
      : [{ id: 'ACT_1', startMs: 0, endMs: duration * 1000, description: shot.storyboard || shot.action || 'Aksi fisik sinematik standar' }];

  // Preserve physical descriptions; speech is controlled exclusively by dialogue events.
  // Keep explicitly timed visual beats not already covered by an action event.
  const normVisual=(v:string)=>token(v.replace(/^(?:Detik\s+\d+|\d+(?:\.\d+)?s)\s*:\s*/i,''));
  const known=new Set(actionEvents.map(a=>normVisual(a.description)));
  for(const beat of shot.beats||[]) {
    const text=beat.action?.trim();
    const startMs=beat.second*1000, endMs=Math.min(duration*1000,startMs+1000);
    if(!text||/Maintain the current physical state; no new action/i.test(text)||hasVocalAction(text)||known.has(normVisual(text))||startMs<0||endMs<=startMs) continue;
    if(actionEvents.some(a=>a.startMs<endMs&&a.endMs>startMs)) continue;
    let id=`VISUAL_BEAT_${beat.second}`; while(actionEvents.some(a=>a.id===id)) id+='_V';
    actionEvents.push({id,startMs,endMs,description:text,stateAfter:{}});
    known.add(normVisual(text));
  }
  const {mode,camera}=resolveCamera(shot);
  const initial=shot.worldState?{...shot.worldState}:undefined;
  const structured=!!initial && Object.keys(initial).length>0;
  actionEvents=actionEvents.map(a=>({...a,description:normalizeMixedVocalAction(a.description,turns)}));
  for(const a of actionEvents) if(hasVocalAction(a.description)) fail('VOCAL_ACTION_MIXED',a.id);
  if(structured) actionEvents=normalizeStateDeltas(initial!,actionEvents,characters);
  if(structured) {
    for(const [key,value] of Object.entries(initial!)) concreteState(value,`worldState.${key}`);
    for(const a of actionEvents) for(const [key,value] of Object.entries(a.stateAfter||{})) concreteState(value,`${a.id}.${key}`);
    for(const a of actionEvents) for(const b of actionEvents) if(a!==b&&a.startMs<b.endMs&&b.startMs<a.endMs&&Object.keys(a.stateAfter||{}).some(k=>k in (b.stateAfter||{}))) fail('CONCURRENT_STATE_WRITE',`${a.id}/${b.id}`);
  }
  const finalWorldState=structured?stateAt(initial!,actionEvents,duration*1000):undefined;
  const finalState=finalWorldState?stateText(finalWorldState):concreteState(shot.endState,'endState');
  if(!structured && shot.panels?.[4]?.finalState && shot.panels[4].finalState!==finalState) fail('END_STATE_MISMATCH','Panel 5 differs from endState');
  const hasExplicitPanels=shot.panels !== undefined;
  if(hasExplicitPanels && (!Array.isArray(shot.panels)||shot.panels.length!==5)) fail('INVALID_PANEL_COUNT','Expected five explicit panels');
  const panels:Panel[]=Array.from({length:5},(_,i)=>{
    const a=Math.round(duration*1000*i/5), b=Math.round(duration*1000*(i+1)/5);
    const p=shot.panels?.[i];
    const intersecting=actionEvents.filter(x=>x.startMs<b&&x.endMs>a);
    const actions=intersecting.map(x=>`${x.id} ${x.startMs>=a?'START':'CONTINUE'}${x.endMs<=b?' / COMPLETE':''} [${stamp(Math.max(a,x.startMs))}–${stamp(Math.min(b,x.endMs))}s]: ${x.startMs>=a?x.description:(shot.actionEvents?.length ? concreteProgress(x,i+1,a,b) : `Ongoing physical action (same event, already started at ${stamp(x.startMs)}s): ${x.description}. Show only the remaining portion until ${stamp(x.endMs)}s; do not initiate it again.`)}${x.endMs<=b&&x.stateAfter&&Object.keys(x.stateAfter).length?' → '+stateText(x.stateAfter):''}`);
    if(structured && p?.worldStateAfter) validateStateSnapshot(stateAt(initial!,actionEvents,b),p.worldStateAfter,`Panel ${i+1}`);
    if(structured && p?.finalState && p.finalState!==stateText(stateAt(initial!,actionEvents,b))) fail('PANEL_STATE_MISMATCH',`Panel ${i+1}: finalState must match derived state or be omitted in favor of worldStateAfter`);
    const desc=structured?`${p?.description?`Visual composition: ${p.description}. `:""}Opening physical state: ${stateText(stateAt(initial!,actionEvents,a))}. Closing physical state: ${stateText(stateAt(initial!,actionEvents,b))}.`:hasExplicitPanels?required(p?.description,'panel description'):legacyPanelDescription(shot,i,a,b,actionEvents);
    return {panelIndex:i+1,startTime:a/1000,endTime:b/1000,description:desc+(actions.length?'; timed actions: '+actions.join('; '):''),camera:p?.camera,finalState:structured?stateText(stateAt(initial!,actionEvents,b)):p?.finalState,dialogueIds:events.filter(e=>e.startTimeMs<b&&e.endTimeMs>a).map(e=>e.dialogueId)};
  });
  const plan:ShotPlan={...resolveLighting(shot,previousPlan),shotId:`EP${String(episode).padStart(2,'0')}_C${String(shotNumber).padStart(2,'0')}`,durationSeconds:duration,dramaticIntent:shot.storyChange||'Perkembangan dramatis',characterRefs:characters.filter(c=>visible.has(charId(c))).map(c=>ref(charId(c))),locationRef:shot.locationRef||'LOC_SCENE_01',propRef:shot.propRef||'',voiceProfiles:characters.filter(c=>active.has(charId(c))).map(c=>({voiceId:voiceId(c),description:describeVoice(c)})),startState:structured?stateText(initial!):concreteState(shot.startState,'startState'),endState:finalState,initialWorldState:structured?initial:undefined,finalWorldState,blocking:shot.storyboard||'Blocking standar',actionTimeline:shot.beats.map(b=>b.action),cameraPlan:camera,coverageMode:mode,actionEvents,finalPanelState:panels[4].finalState,dialogueEvents:events,storyboardPanels:panels,storyboardRef:shot.storyboardRef||`STORYBOARD_EP${String(episode).padStart(2,'0')}_C${String(shotNumber).padStart(2,'0')}_01`};
  assertPlan(plan); return plan;
}
export function validateShotPlan(p:ShotPlan):{valid:boolean;errors:string[]} {
  const errors:string[]=[]; const limit=p.durationSeconds*1000; const chars=new Set(p.characterRefs.map(x=>x.replace(/^@/,''))); const voices=new Set(p.voiceProfiles.map(x=>x.voiceId.replace(/^@/,'')));
  if(!Number.isFinite(limit)||limit!==8000) errors.push('INVALID_SHOT');
  let cursor=OPEN_MS-GAP_MS; const ids=new Set<string>();
  for(const e of p.dialogueEvents){
    const min=Math.max(minimumSpeechMs(e.exactLine,e.vocalEventType), e.minimumFeasibleDurationMs||0);
    if(!Number.isInteger(e.startTimeMs)||!Number.isInteger(e.endTimeMs)||e.startTimeMs<cursor+GAP_MS||e.endTimeMs>limit-END_MS||e.endTimeMs<=e.startTimeMs||e.endTimeMs-e.startTimeMs<min) errors.push(`INVALID_DIALOGUE_WINDOW ${e.dialogueId}: start=${e.startTimeMs}, end=${e.endTimeMs}, min=${min}, previousEnd=${cursor}, limit=${limit}`);
    if(!chars.has(e.speakerCharacterId)||!voices.has(e.persistentVoiceId)||(!chars.has(e.addresseeId)&&! /^(AUDIENCE|OFFSCREEN):\s*\S/.test(e.addresseeId))) errors.push('INVALID_DIALOGUE_REFERENCE '+e.dialogueId);
    if(ids.has(e.dialogueId)||!e.exactLine.trim()) errors.push('INVALID_DIALOGUE_EVENT '+e.dialogueId); ids.add(e.dialogueId); cursor=e.endTimeMs;
  }
  if(isGenericState(p.startState)||isGenericState(p.endState)||!p.cameraPlan?.trim()) errors.push('MISSING_STATE_OR_CAMERA');
  if(!modes.includes(p.coverageMode||'SINGLE_CONTINUOUS_SHOT') || /\b(?:SINGLE_CONTINUOUS_SHOT|MULTI_COVERAGE|CROSS_SHOT_COVERAGE)\b/.test(p.cameraPlan)) errors.push('CAMERA_MODE_CONFLICT');
  if((p.coverageMode||'SINGLE_CONTINUOUS_SHOT')==='SINGLE_CONTINUOUS_SHOT' && hasEditorialCut(p.cameraPlan)) errors.push('CAMERA_MODE_CONFLICT');
  if(p.storyboardPanels.length!==5) errors.push('INVALID_PANEL_COUNT');
  let last=0; for(const [i,panel] of p.storyboardPanels.entries()){
    const a=Math.round(panel.startTime*1000),b=Math.round(panel.endTime*1000);
    if(panel.panelIndex!==i+1||a!==last||b<=a||!panel.description?.trim()) errors.push('INVALID_PANEL '+(i+1));
    const expected=p.dialogueEvents.filter(e=>e.startTimeMs<b&&e.endTimeMs>a).map(e=>e.dialogueId);
    if(panel.dialogueIds && JSON.stringify(panel.dialogueIds)!==JSON.stringify(expected)) errors.push('INVALID_PANEL_MAPPING '+(i+1)); last=b;
  }
  if(p.initialWorldState && p.finalWorldState && stateText(stateAt(p.initialWorldState,p.actionEvents||[],limit))!==stateText(p.finalWorldState)) errors.push('FINAL_WORLD_STATE_MISMATCH');
  if(p.finalWorldState && stateText(p.finalWorldState)!==p.endState) errors.push('END_STATE_MISMATCH');
  if(p.finalPanelState && p.endState!==p.finalPanelState) errors.push('END_STATE_MISMATCH');
  if(p.actionEvents){const actionIds=new Set<string>(); for(const a of p.actionEvents){if(actionIds.has(a.id)||!Number.isInteger(a.startMs)||!Number.isInteger(a.endMs)||a.startMs<0||a.endMs>limit||a.endMs<=a.startMs||!a.description?.trim()) errors.push('INVALID_ACTION '+a.id);actionIds.add(a.id);}}
  if(last!==limit) errors.push('INVALID_PANEL_COVERAGE');
  if(placeholder.test(JSON.stringify(p))) errors.push('GENERIC_PLACEHOLDER');
  return {valid:!errors.length,errors};
}
function assertPlan(p:ShotPlan):void {const v=validateShotPlan(p);if(!v.valid) fail('INVALID_SHOT_PLAN',v.errors.join('; '));}
export function repairShotPlan(p:ShotPlan):ShotPlan {
  const events=p.dialogueEvents.map(e=>({...e})); let cursor=OPEN_MS;
  for(const e of events){const min=minimumSpeechMs(e.exactLine,e.vocalEventType);e.minimumFeasibleDurationMs=min;e.estimatedDurationMs=min;e.startTimeMs=cursor;e.endTimeMs=cursor+min;cursor=e.endTimeMs+GAP_MS;}
  const repaired={...p,dialogueEvents:events,endState:p.finalPanelState||p.endState,storyboardPanels:p.storyboardPanels.map(panel=>({...panel,dialogueIds:events.filter(e=>e.startTimeMs<Math.round(panel.endTime*1000)&&e.endTimeMs>Math.round(panel.startTime*1000)).map(e=>e.dialogueId)}))};
  assertPlan(repaired);return repaired;
}
function panelText(p:ShotPlan):string {
  const actionSummary = p.actionEvents && p.actionEvents.length > 0
    ? p.actionEvents.map(a => `${(a.startMs/1000).toFixed(1)}–${(a.endMs/1000).toFixed(1)}s: ${a.description}${a.stateAfter && Object.keys(a.stateAfter).length ? ' → ' + stateText(a.stateAfter) : ''}`).join('\n')
    : '';
  const panelsSummary = p.storyboardPanels.map(x => {
    const timedActions = x.description.includes('timed actions: ') ? x.description.split('timed actions: ')[1] : '';
    const cleanDesc = x.description.split('; timed actions: ')[0];
    return `${x.startTime}–${x.endTime}s: ${cleanDesc}${timedActions ? ' | Actions: ' + timedActions : ''}`;
  }).join('\n');
  return actionSummary ? `${actionSummary}\n${panelsSummary}` : panelsSummary;
}
export function compileOmniPromptFromPlan(p:ShotPlan):string {
  assertPlan(p);
  return `OMNI FLASH — VIDEO PROMPT

MASTER REFERENCES:
${p.characterRefs.map(ref).join('\n')}
${ref(p.locationRef)}
${p.propRef.split(",").filter(Boolean).map(ref).join("\n")}

STORYBOARD REFERENCE:
${ref(p.storyboardRef || 'STORYBOARD_SHOT_' + p.shotId)}

FORMAT:
8s, 9:16, realistic live-action cinema.

DRAMATIC INTENT:
${p.dramaticIntent}

START STATE:
${p.startState}

${lightingLock(p)}

CAMERA & SPATIAL LOCK:
COVERAGE_MODE: ${p.coverageMode || 'SINGLE_CONTINUOUS_SHOT'}
${p.cameraPlan}

SPEAKER & VOICE BINDINGS:
${p.voiceProfiles.map(v => `${p.dialogueEvents.filter(e=>e.persistentVoiceId===v.voiceId).map(e=>ref(e.speakerCharacterId)).filter((x,i,a)=>a.indexOf(x)===i).join(", ")} → ${ref(v.voiceId)}: ${v.description}`).join('\n')}

DIALOGUE EVENTS:
${p.dialogueEvents.map(e => `${e.dialogueId} | ${stamp(e.startTimeMs)}–${stamp(e.endTimeMs)}s | SPEAKER: ${ref(e.speakerCharacterId)} (${ref(e.persistentVoiceId)}) | ADDRESSEE: ${ref(e.addresseeId)} | DELIVERY: ${e.emotionalDelivery} | LINE: ${JSON.stringify(e.exactLine)}`).join('\n') || 'No spoken line.'}

CHRONOLOGICAL ACTION TIMELINE:
${(p.actionEvents || []).slice().sort((a,b)=>a.startMs-b.startMs||a.endMs-b.endMs).map(a=>`${stamp(a.startMs)}–${stamp(a.endMs)}s: ${a.description.replace(/^(?:Detik\s+\d+|\d+(?:\.\d+)?s)\s*:\s*/i, "")}${a.stateAfter && Object.keys(a.stateAfter).length ? " → " + stateText(a.stateAfter) : ""}`).join("\n")}

AUDIO:
Only scheduled dialogue, environmental ambience and scripted diegetic effects. Action descriptions do not authorize extra speech. Non-speakers react silently. No unrequested music or narration.

END STATE:
${p.endState}

NEGATIVE CONSTRAINTS:
No identity drift, character duplication, property duplication, unauthorized wardrobe changes, speaker switching, voice switching, unauthorized dialogue, duplicate dialogue, truncated speech, unintended dialogue overlap, phantom narration, unrequested music, spatial teleportation, unexplained character repositioning, repeated action onset, premature action completion, unintended camera cuts, unintended relighting, physical continuity violations, unexplained property disappearance.`;
}
export function omniPrompt(shot:ShotDraft,episode:number,shotNumber:number,_start:number,duration:number,characters:CharacterDraft[],_visualBible:string):string {return compileOmniPromptFromPlan(buildShotPlan(shot,episode,shotNumber,duration,characters));}
export function storyboardPrompt(shot:ShotDraft,episode:number,shotNumber:number,characters:CharacterDraft[],visualBible:string):string {
  const p=buildShotPlan(shot,episode,shotNumber,shot.beats.length,characters);
  return compileStoryboardPromptFromPlan(p,visualBible);
}
export function compileStoryboardPromptFromPlan(p:ShotPlan,visualBible:string):string {
  assertPlan(p);
  return `TEMPORAL CINEMATIC STORYBOARD\nMASTER REFERENCES:\n${p.characterRefs.join('\n')}\n${ref(p.locationRef)}\n${p.propRef.split(",").filter(Boolean).map(ref).join("\n")}\nFORMAT: One 16:9 landscape contact sheet, exactly five chronological vertical 9:16 panels.\nVISUAL BIBLE: ${visualBible}\nSTART STATE: ${p.startState}\n${lightingLock(p)}\nCAMERA GUIDANCE: ${p.cameraPlan}\n${panelText(p)}\nEND STATE: ${p.endState}\nAnnotations outside cinematic areas: panel number, time, camera, action and dialogue IDs. Preserve physical world and identities. No text or borders inside cinematic areas.`;
}
export function bibleInstruction(brief:string,selected:string[]):string {return `You are Vidoo SuperDirector. Brief: ${brief}. Lenses: ${styleInstructions(selected)}. Return JSON only: {"visualBible":"visual continuity, palette, lighting","characters":[{"name":"unique name","description":"face, body, wardrobe","voiceProfile":{"language":"Indonesian","accent":"specific","vocalAge":"specific","register":"specific","timbre":"specific","resonance":"specific","articulation":"specific","baselinePace":"specific"}}]}. 1–8 characters. Character descriptions must be scene-independent: specify age, facial geometry, complexion, hair or headwear, body proportions, exact wardrobe, footwear, wear patterns and worn identity accessories. Do not include scene lighting, palette transitions, locations, acting instructions or handheld props in character descriptions; keep scene visual direction in visualBible. Voice profiles are permanent, not emotional delivery. Also return properties and locations arrays of {name,description}; include all important handheld props separately and all actual story locations, with unique names and detailed visual descriptions. At least one location required. Wardrobe belongs to character descriptions.`;}
export function episodeInstruction(brief:string,selected:string[],bible:{visualBible:string;characters:CharacterDraft[]},episode:number,total:number,previousSummary:string):string {
  return `You are Vidoo SuperDirector. Brief: ${brief}. Lenses: ${styleInstructions(selected)}. Episode ${episode}/${total}. Previous: ${previousSummary||'none'}. Bible: ${JSON.stringify(bible)}. Return JSON only with title, summary, shots. Exactly seven shots, each shot must have an exact duration of 8.0 seconds (total 56 seconds per episode). For dialogue-driven shots target 2–3 meaningful turns and 14–20 Indonesian words when feasible; budget at most 7000ms of estimated speech including pauses, with natural delivery. Silent suspense is allowed. Synchronize compatible actions with dialogue. Establish stimulus before reaction. Provide concrete physical startState and endState, continuity (CONTINUOUS or NEW_SCENE), worldState with stable keys for character positions, orientation, prop contact and environment, actionEvents with unique id, non-empty description of the physical action, integer startMs/endMs and stateAfter using only existing worldState keys ({} for no persistent change). Never introduce unknown keys. WORLD STATE JSON CONTRACT: use a flat object with concrete non-empty STRING values and stable separate keys such as CHAR_SISKA_01_POSITION, CHAR_SISKA_01_ORIENTATION, PROP_PHONE_01_CONTACT, DOOR_POSITION, DOOR_LOCK and LIGHTING_STATE. Never use a bare character name as a state key unless it is an established scalar key. Do not use null, empty strings, nested objects or arrays in worldState or stateAfter. Every key modified in stateAfter must exist in worldState with its true pre-action value. Do not put the result of an upcoming action into the opening state. Preserve the previous validated END STATE on continuous shots. Action descriptions and panelProgress must describe visible physical movement only; put all spoken or sung words exclusively in dialogueTurns. For a speaking character describe their gesture, gaze or posture without speech verbs. Each shot has storyChange, storyboard (physical blocking across 5 intervals: 0.0-1.6s, 1.6-3.2s, 3.2-4.8s, 4.8-6.4s, 6.4-8.0s), action, camera (actual cinematic description), startState, endState, dialogueTurns (array of {speaker,addressee,line,delivery,vocalEventType,startMs}; startMs is the integer millisecond onset after any required stimulus, leave sufficient time for natural speech and reactions; use [] for silence; speaker must be a registered character, addressee must be a registered character or explicit AUDIENCE: description / OFFSCREEN: description; never use none), activeCharacters (array of exact registered character IDs; use [] for environment-only shots; never use none, null or placeholder names as IDs), locationRef (exact registered location ID), propRef (comma-separated exact registered property IDs, empty if none), beats (8 items, one per second, each with a concrete action or intentional suspense hold). Plan 3–5 meaningful visual action beats when appropriate, with exact event intervals spanning the shot. Include reactions, gaze, gestures and deliberate holds as actionEvents even if stateAfter is empty. Every state-changing action must have its own event and correct initial state. Keep door position, lock status and lighting as separate stable worldState keys. Never replace lighting state with door state. Every dialogue reaction must start after its stimulus and observation. Include all contacted handheld properties in propRef using the registered IDs. Do not use a single event to represent an entire multi-beat shot. Avoid repeating unchanged descriptions. Preserve all screenplay facts and approved dialogue.`;
}

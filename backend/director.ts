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
export type Beat = { second: number; action: string; speaker: string; dialogue: string };
export type VoiceProfile = { language: string; accent: string; vocalAge: string; register: string; timbre: string; resonance: string; articulation: string; baselinePace: string };
export type CharacterDraft = { name: string; description: string; voiceId?: string; voiceProfile?: VoiceProfile };
export type DialogueDraft = { speaker: string; addressee?: string; line: string; delivery?: string; vocalEventType?: 'speech' | 'singing' };
export type CoverageMode = 'SINGLE_CONTINUOUS_SHOT' | 'MULTI_COVERAGE' | 'CROSS_SHOT_COVERAGE';
export type ActionEvent = { id:string; startMs:number; endMs:number; description:string; stateAfter?:Record<string,string>; panelProgress?:Record<string,string> };
export type Panel = { panelIndex: number; startTime: number; endTime: number; description: string; dialogueIds?: string[]; camera?:string; finalState?:string; worldStateAfter?:Record<string,string> };
export type ShotDraft = { storyChange: string; storyboard: string; action: string; dialogue: string; camera: string; beats: Beat[]; dialogueTurns?: DialogueDraft[]; startState?: string; endState?: string; panels?: Panel[]; activeCharacters?: string[]; locationRef?: string; propRef?: string; storyboardRef?: string; coverageMode?:CoverageMode; actionEvents?:ActionEvent[]; worldState?:Record<string,string>; continuity?:'CONTINUOUS'|'NEW_SCENE'; lightingState?:string };
export type DialogueEvent = { dialogueId: string; speakerCharacterId: string; persistentSpeakerId: string; persistentVoiceId: string; addresseeId: string; exactLine: string; emotionalDelivery: string; estimatedDurationMs: number; minimumFeasibleDurationMs?: number; startTimeMs: number; endTimeMs: number; vocalEventType?: 'speech' | 'singing' };
export type ShotPlan = { shotId: string; durationSeconds: number; dramaticIntent: string; characterRefs: string[]; locationRef: string; propRef: string; voiceProfiles: {voiceId:string; description:string}[]; startState:string; endState:string; blocking:string; actionTimeline:string[]; cameraPlan:string; dialogueEvents:DialogueEvent[]; storyboardPanels:Panel[]; storyboardRef?:string; coverageMode?:CoverageMode; actionEvents?:ActionEvent[]; finalPanelState?:string; initialWorldState?:Record<string,string>; finalWorldState?:Record<string,string>; lightingState?:string; lightingInherited?:boolean };
const fail = (code:string, detail:string): never => { throw new Error(`${code}: ${detail}`); };
const required = (v:unknown, label:string):string => typeof v === 'string' && v.trim() ? v.trim() : fail('MISSING_DATA',label);
const token = (v:string) => v.trim().toUpperCase().replace(/[^A-Z0-9]+/g,'_').replace(/^_|_$/g,'');
const charId = (c:CharacterDraft) => `CHAR_${token(c.name)}_01`;
const ref = (v:string) => '@'+v.replace(/^@/,'');
const voiceId = (c:CharacterDraft) => (c.voiceId || `VOICE_${token(c.name)}_01`).replace(/^@/,'');
const voiceKeys: (keyof VoiceProfile)[] = ['language','accent','vocalAge','register','timbre','resonance','articulation','baselinePace'];
export function parseJson(text:string):any { return JSON.parse(text.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'')); }
export function validateBible(value:any): {visualBible:string; characters:CharacterDraft[]} {
  if (!Array.isArray(value?.characters) || value.characters.length<1 || value.characters.length>8) fail('INVALID_BIBLE','Expected 1–8 characters');
  const characters:CharacterDraft[] = value.characters.map((c:any)=>({name:required(c.name,'name'),description:required(c.description,'description'),voiceId:typeof c.voiceId==='string'?c.voiceId:undefined,voiceProfile:c.voiceProfile ? Object.fromEntries(voiceKeys.map(k=>[k,required(c.voiceProfile[k],k)])) as VoiceProfile:undefined}));
  if(new Set(characters.map(charId)).size!==characters.length || new Set(characters.map(voiceId)).size!==characters.length) fail('DUPLICATE_ID','Character or voice');
  return {visualBible:required(value.visualBible,'visualBible'),characters};
}
export function resolveCanonicalCharacterId(name:string, roster:CharacterDraft[]=[]):string {
  const key=token(name.trim().replace(/^OFFSCREEN\s*:\s*/i,'').replace(/^@/,'')); const matches=roster.filter(c=>token(c.name)===key || charId(c)===key);
  if(matches.length!==1) return fail('INVALID_CHARACTER_REFERENCE',name); return charId(matches[0]);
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
export function scheduleDialogueEvents(entries:DialogueDraft[], seconds:number, rosterInput:(string|CharacterDraft)[]=[]):DialogueEvent[] {
  const roster=rosterInput.map(c=>typeof c==='string'?{name:c,description:''}:c);
  const turns=normalizeDialogueLines(entries);
  const limit=Math.round(seconds*1000);
  if(!Number.isFinite(limit)||limit<=0) fail('INVALID_SHOT_DURATION',String(seconds));
  const estimates=turns.map(e=>minimumSpeechMs(e.line,e.vocalEventType));
  const needed=OPEN_MS+END_MS+estimates.reduce((a,b)=>a+b,0)+Math.max(0,turns.length-1)*GAP_MS;
  if(turns.length && needed>limit) fail('DIALOGUE_DURATION_OVERFLOW',`needs ${needed}ms, shot ${limit}ms, deficit ${needed-limit}ms`);
  let cursor=OPEN_MS;
  return turns.map((e,i)=>{
    const id=resolveCanonicalCharacterId(e.speaker,roster);
    const c=roster.find(x=>charId(x)===id)!;
    const other=roster.filter(x=>charId(x)!==id);
    const target=e.addressee ? (/^(AUDIENCE|OFFSCREEN)\s*:\s*\S/i.test(e.addressee.trim())?e.addressee.trim().replace(/^(AUDIENCE|OFFSCREEN)\s*:\s*/i,(_,kind:string)=>kind.toUpperCase()+': '):resolveCanonicalCharacterId(e.addressee,roster)) : other.length===1?charId(other[0]):fail('UNRESOLVED_ADDRESSEE',e.line);
    const start=cursor,end=start+estimates[i]; cursor=end+GAP_MS;
    return {dialogueId:`LINE_${String(i+1).padStart(2,'0')}`,speakerCharacterId:id,persistentSpeakerId:resolveCanonicalSpeakerId(id),persistentVoiceId:voiceId(c),addresseeId:target,exactLine:e.line,emotionalDelivery:e.delivery?.trim()||'Natural, context-appropriate delivery.',estimatedDurationMs:estimates[i],minimumFeasibleDurationMs:estimates[i],startTimeMs:start,endTimeMs:end,vocalEventType:e.vocalEventType||'speech'};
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
      dialogueTurns=s.dialogueTurns.map((e:any)=>({speaker:required(e.speaker,'speaker'),addressee:required(e.addressee,'addressee'),line:required(e.line,'line'),delivery:required(e.delivery,'delivery'),vocalEventType:e.vocalEventType==='singing'?'singing':'speech'}));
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
      return {panelIndex:pIdx+1,startTime:a,endTime:b,description:`Panel ${pIdx+1} (${a}-${b}s): ${action}`};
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

CHARACTER_MASTER_FIVE_VIEW_LOCK_V1

CHARACTER IDENTITY:
${c.name}: ${c.description}
Use the supplied description as the canonical identity and wardrobe specification. Treat any scene, lighting, action or handheld prop mentioned in it as context only, not part of this portrait. Do not invent contradictory physical traits or change approved details.

WARDROBE LOCK:
Preserve identical clothing cut, colors, materials, fit, wear patterns, footwear, and worn identity accessories such as glasses or hijab across all views. Preserve side-specific details; never mirror them.

SHEET LAYOUT:
One 16:9 horizontal reference sheet, exactly five distinct panels in a single row. Make facial close-ups large and readable. Full-body views must show the entire person from head to shoes, uncropped.

ONE PERSON — FIVE VIEWS:
Panel 01: Front-facing facial close-up, looking directly at camera.
Panel 02: Three-quarter facial close-up, clearly showing facial geometry and hair or headwear.
Panel 03: Full-body front view, standing naturally.
Panel 04: Full-body LEFT profile, showing the character's actual left side.
Panel 05: Full-body RIGHT profile, showing the character's actual right side.

IDENTITY LOCK:
All five panels show the exact same individual. Preserve face geometry, eyes, nose, lips, jawline, ears, complexion, age, hairline, hairstyle or headwear, height, body proportions, wardrobe and accessories. No redesign or beautification between views.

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
const stamp=(ms:number)=> (ms/1000).toFixed(3).replace(/0+$/,'').replace(/\.$/,'');
const placeholder=/@CHAR_LISTENER_01|Action development & blocking\.|Active speaker performance & primary dramatic beat\.|Dialogue continuation & listener reaction\.|Final action & validated end state\.|Inherit previous validated END_STATE|The final physical and emotional state resulting from this shot|Engaging dialogue event/i;
const modes: CoverageMode[] = ['SINGLE_CONTINUOUS_SHOT','MULTI_COVERAGE','CROSS_SHOT_COVERAGE'];
const modePattern = /\b(?:SINGLE_CONTINUOUS_SHOT|MULTI_COVERAGE|CROSS_SHOT_COVERAGE)\b/g;
// Movement and optical focus changes are not editorial cuts.
function hasEditorialCut(camera:string):boolean {
  return /\b(?:cut to|hard cut|reverse cut|jump cut|match cut|smash cut|potong ke)\b/i.test(camera.replace(/\b(?:no|without|avoid) (?:any )?(?:hard |reverse |jump |match |smash )?cuts?\b/gi,''));
}
function resolveCamera(shot: ShotDraft): {mode:CoverageMode; camera:string} {
  const raw = required(shot.camera,'camera');
  
  const camera = raw.replace(/COVERAGE_MODE\s*:\s*/gi,'').replace(modePattern,'').replace(/^[\s,.;:]+/,'').trim();
  if (!camera || !/shot|close.?up|wide|medium|angle|framing|kamera|sudut|OTS|over.the.shoulder|tracking/i.test(camera)) fail('CAMERA_DESCRIPTION_MISSING',raw);
  const mode:CoverageMode = hasEditorialCut(camera) ? 'MULTI_COVERAGE' : 'SINGLE_CONTINUOUS_SHOT';
  return {mode,camera};
}
function stateText(state:Record<string,string>):string {return Object.entries(state).map(([k,v])=>`${k}: ${v}`).join('; ');}
function stateAt(initial:Record<string,string>, actions:ActionEvent[], ms:number):Record<string,string> {
  const state={...initial};
  for(const a of [...actions].sort((x,y)=>x.endMs-y.endMs||x.startMs-y.startMs)) if(a.endMs<=ms) Object.assign(state,a.stateAfter||{});
  return state;
}
function isGenericState(value:unknown):boolean {
  return typeof value!=='string'||!value.trim()||/^(?:posisi (?:awal|akhir) stabil|stable (?:initial|final|opening|closing) state|transisi siap|transition ready|inherit previous|maintain (?:the )?(?:current|previous) state)(?:[.,; ]|$)/i.test(value.trim());
}
function concreteState(value:unknown,label:string):string {
  if(isGenericState(value)) fail('GENERIC_STATE',label);
  return required(value,label);
}
function mergeInheritedState(previous:Record<string,string>,current?:Record<string,string>):Record<string,string> {
  for(const [key,value] of Object.entries(current||{})) if(key in previous && previous[key]!==value) fail('CONTINUITY_STATE_CONFLICT',key);
  return {...previous,...current};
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
// Normalize state deltas without inventing values or dropping unknown keys.
function normalizeStateDeltas(initial:Record<string,string>, actions:ActionEvent[]):ActionEvent[] {
  const canonical=(k:string)=>k.trim().toLowerCase().replace(/[\s_.-]+/g,'');
  return actions.map(a=>{
    const raw=a.stateAfter;
    if(raw!=null && (typeof raw!=='object'||Array.isArray(raw))) fail('INVALID_STATE_TRANSITION',`${a.id}: stateAfter must be an object`);
    const delta:Record<string,string>={};
    for(const [key,value] of Object.entries(raw||{})) {
      const matches=Object.keys(initial).filter(k=>canonical(k)===canonical(key));
      const resolved=Object.prototype.hasOwnProperty.call(initial,key)?key:matches.length===1?matches[0]:undefined;
      if(!resolved) fail('INVALID_STATE_TRANSITION',`${a.id}: unknown worldState key ${key}`);
      const k=resolved!;
      if(Object.prototype.hasOwnProperty.call(delta,k)&&delta[k]!==value) fail('INVALID_STATE_TRANSITION',`${a.id}: conflicting aliases for ${k}`);
      delta[k]=concreteState(value,`${a.id}.${k}`);
    }
    // Missing delta is allowed only for explicitly stationary/holding actions.
    if(raw==null && !/^(?:[\w@]+\s+){0,4}(?:remains? (?:still|stationary|motionless)|stands? still|holds? (?:still|position|the pose)|maintains? (?:eye contact|position|posture)|waits? motionless)[.!]?$/i.test(a.description.trim())) {
      fail('INVALID_STATE_TRANSITION',`${a.id}: missing stateAfter; supply changed keys or explicit {} for no persistent change`);
    }
    return {...a,stateAfter:delta};
  });
}
// Only derive fields that have an authoritative source. Never invent actions or dialogue.
export function normalizeShotForRecovery(input:ShotDraft, duration:number, previous?:ShotPlan):ShotDraft {
  let shot:ShotDraft=structuredClone(input);
  const camera=resolveCamera(shot);
  shot.camera=camera.camera; shot.coverageMode=camera.mode;
  if(previous && shot.continuity==='CONTINUOUS') {
    if(shot.locationRef && shot.locationRef!==previous.locationRef) fail('CONTINUITY_LOCATION_CONFLICT',shot.locationRef);
    shot.locationRef=previous.locationRef;
    shot.startState=previous.endState;
    if(previous.finalWorldState) shot.worldState={...shot.worldState,...previous.finalWorldState};
  }
  const initial=shot.worldState;
  if(initial && Object.keys(initial).length && shot.actionEvents?.length) shot.actionEvents=normalizeStateDeltas(initial,shot.actionEvents);
  const actions=shot.actionEvents;
  if(initial && Object.keys(initial).length && actions?.length && actions.every(a=>a.stateAfter && Object.keys(a.stateAfter).every(k=>k in initial))) {
    // Snapshots are derived data, not independent choreography.
    shot.startState=stateText(initial);
    shot.endState=stateText(stateAt(initial,actions,duration*1000));
    if(shot.panels?.length===5) shot.panels=shot.panels.map((p,i)=>({...p,finalState:undefined,worldStateAfter:stateAt(initial,actions,Math.round(duration*1000*(i+1)/5))}));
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
  return `LIGHTING & ENVIRONMENT LOCK:\n${basis}${p.lightingState?'\nScene lighting: '+p.lightingState:''}\nKeep physical light sources, direction, intensity, color temperature, exposure, white balance, shadow direction, reflections, time of day and atmosphere consistent. Camera movement, OTS reversal, reframing and rack focus must not relight the scene. Natural view-dependent shadows and reflections may change with camera position. No automatic lighting reset between panels or continuous shots.`;
}
export function buildShotPlan(shot:ShotDraft,episode:number,shotNumber:number,duration:number,characters:CharacterDraft[],previousPlan?:ShotPlan):ShotPlan {
  if(previousPlan && shot.continuity==='CONTINUOUS') {
    if(shot.locationRef && shot.locationRef!==previousPlan.locationRef) fail('CONTINUITY_LOCATION_CONFLICT',shot.locationRef);
    shot={...shot,startState:previousPlan.endState,worldState:previousPlan.finalWorldState?mergeInheritedState(previousPlan.finalWorldState,shot.worldState):shot.worldState};
  }
  const turns=shot.dialogueTurns ?? (shot.dialogue?.trim()?fail('LEGACY_SHOT','Structured dialogueTurns required'):[]);
  const events=scheduleDialogueEvents(turns,duration,characters);
  const active=new Set(events.map(e=>e.speakerCharacterId));
  const visible=new Set<string>(active);
  for(const e of events) if(!/^(AUDIENCE|OFFSCREEN):/.test(e.addresseeId)) visible.add(e.addresseeId);
  for(const name of shot.activeCharacters||[]) {
    // Context-only participants are not visual master references. Registered speakers
    // remain mandatory through scheduleDialogueEvents, including offscreen voices.
    if (/^(AUDIENCE|OFFSCREEN)\s*:\s*\S/i.test(name.trim())) continue;
    visible.add(resolveCanonicalCharacterId(name.trim(),characters));
  }
  const sceneText=[shot.storyChange,shot.startState,shot.endState,shot.storyboard,shot.action,...shot.beats.map(b=>b.action),...(shot.panels||[]).map(p=>p.description)].join(' ');
  for(const c of characters) if((' '+token(sceneText)+'_').includes('_'+token(c.name)+'_') || token(sceneText).startsWith(token(c.name)+'_')) visible.add(charId(c));
  let actionEvents:ActionEvent[]=shot.actionEvents?.length?shot.actionEvents:shot.beats.map((b,i)=>({id:`ACT_${i+1}`,startMs:b.second*1000,endMs:(b.second+1)*1000,description:b.action}));
  if(shot.actionEvents?.length && actionEvents.some(a=>hasVocalAction(a.description))) fail('VOCAL_ACTION_MIXED','Keep singing and speech exclusively in dialogueTurns; describe instrumental and physical actions separately');
  const {mode,camera}=resolveCamera(shot);
  const initial=shot.worldState;
  const structured=!!initial && Object.keys(initial).length>0;
  if(structured) actionEvents=normalizeStateDeltas(initial!,actionEvents);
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
    const desc=structured?`Opening physical state: ${stateText(stateAt(initial!,actionEvents,a))}. Closing physical state: ${stateText(stateAt(initial!,actionEvents,b))}.`:hasExplicitPanels?required(p?.description,'panel description'):legacyPanelDescription(shot,i,a,b,actionEvents);
    return {panelIndex:i+1,startTime:a/1000,endTime:b/1000,description:desc+(actions.length?'; timed actions: '+actions.join('; '):''),camera:p?.camera,finalState:structured?stateText(stateAt(initial!,actionEvents,b)):p?.finalState,dialogueIds:events.filter(e=>e.startTimeMs<b&&e.endTimeMs>a).map(e=>e.dialogueId)};
  });
  const plan:ShotPlan={...resolveLighting(shot,previousPlan),shotId:`EP${String(episode).padStart(2,'0')}_C${String(shotNumber).padStart(2,'0')}`,durationSeconds:duration,dramaticIntent:shot.storyChange||'Perkembangan dramatis',characterRefs:characters.filter(c=>visible.has(charId(c))).map(c=>ref(charId(c))),locationRef:shot.locationRef||'LOC_SCENE_01',propRef:shot.propRef||'PROP_DEFAULT_01',voiceProfiles:characters.filter(c=>active.has(charId(c))).map(c=>({voiceId:voiceId(c),description:describeVoice(c)})),startState:structured?stateText(initial!):concreteState(shot.startState,'startState'),endState:finalState,initialWorldState:structured?initial:undefined,finalWorldState,blocking:shot.storyboard||'Blocking standar',actionTimeline:shot.beats.map(b=>b.action),cameraPlan:camera,coverageMode:mode,actionEvents,finalPanelState:panels[4].finalState,dialogueEvents:events,storyboardPanels:panels,storyboardRef:shot.storyboardRef||`STORYBOARD_EP${String(episode).padStart(2,'0')}_C${String(shotNumber).padStart(2,'0')}_01`};
  assertPlan(plan); return plan;
}
export function validateShotPlan(p:ShotPlan):{valid:boolean;errors:string[]} {
  const errors:string[]=[]; const limit=p.durationSeconds*1000; const chars=new Set(p.characterRefs.map(x=>x.replace(/^@/,''))); const voices=new Set(p.voiceProfiles.map(x=>x.voiceId.replace(/^@/,'')));
  if(!Number.isFinite(limit)||limit<=0||!chars.size) errors.push('INVALID_SHOT');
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
function panelText(p:ShotPlan):string {return p.storyboardPanels.map(x=>`Panel ${String(x.panelIndex).padStart(2,'0')} (${x.startTime}–${x.endTime}s): ${x.description}${x.camera?`\nSTORYBOARD CAMERA GUIDANCE: ${x.camera}`:''}\nACTIVE_DIALOGUE_EVENTS: ${p.dialogueEvents.filter(e=>e.startTimeMs<x.endTime*1000&&e.endTimeMs>x.startTime*1000).map(e=>e.dialogueId).join(', ')||'None'}`).join('\n');}
export function compileOmniPromptFromPlan(p:ShotPlan):string {
  assertPlan(p);
  return `OMNI FLASH — VIDEO PROMPT\n\nMASTER REFERENCES:\n${p.characterRefs.map(ref).join('\n')}\n${ref(p.locationRef)}\n${ref(p.propRef)}\n\nSTORYBOARD REFERENCE:\n${ref(p.storyboardRef||'STORYBOARD_SHOT_'+p.shotId)}\nFollow chronological blocking; framing is guidance, not a fixed first frame.\n\nVOICE PROFILES:\n${p.voiceProfiles.map(v=>`${ref(v.voiceId)} — ${v.description}`).join('\n')}\n\nFORMAT:\n${p.durationSeconds}s, 9:16, realistic live-action cinema.\n\nDRAMATIC INTENT:\n${p.dramaticIntent}\n\nSTART STATE:\n${p.startState}\n\n${lightingLock(p)}\n\nCAMERA & COVERAGE:\nCOVERAGE_MODE: ${p.coverageMode||'SINGLE_CONTINUOUS_SHOT'}\n${p.cameraPlan}\n\nDIALOGUE EVENTS:\n${p.dialogueEvents.map(e=>`${e.dialogueId} | ${stamp(e.startTimeMs)}-${stamp(e.endTimeMs)}s\nSPEAKER: ${ref(e.speakerCharacterId)}\nVOICE: ${ref(e.persistentVoiceId)}\nADDRESSEE: ${/^(AUDIENCE|OFFSCREEN):/.test(e.addresseeId)?e.addresseeId:ref(e.addresseeId)}\nTYPE: ${e.vocalEventType||'speech'}\nDELIVERY: ${e.emotionalDelivery}\nEXACT_LINE: ${JSON.stringify(e.exactLine)}`).join('\n\n')||'No spoken line.'}\n\nSTORYBOARD EXECUTION TIMELINE:\n${panelText(p)}\n\nSPEAKER & VOICE LOCK:\nOnly assigned speakers articulate their complete utterances. Preserve vocal identity; no unintended overlap or voice switching.\n\nAUDIO:\nScheduled speech and singing only, clearly intelligible above location ambience and diegetic sounds. Instrumental playing may continue after singing ends; no extra lyrics or vocalization outside assigned windows. No background music or artificial SFX.\n\nEND STATE:\n${p.endState}\n\nNEGATIVE CONSTRAINTS:\nNo repeated completed actions, unmotivated cuts, identity drift, fragmented speech, prop duplication, spatial resets, flicker, storyboard graphics, subtitles or watermarks.`;
}
export function omniPrompt(shot:ShotDraft,episode:number,shotNumber:number,_start:number,duration:number,characters:CharacterDraft[],_visualBible:string):string {return compileOmniPromptFromPlan(buildShotPlan(shot,episode,shotNumber,duration,characters));}
export function storyboardPrompt(shot:ShotDraft,episode:number,shotNumber:number,characters:CharacterDraft[],visualBible:string):string {
  const p=buildShotPlan(shot,episode,shotNumber,shot.beats.length,characters);
  return compileStoryboardPromptFromPlan(p,visualBible);
}
export function compileStoryboardPromptFromPlan(p:ShotPlan,visualBible:string):string {
  assertPlan(p);
  return `TEMPORAL CINEMATIC STORYBOARD\nMASTER REFERENCES:\n${p.characterRefs.join('\n')}\n${ref(p.locationRef)}\n${ref(p.propRef)}\nFORMAT: One 16:9 landscape contact sheet, exactly five chronological vertical 9:16 panels.\nVISUAL BIBLE: ${visualBible}\nSTART STATE: ${p.startState}\n${lightingLock(p)}\nCAMERA GUIDANCE: ${p.cameraPlan}\n${panelText(p)}\nEND STATE: ${p.endState}\nAnnotations outside cinematic areas: panel number, time, camera, action and dialogue IDs. Preserve physical world and identities. No text or borders inside cinematic areas.`;
}
export function bibleInstruction(brief:string,selected:string[]):string {return `You are Vidoo SuperDirector. Brief: ${brief}. Lenses: ${styleInstructions(selected)}. Return JSON only: {"visualBible":"visual continuity, palette, lighting","characters":[{"name":"unique name","description":"face, body, wardrobe","voiceProfile":{"language":"Indonesian","accent":"specific","vocalAge":"specific","register":"specific","timbre":"specific","resonance":"specific","articulation":"specific","baselinePace":"specific"}}]}. 1–8 characters. Character descriptions must be scene-independent: specify age, facial geometry, complexion, hair or headwear, body proportions, exact wardrobe, footwear, wear patterns and worn identity accessories. Do not include scene lighting, palette transitions, locations, acting instructions or handheld props in character descriptions; keep scene visual direction in visualBible. Voice profiles are permanent, not emotional delivery.`;}
export function episodeInstruction(brief:string,selected:string[],bible:{visualBible:string;characters:CharacterDraft[]},episode:number,total:number,previousSummary:string):string {return `You are Vidoo SuperDirector. Brief: ${brief}. Lenses: ${styleInstructions(selected)}. Episode ${episode}/${total}. Previous: ${previousSummary||'none'}. Bible: ${JSON.stringify(bible)}. Return JSON only with title, summary, shots. Exactly seven shots, durations 9,9,9,9,8,8,8. Each shot has storyChange, storyboard (physical blocking), action, camera (actual cinematic description, never a coverageMode enum; specific motivated coverage, OTS shoulder and focus when used, explicit cuts or continuous movement), startState, endState, dialogueTurns (array of {speaker,addressee,line,delivery,vocalEventType}), beats (one {action} per second, visual only), panels (five {panelIndex,startTime,endTime,description}). Panel boundaries: 9s: 0,1.8,3.6,5.4,7.2,9; 8s: 0,1.6,3.2,4.8,6.4,8. Each description must specify actor marks, expression, eyeline, action and prop condition. Include worldState (flat object of stable keys and string values for each actor position, posture, facing, eyeline, expression, leftHand, rightHand, held props and prop location/condition). Every actionEvents entry must include stateAfter (object containing only changed worldState keys, or {} for no persistent change). Track all props throughout. State updates take effect at action end. Avoid concurrent writes to the same key. Include activeCharacters (registered visible character names only; never put AUDIENCE or OFFSCREEN labels here; offscreen speakers must still be registered), coverageMode (SINGLE_CONTINUOUS_SHOT or MULTI_COVERAGE or CROSS_SHOT_COVERAGE), actionEvents (unique {id,startMs,endMs,description} in integer milliseconds), and panel camera and finalState fields. For structured panels provide worldStateAfter (flat snapshot of the same tracked keys at panel end), omit free-text finalState. For continuing actions, provide panelProgress keyed by panel number (1–5) when concrete physical progression is known. The compiler derives missing progression from the original action and its time window without inventing choreography. Keep all speech and singing exclusively in dialogueTurns; physical actionEvents describe only non-vocal movements and instrumental playing. Singing budget uses approximately two syllables per beat at 100 BPM plus 300ms ending and punctuation pauses; shorten generated lyrics if needed. Include lightingState (a concise scene lighting description covering source positions, direction, intensity, color temperature, exposure, shadows and time of day). Copy lightingState unchanged for continuous shots; only establish a different setup for an explicit new scene or time transition. Camera angle changes must never imply relighting. Include continuity: CONTINUOUS or NEW_SCENE; for continuous shots copy previous final worldState exactly, with new physical changes represented as actions. Never use generic startState or endState. Use one camera plan: continuous coverage has physically achievable movement only; multi coverage has explicit motivated cut times. Do not repeat completed actions in panel descriptions. Track prop ownership and hands. Keep ambience below speech. Preserve speaker mouth articulation during speech. All intent events must occur in actionEvents. Use English technical instructions and Indonesian spoken lines. Dialogue turns contain complete utterances, never per-second fragments. Prefer 3–5 short alternating turns in 9s conflict shots and 2–4 in 8s conflict shots if feasible. Aim for 70–85% speech occupancy in conversational conflict, not monologues; use short complete accusations and rebuttals. Never invent dialogue for intentional silence. Plan concise accusations and rebuttals, not two long monologues. Budget 150ms opening, 250ms ending, 120ms between turns, at least max(words*60000/175, vowel groups*145) plus punctuation pauses per turn; no fixed quota. Silent shots use an empty dialogueTurns array. Use exact registered names, or AUDIENCE: description / OFFSCREEN: description for addressee. Contextual delivery, not keyword rotation. Preserve previous end state in the next continuous shot; explicitly describe physical consequences. No generic placeholders, no background music, artificial SFX or rendering. First shot has concrete opening state. End episode with consequence or cliffhanger.`;}

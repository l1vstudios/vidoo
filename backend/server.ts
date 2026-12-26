import { randomBytes, createCipheriv, createDecipheriv, createHash } from 'node:crypto';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { mkdir, readdir, unlink, writeFile } from 'node:fs/promises';
import { db, migrate } from './db';
import { classifyRecovery, imageJobIdentity, recoveryFingerprint, retryAfterMs, type RecoveryDiagnostic } from './recovery';
import { loadSuperDirectorSource } from './superdirector_source';
import { parseFlowResult, readFlowOutput } from './flow_result';
import { withFlowProgress } from './flow_progress';
import { imageFilename, masterAssetName, storyboardAssetName, taskFolder } from '../src/lib/imageNaming';
import {
  styles,
  durations,
  resolveStyles,
  resolveShotAssets,
  parseJson,
  validateBible,
  sanitizeAndPadEpisode,
  masterPrompt,
  propertyMasterPrompt,
  locationMasterPrompt,
  buildShotPlan,
  normalizeShotForRecovery,
  dialogueTimingBudgets,
  compileOmniPromptFromPlan,
  compileStoryboardPromptFromPlan,
  validateShotPlan,
  bibleInstruction,
  episodeInstruction,
  type StoryBible,
  type ShotDraft,
  type ShotPlan,
} from './director';

const dataDir = process.env.VIDOO_DATA_DIR || join(homedir(), '.vidoo');
const assetDir = join(dataDir, 'generated');
const secretPath = join(dataDir, 'secret');
const port = 4187;
// Image generation is opt-in; planning never starts rendering automatically.
const autoImages = process.env.VIDOO_AUTO_IMAGES === '1';

// Global async queue mutex to ensure strict sequential execution of image generation jobs one-by-one
let imageQueueLock = Promise.resolve();
const liveFlowProgress = new Map<string, number>();

function imageJobProgress(jobs: { job_id: string; job_status: string; generation_progress: number; asset_id: string }[]) {
  return withFlowProgress(jobs).map(job => {
    if (!['SUBMITTED', 'GENERATING'].includes(job.job_status)) return job;
    const live = liveFlowProgress.get(job.job_id) ?? 0;
    // OMP may report 100 for a previous card before this job has a verified image.
    const progress = Math.max(live, job.generation_progress < 100 ? job.generation_progress : 0);
    return {
      ...job,
      job_status: progress > 0 ? 'GENERATING' : job.job_status,
      generation_progress: progress,
    };
  });
}
const FLOW_MODEL='Nano Banana 3';
const FLOW_RESOLUTION='Standard';

async function assertPlanning(id: string) {
  const [run] = await db`SELECT status FROM runs WHERE id = ${id}`;
  if (run?.status !== 'planning') throw new Error('Run tidak lagi aktif.');
}

async function secret() {
  const file = Bun.file(secretPath);
  if (await file.exists()) {
    const existing = Buffer.from((await file.text()).trim(), 'hex');
    if (existing.length !== 32)
      throw new Error('Kunci lokal Vidoo tidak valid.');
    return existing;
  }
  const value = randomBytes(32);
  await mkdir(join(secretPath, '..'), { recursive: true });
  try {
    await writeFile(secretPath, value.toString('hex'), {
      mode: 0o600,
      flag: 'wx',
    });
    return value;
  } catch (error) {
    if (
      !(error instanceof Error) ||
      !('code' in error) ||
      error.code !== 'EEXIST'
    )
      throw error;
    const existing = Buffer.from((await file.text()).trim(), 'hex');
    if (existing.length !== 32)
      throw new Error('Kunci lokal Vidoo tidak valid.');
    return existing;
  }
}

async function encrypt(value: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', await secret(), iv);
  const payload = Buffer.concat([cipher.update(value), cipher.final()]);
  return `${iv.toString('hex')}:${cipher.getAuthTag().toString('hex')}:${payload.toString('hex')}`;
}

async function decrypt(value: string | null) {
  if (!value) return process.env.VIDOO_OMNIROUTE_API_KEY || '';
  const [iv, tag, payload] = value.split(':');
  const decipher = createDecipheriv(
    'aes-256-gcm',
    await secret(),
    Buffer.from(iv, 'hex'),
  );
  decipher.setAuthTag(Buffer.from(tag, 'hex'));
  return Buffer.concat([
    decipher.update(Buffer.from(payload, 'hex')),
    decipher.final(),
  ]).toString();
}

async function config() {
  const [row] = await db`SELECT * FROM settings WHERE id = 1`;
  return row;
}

function omniUrl(base: string, path: string) {
  const url = new URL(base);
  if (!['http:', 'https:'].includes(url.protocol))
    throw new Error('URL OmniRoute harus HTTP atau HTTPS.');
  const root = url
    .toString()
    .replace(/\/$/, '')
    .replace(/\/v1(?:\/chat\/completions)?$/, '');
  return `${root}/v1/${path}`;
}

async function callOmni(prompt: string, row: any, temperature=0.6): Promise<any> {
  const key = await decrypt(row.omniroute_key_ciphertext);
  if (!row.omniroute_base_url || !key)
    throw new Error('Isi URL dan API key OmniRoute di menu Api Key.');
  const payload = {
    model: row.scripting_model,
    temperature,
    response_format: { type: 'json_object' },
    messages: [
      {
        role: 'system',
        content:
          'Return valid JSON only. Follow the exact schema, shot count, and second count. Never include Markdown.',
      },
      { role: 'user', content: prompt },
    ],
  };
  const endpoint = omniUrl(row.omniroute_base_url, 'chat/completions');
  const send = (data: object) =>
    fetch(endpoint, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${key}`,
      },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(180000),
    });
  const requestWithRetry=async(data:object)=>{
    for(let attempt=0;attempt<3;attempt++) {
      let response:Response;
      try { response=await send(data); }
      catch(error) {
        if(attempt===2) throw new Error('PROVIDER_NETWORK: '+(error instanceof Error?error.message:String(error)));
        await Bun.sleep(1000*2**attempt); continue;
      }
      if(response.status!==429 && response.status!==408 && response.status<500) return response;
      if(attempt===2) throw new Error('PROVIDER_HTTP_'+response.status+': temporary provider failure');
      const waitMs=retryAfterMs(response.headers.get('retry-after'))??1000*2**attempt;
      if(waitMs>30000) throw new Error('PROVIDER_COOLDOWN: '+Math.round(waitMs));
      await Bun.sleep(waitMs);
    }
    throw new Error('PROVIDER_UNAVAILABLE');
  };
  let response = await requestWithRetry(payload);
  if ([400, 422].includes(response.status)) {
    const errorText = await response.text();
    if (/response_format|json_object|json mode/i.test(errorText)) {
      const { response_format: _unsupported, ...plain } = payload;
      response = await requestWithRetry(plain);
    } else
      throw new Error(`OmniRoute menolak request (HTTP ${response.status}).`);
  }
  if (!response.ok)
    throw new Error(
      `OmniRoute menolak request (HTTP ${response.status}). Periksa key, model, dan URL.`,
    );
  const body: any = await response.json().catch(()=>{throw new Error('PROVIDER_MALFORMED_JSON: response body');});
  const content = body?.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim())
    throw new Error('PROVIDER_INCOMPLETE: empty model response');
  try {return parseJson(content);} catch {throw new Error('PROVIDER_MALFORMED_JSON: model content');}
}

async function generateValidated<T>(
  prompt: string,
  row: any,
  validate: (value: any) => T | Promise<T>,
): Promise<T> {
  let last: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const correction =
        attempt && last instanceof Error
          ? `\nPrevious output failed validation: ${last.message}. Return corrected JSON with every required field, complete dialogue turns, feasible speech timing, and all five concrete panels. Do not split dialogue into per-second fragments.`
          : '';
      return await validate(await callOmni(prompt + correction, row));
    } catch (error) {
      if (
        error instanceof Error &&
        (error.message.startsWith('OmniRoute menolak request') ||
          error.message.startsWith('Isi URL') ||
          /^PROVIDER_(?:HTTP|NETWORK|UNAVAILABLE|COOLDOWN)/.test(error.message))
      )
        throw error;
      last = error;
    }
  }
  throw last;
}

// One bounded budget per shot. A failed shot never regenerates the entire episode.
// Structural repair is performed locally before any additional model call.
const configuredRepairBudget=Number(process.env.VIDOO_SHOT_REPAIR_BUDGET || 6);
const MAX_SHOT_REPAIRS=Number.isInteger(configuredRepairBudget)?Math.min(12,Math.max(3,configuredRepairBudget)):6;
const scriptedSceneChange=(shot:ShotDraft)=>/(?:new scene|scene change|cut to|later that|keesokan|hari berikut|beberapa waktu kemudian|pindah adegan|lokasi baru)/i.test([shot.storyChange,shot.storyboard,shot.action].join(' '));
async function recordRecovery(runId:string, episode:number, shot:number, stage:string, attempt:number, rootCause:string, strategy:string, history:unknown[]) {
  await db`INSERT INTO recovery_progress (run_id, episode_number, shot_number, stage, attempt, root_cause, strategy, history_json)
    VALUES (${runId}, ${episode}, ${shot}, ${stage}, ${attempt}, ${rootCause}, ${strategy}, ${JSON.stringify(history)})
    ON DUPLICATE KEY UPDATE episode_number=VALUES(episode_number), shot_number=VALUES(shot_number), stage=VALUES(stage), attempt=VALUES(attempt), root_cause=VALUES(root_cause), strategy=VALUES(strategy), history_json=VALUES(history_json)`;
}
const objectPatch = (v:unknown):v is Record<string,any> => !!v && typeof v==='object' && !Array.isArray(v);
function repairFields(diagnostic:RecoveryDiagnostic, escalation:boolean):string[] {
  const {code,category,field}=diagnostic;
  if(code==='DIALOGUE_DURATION_OVERFLOW'||code==='INVALID_DIALOGUE_WINDOW') return ['dialogueTurns'];
  if(code==='INVALID_ASSET_REFERENCE'||code==='CONTINUITY_LOCATION_CONFLICT') return ['locationRef','propRef','continuity'];
  if(category==='asset'||category==='dialogue'||field?.startsWith('dialogueTurns')) return ['dialogueTurns','activeCharacters'];
  if(code.includes('CAMERA')) return ['camera','coverageMode'];
  if(code==='VOCAL_ACTION_MIXED') return ['actionEvents','panels','beats','dialogueTurns'];
  if(code==='INVALID_ACTION_WINDOW'||code==='INVALID_ACTION'||code==='CONCURRENT_STATE_WRITE') return ['actionEvents','worldState','panels','startState','endState'];
  if(category==='state')
    return escalation?['worldState','actionEvents','startState','endState','panels','beats','camera']:['worldState','actionEvents','startState','endState','panels'];
  return ['worldState','actionEvents','startState','endState','panels','beats','camera','coverageMode','activeCharacters','dialogueTurns','locationRef','propRef','continuity'];
}
// Merge a partial event patch by stable ID; never replace a whole action list
// with a one-event response. Keep original choreography and time when repairing state.
function applyShotRepair(shot:ShotDraft, patch:Record<string,any>, fields:string[], failure:string):ShotDraft {
  const next=structuredClone(shot);
  const stateOnly=/MISSING_STATE_VALUE|MISSING_DATA|INVALID_STATE_TRANSITION|STATE_SNAPSHOT|CONTINUITY_STATE|STATE_MISMATCH/.test(failure)
    && !/description|dialogueTurns\./i.test(failure);
  for(const field of fields) {
    if(!Object.prototype.hasOwnProperty.call(patch,field)) continue;
    const value=patch[field];
    if(field==='actionEvents') {
      if(!Array.isArray(value)||!value.every(objectPatch)) continue;
      const original=Array.isArray(shot.actionEvents)?shot.actionEvents:[];
      if(!original.length) {if(value.length) next.actionEvents=value as ShotDraft['actionEvents'];continue;}
      if(stateOnly) {
        if(new Set(value.map(v=>v.id)).size!==value.length) continue;
        next.actionEvents=original.map(event=>{
          if(!event||typeof event!=='object') return event;
          const correction=value.find(v=>v.id===event.id);
          if(!correction||!objectPatch(correction.stateAfter)) return event;
          // A nonempty original delta must not disappear just to make validation pass.
          if(objectPatch(event.stateAfter)&&Object.keys(event.stateAfter).length&&!Object.keys(correction.stateAfter).length) return event;
          return {...event,stateAfter:correction.stateAfter};
        });
      } else {
        // A full list is required for an invalid/duplicate ID, but preserve event count.
        if(value.length!==original.length) continue;
        const distinct=original.every(e=>e&&typeof e.id==='string')&&new Set(original.map(e=>e.id)).size===original.length;
        const matched=distinct&&value.every(v=>original.some(e=>e.id===v.id))&&new Set(value.map(v=>v.id)).size===value.length;
        if(matched) next.actionEvents=original.map(e=>({...e,...value.find(v=>v.id===e.id),id:e.id}));
        else if(/INVALID_ACTION/.test(failure)) next.actionEvents=original.map((e,i)=>({...e,...value[i]}));
      }
    } else if(field==='dialogueTurns') {
      const original=Array.isArray(shot.dialogueTurns)?shot.dialogueTurns:[];
      if(!Array.isArray(value)||!value.every(objectPatch)) continue;
      if(value.length!==original.length) continue;
      next.dialogueTurns=original.map((t,i)=>{
        const p=value[i];
        const out={...t};
        if(/DIALOGUE_DURATION_OVERFLOW|INVALID_DIALOGUE_WINDOW/.test(failure)&&typeof p.line==='string'&&p.line.trim()) out.line=p.line.trim();
        else if(!t.line?.trim()&&typeof p.line==='string'&&p.line.trim()) out.line=p.line.trim();
        if(/INVALID_DIALOGUE_WINDOW|DIALOGUE_DURATION_OVERFLOW/.test(failure)) {
          if(typeof p.startMs==='number'&&Number.isInteger(p.startMs)&&p.startMs>=(t.startMs??0)) out.startMs=p.startMs;
        } else {
          for(const k of ['speaker','addressee','delivery'] as const) {
            if(typeof p[k]==='string'&&p[k].trim()&&(!t[k]?.trim()||k!=='delivery'&&/ADDRESSEE|SPEAKER|CHARACTER_REFERENCE|DIALOGUE_REFERENCE/.test(failure))) out[k]=p[k].trim();
          }
        }
        return out;
      });
    } else if(field==='worldState') {
      if(!objectPatch(value)||!Object.keys(value).length) continue;
      // Require a complete corrected state, not an empty reset; the director
      // independently enforces inherited state and validates all event keys.
      next.worldState=value;
    } else if(field==='panels') {
      if(Array.isArray(value)&&value.length===5&&value.every(objectPatch)) next.panels=value as ShotDraft['panels'];
    } else if(field==='beats') {
      if(Array.isArray(value)&&value.length===8&&value.every(v=>objectPatch(v)&&typeof v.action==='string'&&v.action.trim())) next.beats=value.map((v,i)=>({...v,second:i,speaker:'',dialogue:''}));
    } else if(field==='activeCharacters') {
      if(Array.isArray(value)&&value.every(v=>typeof v==='string')) next.activeCharacters=value;
    } else if(field==='continuity') {
      if(value==='CONTINUOUS'||value==='CONNECTED_TRANSITION'||value==='NEW_SCENE') {
        if(value==='CONTINUOUS'||value==='CONNECTED_TRANSITION'||shot.continuity==='NEW_SCENE'||scriptedSceneChange(shot)) next.continuity=value;
      }
    } else if(typeof value==='string'&&(value.trim()||field==='propRef')) {
      (next as any)[field]=value.trim();
    }
  }
  if(next.dialogueTurns) next.dialogue=next.dialogueTurns.map(t=>t.speaker+': '+t.line).join(' ');
  return next;
}
async function recoverShot(runId:string, input:ShotDraft, duration:number, bible:StoryBible, row:any, episode:number, index:number, previous?:ReturnType<typeof buildShotPlan>, context?:{brief:string;episodeTitle:string;episodeSummary:string;followingShot?:ShotDraft}) {
  let shot=structuredClone(input);
  const seen=new Map<string,number>();
  const rejected=new Set<string>();
  const history:Array<{code:string;stage:string;strategy:string;detail:string}>=[];
  let failure='';
  let forceReconstruct=false;
  for(let attempt=0;attempt<=MAX_SHOT_REPAIRS;attempt++) {
    await assertPlanning(runId);
    try {
      await recordRecovery(runId,episode,index,'Normalizing',attempt,failure,'deterministic',history);
      // Asset errors must enter the same repair loop, not abort before it.
      if(previous&&shot.continuity==='CONTINUOUS'&&!shot.locationRef) shot={...shot,locationRef:previous.locationRef};
      shot=resolveShotAssets(shot,bible);
      shot=normalizeShotForRecovery(shot,duration,previous,bible.characters,bible.locations);
      await recordRecovery(runId,episode,index,'Validating',attempt,failure,'compile',history);
      const plan=buildShotPlan(shot,episode,index,duration,bible.characters,previous,bible.locations);
      const validation=validateShotPlan(plan);
      if(!validation.valid) throw new Error(validation.errors.join('; '));
      const videoPrompt=compileOmniPromptFromPlan(plan);
      // Validate both outputs before committing the shot.
      const imagePrompt=compileStoryboardPromptFromPlan(plan,bible.visualBible);
      await recordRecovery(runId,episode,index,'Completed',attempt,'','validated',history);
      console.info('[Vidoo] EP'+episode+' C'+index+' VALIDATED attempt='+attempt);
      return {shot,plan,videoPrompt,imagePrompt,history};
    } catch(error) {
      failure=error instanceof Error?error.message:String(error);
      if(/Run tidak lagi aktif|OmniRoute menolak|Isi URL/.test(failure)) throw error;
      const diagnostic=classifyRecovery(error,episode,index);
      if(diagnostic.category==='provider') {
        await recordRecovery(runId,episode,index,'Waiting for Provider',attempt,failure,'provider_retry',history);
        throw error;
      }
    }
    if(attempt===MAX_SHOT_REPAIRS) break;
    const diagnostic=classifyRecovery(new Error(failure),episode,index);
    diagnostic.previousState=previous?.finalWorldState;
    diagnostic.currentState=shot.worldState;
    const count=(seen.get(failure)||0)+1; seen.set(failure,count);
    const reconstruct=forceReconstruct||attempt>=4;
    const escalation=count>1||attempt>=2;
    const strategy=reconstruct?'reconstruct':escalation?'semantic':'targeted';
    const stage=reconstruct?'Reconstructing Shot':diagnostic.category==='continuity'?'Resolving Location Transition':'Auto Repairing';
    const fields=repairFields(diagnostic,escalation);
    history.push({code:diagnostic.code,stage,strategy,detail:failure});
    await recordRecovery(runId,episode,index,stage,attempt+1,failure,strategy,history);
    console.info('[Vidoo] EP'+episode+' C'+index+' '+stage+' '+diagnostic.code+' attempt='+(attempt+1));
    try {
      if(reconstruct) {
        const instruction=[
          'Reconstruct ONLY the failing 8-second shot as a complete ShotDraft JSON object. Preserve screenplay facts, original meaningful physical actions, speakers, asset IDs, five panels and eight beats. Preserve exact dialogue except when its measured duration or causal timing is invalid; then use concise complete rephrasing that keeps every factual claim. Do not reduce action count or invent a location connection. Return all required fields.',
          'Original shot: '+JSON.stringify(input),
          'Original screenplay context: '+JSON.stringify(context||null),
          'Dialogue timing budget by turn (milliseconds): '+JSON.stringify(dialogueTimingBudgets(input.dialogueTurns||[],duration))+'. Preserve causal startMs. For duration or timing errors only, shorten generated lines while preserving each claim, speaker, addressee and order.',
          'Current rejected shot: '+JSON.stringify(shot),
          'Previous validated plan: '+JSON.stringify(previous||null),
          'Approved registry: '+JSON.stringify(bible),
          'Validation diagnostic: '+JSON.stringify(diagnostic),
          'Rejected attempts: '+JSON.stringify(history),
        ].join('\n');
        const candidate=await callOmni(instruction,row,0.2);
        await assertPlanning(runId);
        const timingRepair=/DIALOGUE_DURATION_OVERFLOW|INVALID_DIALOGUE_WINDOW/.test(failure);
        const originalTurns=input.dialogueTurns||[];
        if(!objectPatch(candidate)||!Array.isArray(candidate.actionEvents)||candidate.actionEvents.length<(input.actionEvents?.length||0)||
           !Array.isArray(candidate.panels)||candidate.panels.length!==5||
           !Array.isArray(candidate.beats)||candidate.beats.length!==8||
           candidate.storyChange!==input.storyChange||
           (candidate.continuity==='NEW_SCENE'&&input.continuity!=='NEW_SCENE'&&!scriptedSceneChange(input))||
           !Array.isArray(candidate.dialogueTurns)||candidate.dialogueTurns.length!==originalTurns.length||
           originalTurns.some((t,i)=>candidate.dialogueTurns[i]?.speaker!==t.speaker||candidate.dialogueTurns[i]?.addressee!==t.addressee||
             !candidate.dialogueTurns[i]?.line?.trim()||(t.startMs!==undefined&&(!Number.isInteger(candidate.dialogueTurns[i]?.startMs)||candidate.dialogueTurns[i].startMs<t.startMs))||
             (!timingRepair&&candidate.dialogueTurns[i].line!==t.line))) {
          forceReconstruct=true; continue;
        }
        const fingerprint=recoveryFingerprint(diagnostic,candidate,strategy);
        if(rejected.has(fingerprint)) {forceReconstruct=true; continue;}
        rejected.add(fingerprint);
        shot=candidate as ShotDraft;
        await recordRecovery(runId,episode,index,'Revalidating',attempt+1,failure,strategy,history);
        continue;
      }
      const instruction=diagnostic.category==='dialogue' ? [
        'Repair ONLY dialogueTurns in this eight-second shot. Return JSON with a complete dialogueTurns array of the same length. Preserve every speaker, addressee, vocalEventType, turn order, and causal startMs. Do not remove a factual claim, introduce a new claim, truncate speech, or overlap speakers.',
        'Each repaired line MUST fit its own maxSpeechMs below with at least 100ms safety margin. If no startMs is given, retain existing natural order. A line that starts at 5000ms cannot use speech time before 5000ms.',
        'Measured timing budgets: '+JSON.stringify(dialogueTimingBudgets(shot.dialogueTurns||[],duration)),
        'Original dramatic intent: '+input.storyChange,
        'Original dialogue: '+JSON.stringify(input.dialogueTurns||[]),
        'Current dialogue: '+JSON.stringify(shot.dialogueTurns||[]),
        'Validation error: '+failure,
      ].join('\n') : [
        'Repair ONLY this failing 8-second shot. Return a JSON object containing changed fields from: '+JSON.stringify(fields),
        'Validation error: '+failure,
        'Repair attempt '+(attempt+1)+'. '+(escalation?'Earlier repair was insufficient. Reconcile the complete state schema and the affected event together, checking exact keys and concrete values.':'Fix the precise failing field first.'),
        'WORLD STATE CONTRACT: worldState and stateAfter must be flat JSON maps of stable keys to NON-EMPTY STRING values. Do not return nested objects, null, empty strings, arrays or booleans. Separate position, orientation, prop contact, door position/lock and lighting. For each state-changing event, declare the pre-action value in worldState and the actual post-action value in stateAfter. Every stateAfter key must match an existing worldState key exactly. Use {} only if the event truly has no persistent state change.',
        'For missing state value, locate the exact event ID and field in the error; derive its physical result from the existing action description, beats, start/end state, panels and previous state. Never substitute the opening state for the actual result, omit the change, or add invented narrative. If an entire nested map must be flattened, return the full corrected worldState and corrected stateAfter for all affected event IDs.',
        'If repairing state, actionEvents may contain only affected event IDs with complete corrected stateAfter maps; preserve every existing event ID, description, timing, other valid delta and physical action. For other action errors return the complete actionEvents array with the same event count and preserve valid timing and action descriptions.',
        'For missing data, repair only the affected field; do not erase existing valid data. For dialogue timing or duration overflow, preserve causal startMs and shorten generated dialogue only as needed to fit its individual time window. Preserve facts, speakers and order. Do not change exact dialogue otherwise. Keep dialogue turns and all five panels. Separate spoken words from physical action descriptions.',
        'Dialogue timing budget by turn (milliseconds): '+JSON.stringify(dialogueTimingBudgets(shot.dialogueTurns||[],duration))+'. Respect each original startMs as a causal onset. When a line exceeds maxSpeechMs, shorten only that line while retaining its key claims and the speaker, addressee, order and intended onset. Return all dialogueTurns with corrected lines and timings. Do not move a response before its stimulus.',
        'Classify changed locations using explicit screenplay evidence and registered location descriptions. Use CONNECTED_TRANSITION only with physical movement and an established connection; use NEW_SCENE only for a scripted scene change. Otherwise correct an accidental reference or report the unresolved conflict. Previous validated state is authoritative. Use only registered IDs. Preserve essential visual beats, state dimensions, actions, assets and dialogue.',
        'Previous validated plan: '+JSON.stringify(previous?{locationRef:previous.locationRef,endState:previous.endState,finalWorldState:previous.finalWorldState}:null),
        'Original screenplay context: '+JSON.stringify(context||null),
        'Approved registry: '+JSON.stringify(bible),
        'Current shot: '+JSON.stringify(shot),
      ].join('\n');
      const patch=await callOmni(instruction,row,0.15);
      await assertPlanning(runId);
      if(!objectPatch(patch)) continue;
      const fingerprint=recoveryFingerprint(diagnostic,patch,strategy);
      if(rejected.has(fingerprint)) {forceReconstruct=true; continue;}
      rejected.add(fingerprint);
      const next=applyShotRepair(shot,patch,fields,failure);
      if(JSON.stringify(next)===JSON.stringify(shot)) {
        console.warn('[Vidoo] EP'+episode+' C'+index+' repair made no changes; escalating');
        forceReconstruct=true;
        continue;
      }
      shot=next;
      await recordRecovery(runId,episode,index,'Revalidating',attempt+1,failure,strategy,history);
    } catch(error) {
      if(error instanceof Error && (/Run tidak lagi aktif|OmniRoute menolak|Isi URL/.test(error.message)||classifyRecovery(error,episode,index).category==='provider')) throw error;
      console.warn('[Vidoo] EP'+episode+' C'+index+' repair response rejected');
      forceReconstruct=true;
    }
  }
  await recordRecovery(runId,episode,index,'Failed — Manual Review Required',MAX_SHOT_REPAIRS,failure,'exhausted',history);
  const exhausted='Episode '+episode+', shot '+index+': RECOVERY_EXHAUSTED after '+MAX_SHOT_REPAIRS+' recovery stages: '+failure;
  await db`UPDATE runs SET status = 'failed', error_message = ${exhausted} WHERE id = ${runId} AND status = 'planning'`;
  throw new Error(exhausted);
}

async function ensureMasterAction(runId:string,targetType:string,targetId:string,imagePath:unknown) {
  if(imagePath) return;
  const [existing]=await db`SELECT id FROM actions WHERE run_id = ${runId} AND target_id = ${targetId} AND kind = 'master_image' LIMIT 1`;
  if(existing) return;
  const actionId=crypto.randomUUID();
  await db`INSERT INTO actions (id, run_id, target_type, target_id, kind, status) VALUES (${actionId}, ${runId}, ${targetType}, ${targetId}, 'master_image', 'allowed')`;
  if(autoImages) await executeAction(actionId);
}

function schedulePlanningResume(id:string,brief:string,selectedStyles:string[],count:number,delay:number) {
  setTimeout(()=>{void (async()=>{
    const [active]=await db`SELECT status FROM runs WHERE id = ${id}`;
    if(active?.status==='planning') await planRun(id,brief,selectedStyles,count);
  })();},Math.max(0,delay));
}

async function planRun(
  id: string,
  brief: string,
  selectedStyles: string[],
  count: number,
) {
  try {
    const row = await config();
    const source = await loadSuperDirectorSource(selectedStyles);
    const [savedContext]=await db`SELECT bible_json FROM planning_context WHERE run_id = ${id}`;
    const bible:StoryBible=savedContext?JSON.parse(String(savedContext.bible_json)):await generateValidated(
      `${source.text}\n\nVIDOO OUTPUT CONTRACT (takes priority over source format):\n${bibleInstruction(brief, selectedStyles)}`,
      row,
      validateBible,
    );
    await assertPlanning(id);
    await db`UPDATE runs SET visual_bible = ${bible.visualBible} WHERE id = ${id}`;
    if(!savedContext) await db`INSERT INTO planning_context (run_id, bible_json) VALUES (${id}, ${JSON.stringify(bible)})`;
    for (const character of bible.characters) {
      const [existing]=await db`SELECT id, image_path FROM characters WHERE run_id = ${id} AND name = ${character.name} LIMIT 1`;
      const characterId=existing?String(existing.id):crypto.randomUUID();
      if(!existing) {
        const imagePrompt=masterPrompt(character,bible.visualBible);
        await db`INSERT INTO characters (id, run_id, name, description, image_prompt) VALUES (${characterId}, ${id}, ${character.name}, ${character.description}, ${imagePrompt})`;
      }
      await ensureMasterAction(id,'character',characterId,existing?.image_path);
    }

    for (const [kind, assets] of [['property', bible.properties || []], ['location', bible.locations || []]] as const) {
      for (const asset of assets) {
        await assertPlanning(id);
        const [existing]=kind==='property'
          ?await db`SELECT id, image_path FROM properties WHERE run_id = ${id} AND name = ${asset.name} LIMIT 1`
          :await db`SELECT id, image_path FROM locations WHERE run_id = ${id} AND name = ${asset.name} LIMIT 1`;
        const targetId=existing?String(existing.id):crypto.randomUUID();
        const prompt=kind==='property'?propertyMasterPrompt(asset.name,asset.description,asset.id):locationMasterPrompt(asset.name,asset.description,asset.id);
        if(!existing) {
          if(kind==='property') await db`INSERT INTO properties (id, run_id, name, description, image_prompt) VALUES (${targetId}, ${id}, ${asset.name}, ${asset.description}, ${prompt})`;
          else await db`INSERT INTO locations (id, run_id, name, description, image_prompt) VALUES (${targetId}, ${id}, ${asset.name}, ${asset.description}, ${prompt})`;
        }
        await ensureMasterAction(id,kind,targetId,existing?.image_path);
      }
    }
    let previous = '';
    for (let episodeNumber = 1; episodeNumber <= count; episodeNumber++) {
      const [savedDraft]=await db`SELECT draft_json FROM episode_drafts WHERE run_id = ${id} AND number = ${episodeNumber}`;
      const episode = savedDraft?JSON.parse(String(savedDraft.draft_json)):await generateValidated(
        `${source.text}\n\nVIDOO OUTPUT CONTRACT (takes priority over source format):\n${episodeInstruction(
          brief,
          selectedStyles,
          bible,
          episodeNumber,
          count,
          previous,
        )}`,
        row,
        (value) => sanitizeAndPadEpisode(value, bible.characters.map(c => c.name)),
      );
      await assertPlanning(id);
      if(!savedDraft) await db`INSERT INTO episode_drafts (run_id, number, draft_json) VALUES (${id}, ${episodeNumber}, ${JSON.stringify(episode)})`;
      let [episodeRow]=await db`SELECT id FROM episodes WHERE run_id = ${id} AND number = ${episodeNumber}`;
      if(!episodeRow) {
        const newId=crypto.randomUUID();
        await db`INSERT INTO episodes (id, run_id, number, title, summary, duration_seconds) VALUES (${newId}, ${id}, ${episodeNumber}, ${episode.title}, ${episode.summary}, 56)`;
        episodeRow={id:newId};
      }
      const episodeId=String(episodeRow.id);
      let previousPlan:ShotPlan|undefined;
      for (const [index, originalShot] of episode.shots.entries()) {
        const duration=durations[index];
        await assertPlanning(id);
        const [saved]=await db`SELECT s.id, c.plan_json FROM shots s LEFT JOIN shot_checkpoints c ON c.shot_id = s.id WHERE s.episode_id = ${episodeId} AND s.number = ${index+1}`;
        if(saved) {
          if(!saved.plan_json) throw new Error(`CHECKPOINT_INCOMPLETE: episode ${episodeNumber}, shot ${index+1} lacks a validated plan`);
          const plan=JSON.parse(String(saved.plan_json)) as ShotPlan;
          const validation=validateShotPlan(plan);
          if(!validation.valid) throw new Error('CHECKPOINT_INVALID: '+validation.errors.join('; '));
          previousPlan=plan;
          continue;
        }
        const {shot,plan,videoPrompt,imagePrompt,history}=await recoverShot(id,originalShot,duration,bible,row,episodeNumber,index+1,previousPlan,
          {brief,episodeTitle:episode.title,episodeSummary:episode.summary,followingShot:episode.shots[index+1]});
        const shotId = crypto.randomUUID();
        const actionId=crypto.randomUUID(), manualId=crypto.randomUUID();
        const start=index*duration;
        await db.begin(async tx=>{
          await tx`INSERT INTO shots (id, episode_id, number, start_second, end_second, duration_seconds, story_change, storyboard, action_text, dialogue_text, camera_text, beats_json, image_prompt, video_prompt)
            VALUES (${shotId}, ${episodeId}, ${index+1}, ${start}, ${start+duration}, ${duration}, ${shot.storyChange}, ${shot.storyboard}, ${shot.action}, ${shot.dialogue}, ${plan.cameraPlan}, ${JSON.stringify(shot.beats)}, ${imagePrompt}, ${videoPrompt})`;
          await tx`INSERT INTO shot_checkpoints (shot_id, draft_json, plan_json, recovery_json) VALUES (${shotId}, ${JSON.stringify(shot)}, ${JSON.stringify(plan)}, ${JSON.stringify(history)})`;
          await tx`INSERT INTO actions (id, run_id, target_type, target_id, kind, status) VALUES (${actionId}, ${id}, 'shot', ${shotId}, 'storyboard_image', 'allowed')`;
          await tx`INSERT INTO actions (id, run_id, target_type, target_id, kind, status) VALUES (${manualId}, ${id}, 'shot', ${shotId}, 'video_manual', 'pending')`;
        });
        previousPlan=plan;
        if(autoImages) await executeAction(actionId);
      }
      previous = `${episode.summary}\nLast shot END STATE: ${previousPlan?.endState||''}`;
    }
    await db`UPDATE runs SET status = 'ready' WHERE id = ${id} AND status = 'planning'`;
  } catch (error) {
    const [current]=await db`SELECT status FROM runs WHERE id = ${id}`;
    if(current?.status!=='planning') return;
    const message=error instanceof Error?error.message:'Gagal menyusun storyboard.';
    const [progress]=await db`SELECT episode_number, shot_number, attempt, history_json, provider_retries FROM recovery_progress WHERE run_id = ${id}`;
    const diagnostic=classifyRecovery(error,Number(progress?.episode_number||1),Number(progress?.shot_number||1));
    await recordRecovery(id,diagnostic.episode,diagnostic.shot,diagnostic.category==='provider'?'Waiting for Provider':'Failed — Manual Review Required',Number(progress?.attempt||0),message,diagnostic.strategy,progress?.history_json?JSON.parse(String(progress.history_json)):[]);
    if(diagnostic.category==='provider'&&Number(progress?.provider_retries||0)<2) {
      await db`UPDATE recovery_progress SET provider_retries = provider_retries + 1 WHERE run_id = ${id}`;
      const cooldown=/^PROVIDER_COOLDOWN: (\d+)/.exec(message);
      const delay=cooldown?Number(cooldown[1]):15000*2**Number(progress?.provider_retries||0);
      if(delay>3600000) {
        await recordRecovery(id,diagnostic.episode,diagnostic.shot,'Failed — Manual Review Required',Number(progress?.attempt||0),message,'provider_cooldown_exceeds_budget',progress?.history_json?JSON.parse(String(progress.history_json)):[]);
        await db`UPDATE runs SET status = 'failed', error_message = ${message} WHERE id = ${id} AND status = 'planning'`;
        return;
      }
      const resumeAt=Date.now()+delay;
      await db`UPDATE recovery_progress SET provider_resume_at = ${resumeAt} WHERE run_id = ${id}`;
      schedulePlanningResume(id,brief,selectedStyles,count,delay);
      return;
    }
    if(diagnostic.category==='provider') await recordRecovery(id,diagnostic.episode,diagnostic.shot,'Failed — Manual Review Required',Number(progress?.attempt||0),message,'provider_budget_exhausted',progress?.history_json?JSON.parse(String(progress.history_json)):[]);
    await db`UPDATE runs SET status = 'failed', error_message = ${message} WHERE id = ${id} AND status = 'planning'`;
  }
}

async function snapshot(id: string) {
  await db`UPDATE actions SET status = 'failed', error_message = 'Job gambar melewati batas waktu. Coba lagi dari tombol action.' WHERE run_id = ${id} AND status = 'running' AND kind IN ('master_image', 'storyboard_image') AND updated_at < NOW() - INTERVAL 16 MINUTE`;
  await db`UPDATE image_jobs SET job_status = 'FAILED', error_message = 'Job gambar melewati batas waktu.' WHERE project_id = ${id} AND job_status IN ('QUEUED', 'WAITING_FOR_REFERENCES', 'SUBMITTING', 'SUBMITTED', 'GENERATING', 'CONFIGURING', 'UPLOADING_REFERENCES') AND updated_at < NOW() - INTERVAL 16 MINUTE`;
  const [run] = await db`SELECT * FROM runs WHERE id = ${id}`;
  if (!run) return null;
  const characters =
    await db`SELECT * FROM characters WHERE run_id = ${id} ORDER BY name`;
  const properties =
    await db`SELECT * FROM properties WHERE run_id = ${id} ORDER BY name`;
  const locations =
    await db`SELECT * FROM locations WHERE run_id = ${id} ORDER BY name`;
  const episodes =
    await db`SELECT * FROM episodes WHERE run_id = ${id} ORDER BY number`;
  const shots =
    await db`SELECT s.* FROM shots s JOIN episodes e ON e.id = s.episode_id WHERE e.run_id = ${id} ORDER BY e.number, s.number`;
  if(run.status==='planning' && shots.length >= Number(run.episode_count)*7) {
    await db`UPDATE runs SET status = 'ready' WHERE id = ${id} AND status = 'planning'`;
    run.status='ready';
  }
  const actions =
    await db`SELECT * FROM actions WHERE run_id = ${id} ORDER BY created_at, kind`;
  const activeJobs = actions.some((action: { status: string }) => action.status === 'running')
    ? await db`SELECT job_id, asset_id, job_status, generation_progress FROM image_jobs WHERE project_id = ${id} AND job_status IN ('SUBMITTED', 'GENERATING') ORDER BY created_at DESC`
    : [];
  const jobProgress = activeJobs.length
    ? imageJobProgress(activeJobs).find(job => liveFlowProgress.has(job.job_id))
    : undefined;
  const [progress]=await db`SELECT episode_number, shot_number, stage, attempt, provider_retries, root_cause, strategy, history_json FROM recovery_progress WHERE run_id = ${id}`;
  const [context]=await db`SELECT run_id FROM planning_context WHERE run_id = ${id}`;
  const [checkpointCount]=await db`SELECT COUNT(*) AS total FROM shot_checkpoints c JOIN shots s ON s.id = c.shot_id JOIN episodes e ON e.id = s.episode_id WHERE e.run_id = ${id}`;
  const [jobCount]=await db`SELECT COUNT(*) AS total FROM image_jobs WHERE project_id = ${id}`;
  const [taskRow]=await db`SELECT title FROM tasks WHERE run_id = ${id} LIMIT 1`;
  const settings=await config();
  const recoveryHistory=progress?JSON.parse(String(progress.history_json)):[];
  const stalled=run.status==='planning'&&progress?.stage==='Failed — Manual Review Required';
  return {
    ...run,
    status:stalled?'failed':run.status,
    recovery:progress?{...progress,history:recoveryHistory,
      resolvedErrors:progress.stage==='Completed'?[...new Set(recoveryHistory.map((entry:{code:string})=>entry.code))]:[],
      remainingErrors:progress.stage==='Completed'||!progress.root_cause?[]:[String(progress.root_cause)],
      checkpointCount:Number(checkpointCount?.total||0)}:null,
    resumeAvailable:(run.status==='failed'||stalled)&&!!context,
    imageEngine:settings.image_engine,
    autoImages,
    imageJobCount:Number(jobCount?.total||0),
    taskTitle:taskRow?.title || `Run_${id.slice(0,8)}`,
    characters,
    properties,
    locations,
    episodes: episodes.map((episode: Record<string, unknown>) => ({
      ...episode,
      shots: shots
        .filter((shot: Record<string, unknown>) => shot.episode_id === episode.id)
        .map((shot: Record<string, unknown>) => ({ ...shot, beats: JSON.parse(String(shot.beats_json)) })),
    })),
    actions: actions.map((action: { status: string; target_id: string }) => ({
      ...action,
      generation_progress: action.status === 'running' && action.target_id === jobProgress?.asset_id
        ? jobProgress.generation_progress : undefined,
    })),
  };
}

async function hermesPython() {
  if (process.env.VIDOO_HERMES_PYTHON) return process.env.VIDOO_HERMES_PYTHON;
  const tools = join(homedir(), '.hermes', 'tools');
  const entries = await readdir(tools).catch(() => []);
  const version = entries.find((entry) => entry.startsWith('python-'));
  return version ? join(tools, version, 'bin', 'python3') : 'python3';
}
const flowPython=()=>process.env.VIDOO_FLOW_PYTHON||'python3';

async function generateImage(prompt: string, references: string[], aspectRatio: string, assetId = crypto.randomUUID(), projectId = 'default', assetType = 'master_image', engineOverride?:'omp-google-flow', taskName = 'Vidoo_Task', assetName = '', regenerate = false) {
  console.info('[Vidoo] image provider resolving',assetType,assetId);
  const settings = await config();
  const engine = engineOverride || settings?.image_engine || 'omp-google-flow';
  console.info('[Vidoo] image provider selected',engine,assetType,assetId);

  if (engine === 'hermes') {
    try {
      const root =
        process.env.VIDOO_HERMES_AGENT_ROOT ||
        join(homedir(), '.hermes', 'hermes-agent');
      const proc = Bun.spawn(
        [await hermesPython(), join(import.meta.dir, 'hermes_image.py')],
        {
          cwd: root,
          env: {
            ...process.env,
            HERMES_AGENT_ROOT: root,
            OPENAI_IMAGE_MODEL: 'gpt-image-2-medium',
          },
          stdin: 'pipe',
          stdout: 'pipe',
          stderr: 'pipe',
        },
      );
      proc.stdin.write(JSON.stringify({ prompt, aspectRatio, references }));
      proc.stdin.end();
      const [output, status] = await Promise.all([
        new Response(proc.stdout).text(),
        proc.exited,
      ]);
      const result = JSON.parse(output);
      if (status !== 0 || !result.ok || typeof result.data !== 'string') {
        throw new Error(
          `Hermes image gagal: ${result.error || 'periksa login ChatGPT dan plugin image Hermes'}`,
        );
      }
      const filename = `${crypto.randomUUID()}.png`;
      await mkdir(assetDir, { recursive: true });
      await writeFile(join(assetDir, filename), Buffer.from(result.data, 'base64'));
      return filename;
    } catch (err) {
      throw err;
    }
  }

  // OMP Google Flow Provider Integration
  const pythonBin=flowPython();
  const preflight=Bun.spawn([pythonBin,'-c','import playwright.async_api'],{stdout:'ignore',stderr:'pipe'});
  const preflightError=await new Response(preflight.stderr).text();
  if(await preflight.exited!==0) throw new Error('FLOW_PREFLIGHT: Python Flow Agent memerlukan Playwright. '+preflightError.slice(0,500));
  const cdp=await fetch('http://127.0.0.1:9222/json/version',{signal:AbortSignal.timeout(5000)}).catch(()=>null);
  if(!cdp?.ok) throw new Error('FLOW_PREFLIGHT: CDP port 9222 belum terhubung.');
  const {promptHash,logicalRequestId}=imageJobIdentity(assetId,prompt,references,aspectRatio,FLOW_MODEL,FLOW_RESOLUTION);
  console.info('[Vidoo] image job lookup',logicalRequestId);
  const [existingJob]=await db`SELECT job_id, job_status, output_path, submission_locked FROM image_jobs WHERE project_id = ${projectId} AND asset_id = ${assetId} AND asset_type = ${assetType} AND prompt_hash = ${promptHash} ORDER BY created_at DESC LIMIT 1`;
  if(!regenerate && existingJob?.job_status==='COMPLETED'&&existingJob.output_path&&await Bun.file(join(assetDir,String(existingJob.output_path))).exists())
    return String(existingJob.output_path);
  if(existingJob && !['COMPLETED','FAILED'].includes(String(existingJob.job_status)) && !(existingJob.job_status==='QUEUED'&&!existingJob.submission_locked))
    throw new Error('IMAGE_JOB_ACTIVE: existing logical Google Flow job '+existingJob.job_id+' is '+existingJob.job_status);
  if(existingJob?.job_status==='FAILED' && !regenerate)
    throw new Error('IMAGE_JOB_ACTIVE: job sebelumnya gagal; gunakan Coba lagi untuk membuat job baru.');
  const jobId = !regenerate && existingJob?.job_status==='QUEUED' ? String(existingJob.job_id) : crypto.randomUUID();
  const requestId = regenerate ? `${logicalRequestId}-${jobId}` : logicalRequestId;
  const filename = imageFilename(assetName, jobId);

  // Persistent Queue entry
  if(jobId !== existingJob?.job_id) await db`INSERT INTO image_jobs (
    job_id, logical_request_id, project_id, asset_id, asset_type, prompt_hash, full_prompt,
    requested_model, requested_aspect_ratio, requested_resolution, reference_manifest, job_status
  ) VALUES (
    ${jobId}, ${requestId}, ${projectId}, ${assetId}, ${assetType}, ${promptHash}, ${prompt},
    ${FLOW_MODEL}, ${aspectRatio}, ${FLOW_RESOLUTION}, ${JSON.stringify(references)}, 'QUEUED'
  )`;
  console.info('[Vidoo] image job queued',jobId);

  liveFlowProgress.set(jobId, 0);
  try {
    await db`UPDATE image_jobs SET job_status = 'SUBMITTED', submission_locked = 1, submission_attempts = 1 WHERE job_id = ${jobId}`;

    const pythonProcess = Bun.spawn([
      pythonBin,
      join(import.meta.dir,'omp_flow_adapter.py'),
    ], {
      stdin:'pipe',
      stdout: 'pipe',
      stderr: 'pipe'
    });
    pythonProcess.stdin.write(JSON.stringify({job_id:jobId,prompt,model:FLOW_MODEL,aspect_ratio:aspectRatio,resolution:FLOW_RESOLUTION,output_count:1,timeout:600,references,task_name:taskFolder(taskName),asset_name:`${assetName}.png`}));
    pythonProcess.stdin.end();

    const [stdout, stderr, exitCode] = await Promise.all([
      readFlowOutput(pythonProcess.stdout, jobId, progress => {
        liveFlowProgress.set(jobId, Math.max(liveFlowProgress.get(jobId) ?? 0, progress));
      }),
      new Response(pythonProcess.stderr).text(),
      pythonProcess.exited
    ]);

    const downloadedPath = parseFlowResult(stdout, stderr, exitCode, jobId);
    const expectedPath = join(homedir(), 'Downloads', taskFolder(taskName), `${assetName}.png`);
    if (resolve(downloadedPath) !== resolve(expectedPath))
      throw new Error(`FLOW_OUTPUT_MISMATCH: hasil job ${jobId} harus berada di ${expectedPath}`);
    if (!await Bun.file(downloadedPath).exists())
      throw new Error(`FLOW_OUTPUT_MISSING: hasil job ${jobId} tidak ditemukan di ${downloadedPath}`);

    const imageBytes = await Bun.file(downloadedPath).arrayBuffer();
    const digest = createHash('sha256').update(Buffer.from(imageBytes)).digest('hex');
    const otherJobs = await db`SELECT output_path FROM image_jobs WHERE project_id = ${projectId} AND asset_id <> ${assetId} AND job_status = 'COMPLETED' AND output_path IS NOT NULL`;
    for (const other of otherJobs) {
      const otherFile = Bun.file(join(assetDir, String(other.output_path)));
      if (!await otherFile.exists() || otherFile.size !== imageBytes.byteLength) continue;
      const otherDigest = createHash('sha256').update(Buffer.from(await otherFile.arrayBuffer())).digest('hex');
      if (otherDigest === digest) {
        await unlink(downloadedPath).catch(() => {});
        throw new Error('FLOW_DUPLICATE_IMAGE: hasil sama persis dengan asset lain; job tidak ditautkan ke UI. Coba lagi setelah kartu gambar baru muncul.');
      }
    }
    const targetPath = join(assetDir, filename);
    await Bun.write(targetPath, imageBytes);

    await db`UPDATE image_jobs SET job_status = 'COMPLETED', generation_progress = 100, output_path = ${filename}, completion_timestamp = CURRENT_TIMESTAMP WHERE job_id = ${jobId}`;
    return filename;

  } catch (error) {
    const errMsg = (error instanceof Error ? error.message : String(error)).slice(0,4000);
    await db`UPDATE image_jobs SET job_status = 'FAILED', generation_progress = ${liveFlowProgress.get(jobId) ?? 0}, error_message = ${errMsg} WHERE job_id = ${jobId}`;
    throw error;
  } finally {
    liveFlowProgress.delete(jobId);
  }
}

async function executeAction(id: string, engineOverride?:'omp-google-flow', regenerate = false, expectedStatus: 'allowed' | 'queued' = 'allowed') {
  const { promise: nextLock, resolve: releaseLock } = Promise.withResolvers<void>();
  const currentLock = imageQueueLock;
  imageQueueLock = nextLock;
  await currentLock;
  try {
  const [action] = await db`SELECT * FROM actions WHERE id = ${id}`;
  if (!action || action.status !== expectedStatus) {
    return;
  }
  const claimed=await db`UPDATE actions SET status = 'running' WHERE id = ${id} AND status = ${expectedStatus}`;
  if(!claimed.affectedRows) {
    return;
  }
  console.info('[Vidoo] image action claimed',id,action.kind,engineOverride||'configured');
  try {
    if (action.kind === 'video_manual') {
      await db`UPDATE actions SET status = 'allowed' WHERE id = ${id}`;
      return;
    }
    let prompt = '';
    const references: string[] = [];
    let assetType = 'master_image';
    let assetName = '';
    const [taskRow] = await db`SELECT title FROM tasks WHERE run_id = ${action.run_id} LIMIT 1`;
    const taskName = taskRow?.title || `Run_${String(action.run_id).slice(0,8)}`;

    console.info('[Vidoo] image action loading asset',id);
    if (action.kind === 'master_image') {
      const [character] =
        await db`SELECT * FROM characters WHERE id = ${action.target_id}`;
      if (character) {
        prompt = character.image_prompt;
        assetType = 'MASTER_CHARACTER';
        assetName = masterAssetName('CHAR', String(character.name), String(prompt));
      } else {
        const [property] = await db`SELECT * FROM properties WHERE id = ${action.target_id}`;
        if (property) {
          prompt = property.image_prompt;
          assetType = 'MASTER_PROPERTY';
          assetName = masterAssetName('PROP', String(property.name), String(prompt));
        } else {
          const [location] = await db`SELECT * FROM locations WHERE id = ${action.target_id}`;
          if (location) {
            prompt = location.image_prompt;
            assetType = 'MASTER_LOCATION';
            assetName = masterAssetName('LOC', String(location.name), String(prompt));
          }
        }
      }
    } else {
      const [shot] =
        await db`SELECT s.*, e.number AS episode_number FROM shots s JOIN episodes e ON e.id = s.episode_id WHERE s.id = ${action.target_id}`;
      if (!shot) throw new Error('Shot not found');
      prompt = shot.image_prompt;
      assetType = 'STORYBOARD';
      assetName = storyboardAssetName(Number(shot.episode_number), Number(shot.number), String(prompt));
      const masters = [
        ...await db`SELECT image_prompt, image_path FROM characters WHERE run_id = ${action.run_id}`,
        ...await db`SELECT image_prompt, image_path FROM properties WHERE run_id = ${action.run_id}`,
        ...await db`SELECT image_prompt, image_path FROM locations WHERE run_id = ${action.run_id}`,
      ];
      const wanted = new Set(prompt.match(/@[A-Z][A-Z0-9_]+/g) || []);
      for (const master of masters) {
        const id = String(master.image_prompt).match(/@[A-Z][A-Z0-9_]+/)?.[0];
        if(id && wanted.has(id) && master.image_path) references.push(join(assetDir, master.image_path));
      }
    }
    console.info('[Vidoo] image action asset ready',id,assetType,prompt.length);
    if (!prompt || !assetName) throw new Error('Prompt atau mapping asset tidak ditemukan.');
    const filename = await generateImage(prompt, references, '16:9', action.target_id, action.run_id, assetType, engineOverride, taskName, assetName, regenerate);
    if (action.kind === 'master_image') {
      const [character] = await db`SELECT * FROM characters WHERE id = ${action.target_id}`;
      if (character) {
        await db`UPDATE characters SET image_path = ${filename} WHERE id = ${action.target_id}`;
      } else {
        const [property] = await db`SELECT * FROM properties WHERE id = ${action.target_id}`;
        if (property) {
          await db`UPDATE properties SET image_path = ${filename} WHERE id = ${action.target_id}`;
        } else {
          await db`UPDATE locations SET image_path = ${filename} WHERE id = ${action.target_id}`;
        }
      }
    } else {
      await db`UPDATE shots SET image_path = ${filename} WHERE id = ${action.target_id}`;
    }
    await db`UPDATE actions SET status = 'done' WHERE id = ${id}`;
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : 'Gagal menghasilkan gambar.';
    console.error('[Vidoo] image action failed',id,errorMsg);
    const state=errorMsg.startsWith('IMAGE_JOB_ACTIVE:')?'allowed':'failed';
    await db`UPDATE actions SET status = ${state}, error_message = ${errorMsg} WHERE id = ${id}`;
  }
  } finally {
    releaseLock();
  }
}

async function dispatchRunImages(runId:string) {
  const masters=await db`SELECT id FROM actions WHERE run_id = ${runId} AND kind = 'master_image' AND status = 'allowed' ORDER BY created_at`;
  for(const action of masters) await executeAction(String(action.id),'omp-google-flow');
  const [unresolved]=await db`SELECT COUNT(*) AS total FROM actions WHERE run_id = ${runId} AND kind = 'master_image' AND status <> 'done'`;
  if(Number(unresolved?.total||0)>0) return;
  const storyboards=await db`SELECT id FROM actions WHERE run_id = ${runId} AND kind = 'storyboard_image' AND status = 'allowed' ORDER BY created_at`;
  for(const action of storyboards) await executeAction(String(action.id),'omp-google-flow');
}

function json(value: unknown, status = 200) {
  return Response.json(value, { status });
}
async function body(request: Request) {
  return request.json().catch(() => null);
}

await migrate();
await mkdir(assetDir, { recursive: true });
await db`UPDATE actions SET status = 'failed', error_message = 'Job gambar terputus saat backend dimulai ulang. Kirim ulang dari tombol Coba lagi.' WHERE status IN ('queued', 'running') AND kind IN ('master_image', 'storyboard_image')`;
await db`UPDATE image_jobs SET job_status = 'FAILED', error_message = 'Backend dimulai ulang sebelum hasil job dipastikan.' WHERE job_status IN ('QUEUED', 'WAITING_FOR_REFERENCES', 'SUBMITTING', 'SUBMITTED', 'GENERATING', 'CONFIGURING', 'UPLOADING_REFERENCES')`;
await db`UPDATE runs r JOIN recovery_progress p ON p.run_id = r.id SET r.status = 'failed', r.error_message = p.root_cause WHERE r.status = 'planning' AND p.stage = 'Failed — Manual Review Required'`;
const interruptedRuns=await db`SELECT r.id, r.brief, r.style, r.episode_count, p.stage, p.provider_resume_at FROM runs r LEFT JOIN recovery_progress p ON p.run_id = r.id WHERE r.status = 'planning'`;

Bun.serve({
  hostname: '127.0.0.1',
  port,
  async fetch(request) {
    const url = new URL(request.url);
    const origin = request.headers.get('origin') || '';
    const local =
      /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) ||
      origin === 'null' ||
      !origin;
    if (!local) return json({ error: 'Origin tidak diizinkan.' }, 403);
    const headers = {
      'access-control-allow-origin': '*',
      'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
      'access-control-allow-headers': 'content-type, authorization',
    };
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          ...headers,
          'access-control-max-age': '86400',
        },
      });
    }
    try {
      let response: Response;
      if (url.pathname === '/image-jobs' && request.method === 'GET') {
        await db`UPDATE image_jobs SET job_status = 'FAILED', error_message = 'Job gambar melewati batas waktu.' WHERE job_status IN ('QUEUED', 'WAITING_FOR_REFERENCES', 'SUBMITTING', 'SUBMITTED', 'GENERATING', 'CONFIGURING', 'UPLOADING_REFERENCES') AND updated_at < NOW() - INTERVAL 16 MINUTE`;
        const rows = await db`SELECT * FROM image_jobs ORDER BY created_at DESC LIMIT 200`;
        response = json(imageJobProgress(rows));
      } else if (url.pathname === '/image-jobs/clear' && request.method === 'POST') {
        await db`DELETE FROM image_jobs`;
        response = json({ ok: true });
      } else if (url.pathname === '/health' && request.method === 'GET') {
        await db`SELECT 1`;
        // Run OMP flow health check
        let ompHealth = { ok: true };
        try {
          const healthProc = Bun.spawn([
            flowPython(),
            '-c',
            `import sys; sys.path.insert(0, ${JSON.stringify(import.meta.dir)}); from omp_flow_adapter import health_check; import json; print(json.dumps(health_check()))`
          ], { stdout: 'pipe' });
          const out = await new Response(healthProc.stdout).text();
          ompHealth = JSON.parse(out);
        } catch (e) {
          ompHealth = { ok: false };
        }
        response = json({ ok: true, database: 'vidoo', promptCompiler: 'structured-v11-state-recovery', autoImages, ompGoogleFlow: ompHealth });
      } else if (url.pathname === '/styles' && request.method === 'GET') {
        response = json(styles);
      } else if (url.pathname === '/config' && request.method === 'GET') {
        const row = await config();
        response = json({
          baseUrl: row.omniroute_base_url,
          hasKey: Boolean(
            row.omniroute_key_ciphertext || process.env.VIDOO_OMNIROUTE_API_KEY,
          ),
          scriptingModel: row.scripting_model,
          imageEngine: row.image_engine,
          videoEngine: row.video_engine,
        });
      } else if (url.pathname === '/config/key' && request.method === 'GET') {
        const row = await config();
        response = json({
          apiKey: await decrypt(row.omniroute_key_ciphertext),
        });
        response.headers.set('cache-control', 'no-store');
      } else if (url.pathname === '/config' && request.method === 'PUT') {
        const input = await body(request);
        if (
          !input ||
          typeof input.baseUrl !== 'string' ||
          typeof input.scriptingModel !== 'string'
        )
          return json({ error: 'Konfigurasi tidak lengkap.' }, 400);
        if (input.baseUrl) omniUrl(input.baseUrl, 'models');
        if (input.apiKey && typeof input.apiKey !== 'string')
          return json({ error: 'API key tidak valid.' }, 400);
        const cipher = input.apiKey
          ? await encrypt(input.apiKey.trim())
          : (await config()).omniroute_key_ciphertext;
        const existingConfig=await config();
        const imageEngine=input.imageEngine===undefined?existingConfig.image_engine:input.imageEngine;
        if(!['hermes','omp-google-flow'].includes(imageEngine)) return json({error:'Provider gambar tidak dikenal.'},400);
        await db`UPDATE settings SET omniroute_base_url = ${input.baseUrl.trim()}, omniroute_key_ciphertext = ${cipher}, scripting_model = ${input.scriptingModel.trim()}, image_engine = ${imageEngine}, video_engine = 'omni_manual' WHERE id = 1`;
        response = json({ ok: true });
      } else if (url.pathname === '/config/test' && request.method === 'POST') {
        const row = await config();
        const input = await body(request);
        const baseUrl =
          typeof input?.baseUrl === 'string' && input.baseUrl.trim()
            ? input.baseUrl.trim()
            : row.omniroute_base_url;
        const key =
          typeof input?.apiKey === 'string' && input.apiKey.trim()
            ? input.apiKey.trim()
            : await decrypt(row.omniroute_key_ciphertext);
        if (!baseUrl || !key)
          return json({ error: 'Isi URL dan key OmniRoute dahulu.' }, 400);
        const check = await fetch(omniUrl(baseUrl, 'models'), {
          headers: { authorization: `Bearer ${key}` },
          signal: AbortSignal.timeout(12000),
        });
        response = json(
          { ok: check.ok, status: check.status },
          check.ok ? 200 : 502,
        );
      } else if (
        url.pathname === '/config/models' &&
        request.method === 'GET'
      ) {
        const row = await config();
        const key = await decrypt(row.omniroute_key_ciphertext);
        if (!row.omniroute_base_url || !key)
          return json({ error: 'Simpan URL dan key OmniRoute dahulu.' }, 400);
        const upstream = await fetch(
          omniUrl(row.omniroute_base_url, 'models'),
          {
            headers: { authorization: `Bearer ${key}` },
            signal: AbortSignal.timeout(12000),
          },
        );
        if (!upstream.ok)
          return json(
            {
              error: `Gagal mengambil model OmniRoute (HTTP ${upstream.status}).`,
            },
            502,
          );
        const payload: any = await upstream.json();
        response = json({
          models: (Array.isArray(payload.data) ? payload.data : [])
            .map((item: any) => item?.id)
            .filter((id: unknown) => typeof id === 'string')
            .slice(0, 200),
        });
      } else if (url.pathname === '/workspaces' && request.method === 'GET') {
        response = json(
          await db`SELECT id, name FROM workspaces ORDER BY created_at DESC`,
        );
      } else if (url.pathname === '/workspaces' && request.method === 'POST') {
        const input = await body(request);
        const name = typeof input?.name === 'string' ? input.name.trim() : '';
        if (!name || name.length > 160)
          return json({ error: 'Nama workspace harus 1–160 karakter.' }, 400);
        const id = crypto.randomUUID();
        await db`INSERT INTO workspaces (id, name) VALUES (${id}, ${name})`;
        response = json({ id, name }, 201);
      } else if (
        /^\/workspaces\/[a-f0-9-]{36}$/.test(url.pathname) &&
        request.method === 'PATCH'
      ) {
        const id = url.pathname.split('/')[2];
        const input = await body(request);
        const name = typeof input?.name === 'string' ? input.name.trim() : '';
        if (!name || name.length > 160)
          return json({ error: 'Nama workspace harus 1–160 karakter.' }, 400);
        await db`UPDATE workspaces SET name = ${name} WHERE id = ${id}`;
        response = json({ ok: true });
      } else if (
        /^\/workspaces\/[a-f0-9-]{36}$/.test(url.pathname) &&
        request.method === 'DELETE'
      ) {
        const id = url.pathname.split('/')[2];
        await db`DELETE FROM workspaces WHERE id = ${id}`;
        response = json({ ok: true });
      } else if (url.pathname === '/tasks' && request.method === 'GET') {
        response = json(
          await db`SELECT t.id, t.title, t.run_id AS runId, t.workspace_id AS workspaceId, w.name AS workspaceName FROM tasks t LEFT JOIN workspaces w ON w.id = t.workspace_id ORDER BY t.updated_at DESC, t.created_at DESC LIMIT 100`,
        );
      } else if (url.pathname === '/tasks' && request.method === 'POST') {
        const input = await body(request);
        const title =
          typeof input?.title === 'string' ? input.title.trim() : '';
        const workspaceId =
          typeof input?.workspaceId === 'string' && input.workspaceId
            ? input.workspaceId
            : null;
        if (
          !title ||
          title.length > 200 ||
          (workspaceId && !/^[a-f0-9-]{36}$/.test(workspaceId))
        )
          return json({ error: 'Judul task atau workspace tidak valid.' }, 400);
        const id = crypto.randomUUID();
        await db`INSERT INTO tasks (id, title, workspace_id) VALUES (${id}, ${title}, ${workspaceId})`;
        response = json({ id, title, runId: null, workspaceId }, 201);
      } else if (
        /^\/tasks\/[a-f0-9-]{36}$/.test(url.pathname) &&
        request.method === 'PATCH'
      ) {
        const id = url.pathname.split('/')[2];
        const input = await body(request);
        const title =
          typeof input?.title === 'string' ? input.title.trim() : '';
        if (!title || title.length > 200)
          return json({ error: 'Judul task harus 1–200 karakter.' }, 400);
        await db`UPDATE tasks SET title = ${title} WHERE id = ${id}`;
        response = json({ ok: true });
      } else if (
        /^\/tasks\/[a-f0-9-]{36}$/.test(url.pathname) &&
        request.method === 'DELETE'
      ) {
        const id = url.pathname.split('/')[2];
        const [task] = await db`SELECT run_id FROM tasks WHERE id = ${id}`;
        await db`DELETE FROM tasks WHERE id = ${id}`;
        if (task?.run_id) await db`DELETE FROM runs WHERE id = ${task.run_id}`;
        response = json({ ok: true });
      } else if (
        /^\/tasks\/[a-f0-9-]{36}\/chat$/.test(url.pathname) &&
        request.method === 'GET'
      ) {
        const taskId = url.pathname.split('/')[2];
        const messages = await db`SELECT id, role, content, created_at FROM chat_messages WHERE task_id = ${taskId} ORDER BY created_at ASC`;
        response = json(messages);
      } else if (
        /^\/tasks\/[a-f0-9-]{36}\/chat$/.test(url.pathname) &&
        request.method === 'POST'
      ) {
        const taskId = url.pathname.split('/')[2];
        const input = await body(request);
        const message = typeof input?.message === 'string' ? input.message.trim() : '';
        if (!message) return json({ error: 'Pesan kosong.' }, 400);

        const row = await config();
        const key = await decrypt(row.omniroute_key_ciphertext);
        if (!row.omniroute_base_url || !key)
          return json({ error: 'Isi URL dan API key OmniRoute dahulu.' }, 400);

        const userMsgId = crypto.randomUUID();
        await db`INSERT INTO chat_messages (id, task_id, role, content) VALUES (${userMsgId}, ${taskId}, 'user', ${message})`;

        const history = await db`SELECT role, content FROM chat_messages WHERE task_id = ${taskId} ORDER BY created_at ASC LIMIT 20`;
        const endpoint = omniUrl(row.omniroute_base_url, 'chat/completions');

        const chatPayload = {
          model: row.scripting_model,
          temperature: 0.7,
          messages: [
            {
              role: 'system',
              content: 'You are Vidoo Brainstorming AI, a helpful, creative assistant assisting the user with brainstorming, script ideas, concepts, and general software/creative discussions. Be direct, concise, and professional.',
            },
            ...history.map((m: any) => ({ role: m.role, content: m.content })),
          ],
        };

        const upstream = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${key}`,
          },
          body: JSON.stringify(chatPayload),
          signal: AbortSignal.timeout(180000),
        });

        if (!upstream.ok) {
          throw new Error(`OmniRoute chat error (HTTP ${upstream.status}).`);
        }
        const bodyJson: any = await upstream.json();
        const assistantReply = bodyJson?.choices?.[0]?.message?.content || 'Maaf, tidak ada balasan.';
        const assistantMsgId = crypto.randomUUID();
        await db`INSERT INTO chat_messages (id, task_id, role, content) VALUES (${assistantMsgId}, ${taskId}, 'assistant', ${assistantReply})`;

        response = json({ reply: assistantReply });
      } else if (url.pathname === '/runs' && request.method === 'GET') {
        response = json(
          await db`SELECT id, brief, style, episode_count, status, created_at FROM runs ORDER BY created_at DESC LIMIT 50`,
        );
      } else if (url.pathname === '/runs' && request.method === 'POST') {
        const input = await body(request);
        const brief =
          typeof input?.brief === 'string' ? input.brief.trim() : '';
        const count = Number(input?.episodeCount);
        if (
          !brief ||
          brief.length > 10000 ||
          !Number.isInteger(count) ||
          count < 1 ||
          count > 100
        )
          return json({ error: 'Isi brief dan 1–100 episode.' }, 400);
        let selectedStyles: string[];
        try {
          selectedStyles = resolveStyles(brief, input?.styles);
        } catch (error) {
          return json(
            {
              error:
                error instanceof Error ? error.message : 'Gaya tidak valid.',
            },
            400,
          );
        }
        const settings = await config();
        if (
          !settings.omniroute_base_url ||
          !(
            settings.omniroute_key_ciphertext ||
            process.env.VIDOO_OMNIROUTE_API_KEY
          )
        )
          return json(
            {
              error:
                'Isi URL dan API key OmniRoute di menu Api Key sebelum mengirim brief.',
            },
            400,
          );
        const requestedTaskId =
          typeof input?.taskId === 'string' ? input.taskId : '';
        const workspaceId =
          typeof input?.workspaceId === 'string' && input.workspaceId
            ? input.workspaceId
            : null;
        if (requestedTaskId && !/^[a-f0-9-]{36}$/.test(requestedTaskId))
          return json({ error: 'Task tidak valid.' }, 400);
        if (workspaceId && !/^[a-f0-9-]{36}$/.test(workspaceId))
          return json({ error: 'Workspace tidak valid.' }, 400);
        if (requestedTaskId) {
          const [task] =
            await db`SELECT id FROM tasks WHERE id = ${requestedTaskId} AND run_id IS NULL`;
          if (!task)
            return json(
              { error: 'Task ini sudah mempunyai run atau tidak ditemukan.' },
              400,
            );
        }
        const id = crypto.randomUUID();
        await db`INSERT INTO runs (id, brief, style, episode_count) VALUES (${id}, ${brief}, ${selectedStyles.join(',')}, ${count})`;
        const taskId = requestedTaskId || crypto.randomUUID();
        const title = brief.slice(0, 160);
        if (requestedTaskId)
          await db`UPDATE tasks SET run_id = ${id} WHERE id = ${taskId}`;
        else
          await db`INSERT INTO tasks (id, run_id, workspace_id, title) VALUES (${taskId}, ${id}, ${workspaceId}, ${title})`;
        void planRun(id, brief, selectedStyles, count);
        response = json({ id, taskId, status: 'planning' }, 202);
      } else if (
        /^\/runs\/[a-f0-9-]+\/images\/dispatch$/.test(url.pathname) &&
        request.method === 'POST'
      ) {
        const id=url.pathname.split('/')[2];
        const [run]=await db`SELECT id FROM runs WHERE id = ${id}`;
        if(!run) return json({error:'Run tidak ditemukan.'},404);
        void dispatchRunImages(id).catch(error=>console.error('[Vidoo] image dispatch failed',error instanceof Error?error.message:'unknown'));
        response=json({ok:true,provider:'omp-google-flow',status:'dispatching'},202);
      } else if (
        /^\/runs\/[a-f0-9-]+\/resume$/.test(url.pathname) &&
        request.method === 'POST'
      ) {
        const id=url.pathname.split('/')[2];
        const [run]=await db`SELECT id, brief, style, episode_count, status FROM runs WHERE id = ${id}`;
        if(!run) return json({error:'Run tidak ditemukan.'},404);
        const [context]=await db`SELECT run_id FROM planning_context WHERE run_id = ${id}`;
        if(!context) return json({error:'Tidak dapat melanjutkan: story bible dan registry checkpoint belum tersimpan untuk proyek ini.'},409);
        const [progress]=await db`SELECT stage FROM recovery_progress WHERE run_id = ${id}`;
        if(run.status!=='failed'&&!(run.status==='planning'&&progress?.stage==='Failed — Manual Review Required')) return json({error:'Hanya proyek gagal yang dapat dilanjutkan.'},409);
        if(run.status==='planning') {
          const resumed=await db`UPDATE recovery_progress SET stage = 'Resuming' WHERE run_id = ${id} AND stage = 'Failed — Manual Review Required'`;
          if(!resumed.affectedRows) return json({error:'Proyek sudah dilanjutkan.'},409);
        } else {
          const resumed=await db`UPDATE runs SET status = 'planning', error_message = NULL WHERE id = ${id} AND status = 'failed'`;
          if(!resumed.affectedRows) return json({error:'Proyek sudah dilanjutkan.'},409);
        }
        void planRun(id,String(run.brief),String(run.style).split(',').filter(Boolean),Number(run.episode_count));
        response=json({ok:true,status:'planning'},202);
      } else if (
        /^\/runs\/[a-f0-9-]+\/stop$/.test(url.pathname) &&
        request.method === 'POST'
      ) {
        const id = url.pathname.split('/')[2];
        await db`UPDATE runs SET status = 'failed', error_message = 'Proses dihentikan oleh pengguna.' WHERE id = ${id} AND status = 'planning'`;
        await db`UPDATE actions SET status = 'denied', error_message = 'Dihentikan.' WHERE run_id = ${id} AND status IN ('queued', 'running')`;
        response = json({ ok: true });
      } else if (
        /^\/image-jobs\/[a-f0-9-]+\/stop$/.test(url.pathname) &&
        request.method === 'POST'
      ) {
        const jobId = url.pathname.split('/')[2];
        await db`UPDATE image_jobs SET job_status = 'FAILED', error_message = 'Dihentikan oleh pengguna.' WHERE job_id = ${jobId} AND job_status IN ('QUEUED', 'SUBMITTING', 'SUBMITTED', 'GENERATING')`;
        response = json({ ok: true });
      } else if (
        url.pathname === '/image-jobs/clear' &&
        request.method === 'POST'
      ) {
        await db`DELETE FROM image_jobs`;
        response = json({ ok: true });
      } else if (
        /^\/runs\/[a-f0-9-]+$/.test(url.pathname) &&
        request.method === 'GET'
      ) {
        const run = await snapshot(url.pathname.split('/')[2]);
        response = run
          ? json(run)
          : json({ error: 'Run tidak ditemukan.' }, 404);
      } else if (
        /^\/actions\/[a-f0-9-]+\/dispatch-image$/.test(url.pathname) &&
        request.method === 'POST'
      ) {
        const id=url.pathname.split('/')[2];
        const [action]=await db`SELECT id, kind, status FROM actions WHERE id = ${id}`;
        if(!action) return json({error:'Aksi gambar tidak ditemukan.'},404);
        if(!['master_image','storyboard_image'].includes(String(action.kind))) return json({error:'Aksi ini bukan job gambar.'},400);
        if(!['allowed','failed','done'].includes(String(action.status))) return json({error:'Aksi gambar tidak siap dikirim.'},409);
        const regenerate=action.status==='done'||action.status==='failed';
        const queued = await db`UPDATE actions SET status = 'queued', error_message = NULL WHERE id = ${id} AND status = ${action.status}`;
        if (!queued.affectedRows) return json({ error: 'Aksi gambar sudah dijadwalkan.' }, 409);
        void executeAction(id, 'omp-google-flow', regenerate, 'queued').catch(error => console.error('[Vidoo] image dispatch failed', error));
        response=json({ok:true,provider:'omp-google-flow',status:'queued'},202);
      } else if (
        /^\/actions\/[a-f0-9-]+$/.test(url.pathname) &&
        request.method === 'PATCH'
      ) {
        const id = url.pathname.split('/')[2];
        const input = await body(request);
        if (!['allow', 'deny'].includes(input?.decision))
          return json({ error: 'Pilih allow atau deny.' }, 400);
        const next = input.decision === 'allow' ? 'allowed' : 'denied';
        await db`UPDATE actions SET status = ${next}, error_message = NULL WHERE id = ${id} AND status IN ('pending', 'failed', 'allowed')`;
        const [action] = await db`SELECT * FROM actions WHERE id = ${id}`;
        if (!action) return json({ error: 'Aksi tidak ditemukan.' }, 404);
        if (action.status === 'allowed') void executeAction(id);
        response = json({ ok: true, status: action.status });
      } else if (
        /^\/assets\/[A-Za-z0-9_-]+\.(png|jpg|jpeg)$/i.test(url.pathname) &&
        request.method === 'GET'
      ) {
        const filename = url.pathname.split('/')[2];
        const file = Bun.file(join(assetDir, filename));
        const ext = filename.split('.').pop()?.toLowerCase();
        const contentType = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : 'image/png';
        response = (await file.exists())
          ? new Response(file, { headers: { 'content-type': contentType } })
          : json({ error: 'Gambar tidak ditemukan.' }, 404);
      } else response = json({ error: 'Endpoint tidak ditemukan.' }, 404);
      for (const [key, value] of Object.entries(headers))
        response.headers.set(key, value);
      return response;
    } catch (error) {
      const response = json(
        { error: error instanceof Error ? error.message : 'Server error.' },
        500,
      );
      for (const [key, value] of Object.entries(headers))
        response.headers.set(key, value);
      return response;
    }
  },
});
for(const run of interruptedRuns) {
  const delay=run.stage==='Waiting for Provider'&&run.provider_resume_at?Math.max(0,Number(run.provider_resume_at)-Date.now()):0;
  schedulePlanningResume(String(run.id),String(run.brief),String(run.style).split(',').filter(Boolean),Number(run.episode_count),delay);
}
console.log(`Vidoo Bun backend listening on http://127.0.0.1:${port}`);

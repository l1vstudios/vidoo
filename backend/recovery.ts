import { createHash } from 'node:crypto';

export type RecoveryDiagnostic = {
  code:string; category:'continuity'|'state'|'asset'|'dialogue'|'timeline'|'provider'|'unknown';
  episode:number; shot:number; field?:string; eventId?:string; entityId?:string;
  previousState?:Record<string,string>; currentState?:Record<string,string>;
  validationRules:string[]; availableStrategies:string[];
  detail:string; strategy:'normalize'|'targeted'|'semantic'|'reconstruct'|'wait_provider';
};

export function classifyRecovery(error:unknown,episode:number,shot:number):RecoveryDiagnostic {
  const detail=error instanceof Error?error.message:String(error);
  const structuredCode=error&&typeof error==='object'&&'code' in error&&typeof error.code==='string'?error.code:undefined;
  const code=structuredCode||/^([A-Z][A-Z_0-9]+)(?::|\b)/.exec(detail)?.[1]||'UNKNOWN_RECOVERABLE';
  const category:RecoveryDiagnostic['category']=
    /CONTINUITY|LOCATION_CONFLICT/.test(code)?'continuity':
    /STATE|SNAPSHOT|MISSING_DATA/.test(code)?'state':
    /ASSET|CHARACTER_REFERENCE/.test(code)?'asset':
    /DIALOGUE|SPEAKER|ADDRESSEE/.test(code)?'dialogue':
    /ACTION|WINDOW|CONCURRENT|PANEL|CAMERA|VOCAL/.test(code)?'timeline':
    /PROVIDER|HTTP_|TIMEOUT|NETWORK|JSON/.test(code)?'provider':'unknown';
  const rest=detail.slice(code.length).replace(/^:\s*/,'');
  const field=/\b(?:worldState|stateAfter|actionEvents|dialogueTurns|locationRef|propRef|panels|camera|startState|endState)(?:\.[\w.]+)?/.exec(rest)?.[0];
  const eventId=/\b(?:EVT|ACT|AE)_[A-Z0-9_]+\b/i.exec(rest)?.[0];
  const entityId=/\b(?:CHAR|PROP|LOC)_[A-Z0-9_]+\b/i.exec(rest)?.[0];
  return {code,category,episode,shot,field,eventId,entityId,detail,
    validationRules:[code],availableStrategies:category==='provider'?['wait_provider','resume_checkpoint']:
      category==='continuity'?['canonical_reference','semantic_transition','reconstruct']:
      ['normalize','targeted','semantic','reconstruct'],
    strategy:category==='provider'?'wait_provider':category==='continuity'?'semantic':'targeted'};
}

export function recoveryFingerprint(diagnostic:RecoveryDiagnostic,candidate:unknown,strategy:string):string {
  const canonical=(value:unknown):unknown=>Array.isArray(value)?value.map(canonical):
    value&&typeof value==='object'?Object.fromEntries(Object.entries(value).sort(([a],[b])=>a.localeCompare(b)).map(([key,entry])=>[key,canonical(entry)])):value;
  return createHash('sha256').update(JSON.stringify(canonical({code:diagnostic.code,field:diagnostic.field,
    entityId:diagnostic.entityId,eventId:diagnostic.eventId,detail:diagnostic.detail,
    previousState:diagnostic.previousState,currentState:diagnostic.currentState,candidate,strategy}))).digest('hex');
}

export function retryAfterMs(header:string|null,now=Date.now()):number|undefined {
  if(!header) return undefined;
  const seconds=Number(header);
  const ms=Number.isFinite(seconds)?seconds*1000:Date.parse(header)-now;
  return Number.isFinite(ms)?Math.max(0,ms):undefined;
}

export function imageJobIdentity(assetId:string,prompt:string,references:string[],aspectRatio:string,model='Nano Banana 3',resolution='Standard') {
  const promptHash=createHash('sha256').update(JSON.stringify({assetId,prompt,references,aspectRatio,model,resolution})).digest('hex');
  return {promptHash,logicalRequestId:`${assetId}-${promptHash.slice(0,24)}`};
}

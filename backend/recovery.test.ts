import {test,expect} from 'bun:test';
import {buildShotPlan,compileOmniPromptFromPlan,dialogueTimingBudgets,DirectorValidationError,normalizeShotForRecovery,reconcileLocation,resolveShotAssets,resolveCanonicalCharacterId,scheduleDialogueEvents,type ShotDraft,type ShotPlan,type MasterAsset} from './director';
import {classifyRecovery,imageJobIdentity,recoveryFingerprint,retryAfterMs} from './recovery';

const locations:MasterAsset[]=[
  {id:'LOC_LIVING_ROOM_01',name:'Living room',description:'Living room opens through a doorway to the foyer.'},
  {id:'LOC_FOYER_ENTRANCEWAY_01',name:'Foyer entranceway',description:'Foyer connects to the living room through the same doorway.'},
  {id:'LOC_OFFICE_01',name:'Office',description:'A separate office.'},
];
const previous={locationRef:locations[0].id,endState:'CHAR_SISKA_01_POSITION: by living room doorway',
  finalWorldState:{CHAR_SISKA_01_POSITION:'by living room doorway',CHAR_SISKA_01_WARDROBE:'blue coat',LIGHTING_STATE:'warm'}} as unknown as ShotPlan;
function shot(locationRef=locations[1].id):ShotDraft {
  return {storyChange:'Siska leaves the living room and enters the foyer',storyboard:'Siska steps from Living room through doorway into Foyer entranceway',
    action:'Siska walks through doorway from Living room to Foyer entranceway',dialogue:'',camera:'Tracking shot',
    beats:Array.from({length:8},(_,second)=>({second,action:'Siska moves through the doorway',speaker:'',dialogue:''})),
    dialogueTurns:[],panels:Array.from({length:5},(_,i)=>({panelIndex:i+1,startTime:i*1.6,endTime:(i+1)*1.6,description:'Siska crossing the threshold'})),
    locationRef,continuity:'CONTINUOUS',worldState:{CHAR_SISKA_01_POSITION:'entering foyer',LIGHTING_STATE:'cool'},
    actionEvents:[{id:'EVT_STEP_FORWARD',startMs:0,endMs:8000,description:'Siska steps through the doorway into foyer',stateAfter:{CHAR_SISKA_01_POSITION:'beside foyer mirror'}}]};
}

test('connected living room to foyer keeps wardrobe but resets local state',()=>{
  const normalized=normalizeShotForRecovery(shot(),8,previous,[],locations);
  expect(normalized.continuity).toBe('CONNECTED_TRANSITION');
  expect(normalized.worldState?.CHAR_SISKA_01_WARDROBE).toBe('blue coat');
  expect(normalized.worldState?.CHAR_SISKA_01_POSITION).toBe('entering foyer');
  expect(normalized.worldState?.LIGHTING_STATE).toBe('cool');
  const plan=buildShotPlan(normalized,1,6,8,[],previous,locations);
  expect(plan.finalWorldState?.CHAR_SISKA_01_POSITION).toBe('beside foyer mirror');
  const prompt=compileOmniPromptFromPlan(plan);
  expect(prompt).toContain('8s, 9:16');
  expect(prompt).toContain('@LOC_FOYER_ENTRANCEWAY_01');
  expect(prompt).toContain('beside foyer mirror');
});

test('scripted new scene keeps persistent wardrobe',()=>{
  const current={...shot(locations[2].id),continuity:'NEW_SCENE' as const,storyChange:'New scene in Office',worldState:{CHAR_SISKA_01_POSITION:'at office desk',LIGHTING_STATE:'office fluorescent'}};
  const normalized=normalizeShotForRecovery(current,8,previous,[],locations);
  expect(normalized.worldState?.CHAR_SISKA_01_WARDROBE).toBe('blue coat');
  expect(normalized.worldState?.CHAR_SISKA_01_POSITION).toBe('at office desk');
});

test('accidental location ID is corrected only when story stays in the previous room',()=>{
  const current={...shot(),storyChange:'Siska studies the living room wall',storyboard:'Siska stays in Living room',action:'Siska stands still',beats:[]};
  expect(reconcileLocation(current,previous,locations).locationRef).toBe(previous.locationRef);
});

test('unsupported and ambiguous changes stay errors',()=>{
  expect(()=>reconcileLocation({...shot(locations[2].id),storyChange:'Siska is in Office',storyboard:'Siska waits',action:'Siska waits'},previous,locations)).toThrow('CONTINUITY_LOCATION_CONFLICT');
  expect(()=>reconcileLocation(shot('LOC_UNKNOWN_01'),previous,locations)).toThrow('CONTINUITY_LOCATION_CONFLICT');
});

test('same registered location retains continuous classification',()=>{
  expect(reconcileLocation({...shot(previous.locationRef),continuity:'CONNECTED_TRANSITION'},previous,locations).continuity).toBe('CONTINUOUS');
});

test('front-door threshold supports living room to terrace handoff without naming both rooms',()=>{
  const rooms:MasterAsset[]=[
    {id:'LOC_RUANG_TAMU_MEWAH_01',name:'Ruang Tamu Mewah',description:'Ruang tamu dengan sofa kulit.'},
    {id:'LOC_TERAS_DEPAN_RUMAH_MEWAH_01',name:'Teras Depan Rumah Mewah',description:'Teras basah dengan front door kayu.'},
  ];
  const prior={locationRef:rooms[0].id,finalWorldState:{RANIA_POSISI:'Berdiri di ambang pintu'},
    actionEvents:[{id:'EVT_DOOR',startMs:800,endMs:4000,description:'Siti mendorong Rania dan membuka pintu utama lebar-lebar.'}]} as unknown as ShotPlan;
  const current={...shot(rooms[1].id),storyChange:'Pintu ditutup di depan Rania di bawah hujan.',
    action:'Pintu terbanting di hadapan Rania yang jatuh di teras basah.',beats:[]};
  expect(reconcileLocation(current,prior,rooms).continuity).toBe('CONNECTED_TRANSITION');
  expect(()=>reconcileLocation({...current,action:'Pintu terbanting di ruang lain.',storyChange:'Rania terdiam.'},prior,rooms)).toThrow('CONTINUITY_LOCATION_CONFLICT');
});

test('diagnostic and fingerprint distinguish repeated candidates',()=>{
  const diagnostic=classifyRecovery(new Error('MISSING_DATA: EVT_STEP_FORWARD.Siska'),1,6);
  expect(diagnostic.eventId).toBe('EVT_STEP_FORWARD');
  expect(diagnostic.category).toBe('state');
  expect(recoveryFingerprint(diagnostic,{a:1},'targeted')).toBe(recoveryFingerprint(diagnostic,{a:1},'targeted'));
  expect(recoveryFingerprint(diagnostic,{a:1},'targeted')).not.toBe(recoveryFingerprint(diagnostic,{a:2},'targeted'));
  expect(recoveryFingerprint(diagnostic,{a:1,b:2},'targeted')).toBe(recoveryFingerprint(diagnostic,{b:2,a:1},'targeted'));
  expect(retryAfterMs('2')).toBe(2000);
  expect(retryAfterMs('Sat, 26 Dec 2026 00:00:02 GMT',Date.parse('Sat, 26 Dec 2026 00:00:00 GMT'))).toBe(2000);
  expect(classifyRecovery(new DirectorValidationError('CONTINUITY_LOCATION_CONFLICT','LOC_FOYER_ENTRANCEWAY_01'),1,6).code).toBe('CONTINUITY_LOCATION_CONFLICT');
});

test('nested state and scalar values normalize without inventing fields',()=>{
  const current=shot();
  current.worldState={CHAR_SISKA_01:{POSITION:'doorway',VISIBLE:true} as unknown as string,LIGHTING_STATE:42 as unknown as string};
  current.actionEvents![0].stateAfter={CHAR_SISKA_01:{POSITION:'inside'} as unknown as string};
  const normalized=normalizeShotForRecovery(current,8);
  expect(normalized.worldState?.CHAR_SISKA_01_POSITION).toBe('doorway');
  expect(normalized.worldState?.CHAR_SISKA_01_VISIBLE).toBe('true');
  expect(normalized.worldState?.LIGHTING_STATE).toBe('42');
  expect(normalized.actionEvents?.[0].stateAfter?.CHAR_SISKA_01_POSITION).toBe('inside');
});

test('empty and null state values remain validation errors',()=>{
  for(const value of ['',null]) {
    const current=shot();
    current.worldState={CHAR_SISKA_01_POSITION:value as string};
    expect(()=>normalizeShotForRecovery(current,8)).toThrow('MISSING_STATE_VALUE');
  }
});

test('string millisecond timestamps normalize to integers',()=>{
  const current=shot();
  current.actionEvents![0].startMs='0' as unknown as number;
  current.actionEvents![0].endMs='8000' as unknown as number;
  expect(normalizeShotForRecovery(current,8).actionEvents?.[0].endMs).toBe(8000);
});

test('missing action delta requires a repair',()=>{
  const current=shot();
  delete current.actionEvents![0].stateAfter;
  expect(()=>normalizeShotForRecovery(current,8)).toThrow('INVALID_STATE_TRANSITION');
});

test('equivalent property and location names resolve to registered IDs',()=>{
  const bible={visualBible:'Bright foyer',characters:[],locations,properties:[{id:'PROP_KEY_01',name:'Key',description:'Brass key'}]};
  const resolved=resolveShotAssets({...shot(),locationRef:'  foyer entranceway  ',propRef:' key '},bible);
  expect(resolved.locationRef).toBe('LOC_FOYER_ENTRANCEWAY_01');
  expect(resolved.propRef).toContain('PROP_KEY_01');
  expect(()=>resolveShotAssets({...shot(),locationRef:'Unknown room'},bible)).toThrow('INVALID_ASSET_REFERENCE');
});

test('character aliases require an exact registered identity',()=>{
  const roster=[{name:'Siska',description:'Lead'}];
  expect(resolveCanonicalCharacterId(' @char_siska_01 ',roster)).toBe('CHAR_SISKA_01');
  expect(()=>resolveCanonicalCharacterId('Siskaa',roster)).toThrow('INVALID_CHARACTER_REFERENCE');
});

test('concurrent writes to one state key are rejected',()=>{
  const current=shot();
  current.actionEvents!.push({id:'EVT_OTHER',startMs:1000,endMs:4000,description:'Siska steps back',stateAfter:{CHAR_SISKA_01_POSITION:'behind door'}});
  expect(()=>buildShotPlan(current,1,1,8,[])).toThrow('CONCURRENT_STATE_WRITE');
});

test('scripted light change updates light state without altering other dimensions',()=>{
  const current=shot();
  current.worldState={CHAR_SISKA_01_POSITION:'at door',LIGHTING_STATE:'warm'};
  current.actionEvents=[{id:'EVT_LIGHT',startMs:1000,endMs:3000,description:'Siska flips the wall switch',stateAfter:{LIGHTING_STATE:'dark'}}];
  const plan=buildShotPlan(current,1,1,8,[]);
  expect(plan.finalWorldState?.LIGHTING_STATE).toBe('dark');
  expect(plan.finalWorldState?.CHAR_SISKA_01_POSITION).toBe('at door');
});

test('same Google Flow input has one logical identity; changed storyboard input has a new version',()=>{
  const first=imageJobIdentity('shot-1','foyer storyboard',['master.png'],'9:16');
  expect(imageJobIdentity('shot-1','foyer storyboard',['master.png'],'9:16')).toEqual(first);
  expect(imageJobIdentity('shot-1','revised foyer storyboard',['master.png'],'9:16').logicalRequestId).not.toBe(first.logicalRequestId);
  expect(imageJobIdentity('shot-1','foyer storyboard',['new-master.png'],'9:16').logicalRequestId).not.toBe(first.logicalRequestId);
  expect(imageJobIdentity('shot-1','foyer storyboard',['master.png'],'9:16','Nano Banana 2.1','1K').logicalRequestId).not.toBe(first.logicalRequestId);
});

test('dialogue repair computes budgets from causal start times',()=>{
  const turns=[{speaker:'Rian',addressee:'Siti',line:'Itu surat palsu!',startMs:2800},{speaker:'Dewi',addressee:'Siti',line:'Panggil polisi!',startMs:5500}];
  const budgets=dialogueTimingBudgets(turns,8);
  expect(budgets[0].maxSpeechMs).toBe(2580);
  expect(budgets[1].maxSpeechMs).toBe(2250);
});

test('scheduler safely clamps or schedules dialogue when start times exceed latest feasible bounds', () => {
  const turns=[{speaker:'Rian',addressee:'Siti',line:'Ini palsu!',startMs:7000},{speaker:'Dewi',addressee:'Siti',line:'Panggil polisi!',startMs:7400}];
  const events = scheduleDialogueEvents(turns,8,['Rian','Dewi','Siti']);
  expect(events.length).toBe(2);
  expect(events[0].startTimeMs).toBeLessThanOrEqual(7000);
});

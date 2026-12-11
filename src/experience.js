// Extras are separate from campaign saves. The original Hint remains unlimited.
export function restoreExtras(raw) {
  const count = Number.isInteger(raw?.assists) ? Math.max(0,Math.min(999,raw.assists)) : 3;
  return {version:1,assists:count,receipts:Array.isArray(raw?.receipts)?raw.receipts.filter(v=>typeof v==='string').slice(-200):[],milestones:Array.isArray(raw?.milestones)?raw.milestones.filter(v=>typeof v==='string').slice(-20):[]};
}
export function earnAssist(state,receipt) {
  if(typeof receipt!=='string'||!receipt||state.receipts.includes(receipt))return state;
  return {...state,assists:Math.min(999,state.assists+1),receipts:[...state.receipts,receipt].slice(-200)};
}
export function spendAssist(state,adFree=false) {
  if(adFree)return state;
  return state.assists>0?{...state,assists:state.assists-1}:null;
}
export function chapterMilestone(state,levels,completed,phase) {
  const finished=levels.map((l,i)=>({l,i})).filter(({l})=>l.phase===phase).every(({i})=>completed.has(i));
  const id=`phase-${phase}`;
  if(!finished||state.milestones.includes(id))return state;
  return {...state,assists:Math.min(999,state.assists+3),milestones:[...state.milestones,id]};
}
// A reward is earned only by the SDK's reward callback. Dismiss/failure never pays.
// Requests are serialized and bound to a fresh receipt, including duplicate callbacks.
export function createRewardSession({provider,onReward,onState=()=>{}}) {
  let busy=false;
  return {get busy(){return busy;},async watch(){
    if(busy||!provider)return {status:'unavailable'};
    busy=true;onState(true);let earned=false,active=true;
    const receipt=`reward-${globalThis.crypto?.randomUUID?.()??`${Date.now()}-${Math.random()}`}`;
    try {
      await provider.showRewarded({onEarned:()=>{if(active&&!earned){onReward(receipt);earned=true;}}});
      return {status:earned?'earned':'dismissed'};
    } catch {return {status:earned?'earned':'unavailable'};}
    finally {active=false;busy=false;onState(false);}
  }};
}
export function parseBackup(text,levels) {
  if(typeof text!=='string'||text.length>8*1024*1024)throw Error('Choose a bentoad progress file smaller than 8 MB.');
  let data;try{data=JSON.parse(text);}catch{throw Error('That file is not a readable progress backup.');}
  const save=data?.kind==='bentoad-progress'?data.campaign:data;
  const known=new Set(levels.map(l=>l.id));
  if(save?.version!==3||!known.has(save.currentId)||!Array.isArray(save.completedIds)||save.completedIds.some(id=>!known.has(id)))throw Error('That file does not contain compatible bentoad progress.');
  return {campaign:save,extras:restoreExtras(data?.extras)};
}
export function mergeBackup(current,incoming,levels) {
  // Merge earned progress; keep current unfinished boards when both contain one.
  const ids=new Map(levels.map((l,i)=>[l.id,i]));
  const completedIds=[...new Set([...(current.completedIds??[]),...(incoming.completedIds??[])])].filter(id=>ids.has(id));
  const furthest=Math.max(ids.get(current.unlockedId)??0,ids.get(incoming.unlockedId)??0,...completedIds.map(id=>Math.min(levels.length-1,ids.get(id)+1)));
  return {...current,version:3,completedIds,unlockedId:levels[furthest].id,boards:{...incoming.boards,...current.boards}};
}

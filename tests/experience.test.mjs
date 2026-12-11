import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {restoreExtras,earnAssist,spendAssist,chapterMilestone,createRewardSession,parseBackup,mergeBackup} from '../src/experience.js';
import {readLevel,restoreCampaign,campaignSave,restoreArrangement,restoreHistory} from '../src/engine.js';
import {createNativeAds} from '../native/ads.js';
const raw=JSON.parse(readFileSync(new URL('../src/levels.json',import.meta.url))),levels=raw.map(readLevel);
const old=JSON.parse(readFileSync(new URL('./fixtures/campaign-100.json',import.meta.url)));
let checks=0;const check=(v,m)=>{assert.ok(v,m);checks++;};
for(const original of old){const now=raw.find(l=>l.id===original.id);assert.deepEqual(now,original,'All original 100 puzzle identities, shapes, titles and phases retained');checks++;}
for(let count=0;count<=100;count++){
 const l=readLevel(old[Math.min(count,99)]),blank={placements:l.pieces.map(()=>null),rotations:l.pieces.map(()=>0)};
 const partial={version:2,...blank,placements:l.pieces.map((p,id)=>id===0?{...p.solution}:null),history:[blank]};
 const save={version:3,currentId:l.id,unlockedId:l.id,completedIds:old.slice(0,count).map(l=>l.id),boards:{[l.id]:partial},sound:false};
 const restored=restoreCampaign(save,levels);check(restored.completed.size===count,'100 to 300 migration preserves completed count');check(levels[restored.levelIndex].id===l.id,'Current square retains identity after renumbering');
 assert.deepEqual(restoreArrangement(levels[restored.levelIndex],restored.boards[l.id]).placements,partial.placements);checks++;
 assert.deepEqual(restoreHistory(levels[restored.levelIndex],restored.boards[l.id]),[blank]);checks++;
 const next=campaignSave(levels,{...restored,sound:false});assert.deepEqual(new Set(next.completedIds),new Set(save.completedIds));checks++;
}
let extras=restoreExtras(null);check(extras.assists===3);check(restoreExtras({assists:-3}).assists===0);check(restoreExtras({assists:Infinity}).assists===3);
extras=earnAssist(extras,'receipt');check(extras.assists===4);check(earnAssist(extras,'receipt')===extras,'Duplicate rewards never pay twice');check(spendAssist(extras).assists===3);check(spendAssist({...extras,assists:0})===null);check(spendAssist(extras,true)===extras,'Ad-free entitlement includes unlimited assists');
const fullPhase=new Set(levels.map((l,i)=>l.phase===1?i:-1).filter(i=>i>=0));const bonus=chapterMilestone(extras,levels,fullPhase,1);check(bonus.assists===7);check(chapterMilestone(bonus,levels,fullPhase,1)===bonus,'Phase bonus is earned once');
let callback,end;let rewards=0,states=[];
const session=createRewardSession({provider:{showRewarded:({onEarned})=>{callback=onEarned;return new Promise(r=>end=r);}},onReward:()=>rewards++,onState:s=>states.push(s)});
const watching=session.watch();check(session.busy);check((await session.watch()).status==='unavailable','Rapid repeated taps do not open multiple ads');callback();callback();check(rewards===1);check(session.busy,'Reward alone does not unblock a still-open ad');end();check((await watching).status==='earned');check(!session.busy);assert.deepEqual(states,[true,false]);checks++;
callback();check(rewards===1,'Late callbacks cannot grant again after a closed session');
const skipped=createRewardSession({provider:{showRewarded:async()=>{}},onReward:()=>rewards++});check((await skipped.watch()).status==='dismissed');check(rewards===1);
const failed=createRewardSession({provider:{showRewarded:async()=>{throw Error('No fill');}},onReward:()=>rewards++});check((await failed.watch()).status==='unavailable');check(rewards===1);
const diskFailure=createRewardSession({provider:{showRewarded:async({onEarned})=>onEarned()},onReward:()=>{throw Error('disk full');}});check((await diskFailure.watch()).status==='unavailable','Storage failures cannot claim the reward was saved');
const events={Rewarded:'reward',Dismissed:'dismiss',FailedToShow:'fail'};
for(const mode of ['earned','skipped','no-fill','show-failed','consent-denied','timeout']){
 let listeners={},removed=0,paid=0,shown=0;
 const sdk={addListener:async(name,callback)=>{listeners[name]=callback;return {remove:async()=>removed++};},prepareRewardVideoAd:async options=>{check(options.isTesting===true);if(mode==='no-fill')throw Error('No fill');},showRewardVideoAd:async()=>{shown++;queueMicrotask(()=>{if(mode==='earned'){listeners.reward({amount:1});listeners.reward({amount:1});listeners.dismiss();}if(mode==='skipped')listeners.dismiss();if(mode==='show-failed')listeners.fail({message:'Failed'});});return mode==='earned'?{amount:1}:{};}};
 const native=createNativeAds({sdk,events,config:{testing:true,iosRewardedId:'test-ios',androidRewardedId:'test-android'},platform:'ios',consent:async()=>{if(mode==='consent-denied')throw Error('consent');},timeoutMs:10});
 const s=createRewardSession({provider:native,onReward:()=>paid++});const result=await s.watch();
 check(result.status===(mode==='earned'?'earned':mode==='skipped'?'dismissed':'unavailable'),`Native lifecycle ${mode}`);check(paid===(mode==='earned'?1:0));check(removed===(mode==='consent-denied'?0:3),'All native event listeners are removed');check(!s.busy);
 if(mode==='consent-denied')check(shown===0,'Consent denial never requests or shows an ad');
}
const current={version:3,currentId:levels[0].id,unlockedId:levels[1].id,completedIds:[levels[0].id],boards:{[levels[0].id]:{current:true}},sound:false};
const incoming={version:3,currentId:levels[10].id,unlockedId:levels[10].id,completedIds:[levels[2].id],boards:{[levels[0].id]:{old:true},[levels[10].id]:{other:true}}};
const parsed=parseBackup(JSON.stringify({kind:'bentoad-progress',campaign:incoming}),levels);const merged=mergeBackup(current,parsed.campaign,levels);
check(merged.completedIds.length===2);check(merged.boards[levels[0].id].current);check(merged.boards[levels[10].id].other);check(merged.sound===false);check(merged.currentId===current.currentId);
assert.throws(()=>parseBackup('{broken',levels));assert.throws(()=>parseBackup(JSON.stringify({version:3,currentId:'unknown',completedIds:[]}),levels));assert.throws(()=>parseBackup('x'.repeat(8*1024*1024+1),levels));checks+=3;
console.log(JSON.stringify({experience_checks:checks,existing_puzzles_retained:100,expanded_save_migrations:101,native_reward_lifecycles:6,status:'passed'}));

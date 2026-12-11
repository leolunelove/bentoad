// Injected SDK keeps lifecycle tests independent of an actual ad network.
export function createNativeAds({sdk,events,config,platform,consent,timeoutMs=120000}) {
 return {async showRewarded({onEarned}){
  await consent();let handles=[],timer,settled=false,rewardError=null,finish;
  const dismissed=new Promise((resolve,reject)=>{finish=error=>{if(settled)return;settled=true;clearTimeout(timer);error?reject(error):resolve();};});
  dismissed.catch(()=>{});
  try{
   handles.push(await sdk.addListener(events.Rewarded,reward=>{if(!settled&&reward?.amount>0)try{onEarned();}catch(error){rewardError=error;}}));
   handles.push(await sdk.addListener(events.Dismissed,()=>finish(rewardError)));
   handles.push(await sdk.addListener(events.FailedToShow,error=>finish(Error(error?.message||'Ad unavailable'))));
   timer=setTimeout(()=>finish(Error('Ad unavailable')),timeoutMs);
   await Promise.race([sdk.prepareRewardVideoAd({adId:platform==='ios'?config.iosRewardedId:config.androidRewardedId,isTesting:config.testing,npa:true}),dismissed.then(()=>{throw Error('Ad cancelled');})]);
   // The SDK show promise represents reward. Wait for dismissal before unblocking.
   sdk.showRewardVideoAd().then(reward=>{if(!settled&&reward?.amount>0)try{onEarned();}catch(error){rewardError=error;}}).catch(error=>finish(error));
   await dismissed;
  } finally {settled=true;clearTimeout(timer);await Promise.allSettled(handles.map(handle=>handle.remove()));}
 }};
}

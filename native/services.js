import {Capacitor} from '@capacitor/core';
import {AdMob,RewardAdPluginEvents,AdmobConsentStatus,MaxAdContentRating} from '@capacitor-community/admob';
import {Filesystem,Directory,Encoding} from '@capacitor/filesystem';
import {Share} from '@capacitor/share';
import {Purchases,PRODUCT_CATEGORY} from '@revenuecat/purchases-capacitor';
import config from './services.config.json';
import {createNativeAds} from './ads.js';
if(Capacitor.isNativePlatform()){
 const platform=Capacitor.getPlatform(),services={};window.bentoadServices=services;
 let purchaseReady=null,product=null;
 services.exportBackup=async text=>{const {uri}=await Filesystem.writeFile({path:'bentoad-progress.json',data:text,directory:Directory.Cache,encoding:Encoding.UTF8});await Share.share({title:'My bentoad journey',files:[uri],dialogTitle:'Save your bentoad progress'});};
 async function store(){
  if(!config.purchases.enabled)return;
  if(!purchaseReady)purchaseReady=(async()=>{
   await Purchases.configure({apiKey:platform==='ios'?config.purchases.iosPublicKey:config.purchases.androidPublicKey});
   await Purchases.addCustomerInfoUpdateListener(()=>window.dispatchEvent(new Event('bentoad-entitlements-changed')));
  })().catch(error=>{purchaseReady=null;throw error;});
  return purchaseReady;
 }
 services.entitlements=async()=>{
  if(!config.purchases.enabled)return {adFree:false};
  await store();const {customerInfo}=await Purchases.getCustomerInfo();return {adFree:!!customerInfo.entitlements.active[config.purchases.entitlement]};
 };
 if(config.purchases.enabled){
  services.restorePurchases=async()=>{await store();await Purchases.restorePurchases();};
  services.refreshProducts=async()=>{await store();const result=await Purchases.getProducts({productIdentifiers:[config.purchases.productId],type:PRODUCT_CATEGORY.NON_SUBSCRIPTION});product=result.products[0]??null;if(product){services.productLabel=`Go ad-free · ${product.priceString}`;services.purchase=async()=>{await Purchases.purchaseStoreProduct({product});};}};
  services.refreshProducts().catch(()=>{});
 }
 if(config.ads.enabled){
  let consentInfo=AdMob.requestConsentInfo().catch(()=>null),initialized=false;
  async function consent(){
   const paid=await services.entitlements();if(paid.adFree)throw Error('Ad-free entitlement active');
   let info=await consentInfo;if(!info)info=await AdMob.requestConsentInfo();
   if(info.status===AdmobConsentStatus.REQUIRED&&info.isConsentFormAvailable)info=await AdMob.showConsentForm();
   if(!info.canRequestAds)throw Error('Ads unavailable for current privacy choices');
   if(!initialized){await AdMob.initialize({initializeForTesting:config.ads.testing,maxAdContentRating:MaxAdContentRating.General});initialized=true;}
  }
  const ads=createNativeAds({sdk:AdMob,events:RewardAdPluginEvents,config:config.ads,platform,consent});
  services.ads={async showRewarded(options){window.dispatchEvent(new Event('bentoad-ad-start'));try{return await ads.showRewarded(options);}finally{window.dispatchEvent(new Event('bentoad-ad-end'));}}};
  services.privacyOptions=async()=>{await AdMob.showPrivacyOptionsForm();consentInfo=AdMob.requestConsentInfo();await consentInfo;};
 }
}

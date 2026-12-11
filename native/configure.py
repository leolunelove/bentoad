from pathlib import Path
import json,plistlib
from PIL import Image
root=Path(__file__).resolve().parent
config=json.loads((root/'services.config.json').read_text())
ios=root/'ios/App/App';android=root/'android/app/src/main'
if ios.exists():
 p=ios/'Info.plist';d=plistlib.loads(p.read_bytes());d['GADApplicationIdentifier']=config['ads']['iosAppId'];p.write_bytes(plistlib.dumps(d,sort_keys=False))
 privacy={'NSPrivacyAccessedAPITypes':[{'NSPrivacyAccessedAPIType':'NSPrivacyAccessedAPICategoryFileTimestamp','NSPrivacyAccessedAPITypeReasons':['C617.1']}]}
 (ios/'PrivacyInfo.xcprivacy').write_bytes(plistlib.dumps(privacy))
 p=root/'ios/App/App.xcodeproj/project.pbxproj';s=p.read_text()
 if 'PrivacyInfo.xcprivacy' not in s:
  s=s.replace('/* Begin PBXBuildFile section */','/* Begin PBXBuildFile section */\n\t\tBEE000000000000000000001 /* PrivacyInfo.xcprivacy in Resources */ = {isa = PBXBuildFile; fileRef = BEE000000000000000000002 /* PrivacyInfo.xcprivacy */; };')
  s=s.replace('/* Begin PBXFileReference section */','/* Begin PBXFileReference section */\n\t\tBEE000000000000000000002 /* PrivacyInfo.xcprivacy */ = {isa = PBXFileReference; lastKnownFileType = text.xml; path = PrivacyInfo.xcprivacy; sourceTree = "<group>"; };')
  s=s.replace('504EC3071FED79650016851F /* AppDelegate.swift */,','504EC3071FED79650016851F /* AppDelegate.swift */,\n\t\t\t\tBEE000000000000000000002 /* PrivacyInfo.xcprivacy */,')
  s=s.replace('504EC30F1FED79650016851F /* Assets.xcassets in Resources */,','504EC30F1FED79650016851F /* Assets.xcassets in Resources */,\n\t\t\t\tBEE000000000000000000001 /* PrivacyInfo.xcprivacy in Resources */,')
 s=s.replace('MARKETING_VERSION = 1.0;', 'MARKETING_VERSION = 2.0.0;');p.write_text(s)
if android.exists():
 p=android/'AndroidManifest.xml';s=p.read_text()
 import re
 s=re.sub(r'\s*<meta-data android:name="com.google.android.gms.ads.APPLICATION_ID"[^>]*/>','',s)
 s=s.replace('android:launchMode="singleTask"','android:launchMode="singleTop"')
 s=s.replace('<activity',f'<meta-data android:name="com.google.android.gms.ads.APPLICATION_ID" android:value="{config["ads"]["androidAppId"]}"/>\n\n        <activity',1);p.write_text(s)
 p=root/'android/app/build.gradle';s=p.read_text().replace('versionName "1.0"','versionName "2.0.0"');p.write_text(s)
icon=root/'scripts/icon-1024.png'
if icon.exists():
 im=Image.open(icon).convert('RGB')
 if ios.exists():im.save(ios/'Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png')
 for density,size in [('mdpi',48),('hdpi',72),('xhdpi',96),('xxhdpi',144),('xxxhdpi',192)]:
  dest=android/'res'/f'mipmap-{density}';dest.mkdir(parents=True,exist_ok=True)
  for name in ('ic_launcher','ic_launcher_round'):im.resize((size,size),Image.LANCZOS).save(dest/f'{name}.png')
  # Keep the existing adaptive background; foreground has a safe inset.
  canvas=Image.new('RGBA',(size*108//48,)*2,(0,0,0,0));fg=Image.open(icon).convert('RGBA').resize((size*62//48,)*2,Image.LANCZOS);offset=(canvas.width-fg.width)//2;canvas.alpha_composite(fg,(offset,offset));canvas.save(dest/'ic_launcher_foreground.png')
print('Configured native app IDs, privacy reason and release assets. Test advertising:',config['ads']['testing'])
# Replace generated framework splash artwork with the approved identity.
if icon.exists():
 for dest in list((ios/'Assets.xcassets/Splash.imageset').glob('*.png'))+list((android/'res').glob('drawable*/splash.png')):
  old=Image.open(dest);w,h=old.size;canvas=Image.new('RGB',(w,h),'#f6f6f1');side=max(48,int(min(w,h)*.12));mark=im.resize((side,side),Image.LANCZOS);canvas.paste(mark,((w-side)//2,(h-side)//2));canvas.save(dest)
 p=android/'res/values/ic_launcher_background.xml'
 if p.exists():p.write_text('<?xml version="1.0" encoding="utf-8"?><resources><color name="ic_launcher_background">#5872c2</color></resources>\n')

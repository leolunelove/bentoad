const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const icons={
  settings:'<path d="M9 3h6l1 3 3 1 2 5-2 5-3 1-1 3H9l-1-3-3-1-2-5 2-5 3-1 1-3Z"/><circle cx="12" cy="12" r="3"/>',
  sound:'<path d="M11 4 6 8H3v8h3l5 4V4Z"/><path d="M15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  muted:'<path d="M11 4 6 8H3v8h3l5 4V4Z"/><path d="m16 9 6 6m0-6-6 6"/>',
  help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 4 2c-1 .65-1.5 1-1.5 2.5M12 17h.01"/>',
  undo:'<path d="m8 4-5 5 5 5M3 9h11a6 6 0 0 1 0 12h-3"/>',
  hint:'<path d="M9 18h6m-5 3h4M8 14a6 6 0 1 1 8 0c-1 1-1 2-1 2H9s0-1-1-2Z"/>',
  restart:'<path d="M3 4v6h6M3.5 10a8.5 8.5 0 1 1 .6 7"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',
  next:'<path d="M3 12h18m-7-7 7 7-7 7"/>'
};
const icon=name=>`<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name]}</svg>`;
const colors=[['#7caaa0','#5c9187','#507e73','sage'],['#e5ba79','#d5a35d','#b98b4a','honey'],['#e7a18a','#d7866e','#bb705c','peach'],['#9ca9cc','#7e8fb6','#6d7fa3','periwinkle'],['#bac18b','#9eaa72','#87945b','olive'],['#c5a9bd','#ae8fa7','#997a93','mauve'],['#82aeb9','#6595a2','#56818b','blue'],['#d79cb0','#bb788e','#9d6074','rose'],['#b3b6aa','#929b8b','#7b8874','stone']];
const levels=LEVEL_DATA.map(readLevel);
const phaseFor=index=>PHASES[levels[index].phase-1];
const demo=BUILD_MODE==='demo';
const playerSaveKey=demo?'bentoad-demo-v1':'squared-save-v1';
// Session-only release playtests start from a copy and never write player progress.
const playtest=new URLSearchParams(location.search).get('playtest')==='1';
const key=playtest?(demo?'bentoad-demo-playtest-v1':'squared-playtest-v1'):playerSaveKey,gameStorage=()=>playtest?sessionStorage:localStorage;
const transferResult=demo?{}:await importLegacyProgress({levels,storage:gameStorage,key,playtest});let saved={};
try{saved=JSON.parse(gameStorage().getItem(key)||(playtest?localStorage.getItem(playerSaveKey):null)||'{}')??{};}catch{}
if(!demo&&!playtest){try{const trial=JSON.parse(localStorage.getItem('bentoad-demo-v1')||'null');if(trial?.version===3)saved=saved.version===3?mergeBackup(saved,trial,levels):trial;}catch{}}
let {completed,unlocked,levelIndex,boards,migrated}=restoreCampaign(saved,levels);
let sound=saved.sound!==false,level,placements=[],rotations=[],history=[],selected=null,drag=null,geometry=null,keyboardTarget=null,hintTarget=null,solved=false,finishTimer=null,audio=null,storageOkay=true,trayIds=[],dragFrame=0,hintSerial=0,hintTask=null;
const motionPreference=matchMedia('(prefers-reduced-motion: reduce)');
const reducedMotion=()=>motionPreference.matches;
const extrasKey=playtest?'bentoad-extras-playtest-v1':'bentoad-extras-v1';
let extras;try{extras=restoreExtras(JSON.parse(gameStorage().getItem(extrasKey)||'null'));}catch{extras=restoreExtras(null);}
const services=window.bentoadServices??{};let adFree=false;
if(services.entitlements)services.entitlements().then(result=>{adFree=result.adFree===true;}).catch(()=>{});
const rewards=createRewardSession({provider:demo?null:services.ads,onReward:receipt=>{const next=earnAssist(extras,receipt);if(!saveExtras(next))throw Error('Progress storage unavailable');},onState:busy=>{$('#watch-reward').disabled=busy;$('#watch-reward').textContent=busy?'Opening your optional ad…':'Watch an ad · earn 1 assist';}});
function saveExtras(next){try{gameStorage().setItem(extrasKey,JSON.stringify(next));extras=next;return true;}catch{return false;}}
const nodes=[],stage=$('#stage'),board=$('#board'),preview=$('#preview'),hintGhost=$('#hint-ghost');
$('#settings').innerHTML=icon('settings');$('#sound').innerHTML=icon(sound?'sound':'muted');$('#help').innerHTML=icon('help');
$('#undo').innerHTML=icon('undo')+'Undo';$('#hint').innerHTML=icon('hint')+'Hint';$('#restart').innerHTML=icon('restart')+'Restart';
$$('.close-dialog.icon-button').forEach(b=>b.innerHTML=icon('close'));
function persist(){
  try{if(level)boards[level.id]={version:2,...snapshot(),history};
    gameStorage().setItem(key,JSON.stringify(campaignSave(levels,{completed,unlocked,levelIndex,boards,sound}))); }
  catch{storageOkay=false;}
}
function say(text){$('#status').textContent=text;}
function haptic(pattern){try{navigator.vibrate?.(pattern);}catch{}}
function wakeAudio(){
  if(!sound)return;
  try{if(!audio){const C=window.AudioContext||window.webkitAudioContext;if(C)audio=new C();}if(audio?.state==='suspended')audio.resume().catch(()=>{});}catch{}
}
function tone(kind='place'){
  if(!sound||!audio||audio.state!=='running')return;
  const now=audio.currentTime;
  const notes=kind==='finish'?[392,493.88,587.33,783.99]:kind==='pick'?[320]:kind==='miss'?[155]:[440,220];
  notes.forEach((f,i)=>{const o=audio.createOscillator(),g=audio.createGain(),t=now+i*(kind==='finish'?.09:.022);o.type='sine';o.frequency.setValueAtTime(f,t);if(kind==='place')o.frequency.exponentialRampToValueAtTime(f*.7,t+.1);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(kind==='finish'?.055:.035,t+.009);g.gain.exponentialRampToValueAtTime(.0001,t+(kind==='finish'?.65:.16));o.connect(g).connect(audio.destination);o.start(t);o.stop(t+.8);});
}
function snapshot(){return {placements:placements.map(p=>p?{...p}:null),rotations:[...rotations]};}
function remember(state=snapshot()){history.push(state);if(history.length>80)history.shift();}
function restore(state){placements=state.placements.map(p=>p?{...p}:null);rotations=[...state.rotations];}
function pieceCells(id){return turn(level.pieces[id].cells,rotations[id]);}
function svgPiece(id,cells,ghost=false){
  const {w,h}=size(cells),d=outline(cells),c=colors[id%colors.length],uid=`p${id}-${rotations[id]}`;
  if(ghost)return `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true"><path d="${d}"/></svg>`;
  const hit=placements[id]?0:Math.max(.14,46/(geometry.cell*geometry.homes[id].scale)-Math.min(w,h));
  return `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true"><defs><linearGradient id="${uid}" x1="0" y1="0" x2=".75" y2="1"><stop stop-color="${c[0]}"/><stop offset="1" stop-color="${c[1]}"/></linearGradient></defs><path d="${d}" fill="${c[2]}" transform="translate(0 .028)"/><path class="surface" d="${d}" fill="url(#${uid})" stroke="${c[2]}"/><path d="${d}" fill="none" stroke="#ffffff" stroke-opacity=".29" stroke-width=".025" transform="translate(.009 -.012)" pointer-events="none"/><path d="${d}" fill="transparent" stroke="transparent" stroke-width="${hit}" pointer-events="all" style="cursor:grab"/></svg>`;
}
function paint(id){
  const cells=pieceCells(id),s=size(cells),el=nodes[id];
  const paintKey=`${rotations[id]}:${!!placements[id]}:${geometry.cell.toFixed(2)}:${geometry.homes[id].scale.toFixed(3)}`;
  if(el.dataset.paintKey!==paintKey){el.innerHTML=svgPiece(id,cells);el.dataset.paintKey=paintKey;}
  el.style.width=s.w*geometry.cell+'px';el.style.height=s.h*geometry.cell+'px';
  el.setAttribute('aria-label',`${colors[id][3]} piece, ${level.pieces[id].cells.length} squares${placements[id]?', on board':', in tray'}. Select to move.`);
}
function position(id,x,y,scale=1){nodes[id].style.transform=poseTransform({x,y,scale});}
function visiblePose(id){
  const rect=nodes[id].getBoundingClientRect(),stageRect=stage.getBoundingClientRect(),{w}=size(pieceCells(id));
  return {x:rect.left-stageRect.left,y:rect.top-stageRect.top,scale:rect.width/(w*geometry.cell)};
}
function restingPose(id){const p=placements[id];return p?{x:geometry.bx+p.x*geometry.cell,y:geometry.by+p.y*geometry.cell,scale:1}:{...geometry.homes[id]};}
function freezePiece(id){
  const el=nodes[id],pose=visiblePose(id);el.classList.add('motion-held');el._travel=null;
  el.getAnimations().forEach(animation=>animation.cancel());el.querySelector('svg')?.getAnimations().forEach(animation=>animation.cancel());
  el.classList.remove('moving','landing');position(id,pose.x,pose.y,pose.scale);return pose;
}
function movePiece(id,from,kind='return'){
  const el=nodes[id],to=restingPose(id);el.classList.add('motion-held');el._travel=null;
  el.getAnimations().forEach(animation=>animation.cancel());position(id,to.x,to.y,to.scale);
  el.classList.remove('dragging','held','landing');
  if(reducedMotion()||el.classList.contains('resizing')||samePose(from,to)){el.classList.remove('motion-held','moving');return;}
  el.classList.add('moving');if(kind==='snap')el.classList.add('landing');
  const animation=el.animate([{transform:poseTransform(from)},{transform:poseTransform(to)}],{duration:travelDuration(from,to,kind),easing:MOTION.ease});el._travel=animation;
  const done=()=>{if(el._travel===animation){el._travel=null;el.classList.remove('motion-held','moving','landing');}};animation.finished.then(done).catch(done);
}
function boardMotion(){return nodes.map((_,id)=>freezePiece(id));}
function finishBoardMotion(poses){layout();poses.forEach((pose,id)=>movePiece(id,pose));}
function clearCompletion(){board.classList.remove('complete','celebrating');stage.classList.remove('solved');}
function layout(){
  if(!level)return;const {width,height}=stage.getBoundingClientRect(),ids=trayIds;
  const {wide,boardSize,bx,by,trayX,trayWidth,trayTop,cols,slotW,slotH,labelTop,labelLeft}=stageLayout(width,height,ids.length,matchMedia(DESKTOP_QUERY).matches);
  const cell=boardSize/level.n;
  geometry={width,height,boardSize,cell,bx,by,trayX,trayTop,sideTray:wide,homes:[]};
  Object.assign(board.style,{left:bx+'px',top:by+'px',width:boardSize+'px',height:boardSize+'px'});
  const gridKey=`${level.n}:${boardSize}`;
  if(board.dataset.grid!==gridKey){board.innerHTML=Array.from({length:level.n**2},(_,i)=>`<span class="board-cell" style="left:${(i%level.n)*cell+3}px;top:${Math.floor(i/level.n)*cell+3}px;width:${cell-6}px;height:${cell-6}px"></span>`).join('');board.dataset.grid=gridKey;}
  board.setAttribute('aria-label',`${level.n} by ${level.n} square board`);
  Object.assign($('#tray-label').style,{top:labelTop+'px',left:labelLeft+'px'});
  ids.forEach((id,i)=>{
    const {w,h}=size(pieceCells(id)),maxdim=Math.max(w,h);
    const scale=Math.min(.82,(slotW-18)/(maxdim*cell),(slotH-12)/(maxdim*cell));
    const row=Math.floor(i/cols),rowCount=Math.min(cols,ids.length-row*cols),rowOffset=(trayWidth-rowCount*slotW)/2;
    geometry.homes[id]={x:trayX+rowOffset+(i%cols)*slotW+(slotW-w*cell*scale)/2,y:trayTop+row*slotH+(slotH-h*cell*scale)/2,scale};
  });
  level.pieces.forEach(({id})=>{
    paint(id);nodes[id].classList.toggle('placed',!!placements[id]);
    if(drag?.id===id&&drag.active)return;
    if(placements[id])position(id,bx+placements[id].x*cell,by+placements[id].y*cell);
    else {const p=geometry.homes[id];position(id,p.x,p.y,p.scale);}
  });
  // A hidden desktop-sized marker must not extend a smaller viewport after resize.
  if(!drag?.active){
    if(keyboardTarget&&selected!==null)showGhost(preview,selected,keyboardTarget,!canPlace(level,placements,selected,keyboardTarget));
    else {preview.classList.remove('visible');preview.replaceChildren();preview.removeAttribute('style');}
  }
  if(hintTarget)showGhost(hintGhost,hintTarget.id,hintTarget.p);
  else {hintGhost.replaceChildren();hintGhost.removeAttribute('style');}
  updateControls();
}
function setHintBusy(busy){$('#hint').disabled=busy;$('#hint').setAttribute('aria-busy',String(busy));}
function clearHint(){hintSerial++;hintTask?.cancel();setHintBusy(false);hintTarget=null;hintGhost.classList.remove('visible');nodes.forEach(n=>n.classList.remove('hinted'));}
function choose(id){
  selected=id;keyboardTarget=null;nodes.forEach((n,i)=>{n.classList.toggle('selected',i===id);n.setAttribute('aria-pressed',String(i===id));});
  if(id!==null&&!solved)say('Drag into the square, or tap the board to place.');
}
function updateControls(){
  const left=placements.filter(p=>!p).length;$('#piece-count').textContent=left?`${left} to go`:'A perfect fit';
  $('#undo').disabled=!history.length;
  $('#hint').innerHTML=icon(solved?'next':'hint')+(solved?'Next':'Hint');
  $('#hint').setAttribute('aria-label',solved?'Continue after this square':'Show a helpful placement');
  $('#restart').disabled=false;
}
function load(index){
  cancelDrag();if(level)persist();clearTimeout(finishTimer);closeSuccess();clearHint();levelIndex=index;level=levels[index];solved=false;selected=null;keyboardTarget=null;history=[];clearCompletion();
  // Every piece keeps its own home throughout the puzzle, including after a reload.
  trayIds=level.id==='square-001'?[0,2,1]:level.pieces.map(p=>p.id);
  const arrangement=restoreArrangement(level,boards[level.id]);({placements,rotations}=arrangement);history=restoreHistory(level,boards[level.id]);
  $('#level-num').textContent=String(index+1).padStart(2,'0');$('#level-total').textContent=`/ ${levels.length}`;$('#dimension').textContent=`${level.n} × ${level.n}`;$('#level-eyebrow').textContent=demo?'A LITTLE TASTE OF BENTOAD':`CHAPTER ${Math.floor(index/20)+1} · A LITTLE PIECE OF CALM`;$('#phase-name').textContent=phaseFor(index).name;
  $('#pieces').innerHTML='';nodes.length=0;
  level.pieces.forEach(({id})=>{const el=document.createElement('button');el.type='button';el.className='piece resizing';el.dataset.piece=id;el.setAttribute('aria-pressed','false');el.addEventListener('pointerdown',e=>pointerDown(e,id));el.addEventListener('click',e=>{if(e.detail===0&&!solved){wakeAudio();choose(id);}});$('#pieces').append(el);nodes.push(el);});
  say(level.id==='square-001'?'One last piece. Make it a square.':`${level.title}. Take your time.`);
  if(arrangement.repaired||migrated)say('Your squares are saved. Some level numbers have changed.');migrated=false;
  layout();persist();checkComplete(false);requestAnimationFrame(()=>requestAnimationFrame(()=>nodes.forEach(node=>node.classList.remove('resizing'))));
}
function stagePoint(e){const r=stage.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top};}
function pointerDown(e,id){
  if(e.button!==0||drag||solved)return;e.preventDefault();wakeAudio();clearHint();
  const point=stagePoint(e),pose=freezePiece(id),shape=size(pieceCells(id));nodes[id].classList.add('held');
  choose(id);
  drag={id,pointerId:e.pointerId,start:point,point,active:false,before:snapshot(),touch:e.pointerType==='touch',fromScale:pose.scale,grab:grabAtPose(point,pose,geometry.cell,shape),lift:e.pointerType==='touch'?Math.min(48,geometry.cell*.85):0,p:null,overTray:false,lastSnapKey:null,lastFeedback:0};
  try{stage.setPointerCapture(e.pointerId);}catch{}
}
function pointerMove(e){
  if(!drag||drag.pointerId!==e.pointerId)return;e.preventDefault();const p=stagePoint(e);
  if(!drag.active&&Math.hypot(p.x-drag.start.x,p.y-drag.start.y)<(drag.touch?7:4))return;
  drag.point=p;
  if(!drag.active){drag.active=true;drag.started=performance.now();placements[drag.id]=null;nodes[drag.id].classList.add('dragging');nodes[drag.id].classList.remove('placed');tone('pick');haptic(5);}
  if(!dragFrame)dragFrame=requestAnimationFrame(renderDrag);
}
function dragTarget(){
  const {cell,bx,by,boardSize}=geometry;
  const {x,y}=liftedPose(drag.point,drag.grab,cell,drag.fromScale,drag.lift,1);
  const origin={x:(x-bx)/cell,y:(y-by)/cell};
  const candidate={x:Math.round(origin.x),y:Math.round(origin.y),r:rotations[drag.id]};
  const {w,h}=size(pieceCells(drag.id));const near=x+w*cell>bx&&x<bx+boardSize&&y+h*cell>by&&y<by+boardSize;
  drag.p=near?magneticPlacement(level,placements,drag.id,origin,rotations[drag.id]):null;drag.candidate=candidate;
  drag.overTray=overTrayAtPoint(drag.point,geometry);
  if(near){showGhost(preview,drag.id,drag.p??candidate,!drag.p);const snapKey=drag.p?`${drag.p.x}:${drag.p.y}`:null;
    if(drag.touch&&snapKey&&!drag.lastSnapKey&&performance.now()-drag.lastFeedback>140){haptic(2);drag.lastFeedback=performance.now();}drag.lastSnapKey=snapKey;
  }else preview.classList.remove('visible');
}
function renderDrag(time){
  dragFrame=0;if(!drag?.active)return;
  const progress=reducedMotion()?1:(time-drag.started)/MOTION.pickup;
  const pose=liftedPose(drag.point,drag.grab,geometry.cell,drag.fromScale,drag.lift,progress);
  position(drag.id,pose.x,pose.y,pose.scale);dragTarget();
  if(progress<1)dragFrame=requestAnimationFrame(renderDrag);
}
function showGhost(el,id,p,invalid=false){
  const cells=turn(level.pieces[id].cells,p.r),{w,h}=size(cells),shapeKey=`${id}:${p.r}`;
  if(el.dataset.shape!==shapeKey){el.innerHTML=svgPiece(id,cells,true);el.dataset.shape=shapeKey;}
  el.style.setProperty('--piece-tint',colors[id][1]);Object.assign(el.style,{width:w*geometry.cell+'px',height:h*geometry.cell+'px',transform:`translate3d(${geometry.bx+p.x*geometry.cell}px,${geometry.by+p.y*geometry.cell}px,0)`});el.classList.add('visible');el.classList.toggle('invalid',invalid);
}
function endDrag(e,cancel=false){
  if(!drag||(e&&e.pointerId!==drag.pointerId))return;
  cancelAnimationFrame(dragFrame);dragFrame=0;
  // Pointer-up can arrive before the next animation frame or the last pointer-move.
  if(drag.active&&!cancel){if(e)drag.point=stagePoint(e);dragTarget();}
  const d=drag,from=visiblePose(drag.id);drag=null;preview.classList.remove('visible');
  // Pointer-up releases capture automatically. Explicit release is only needed
  // when cancelling; otherwise a late lost-capture event can race the next pickup.
  if(cancel||!e)try{stage.releasePointerCapture(d.pointerId);}catch{}
  if(cancel){restore(d.before);layout();movePiece(d.id,from);return;}
  if(!d.active){choose(d.id);layout();movePiece(d.id,from);return;}
  if(d.p){remember(d.before);placements[d.id]=d.p;clearHint();tone('place');haptic(8);choose(null);say(['A little closer.','That feels right.','Finding its place.'][Math.floor(Math.random()*3)]);}
  else if(d.overTray&&d.before.placements[d.id]){remember(d.before);placements[d.id]=null;say('A little room to try again.');}
  else{restore(d.before);tone('miss');say(placementMessage(placementIssue(level,placements,d.id,d.candidate)));}
  layout();movePiece(d.id,from,d.p?'snap':'return');persist();checkComplete();
}
function cancelDrag(){if(drag)endDrag(null,true);}
function placeSelected(p){
  if(selected===null||solved)return;const id=selected;
  if(canPlace(level,placements,id,p)){const from=freezePiece(id);remember();placements[id]={...p};rotations[id]=p.r;clearHint();choose(null);tone('place');haptic(8);layout();movePiece(id,from,'snap');persist();checkComplete();if(!solved)say('That feels right. Keep going.');}
  else{tone('miss');say(placementMessage(placementIssue(level,placements,id,p)));}
}
stage.addEventListener('pointermove',pointerMove);
stage.addEventListener('pointerup',e=>endDrag(e));stage.addEventListener('pointercancel',e=>endDrag(e,true));stage.addEventListener('lostpointercapture',e=>{if(drag&&e.pointerId===drag.pointerId&&!stage.hasPointerCapture(e.pointerId))endDrag(e,true);});
board.addEventListener('pointerdown',e=>{
  if(selected===null||solved||drag)return;e.preventDefault();wakeAudio();const p=stagePoint(e);
  // Tap placement uses the top-left cell; drag placement uses the exact grab point.
  placeSelected({x:Math.floor((p.x-geometry.bx)/geometry.cell),y:Math.floor((p.y-geometry.by)/geometry.cell),r:rotations[selected]});
});
$('#undo').addEventListener('click',()=>{
  if(!history.length)return;cancelDrag();clearTimeout(finishTimer);closeSuccess();clearHint();const poses=boardMotion();solved=false;clearCompletion();restore(history.pop());choose(null);finishBoardMotion(poses);persist();say('Back a little. Try another way.');
});
$('#restart').addEventListener('click',()=>{
  cancelDrag();clearTimeout(finishTimer);closeSuccess();remember();clearHint();const poses=boardMotion();solved=false;clearCompletion();({placements,rotations}=restoreArrangement(level));choose(null);finishBoardMotion(poses);persist();say('A fresh little start.');
});
function requestHintSearch(){
  return new Promise(resolve=>{
    let worker=null,url=null,timer=null;
    const task={cancel:()=>finish({cancelled:true})};hintTask=task;
    function finish(result){
      if(hintTask!==task)return;
      hintTask=null;clearTimeout(timer);worker?.terminate();if(url)URL.revokeObjectURL(url);resolve(result);
    }
    try{
      url=URL.createObjectURL(new Blob([hintWorkerSource()],{type:'text/javascript'}));worker=new Worker(url);
      worker.onmessage=e=>finish(e.data);worker.onerror=()=>finish({unavailable:true});
      timer=setTimeout(()=>finish({exhausted:true}),2500);
      worker.postMessage({level:{n:level.n,rotate:level.rotate,pieces:level.pieces},placements:placements.map(p=>p?{...p}:null),limit:250000});
    }catch{finish({unavailable:true});}
  });
}
function matchesOriginal(id,p){const target=level.pieces[id].solution;return !p||(p.x===target.x&&p.y===target.y&&JSON.stringify(pieceCells(id))===JSON.stringify(level.pieces[id].cells));}
async function showHint(){
  if(solved){openSuccess();return;}cancelDrag();wakeAudio();clearHint();const ticket=hintSerial;
  let result;
  if(placements.every((p,id)=>matchesOriginal(id,p)))result={solution:level.pieces.map(p=>({...p.solution}))};
  else{setHintBusy(true);say('Finding a little opening…');result=await requestHintSearch();if(ticket!==hintSerial||result.cancelled)return;setHintBusy(false);}
  let target;
  if(result.solution){const id=placements.findIndex(p=>!p);target={id,p:result.solution[id]};}
  else{
    const move=placements.findIndex((p,i)=>p&&!matchesOriginal(i,p));
    if(move!==null&&move>=0){nodes[move].classList.add('hinted');choose(move);say(`Make a little room. Try moving the ${colors[move][3]} piece back to the tray.`);}
    else say('Try taking a piece back out, then ask for another hint.');return;
  }
  hintTarget=target;showGhost(hintGhost,target.id,target.p);nodes[target.id].classList.add('hinted');choose(target.id);
  say(`Try the ${colors[target.id][3]} piece in the dotted space.`);tone('pick');return target;
}
$('#hint').addEventListener('click',showHint);
function checkComplete(celebrate=true){
  if(solved||!complete(level,placements))return;solved=true;choose(null);clearHint();board.classList.add('complete');stage.classList.add('solved');const firstClear=!completed.has(levelIndex);completed.add(levelIndex);if(firstClear&&!demo)saveExtras(chapterMilestone(extras,levels,completed,level.phase));unlocked=Math.max(unlocked,Math.min(levels.length-1,levelIndex+1));while(completed.has(unlocked)&&unlocked<levels.length-1)unlocked++;persist();updateControls();say('Every piece, exactly where it belongs.');
  if(celebrate){tone('finish');haptic([8,55,12]);if(!reducedMotion())board.classList.add('celebrating');}finishTimer=setTimeout(openSuccess,reducedMotion()?MOTION.reducedCompletion:celebrate?MOTION.completion:MOTION.restoredCompletion);
}
function openSuccess(){
  if(!solved)return;const last=levelIndex===levels.length-1,all=completed.size===levels.length;
  $('#success-kicker').textContent=last?(all?'EVERY SQUARE, COMPLETE':'A SQUARE WELL EARNED'):'EVERY PIECE BELONGS';
  $('#success-title').textContent=last?(all?'A lovely little collection.':'The final square, squared.'):'All squared away.';
  $('#success-text').textContent=last?(all?`All ${levels.length} squares complete. Come back any time.`:`${levels.length-completed.size} squares still waiting in your collection.`):(levelIndex%20===19?'Another chapter, beautifully complete.':'A little mess. A perfect fit.');
  $('#next').innerHTML=last?(demo?'Play all 300 squares <span aria-hidden="true">↗</span>':'Your collection <span aria-hidden="true">↗</span>'):'Next square <span aria-hidden="true">→</span>';
  $('#success').classList.add('show');$('#success').setAttribute('aria-hidden','false');$('#success').setAttribute('role','dialog');$('#success').setAttribute('aria-modal','true');$('.app').inert=true;$('#next').focus({preventScroll:true});
}
function closeSuccess(){$('#success').classList.remove('show');$('#success').setAttribute('aria-hidden','true');$('#success').removeAttribute('aria-modal');$('.app').inert=false;}
$('#next').addEventListener('click',()=>{wakeAudio();if(levelIndex===levels.length-1){if(demo){location.href='../play/';return;}closeSuccess();openLevels();}else{load(levelIndex+1);nodes.find((_,i)=>!placements[i])?.focus({preventScroll:true});}});
$('#replay').addEventListener('click',()=>{clearTimeout(finishTimer);closeSuccess();say('All squared away. Tap Next when you’re ready.');$('#hint').focus({preventScroll:true});});
let browsingPhase=1,browsingChapter=0;
const phaseCopy=['Find your feet. Small boards and clear little openings.','Follow the connections as your square grows.','Look twice. Similar shapes open different possibilities.','Leave room for the pieces still waiting.','Patient squares with fewer obvious beginnings.'];
function renderCollection(){
  const group=levels.map((l,i)=>({l,i})).filter(({l})=>l.phase===browsingPhase);
  $('#phase-tabs').innerHTML=PHASES.filter(p=>levels.some(l=>l.phase===p.id)).map(p=>`<button data-phase="${p.id}" aria-pressed="${p.id===browsingPhase}"><small>0${p.id}</small>${p.name}</button>`).join('');
  const chapters=Math.ceil(group.length/20);browsingChapter=Math.min(browsingChapter,chapters-1);
  $('#chapter-tabs').innerHTML=Array.from({length:chapters},(_,c)=>{const batch=group.slice(c*20,c*20+20),done=batch.filter(({i})=>completed.has(i)).length;return `<button data-chapter="${c}" aria-pressed="${c===browsingChapter}"><span>${batch[0].i+1}–${batch.at(-1).i+1}</span><small>${done}/${batch.length}</small></button>`;}).join('');
  $('#chapter-copy').textContent=phaseCopy[browsingPhase-1];
  $('#level-grid').innerHTML=group.slice(browsingChapter*20,browsingChapter*20+20).map(({l,i})=>`<button class="level-tile ${i===levelIndex?'current':''}" data-level="${i}" ${i>unlocked?'disabled':''} aria-label="Level ${i+1}, ${l.n} by ${l.n}${completed.has(i)?', complete':i>unlocked?', locked':''}" ${i===levelIndex?'aria-current="true"':''}>${String(i+1).padStart(2,'0')} ${completed.has(i)?'<span class="check" aria-hidden="true">✓</span>':''}<small>${i>unlocked?'LOCKED':`${l.n} × ${l.n}`}</small></button>`).join('');
}
function openLevels(){
  cancelDrag();clearTimeout(finishTimer);$('#collection-progress').textContent=`${completed.size} of ${levels.length} squares complete. ${demo?'A little taste of the full journey.':'Your journey, at your pace.'}`;
  browsingPhase=level.phase;browsingChapter=Math.floor((levelIndex-levels.findIndex(l=>l.phase===browsingPhase))/20);renderCollection();
  $('#levels-dialog .dialog-footer').textContent=storageOkay?'Your progress is saved on this device.':'Progress could not be saved in this browser.';$('#levels-dialog').showModal();
}
$('#phase-tabs').addEventListener('click',e=>{const b=e.target.closest('[data-phase]');if(b){browsingPhase=Number(b.dataset.phase);browsingChapter=0;renderCollection();}});
$('#chapter-tabs').addEventListener('click',e=>{const b=e.target.closest('[data-chapter]');if(b){browsingChapter=Number(b.dataset.chapter);renderCollection();}});
$('#level-button').addEventListener('click',openLevels);$('.brand').addEventListener('click',e=>{e.preventDefault();openLevels();});
$('#level-grid').addEventListener('click',e=>{const b=e.target.closest('[data-level]');if(!b||b.disabled)return;$('#levels-dialog').close();load(Number(b.dataset.level));});
$('#help').addEventListener('click',()=>{cancelDrag();clearTimeout(finishTimer);$('#help-dialog').showModal();});
$$('.close-dialog').forEach(b=>b.addEventListener('click',()=>b.closest('dialog').close()));
$$('dialog').forEach(d=>d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}}));
$('#sound').addEventListener('click',()=>{sound=!sound;$('#sound').innerHTML=icon(sound?'sound':'muted');$('#sound').setAttribute('aria-label',sound?'Turn sound off':'Turn sound on');$('#sound').setAttribute('aria-pressed',String(sound));if(sound){wakeAudio();tone('pick');}persist();});
document.addEventListener('keydown',e=>{
  if($('#success').classList.contains('show')){if(e.key==='Escape')$('#replay').click();if(e.key==='Tab'){e.preventDefault();($('#next')===document.activeElement?$('#replay'):$('#next')).focus();}return;}
  if($$('dialog[open]').length)return;
  if(e.key==='Escape'){cancelDrag();preview.classList.remove('visible');choose(null);say('Take your time. Every piece has a place.');return;}
  if(selected===null||solved)return;
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)){
    e.preventDefault();const p=keyboardTarget??(placements[selected]?{...placements[selected]}:{x:0,y:0,r:rotations[selected]});p.x+=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;p.y+=e.key==='ArrowDown'?1:e.key==='ArrowUp'?-1:0;const {w,h}=size(pieceCells(selected));p.x=Math.max(0,Math.min(level.n-w,p.x));p.y=Math.max(0,Math.min(level.n-h,p.y));keyboardTarget=p;showGhost(preview,selected,p,!canPlace(level,placements,selected,p));say(`${colors[selected][3]} piece. Column ${p.x+1}, row ${p.y+1}. Enter to place.`);
  }
  if(e.key==='Enter'&&keyboardTarget){e.preventDefault();preview.classList.remove('visible');placeSelected(keyboardTarget);}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelDrag();audio?.suspend().catch(()=>{});}});
window.addEventListener('pagehide',()=>{cancelDrag();persist();});
let resizeFrame;new ResizeObserver(entries=>{const {width,height}=entries[0].contentRect;if(geometry&&Math.abs(width-geometry.width)<1&&Math.abs(height-geometry.height)<1)return;cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(()=>{nodes.forEach(n=>n.classList.add('resizing'));cancelDrag();nodes.forEach((_,id)=>freezePiece(id));layout();nodes.forEach(n=>n.classList.remove('motion-held','moving','landing','held'));requestAnimationFrame(()=>nodes.forEach(n=>n.classList.remove('resizing')));});}).observe(stage);
$('#sound').setAttribute('aria-label',sound?'Turn sound off':'Turn sound on');$('#sound').setAttribute('aria-pressed',String(sound));
motionPreference.addEventListener('change',()=>{cancelDrag();nodes.forEach((_,id)=>freezePiece(id));layout();nodes.forEach(n=>n.classList.remove('motion-held','moving','landing','held'));});
load(levelIndex);
if(transferResult.imported)say('Your saved squares came with you.');

function refreshExtras(){
  $('#assist-count').textContent=adFree?'∞':String(extras.assists);$('#use-assist').disabled=solved||(!adFree&&extras.assists===0);
  $('#watch-reward').hidden=demo||adFree||!services.ads;$('#buy-adfree').hidden=demo||adFree||!services.purchase;
  if(services.productLabel)$('#buy-adfree').textContent=services.productLabel;
}
$('#extras').addEventListener('click',()=>{cancelDrag();clearTimeout(finishTimer);refreshExtras();$('#extras-status').textContent=adFree?'Your ad-free game includes unlimited piece assists.':'';$('#extras-dialog').showModal();services.refreshProducts?.().then(refreshExtras).catch(()=>{});});
$('#free-hint').addEventListener('click',()=>{$('#extras-dialog').close();showHint();});
$('#use-assist').addEventListener('click',async()=>{
  $('#use-assist').disabled=true;const startingLevel=level.id,found=await showHint();
  if(level.id!==startingLevel||!$('#extras-dialog').open)return;
  if(!found){$('#extras-status').textContent='Make a little room first. Move the highlighted piece back to the tray, then try again.';refreshExtras();return;}
  const target={id:found.id,p:{...found.p}},next=spendAssist(extras,adFree);
  if(!next||!saveExtras(next)){$('#extras-status').textContent='Your assist could not be saved. Try again in a moment.';refreshExtras();return;}
  $('#extras-dialog').close();choose(target.id);placeSelected(target.p);
});
$('#watch-reward').addEventListener('click',async()=>{
  $('#extras-status').textContent='';const result=await rewards.watch();refreshExtras();
  $('#extras-status').textContent=result.status==='earned'?'One piece assist is yours. Use it whenever you like.':result.status==='dismissed'?'No assist earned this time. Your free Hint is always here.':'No ad available right now. You can keep playing and use Hint for free.';
});
$('#buy-adfree').addEventListener('click',async()=>{
  $('#buy-adfree').disabled=true;try{await services.purchase();adFree=(await services.entitlements()).adFree===true;$('#extras-status').textContent=adFree?'Your ad-free game is ready. Unlimited assists, whenever you need them.':'Purchase not completed. Your game is ready to continue.';}catch{$('#extras-status').textContent='Purchase not completed. Try again later.';}finally{$('#buy-adfree').disabled=false;refreshExtras();}
});
$('#settings').addEventListener('click',()=>{cancelDrag();clearTimeout(finishTimer);persist();$('#settings-status').textContent=storageOkay?'':'This browser could not save progress. Keep a backup before leaving.';$('#restore-purchase').hidden=!services.restorePurchases;$('#privacy-options').hidden=!services.privacyOptions;$('#settings-dialog').showModal();});
$('#restore-purchase').addEventListener('click',async()=>{try{await services.restorePurchases();adFree=(await services.entitlements()).adFree===true;$('#settings-status').textContent=adFree?'Your ad-free purchase is restored.':'No ad-free purchase found for this store account.';}catch{$('#settings-status').textContent='Could not reach the store. Try again later.';}});
$('#privacy-options').addEventListener('click',async()=>{try{await services.privacyOptions();}catch{$('#settings-status').textContent='Privacy choices are unavailable right now.';}});
$('#export-save').addEventListener('click',async()=>{
  persist();const data={kind:'bentoad-progress',version:1,createdAt:new Date().toISOString(),campaign:campaignSave(levels,{completed,unlocked,levelIndex,boards,sound}),extras};
  if(services.exportBackup){try{await services.exportBackup(JSON.stringify(data,null,2));$('#settings-status').textContent='Your progress backup is ready to share or save.';}catch{$('#settings-status').textContent='Backup was not saved. Your progress is still on this device.';}return;}
  const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='bentoad-progress.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);$('#settings-status').textContent='Your progress backup is ready. Keep it somewhere safe.';
});
let pendingBackup=null;
$('#import-save').addEventListener('click',()=>$('#backup-file').click());
$('#backup-file').addEventListener('change',async e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;
  try{if(file.size>8*1024*1024)throw Error('Choose a progress file smaller than 8 MB.');pendingBackup=parseBackup(await file.text(),levels);$('#backup-review').textContent=`This backup contains ${new Set(pendingBackup.campaign.completedIds).size} completed squares. We’ll add them to your journey and keep your current unfinished boards. Piece assists and purchases stay with their original device.`;$('#settings-dialog').close();$('#backup-dialog').showModal();}
  catch(error){$('#settings-status').textContent=error.message;}
});
$('#confirm-backup').addEventListener('click',()=>{
  if(!pendingBackup)return;persist();const merged=mergeBackup(campaignSave(levels,{completed,unlocked,levelIndex,boards,sound}),pendingBackup.campaign,levels);
  ({completed,unlocked,levelIndex,boards}=restoreCampaign(merged,levels));pendingBackup=null;$('#backup-dialog').close();load(levelIndex);say('Your journeys are together. Every earned square kept.');
});
if(demo){$('#extras').hidden=true;$('.site-link').textContent='Play all 300 squares ↗';$('.site-link').href='../play/';}
if('serviceWorker' in navigator&&location.protocol!=='file:'&&!window.Capacitor?.isNativePlatform?.()){const registerOffline=()=>navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(()=>{$('#offline-status').hidden=false;$('#offline-status').textContent='Offline play is ready on this device.';}).catch(()=>{});if(document.readyState==='complete')registerOffline();else window.addEventListener('load',registerOffline,{once:true});}
window.addEventListener('bentoad-ad-start',()=>{cancelDrag();persist();audio?.suspend().catch(()=>{});});
window.addEventListener('bentoad-ad-end',()=>{if(sound)wakeAudio();});
window.addEventListener('bentoad-entitlements-changed',()=>{services.entitlements?.().then(result=>{adFree=result.adFree===true;refreshExtras();}).catch(()=>{});});

$('#settings-assists').addEventListener('click',()=>{$('#settings-dialog').close();$('#extras').click();});

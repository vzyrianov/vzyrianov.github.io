'use strict';
const $=s=>document.querySelector(s);
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const detail=$('#detail'), hero=$('#sky');
const panels=$('#panels'), videos=[...panels.querySelectorAll('video')];
const transport=$('.transport'), timeline=$('#time'), play=$('#driveplay');
const shot=(name,count,note,empty=false)=>({
  clips:['rgb','scan','cloud'].map(layer=>name+'-'+layer),
  count,note,mesh:empty?name+'-mesh':null
});
const examples={
  intersection:shot('short',100,'sunny · The red car carries the LiDAR sensor. Yellow dots show LiDAR returns.',true),
  follow:shot('follow',85,'foggy · An overhead camera follows the sensor car through the intersection.'),
  pedestrian:shot('walker',70,'Reconstruction · Frames 128–197. The LiDAR views show returns within eight metres of the pedestrian.'),
  mission:shot('mission',120,'mission · A commercial street with shops and mid-rise buildings under overcast skies.',true),
  original:shot('original',198,'Reconstruction · The full 198-frame drive, replayed with animated vehicles and pedestrians.',true)
};
const visible=new Set();
let example=examples.intersection, sync=true, paused=reduced, headerPaused=reduced;
const playVideo=v=>v.play().catch(()=>{});
function icon(button,active,what){
  button.querySelector('use').setAttribute('href',active?'#pause':'#play');
  button.setAttribute('aria-label',(active?'Pause ':'Play ')+what);
}
function displayFrame(n){
  const max=example.count-1;
  n=Math.max(0,Math.min(max,n));
  timeline.value=n;
  $('#frame').value=[n,max].map(x=>String(x).padStart(3,'0')).join(' / ');
}
function seekAll(n){
  const t=(n+.1)/10;
  for(const v of videos) v.currentTime=t;
  displayFrame(n);
}
const waymax=$('#waymax-player'), rollouts=[...waymax.querySelectorAll('video')];
const wayPlay=$('#waymax-play'), wayTime=$('#waymax-time'), wayFrame=$('#waymax-frame');
const wayFPS=30; // Both clips contain 600 frames at 30 Hz.
let wayPaused=reduced;
function showWayFrame(n){
  wayTime.value=n;
  wayFrame.value=String(wayTime.value).padStart(3,'0')+' / '+wayTime.max;
}
function updateWaymax(){
  const active=(visible.has(waymax)||document.fullscreenElement===waymax)&&!detail.open&&!document.hidden;
  for(const v of rollouts){
    if(!active||wayPaused)v.pause();
    else if(v.paused)playVideo(v);
  }
  icon(wayPlay,!wayPaused,'both Waymax videos');
}
wayPlay.onclick=()=>{wayPaused=!wayPaused;updateWaymax();};
wayTime.oninput=()=>{
  wayPaused=true;
  updateWaymax();
  showWayFrame(wayTime.value);
  for(const v of rollouts){
    if(v.readyState===0&&v.networkState===0)v.load();
    v.currentTime=(Number(wayTime.value)+.1)/wayFPS;
  }
};
function syncWaymax(){
  const [lead,other]=rollouts;
  if(wayPaused||lead.paused||lead.readyState<2)return;
  showWayFrame(Math.floor(lead.currentTime*wayFPS));
  if(!other.seeking&&other.readyState>=2&&Math.abs(other.currentTime-lead.currentTime)>.065)
    other.currentTime=lead.currentTime;
}
for(const v of rollouts){
  const tools=$('#panelTools').content.firstElementChild.cloneNode(true);
  const expand=tools.querySelector('button'),download=tools.querySelector('a');
  const label=v.getAttribute('aria-label');
  download.href=v.getAttribute('src');
  download.title='Download '+label;
  download.setAttribute('aria-label',download.title);
  v.parentElement.querySelector('figcaption').append(tools);
  v.onclick=()=>wayPlay.click();
  expand.onclick=async()=>{
    if(document.fullscreenElement===waymax)return document.exitFullscreen();
    if(!waymax.requestFullscreen)return preview(v);
    v.parentElement.classList.add('selected');
    try{await waymax.requestFullscreen();}
    catch{v.parentElement.classList.remove('selected');preview(v);}
  };
  function updateExpand(){
    const full=document.fullscreenElement===waymax;
    if(!full)v.parentElement.classList.remove('selected');
    expand.title=full?'Exit fullscreen':'Fullscreen · '+label;
    expand.setAttribute('aria-label',expand.title);
    expand.querySelector('use').setAttribute('href',full?'#close':'#expand');
  }
  document.addEventListener('fullscreenchange',updateExpand);
  updateExpand();
}
document.addEventListener('fullscreenchange',updateWaymax);
// Play while on screen, and leave the video paused if the viewer paused it.
const oodVideo=$('#ood-video');
let oodResume=!reduced;
new IntersectionObserver(([entry])=>{
  if(entry.isIntersecting){
    if(oodResume)playVideo(oodVideo);
  }else if(oodVideo.readyState){
    oodResume=!oodVideo.paused;
    oodVideo.pause();
  }
},{threshold:.4}).observe(oodVideo);
function updatePlayers(){
  updateWaymax();
  const pageActive=!detail.open&&!document.hidden;
  const headerActive=pageActive&&visible.has(hero)&&!headerPaused;
  if(headerActive)playVideo(hero);else hero.pause();
  const active=pageActive&&visible.has(panels);
  if(!active||sync&&paused)videos.forEach(v=>v.pause());
  else if(sync&&videos.every(v=>v.readyState>=2))videos.forEach(playVideo);
  icon(play,!paused,'all videos');
}
const visibility=new IntersectionObserver(entries=>{
  for(const e of entries){
    if(e.isIntersecting)visible.add(e.target);else visible.delete(e.target);
  }
  updatePlayers();
});
[hero,panels].forEach(el=>visibility.observe(el));
const waymaxVisibility=new IntersectionObserver(entries=>{
  for(const e of entries){
    if(e.intersectionRatio>=.4)visible.add(e.target);
    else visible.delete(e.target);
  }
  updatePlayers();
},{threshold:.4});
waymaxVisibility.observe(waymax);
document.addEventListener('visibilitychange',updatePlayers);
$('#motion').onclick=()=>{headerPaused=!headerPaused;updatePlayers();};
for(const ev of ['play','pause'])hero.addEventListener(ev,()=>icon($('#motion'),!hero.paused,'header animation'));
icon($('#motion'),!hero.paused,'header animation');
function toggle(){
  paused=!paused;
  updatePlayers();
}
play.onclick=toggle;
timeline.oninput=()=>{
  paused=true;
  updatePlayers();
  seekAll(Number(timeline.value));
};
function tick(){
  syncWaymax();
  const leader=videos[0];
  if(sync&&!leader.paused&&leader.readyState>=2){
    const t=leader.currentTime, n=Math.floor(t*10);
    if(n!==Number(timeline.value))displayFrame(n);
    for(const v of videos.slice(1)){
      if(!v.seeking&&v.readyState>=2&&Math.abs(v.currentTime-t)>.065)v.currentTime=t;
    }
  }
  requestAnimationFrame(tick);
}
function setExample(key){
  example=examples[key];
  const n=0;
  timeline.max=example.count-1;
  displayFrame(n);
  $('#caption').textContent=example.note;
  $('#empty').hidden=!example.mesh;
  videos.forEach((v,i)=>{
    const stem=example.clips[i];
    v.pause();
    v.poster='media/'+stem+'.jpg';
    v.src='media/'+stem+'.mp4';
    v.parentElement.querySelector('a').href=v.src;
    v.load();
  });
}
function setMode(mode){
  sync=mode==='sync';
  transport.hidden=!sync;
  panels.classList.toggle('separate',!sync);
  videos.forEach(v=>{v.pause();v.controls=!sync;});
  if(sync){
    seekAll(Math.min(example.count-1,Math.floor(videos[0].currentTime*10)));
    paused=true;
  }
  updatePlayers();
}
const large=detail.querySelector('video'), empty=detail.querySelector('img');
function preview(v){
  const title=v?v.getAttribute('aria-label'):'Static mesh';
  const file=v?v.src:'media/'+example.mesh+'.jpg';
  $('#detail-title').textContent=title;
  detail.querySelector('a').href=file;
  large.hidden=!v;empty.hidden=!!v;
  const wasPlaying=v&&!v.paused;
  detail.showModal();
  updatePlayers();
  if(v){
    const time=v.currentTime;
    large.setAttribute('aria-label',title);
    large.onloadedmetadata=()=>{large.currentTime=time;};
    large.src=file;
    if(wasPlaying)playVideo(large);
  }else {empty.src=file;empty.alt=title;}
}
detail.querySelector('button').onclick=()=>detail.close();
detail.addEventListener('click',e=>{if(e.target===detail)detail.close();});
detail.addEventListener('close',()=>{
  large.pause();large.onloadedmetadata=null;
  large.removeAttribute('src');large.load();updatePlayers();
});
$('#empty').onclick=()=>preview(null);
for(const v of videos){
  const tools=$('#panelTools').content.firstElementChild.cloneNode(true);
  const title=v.getAttribute('aria-label');
  const enlarge=tools.querySelector('button'), download=tools.querySelector('a');
  enlarge.title='Enlarge '+title;download.title='Download '+title;
  enlarge.setAttribute('aria-label',enlarge.title);download.setAttribute('aria-label',download.title);
  enlarge.onclick=()=>preview(v);
  v.parentElement.querySelector('figcaption').append(tools);
  v.onclick=()=>{if(sync)toggle();};
  v.addEventListener('canplay',()=>{if(sync)updatePlayers();});
  v.addEventListener('error',()=>{
    $('#caption').textContent='Video unavailable. Keep the media folder next to index.html when opening the site offline.';
  });
}
function select(group,name,cb){
  const btns=[...document.querySelectorAll(group+' button')];
  for(const btn of btns){
    if(!btn.hasAttribute('aria-pressed'))btn.setAttribute('aria-pressed','false');
    btn.onclick=()=>{
      if(btn.getAttribute('aria-pressed')==='true')return;
      btns.forEach(b=>b.setAttribute('aria-pressed',String(btn===b)));
      cb(btn.dataset[name],btn);
    };
  }
}
select('#examples','example',setExample);
select('#modes','mode',setMode);
setExample('intersection');
tick();
function enlargePhoto(img){
  $('#detail-title').textContent=img.alt;
  detail.querySelector('a').href=img.src;
  large.hidden=true;empty.hidden=false;empty.src=img.src;empty.alt=img.alt;
  detail.showModal();
  updatePlayers();
}
document.querySelectorAll('.zoom').forEach(button=>{
  button.onclick=()=>enlargePhoto(button.querySelector('img'));
});
$('#divider').oninput=e=>$('.wipe').style.setProperty('--pos',e.target.value+'%');
select('#views','view',(id,button)=>{
  const prefix='media/sf-'+id+'-';
  $('.wipe').style.setProperty('--sheet-x',(-100*Number(button.dataset.x)/370)+'%');
  for(const image of document.querySelectorAll('.pair img')){
    image.src=prefix+'comparisons.jpg';
    image.alt=image.alt.split(' · ')[0]+' · '+button.textContent;
  }
  for(const image of document.querySelectorAll('[data-angle-name]')){
    image.src=prefix+image.dataset.angleName+'.jpg';
    image.alt=image.alt.split(' · ')[0]+' · '+button.textContent;
  }
});
select('#assets','object',(id,b)=>{
  $('#asset').src='media/assets-'+id+'.jpg';
  $('#asset').alt=b.textContent+' · San Francisco models shown at different scales';
});
select('#angles','angle',(angle,b)=>{
  document.querySelectorAll('#styles img').forEach((img,i)=>{
    const style=['garage_row_midday','hill_haze','mission_overcast'][i];
    img.src='media/'+style+'-'+angle+'.jpg';
    img.alt=['sunny','foggy','mission'][i]+' · '+b.textContent;
  });
});
function showFrame(f){
  document.querySelectorAll('#returns img').forEach((img,i)=>{
    img.src='media/'+['static','dynamic','combined'][i]+'-'+f+'.png';
    img.alt=img.closest('figure').querySelector('figcaption').textContent+' · Frame '+f;
  });
}
select('#instants','frame',showFrame);
showFrame(0);

const copyButton=$('#copy-cite');
let resetCopy;
copyButton.onclick=async()=>{
  const text=$('#citation-text');
  let copied=false;
  try {
    await navigator.clipboard.writeText(text.textContent);
    copied=true;
  }catch{
    const range=document.createRange();
    range.selectNodeContents(text);
    const selection=window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    try{copied=document.execCommand('copy');}catch{}
    if(copied)selection.removeAllRanges();
  }
  const label=copyButton.querySelector('span');
  label.textContent=copied?'Copied!':'Text selected';
  clearTimeout(resetCopy);
  resetCopy=setTimeout(()=>{label.textContent='Copy BibTeX';},2000);
};

// No iframe or game request until both page load and an explicit launch.
const stage=$('#game-stage'),startGame=$('#start-game'),closeGame=$('#close-game');
const fullGame=$('#full-game'),gameStatus=$('#game-status'),idleStatus=gameStatus.textContent;
const loading=$('#city-loading');
function loadStage(label,percent){
  $('#city-phase').textContent=label;
  $('#city-percent').textContent=percent+'%';
  $('#city-progress').value=percent;
}
let game,gameReady=false;
const drivingKeys=new Set(['KeyW','KeyA','KeyS','KeyD','Space']);
const held=new Set();
function gameInView(){
  const rect=stage.getBoundingClientRect();
  return rect.bottom>0&&rect.top<innerHeight&&!document.hidden&&!detail.open;
}
function focusDrive(){
  if(!gameReady||!game||!gameInView())return;
  const message={type:'karlsruhe:focus',held:[...held]};
  game.focus({preventScroll:true});
  game.contentWindow.postMessage(message,'*');
  held.clear();
}
// Preserve only keys still held at handoff. No replay of taps during loading.
window.addEventListener('keydown',e=>{
  if(!game||!drivingKeys.has(e.code)||e.ctrlKey||e.altKey||e.metaKey||!gameInView())return;
  if(e.target!==document.body&&!stage.contains(e.target))return;
  e.preventDefault();
  held.add(e.code);
  focusDrive();
});
window.addEventListener('keyup',e=>held.delete(e.code));
window.addEventListener('blur',()=>held.clear());
document.addEventListener('visibilitychange',()=>held.clear());
window.addEventListener('message',e=>{
  if(!game||e.source!==game.contentWindow)return;
  if(e.data?.type==='karlsruhe:progress'){
    loadStage(e.data.label,e.data.percent);
    return;
  }
  if(e.data?.type==='karlsruhe:error'){
    loading.hidden=true;
    gameStatus.textContent='Could not load Karlsruhe. Check WebGL 2 support and try again.';
    return;
  }
  if(e.data?.type!=='karlsruhe:ready'||gameReady)return;
  loading.hidden=true;
  gameReady=true;
  game.style.opacity='1';
  game.style.pointerEvents='auto';
  fullGame.hidden=!stage.requestFullscreen;
  gameStatus.textContent='Space to brake · R to reset · H to hide controls';
  if(document.activeElement===document.body||stage.contains(document.activeElement))focusDrive();
  held.clear();
});
document.addEventListener('fullscreenchange',()=>{
  if(gameReady&&(document.fullscreenElement===stage||document.activeElement===game))focusDrive();
});
if(document.readyState==='complete')startGame.disabled=false;
else window.addEventListener('load',()=>{startGame.disabled=false;},{once:true});
startGame.onclick=()=>{
  if(game)return;
  const frame=document.createElement('iframe');
  game=frame;
  frame.title='Karlsruhe driving simulator';
  frame.allowFullscreen=true;
  gameStatus.textContent='';
  loading.hidden=false;
  loadStage('Starting WebGL',0);
  startGame.hidden=true;
  closeGame.hidden=false;
  // Keep the viewport laid out while the renderer prepares the first frame.
  frame.tabIndex=-1;
  frame.style.opacity='0';
  frame.style.pointerEvents='none';
  frame.src='game/Karlsruhe.html';
  stage.append(frame);
};
fullGame.onclick=async()=>{
  try{await stage.requestFullscreen();focusDrive();}
  catch{gameStatus.textContent='Fullscreen is unavailable in this browser.';}
};
closeGame.onclick=()=>{
  loading.hidden=true;
  game?.remove();
  game=null;gameReady=false;held.clear();
  closeGame.hidden=fullGame.hidden=true;
  gameStatus.textContent=idleStatus;
  startGame.hidden=false;
  startGame.focus();
};

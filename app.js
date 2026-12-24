'use strict';
(() => {
const $ = id => document.getElementById(id);
const status = text => { $('status').textContent = text; };
const size = 8192, jsonLimit = 4 * 1024 * 1024;
const idOk = id => typeof id === 'string' && /^[a-z0-9][a-z0-9-]{0,63}$/.test(id);
const validText = (v,n) => typeof v === 'string' && v.length<=n;
function validate(raw) {
  if (raw?.version!==1 || !Array.isArray(raw.categories) || !Array.isArray(raw.points) || raw.categories.length>150 || raw.points.length>5000) throw Error('Nieprawidłowy format map.json.');
  const categories=new Set(), points=new Set();
  const cleanCategories=raw.categories.map(c=>{
    if (!idOk(c?.id) || categories.has(c.id) || !validText(c.name,80) || !c.name.trim()) throw Error('Nieprawidłowa lub powtórzona kategoria.');
    categories.add(c.id); return {id:c.id,name:c.name.trim()};
  });
  for (const p of raw.points) if (Number.isSafeInteger(p?.id) && p.id>0 && p.id<1000000) {
    const key=`${p.categoryId}:${p.id}`;
    if(points.has(key))throw Error('Powtórzone ID w kategorii.');points.add(key);
  }
  const legacyNext=new Map();
  const cleanPoints=raw.points.map(p=>{
    if (!p || !categories.has(p.categoryId) || ![p.x,p.y].every(v=>Number.isInteger(v)&&v>=0&&v<size)) throw Error('Nieprawidłowy punkt, kategoria lub współrzędne.');
    let {id,categoryId,x,y,image}=p;
    if (typeof id==='string' && idOk(id)) {
      id=legacyNext.get(categoryId)??1;
      while(points.has(`${categoryId}:${id}`))id++;
      points.add(`${categoryId}:${id}`);legacyNext.set(categoryId,id+1);
    }
    if (!Number.isInteger(id)||id<1||id>=1000000|| (image!==undefined&&image!==imagePath(categoryId,id))) throw Error('Nieprawidłowe ID lub ścieżka zdjęcia.');
    return {id,categoryId,x,y,...(image?{image}:{}),...(validText(p.name,80)?{name:p.name}:{}),...(validText(p.note,1000)?{note:p.note}:{})};
  });
  return {version:1,categories:cleanCategories,points:cleanPoints};
}
if (typeof L==='undefined') { status('Nie udało się wczytać biblioteki mapy. Odśwież stronę.'); return; }
const map=L.map('map',{minZoom:-1,maxZoom:9,zoomSnap:.25,zoomDelta:.5,maxBoundsViscosity:1,worldCopyJump:false});
const bounds=L.latLngBounds(map.unproject([0,size],5),map.unproject([size,0],5));
const padding=L.point(28,28);
function fitZoomLimit() {
  // Calculate from available pixels rather than getBoundsZoom, which clamps to the current minimum.
  const available=map.getSize().subtract(padding.multiplyBy(2));
  const scale=Math.max(1,Math.min(available.x,available.y))/256;
  return Math.max(-1,Math.min(6,Math.floor(4*Math.log2(scale))/4));
}
map.setMinZoom(fitZoomLimit()).setMaxBounds(bounds.pad(.12));
map.fitBounds(bounds,{padding});
map.on('resize',()=>map.setMinZoom(fitZoomLimit()));
map.attributionControl.setPrefix(false);
let tileFailed=false;
const tileRoot='https://raw.githubusercontent.com/VIRUXE/gtav-map-tiles/master';
const baseTiles=L.tileLayer(`${tileRoot}/satelite/{z}/{x}-{y}.webp`,{
  bounds,minZoom:-1,minNativeZoom:0,maxNativeZoom:5,maxZoom:9,noWrap:true,
  attribution:'GTA V © Rockstar Games · <a href="https://github.com/VIRUXE/gtav-map-tiles">VIRUXE</a>'
}).on('tileerror',()=>{ tileFailed=true; refreshStatus(); }).addTo(map);
const viewControl=L.control({position:'bottomright'});
viewControl.onAdd=()=>{
  const group=L.DomUtil.create('div','map-views');
  group.setAttribute('role','group');group.setAttribute('aria-label','Podkład mapy');
  L.DomEvent.disableClickPropagation(group);L.DomEvent.disableScrollPropagation(group);
  const setView=key=>{
    for(const button of group.querySelectorAll('button'))button.setAttribute('aria-pressed',String(button.dataset.view===key));
    map.getContainer().classList.toggle('atlas-view',key==='atlas');
    tileFailed=false;
    // Re-add the layer so Leaflet rounds the tile level on fractional map zooms.
    baseTiles.remove().setUrl(`${tileRoot}/${key}/{z}/{x}-{y}.webp`,true).addTo(map);
    refreshStatus();
  };
  for(const [key,label] of [['atlas','Oryginalna'],['satelite','Satelita HD']]){
    if(group.childNodes.length)group.append(' / ');
    const button=L.DomUtil.create('button','',group);
    button.type='button';button.dataset.view=key;button.textContent=label;
    button.setAttribute('aria-pressed',String(key==='satelite'));
    button.onclick=()=>{if(button.getAttribute('aria-pressed')!=='true')setView(key);};
  }
  return group;
};
viewControl.addTo(map);
const pins=L.layerGroup().addTo(map);
const icon=L.divIcon({className:'pin',iconSize:[29,37],iconAnchor:[14,36],popupAnchor:[0,-30],html:'<svg viewBox="0 0 30 38" width="29" height="37" aria-hidden="true"><path d="M15 37C11 31 1 20 1 15a14 14 0 1 1 28 0c0 5-10 16-14 22z" fill="#00b894" stroke="#fff" stroke-width="1.5"/><circle cx="15" cy="14" r="5" fill="#11383a" stroke="#fff"/></svg>'});
const giftIcon=L.divIcon({className:'pin gift-pin',iconSize:[31,31],iconAnchor:[15.5,15.5],popupAnchor:[0,-16],html:'<svg viewBox="0 0 32 32" width="31" height="31" aria-hidden="true"><path d="M16 10C3 10 8 0 13 4c2 1 3 5 3 6Zm0 0c13 0 8-10 3-6-2 1-3 5-3 6Z" fill="none" stroke="#ffdc78" stroke-width="2.3" stroke-linejoin="round"/><rect x="6" y="13" width="20" height="15" rx="2.8" fill="#be3045" stroke="#fff4e8" stroke-width="1.4"/><rect x="4" y="9" width="24" height="7" rx="2" fill="#ed5466" stroke="#fff4e8" stroke-width="1.4"/><path d="M16 10v17" stroke="#ffe286" stroke-width="3.5"/></svg>'});
let data, editing=false, aiming=false, dirty=false, selected=null, activePoint=null, failure='';
let token='', tokenExpires=0, tokenTimer, baseText='', publishing=false, photoBlob=null, photoUrl='', photoRevision=0;
const tokenKey='FLAddon:repo-token:v1', tokenLifetime=24*60*60*1000;
const isFineGrained=value=>typeof value==='string'&&/^github_pat_[A-Za-z0-9_]+$/.test(value);
function forgetToken(){
  clearTimeout(tokenTimer);token='';tokenExpires=0;
  try{sessionStorage.removeItem(tokenKey);}catch{}
}
function expireToken(){
  if(token&&Date.now()>=tokenExpires){forgetToken();report('Minęły 24 godziny. Wpisz token ponownie, aby zapisać na GitHubie.');}
}
function setToken(value,expires){
  clearTimeout(tokenTimer);token=value;tokenExpires=expires;
  tokenTimer=setTimeout(expireToken,Math.max(0,expires-Date.now()));
}
try {
  const saved=JSON.parse(sessionStorage.getItem(tokenKey));
  if(isFineGrained(saved?.value)&&Number.isFinite(saved.expires)&&saved.expires>Date.now()&&saved.expires<=Date.now()+tokenLifetime)setToken(saved.value,saved.expires);
  else if(saved)forgetToken();
}catch{forgetToken();}
window.addEventListener('focus',expireToken);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)expireToken();});
const images=new Map();
function imagePath(category,id){return `assets/images/${category}/${id}.png`;}
function samePoint(a,b){return a.id===b.id&&a.categoryId===b.categoryId;}
function numbering(category){
  const ids=new Set(data.points.filter(p=>p.categoryId===category).map(p=>p.id));
  const ordered=[...ids].sort((a,b)=>a-b), max=ordered.at(-1)??0;
  const gaps=[];
  for(let i=1;i<ordered.length;i++)if(ordered[i]>ordered[i-1]+1){
    const begin=ordered[i-1]+1,end=ordered[i]-1;
    gaps.push(begin===end?String(begin):`${begin}–${end}`);
  }
  return {next:max+1,gaps};
}
function photoSrc(path){
  if(!path)return '';
  const pending=images.get(path);
  return pending?URL.createObjectURL(pending):`./${path}`;
}
let successUntil=0, successTimer;
function clearSaveConfirmation(){clearInterval(successTimer);successUntil=0;}
function showSaveConfirmation(){
  clearSaveConfirmation();failure='';successUntil=performance.now()+5000;
  successTimer=setInterval(()=>{
    if(performance.now()>=successUntil)clearSaveConfirmation();
    refreshStatus();
  },100);
  refreshStatus();
}
function report(message){clearSaveConfirmation();failure=message;refreshStatus();}
function refreshStatus() {
  $('publish').hidden=!(token&&dirty&&!publishing);
  $('token-open').textContent=token?'Token ✓':'Token';
  const seconds=Math.ceil((successUntil-performance.now())/1000);
  status([failure, seconds>0?`Zapisano na GitHubie · ${seconds} s`:'', tileFailed?'Niektóre kafelki mapy są niedostępne.':'', publishing?'Publikowanie…':dirty?'Zmiany nieopublikowane.':''].filter(Boolean).join(' ') || (data?'':'Wczytywanie danych…'));
}
// Radius in source-map pixels (the same coordinate system as point.x/y).
const giftRadius=16;
function giftZone(point){
  const ring=Array.from({length:48},(_,i)=>{
    const a=i*2*Math.PI/48;
    return map.unproject([point.x+giftRadius*Math.cos(a),point.y+giftRadius*Math.sin(a)],5);
  });
  return L.polygon(ring,{className:'gift-zone',stroke:false,fillColor:'#2584dc',fillOpacity:.32,interactive:false,smoothFactor:0});
}
function render() {
  const buttons=$('categories'); buttons.replaceChildren();
  const published=data.categories.length;
  for (const entry of [{id:null,name:'Wszystkie'},...data.categories]) {
    if (!published) break;
    const button=document.createElement('button'); button.className='category'; button.type='button'; button.textContent=entry.name;
    button.setAttribute('aria-pressed',String(entry.id===selected)); button.onclick=()=>{selected=entry.id;render();}; buttons.append(button);
  }
  const visible=data.points.filter(point=>!selected || point.categoryId===selected);
  $('summary').textContent=published?`Punkty na mapie: ${visible.length}`:'Brak kategorii. Dodaj pierwszą w trybie edycji.';
  pins.clearLayers();
  const giftCategories=new Set(data.categories.filter(c=>c.id==='prezenty-2026'||c.name.trim().toLowerCase()==='prezenty 2026').map(c=>c.id));
  for (const point of visible) {
    const isGift=giftCategories.has(point.categoryId),position=map.unproject([point.x,point.y],5);
    const label=`${isGift?'Prezent':'Znajdźka'} #${point.id}`;
    if(isGift)giftZone(point).addTo(pins);
    const marker=L.marker(position,{icon:isGift?giftIcon:icon,title:label,alt:label}).addTo(pins);
    marker.on('click',()=>{
      if (aiming)return;
      if (editing) {
        if(selected!==point.categoryId)return report('Wybierz kategorię tej znajdźki po lewej.');
        openPoint(point);return;
      }
      if(marker.isPopupOpen())return;
      const box=document.createElement('div'),header=document.createElement('div'),title=document.createElement('strong'),close=document.createElement('button');
      header.className='find-popup-header';title.textContent=label;
      close.type='button';close.className='photo-close';close.textContent='×';close.setAttribute('aria-label','Zamknij popup');
      close.onclick=e=>{e.stopPropagation();marker.closePopup();};
      header.append(title,close);box.append(header);
      if(point.image){
        const trigger=document.createElement('button'),img=document.createElement('img');
        trigger.type='button';trigger.className='photo-trigger';trigger.setAttribute('aria-label',`Powiększ zdjęcie: ${label}`);
        img.className='point-image';img.alt=`Zdjęcie: ${label}`;img.src=photoSrc(point.image);
        if(img.src.startsWith('blob:'))marker.once('popupclose',()=>URL.revokeObjectURL(img.src));
        img.onerror=()=>{trigger.disabled=true;};
        trigger.onclick=e=>{e.stopPropagation();openPhotoViewer(photoSrc(point.image),label);};
        trigger.append(img);box.append(trigger);
      }
      marker.bindPopup(box,{className:'find-popup',closeButton:false,maxWidth:330}).openPopup();
    });
  }
  refreshStatus();
}
const viewer=$('photo-viewer'),stage=$('viewer-stage'),fullPhoto=$('viewer-image');
let zoom=1,photoX=0,photoY=0,drag=null,viewerSrc='';
function layoutPhoto(){
  const w=stage.clientWidth,h=stage.clientHeight,nw=fullPhoto.naturalWidth,nh=fullPhoto.naturalHeight;
  if(!w||!h||!nw||!nh)return;
  const fit=Math.min(w/nw,h/nh), iw=nw*fit,ih=nh*fit;
  const rangeX=Math.max(0,(iw*zoom-w)/2),rangeY=Math.max(0,(ih*zoom-h)/2);
  photoX=Math.min(rangeX,Math.max(-rangeX,photoX));photoY=Math.min(rangeY,Math.max(-rangeY,photoY));
  fullPhoto.style.width=`${iw}px`;fullPhoto.style.height=`${ih}px`;
  fullPhoto.style.transform=`translate(-50%, -50%) translate(${photoX}px, ${photoY}px) scale(${zoom})`;
  stage.classList.toggle('can-pan',rangeX>0||rangeY>0);
  $('viewer-reset').textContent=`${Math.round(zoom*100)}%`;
}
function zoomPhoto(next,x=0,y=0){
  next=Math.max(1,Math.min(8,next));const ratio=next/zoom;
  photoX=x+(photoX-x)*ratio;photoY=y+(photoY-y)*ratio;zoom=next;layoutPhoto();
}
function openPhotoViewer(src,label){
  viewerSrc=src;zoom=1;photoX=photoY=0;drag=null;$('viewer-reset').textContent='100%';
  $('viewer-heading').textContent=label;fullPhoto.alt=`Zdjęcie: ${label}`;
  fullPhoto.src=src;viewer.showModal();layoutPhoto();
}
fullPhoto.onload=layoutPhoto;
new ResizeObserver(layoutPhoto).observe(stage);
$('viewer-close').onclick=()=>viewer.close();
$('viewer-in').onclick=()=>zoomPhoto(zoom*1.25);
$('viewer-out').onclick=()=>zoomPhoto(zoom/1.25);
$('viewer-reset').onclick=()=>zoomPhoto(1);
viewer.addEventListener('click',e=>{if(e.target===viewer){const r=viewer.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)viewer.close();}});
viewer.addEventListener('close',()=>{if(viewerSrc.startsWith('blob:'))URL.revokeObjectURL(viewerSrc);viewerSrc='';fullPhoto.removeAttribute('src');drag=null;stage.classList.remove('dragging','can-pan');});
stage.addEventListener('wheel',e=>{
  e.preventDefault();const r=stage.getBoundingClientRect();
  zoomPhoto(zoom*(e.deltaY<0?1.16:1/1.16),e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2);
},{passive:false});
stage.addEventListener('pointerdown',e=>{
  if(e.button!==0||!stage.classList.contains('can-pan'))return;
  e.preventDefault();stage.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY};stage.classList.add('dragging');
});
stage.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return;
  photoX+=e.clientX-drag.x;photoY+=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;layoutPhoto();
});
stage.addEventListener('lostpointercapture',()=>{drag=null;stage.classList.remove('dragging');});
function change(next) { data=validate(next);dirty=true;failure='';clearSaveConfirmation();render(); }
async function publish(){
  expireToken();
  if(!token||publishing||!dirty)return;
  publishing=true;failure='';clearSaveConfirmation();refreshStatus();
  try{
    const next=jsonText();
    if(new Blob([next]).size>jsonLimit)throw Error('JSON przekracza 4 MiB.');
    await window.publishFLAddon({token,baseText,jsonText:next,images:new Map(images)});
    baseText=next;images.clear();dirty=false;showSaveConfirmation();
  }catch(error){report(error.message||'Nie udało się zapisać na GitHubie. Szkic zachowano.');}
  finally{publishing=false;refreshStatus();}
}
$('publish').onclick=()=>void publish();
$('token-open').onclick=()=>{expireToken();if(!publishing)$('token-dialog').showModal();};
$('token-close').onclick=()=>$('token-dialog').close();
$('token-dialog').addEventListener('close',()=>{$('github-token').value='';});
$('token-forget').onclick=()=>{forgetToken();$('token-dialog').close();report('Zapis automatyczny wyłączony.');};
$('token-form').onsubmit=e=>{
  e.preventDefault();const value=$('github-token').value.trim();
  if(!isFineGrained(value)){report('Użyj tokena fine-grained GitHub.');$('token-dialog').close();return;}
  const expires=Date.now()+tokenLifetime;
  setToken(value,expires);$('token-dialog').close();
  try{
    sessionStorage.setItem(tokenKey,JSON.stringify({value,expires}));
    report('Token zapamiętany w tej karcie na maksymalnie 24 godziny.');
  }catch{report('Zapis włączony, ale przeglądarka nie pozwala zapamiętać tokena po odświeżeniu.');}
};
function editMode(value) {
  editing=value;map.closePopup();
  if(!editing&&aiming)setAiming(false);
  document.body.classList.toggle('editing',editing);$('tools').hidden=!editing;
  $('edit').textContent=editing?'Wyłącz tryb edycji':'Włącz tryb edycji';
  render();
}
function openPoint(point) {
  if (publishing) return;
  const category=data.categories.find(c=>c.id===selected);
  if (!category) return report('Najpierw wybierz lub dodaj kategorię po lewej.');
  const {next,gaps}=numbering(category.id);
  activePoint={...point,categoryId:category.id};
  $('point-heading').textContent=point.id?'Edytuj punkt':'Dodaj punkt';
  $('coordinates').textContent=`X: ${point.x}, Y: ${point.y}`;
  $('point-category').textContent=category.name;
  $('point-id').textContent=point.id??next;
  $('missing-ids').hidden=!gaps.length;
  $('missing-ids').textContent=`⚠ Brakujące ID: ${gaps.slice(0,20).join(', ')}${gaps.length>20?'…':''}`;
  $('remove-point').hidden=!point.id;
  photoBlob=null;$('point-photo').value='';$('photo-status').textContent='';
  setPhotoPreview(photoSrc(point.image));
  $('point-dialog').showModal();
}
function pointAt(latlng){
  const p=map.project(latlng,5);
  return {x:Math.min(size-1,Math.max(0,Math.round(p.x))),y:Math.min(size-1,Math.max(0,Math.round(p.y)))};
}
const gtaOverlay=window.createGtaOverlay({map});
const aimZoomStep=1/64;
const defaultZoomOptions={scrollWheelZoom:map.options.scrollWheelZoom,zoomSnap:map.options.zoomSnap,wheelPxPerZoomLevel:map.options.wheelPxPerZoomLevel};
function trimAimZoom(direction){
  if(!aiming)return;
  map.setZoom(map.getZoom()+direction*aimZoomStep,{animate:false});
  map.getContainer().focus({preventScroll:true});
}
function setAiming(value){
  aiming=value;gtaOverlay.setActive(value);
  document.body.classList.toggle('aiming',value);
  $('aim-crosshair').hidden=$('aim-controls').hidden=!value;
  $('aim').setAttribute('aria-pressed',String(value));
  $('aim').textContent=value?'Anuluj celowanie':'Wyceluj';
  Object.assign(map.options,value?{scrollWheelZoom:'center',zoomSnap:aimZoomStep,wheelPxPerZoomLevel:240}:defaultZoomOptions);
  if(value){map.closePopup();map.getContainer().focus({preventScroll:true});}
}
function confirmAim(){
  if(!aiming||!editing||publishing)return;
  if(!selected)return report('Najpierw wybierz kategorię po lewej.');
  map.stop();
  const target=map.getCenter();
  if(!bounds.contains(target))return report('Przesuń środek celownika na obszar mapy.');
  const point=pointAt(target);
  setAiming(false);openPoint(point);
}
$('aim').onclick=()=>{
  if(aiming){setAiming(false);return;}
  if(!editing||publishing)return;
  if(!selected)return report('Najpierw wybierz kategorię po lewej.');
  setAiming(true);
};
$('aim-zoom-out').onclick=()=>trimAimZoom(-1);
$('aim-zoom-in').onclick=()=>trimAimZoom(1);
$('aim-confirm').onclick=confirmAim;
$('aim-cancel').onclick=()=>{setAiming(false);$('aim').focus();};
const aimArrowOffsets=new Map([['ArrowLeft',[-2,0]],['ArrowRight',[2,0]],['ArrowUp',[0,-2]],['ArrowDown',[0,2]]]);
document.addEventListener('keydown',event=>{
  if(!aiming||event.isComposing||document.querySelector('dialog[open]'))return;
  const offset=aimArrowOffsets.get(event.key);
  if(offset&&!$('gta-align').hidden&&!$('gta-align-options').hidden&&!event.altKey&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.target.closest?.('input, textarea, select, [contenteditable]')){
    // Do not let Leaflet also apply its regular, much larger keyboard pan.
    event.preventDefault();event.stopPropagation();
    map.panBy(offset,{animate:false});return;
  }
  if(event.repeat)return;
  if(event.key==='Escape'){event.preventDefault();$('aim-cancel').click();return;}
  if(event.key!=='Enter'||event.target.closest?.('input:not([type="range"]), textarea, select, [contenteditable], a, button'))return;
  event.preventDefault();confirmAim();
},true);
map.on('click',event=>{
  if(aiming){map.getContainer().focus({preventScroll:true});return;}
  if (!editing || !bounds.contains(event.latlng)) return;
  openPoint(pointAt(event.latlng));
});
$('collapse').onclick=()=>{const closed=$('body').hidden=!$('body').hidden;$('collapse').textContent=closed?'+':'−';$('collapse').setAttribute('aria-expanded',String(!closed));$('collapse').setAttribute('aria-label',closed?'Rozwiń panel':'Zwiń panel');};
$('edit').onclick=()=>editMode(!editing);
$('new-category').onsubmit=event=>{
  event.preventDefault();const name=$('category-name').value.trim();if(!editing||publishing||!name)return;
  if(data.categories.some(c=>c.name.toLowerCase()===name.toLowerCase())){failure='Kategoria o tej nazwie już istnieje.';refreshStatus();return;}
  const slug=name.toLowerCase().replaceAll('ł','l').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,52)||'kategoria';
  let id=slug,i=2;while(data.categories.some(c=>c.id===id))id=`${slug}-${i++}`;
  const previous=selected;
  selected=id;
  try { change({...data,categories:[...data.categories,{id,name}]});$('category-name').value='';void publish(); }
  catch(error){selected=previous;failure=error.message;refreshStatus();}
};
$('point-form').onsubmit=event=>{
  event.preventDefault();if(!editing||!activePoint||publishing||$('point-form').querySelector('[type="submit"]').disabled)return;
  const point={...activePoint,id:activePoint.id??numbering(activePoint.categoryId).next};
  if(photoBlob)point.image=imagePath(point.categoryId,point.id);
  try {
    const next=validate({...data,points:activePoint.id?data.points.map(p=>samePoint(p,point)?point:p):[...data.points,point]});
    if(photoBlob)images.set(point.image,photoBlob);
    change(next);$('point-dialog').close();void publish();
  }catch(error){$('photo-status').textContent=error.message;}
};
$('cancel-point').onclick=()=>$('point-dialog').close();
$('remove-point').onclick=()=>{
  if(!editing||publishing||!activePoint?.id)return;
  if(activePoint.image&&!token){$('photo-status').textContent='Aby usunąć także zdjęcie z repozytorium, najpierw ustaw Token w panelu.';return;}
  if(!confirm('Usunąć znajdźkę i jej zdjęcie?'))return;
  if(activePoint.image)images.set(activePoint.image,null);
  change({...data,points:data.points.filter(p=>!samePoint(p,activePoint))});$('point-dialog').close();void publish();
};
function setPhotoPreview(src){
  if(photoUrl.startsWith('blob:'))URL.revokeObjectURL(photoUrl);
  photoUrl=src;
  const img=$('photo-preview');img.hidden=!src;
  if(src)img.src=src;else img.removeAttribute('src');
}
async function selectPhoto(file){
  if(!file)return;
  const revision=++photoRevision,feedback=$('photo-status');
  if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>12*1024*1024){feedback.textContent='Wybierz PNG, JPG lub WebP do 12 MiB.';return;}
  if(!token){feedback.textContent='Aby opublikować zdjęcie, najpierw ustaw Token w panelu.';return;}
  feedback.textContent='Przygotowywanie zdjęcia…';
  const save=$('point-form').querySelector('[type="submit"]');save.disabled=true;
  try{
    const bitmap=await createImageBitmap(file);
    const canvas=document.createElement('canvas');
    const scale=Math.min(1,1600/Math.max(bitmap.width,bitmap.height));
    canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
    canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
    const png=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
    if(revision!==photoRevision||!$('point-dialog').open)return;
    if(!png||png.size>8*1024*1024)throw Error('Nie udało się przygotować obrazu.');
    photoBlob=png;setPhotoPreview(URL.createObjectURL(png));feedback.textContent='Zdjęcie gotowe do zapisu.';
  }catch(error){if(revision===photoRevision)feedback.textContent=error.message;}
  finally{if(revision===photoRevision)save.disabled=false;}
}
$('point-photo').onchange=e=>void selectPhoto(e.target.files[0]);
$('point-dialog').addEventListener('paste',e=>{
  const file=[...(e.clipboardData?.files??[])].find(f=>f.type.startsWith('image/'));
  if(file){e.preventDefault();void selectPhoto(file);}
});
$('point-dialog').addEventListener('close',()=>{
  photoRevision++;photoBlob=null;setPhotoPreview('');$('point-form').querySelector('[type="submit"]').disabled=false;
});
const jsonText=()=>JSON.stringify(data,null,2)+'\n';
$('copy-json').onclick=async()=>{
  try {
    await navigator.clipboard.writeText(jsonText());
    failure='Skopiowano JSON do schowka. Repozytorium nie zostało zmienione.';
  } catch {
    failure='Nie udało się użyć schowka. Wybierz „Pobierz JSON”.';
  }
  refreshStatus();
};
$('export').onclick=()=>{
  const blob=new Blob([jsonText()],{type:'application/json'});
  if(blob.size>jsonLimit){failure='Plik przekracza limit 4 MiB. Zmniejsz liczbę opisów lub punktów.';refreshStatus();return;}
  const url=URL.createObjectURL(blob), link=document.createElement('a');link.href=url;link.download='map.json';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  if(!images.size&&!token)dirty=false;failure='Pobrano JSON. Aby opublikować zmiany, podmień data/map.json na GitHubie.';refreshStatus();
};
$('import').onclick=()=>$('file').click();
$('file').onchange=async()=>{
  const file=$('file').files[0];$('file').value=''; if(publishing||images.size)return report('Najpierw opublikuj bieżące zmiany zdjęć.');
  if(!file || (dirty&&!confirm('Zastąpić bieżący szkic zawartością pliku?')))return;
  try{
    if(file.size>jsonLimit)throw Error('Plik przekracza 4 MiB.');
    const next=validate(JSON.parse(await file.text()));
    const assetList=doc=>doc.points.flatMap(p=>p.image?[p.image]:[]).sort().join('\n');
    if(assetList(next)!==assetList(data))throw Error('Import JSON nie przenosi plików zdjęć. Zmień zdjęcia przez edytor.');
    selected=null;change(next);
  }catch(error){failure=`Nie wczytano JSON: ${error.message}`;refreshStatus();}
};
window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue='';}});
fetch('./data/map.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error(`HTTP ${r.status}`);return r.text();}).then(text=>{baseText=text;data=validate(JSON.parse(text));$('edit').disabled=false;render();}).catch(()=>{failure='Nie udało się odczytać data/map.json. Odśwież stronę lub sprawdź plik w repozytorium.';refreshStatus();});
})();

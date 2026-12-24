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
  const cleanPoints=raw.points.map(p=>{
    if (!idOk(p?.id) || points.has(p.id) || !categories.has(p.categoryId) || !validText(p.name,80) || !p.name.trim() || !validText(p.note,1000) || ![p.x,p.y].every(v=>Number.isInteger(v)&&v>=0&&v<size)) throw Error('Nieprawidłowy punkt, kategoria lub współrzędne.');
    points.add(p.id); return {id:p.id,categoryId:p.categoryId,name:p.name.trim(),note:p.note,x:p.x,y:p.y};
  });
  return {version:1,categories:cleanCategories,points:cleanPoints};
}
if (typeof L==='undefined') { status('Nie udało się wczytać biblioteki mapy. Odśwież stronę.'); return; }
const map=L.map('map',{minZoom:-1,maxZoom:6,zoomSnap:.25,zoomDelta:.5,maxBoundsViscosity:1,worldCopyJump:false});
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
L.tileLayer('https://raw.githubusercontent.com/VIRUXE/gtav-map-tiles/master/satelite/{z}/{x}-{y}.webp',{
  bounds,minZoom:-1,minNativeZoom:0,maxNativeZoom:5,maxZoom:6,noWrap:true,
  attribution:'GTA V © Rockstar Games · <a href="https://github.com/VIRUXE/gtav-map-tiles">VIRUXE</a>'
}).on('tileerror',()=>{ tileFailed=true; refreshStatus(); }).addTo(map);
const pins=L.layerGroup().addTo(map);
const icon=L.divIcon({className:'pin',iconSize:[29,37],iconAnchor:[14,36],popupAnchor:[0,-30],html:'<svg viewBox="0 0 30 38" width="29" height="37" aria-hidden="true"><path d="M15 37C11 31 1 20 1 15a14 14 0 1 1 28 0c0 5-10 16-14 22z" fill="#00b894" stroke="#fff" stroke-width="1.5"/><circle cx="15" cy="14" r="5" fill="#11383a" stroke="#fff"/></svg>'});
let data, editing=false, dirty=false, selected=null, activePoint=null, failure='';
function refreshStatus() {
  status([failure, tileFailed?'Niektóre kafelki satelitarne są niedostępne.':'', dirty?'Szkic zmieniony · pobierz JSON przed zamknięciem.':''].filter(Boolean).join(' ') || (data?'':'Wczytywanie danych…'));
}
function render() {
  const buttons=$('categories'); buttons.replaceChildren();
  const select=$('point-category'); select.replaceChildren();
  const published=data.categories.length;
  for (const entry of [{id:null,name:'Wszystkie'},...data.categories]) {
    if (!published) break;
    const button=document.createElement('button'); button.className='category'; button.type='button'; button.textContent=entry.name;
    button.setAttribute('aria-pressed',String(entry.id===selected)); button.onclick=()=>{selected=entry.id;render();}; buttons.append(button);
    if (entry.id) { const option=document.createElement('option');option.value=entry.id;option.textContent=entry.name;select.append(option); }
  }
  const visible=data.points.filter(point=>!selected || point.categoryId===selected);
  $('summary').textContent=published?`Punkty na mapie: ${visible.length}`:'Brak kategorii. Dodaj pierwszą w trybie edycji.';
  pins.clearLayers();
  for (const point of visible) {
    const marker=L.marker(map.unproject([point.x,point.y],5),{icon,title:point.name,alt:point.name}).addTo(pins);
    marker.on('click',()=>{
      if (editing) { openPoint(point); return; }
      const box=document.createElement('div'), title=document.createElement('strong'), note=document.createElement('p');
      title.textContent=point.name; note.textContent=point.note;box.append(title);if(point.note)box.append(note);
      marker.bindPopup(box).openPopup();
    });
  }
  refreshStatus();
}
function change(next) { data=validate(next);dirty=true;failure='';render(); }
function editMode(value) {
  editing=value;map.closePopup();
  document.body.classList.toggle('editing',editing);$('tools').hidden=!editing;
  $('edit').textContent=editing?'Wyłącz tryb edycji':'Włącz tryb edycji';
  render();
}
function openPoint(point) {
  if (!data.categories.length) { failure='Najpierw dodaj kategorię.';refreshStatus();return; }
  activePoint=point;
  $('point-heading').textContent=point.id?'Edytuj punkt':'Dodaj punkt';
  $('coordinates').textContent=`X: ${point.x}, Y: ${point.y}`;
  $('point-category').value=point.categoryId || selected || data.categories[0].id;
  $('point-name').value=point.name??'';
  $('point-note').value=point.note??'';
  $('remove-point').hidden=!point.id;
  $('point-dialog').showModal();
}
map.on('click',event=>{
  if (!editing || !bounds.contains(event.latlng)) return;
  const p=map.project(event.latlng,5);
  openPoint({x:Math.min(size-1,Math.max(0,Math.round(p.x))),y:Math.min(size-1,Math.max(0,Math.round(p.y)))});
});
$('collapse').onclick=()=>{const closed=$('body').hidden=!$('body').hidden;$('collapse').textContent=closed?'+':'−';$('collapse').setAttribute('aria-expanded',String(!closed));$('collapse').setAttribute('aria-label',closed?'Rozwiń panel':'Zwiń panel');};
$('edit').onclick=()=>editMode(!editing);
$('new-category').onsubmit=event=>{
  event.preventDefault();const name=$('category-name').value.trim();if(!name)return;
  if(data.categories.some(c=>c.name.toLowerCase()===name.toLowerCase())){failure='Kategoria o tej nazwie już istnieje.';refreshStatus();return;}
  const id=`k-${crypto.randomUUID()}`, previous=selected;
  selected=id;
  try { change({...data,categories:[...data.categories,{id,name}]});$('category-name').value=''; }
  catch(error){selected=previous;failure=error.message;refreshStatus();}
};
$('point-form').onsubmit=event=>{
  event.preventDefault();if(!editing||!activePoint)return;
  const name=$('point-name').value.trim();if(!name)return;
  const point={...activePoint,id:activePoint.id??`p-${crypto.randomUUID()}`,categoryId:$('point-category').value,name,note:$('point-note').value.trim()};
  try { change({...data,points:activePoint.id?data.points.map(p=>p.id===point.id?point:p):[...data.points,point]});$('point-dialog').close(); }
  catch(error){failure=error.message;refreshStatus();}
};
$('cancel-point').onclick=()=>$('point-dialog').close();
$('remove-point').onclick=()=>{if(!editing||!activePoint?.id||!confirm('Usunąć ten punkt ze szkicu?'))return;change({...data,points:data.points.filter(p=>p.id!==activePoint.id)});$('point-dialog').close();};
$('export').onclick=()=>{
  const blob=new Blob([JSON.stringify(data,null,2)+'\n'],{type:'application/json'});
  if(blob.size>jsonLimit){failure='Plik przekracza limit 4 MiB. Zmniejsz liczbę opisów lub punktów.';refreshStatus();return;}
  const url=URL.createObjectURL(blob), link=document.createElement('a');link.href=url;link.download='map.json';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  dirty=false;failure='Pobrano JSON. Aby opublikować zmiany, podmień data/map.json na GitHubie.';refreshStatus();
};
$('import').onclick=()=>$('file').click();
$('file').onchange=async()=>{
  const file=$('file').files[0];$('file').value=''; if(!file || (dirty&&!confirm('Zastąpić bieżący szkic zawartością pliku?')))return;
  try{if(file.size>jsonLimit)throw Error('Plik przekracza 4 MiB.');const next=validate(JSON.parse(await file.text()));selected=null;change(next);}catch(error){failure=`Nie wczytano JSON: ${error.message}`;refreshStatus();}
};
window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue='';}});
fetch('./data/map.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error(`HTTP ${r.status}`);return r.json();}).then(raw=>{data=validate(raw);$('edit').disabled=false;render();}).catch(()=>{failure='Nie udało się odczytać data/map.json. Odśwież stronę lub sprawdź plik w repozytorium.';refreshStatus();});
})();

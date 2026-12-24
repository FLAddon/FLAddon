'use strict';
(() => {
const $=id=>document.getElementById(id);
function fit(source,target){
  const [p,q,r]=source,[a,b,c]=target;
  const u=q.x-p.x,v=q.y-p.y,w=r.x-p.x,z=r.y-p.y;
  const m=b.x-a.x,n=b.y-a.y,j=c.x-a.x,k=c.y-a.y;
  const det=u*z-v*w, out=m*k-n*j;
  if(det*out<=0 || Math.abs(det)<.08*Math.hypot(u,v)*Math.hypot(w,z) || Math.abs(out)<.08*Math.hypot(m,n)*Math.hypot(j,k))return null;
  const A=(m*z-j*v)/det,B=(n*z-k*v)/det,C=(j*u-m*w)/det,D=(k*u-n*w)/det;
  const E=a.x-A*p.x-C*p.y,F=a.y-B*p.x-D*p.y;
  return [A,B,C,D,E,F];
}
window.createGtaOverlay=({map,bounds,notify})=>{
  const panel=$('gta-align'), preview=$('gta-preview-image'), file=$('gta-file'), note=$('gta-align-status'), guide=$('gta-guide');
  const pane=map.createPane('gtaScreenshot');pane.style.zIndex=350;pane.classList.add('leaflet-zoom-hide');pane.style.pointerEvents='none';
  const layer=document.createElement('img');layer.className='gta-overlay-image';layer.alt='';layer.hidden=true;pane.append(layer);
  let active=false,url='',width=0,height=0,sources=[],targets=[],pending=null,transform=null,aimPoint=null,pickAim=false,loadNr=0;
  function paint(){
    layer.hidden=!active||panel.hidden||!transform;
    if(layer.hidden)return;
    const [a,b,c,d,e,f]=transform,scale=map.getZoomScale(map.getZoom(),5),origin=map.getPixelOrigin();
    layer.style.transform=`matrix(${a*scale},${b*scale},${c*scale},${d*scale},${e*scale-origin.x},${f*scale-origin.y})`;
    layer.style.opacity=String(Number($('gta-opacity').value)/100);
  }
  function previewMarkers(){
    const dots=$('gta-preview-dots');dots.replaceChildren();
    if(!width)return;
    function dot(p,text){const el=document.createElement('span');el.textContent=text;el.style.left=`${100*p.x/width}%`;el.style.top=`${100*p.y/height}%`;dots.append(el);}
    sources.forEach((p,i)=>dot(p,String(i+1)));if(pending)dot(pending,String(sources.length+1));
    dot(aimPoint??{x:width/2,y:height/2},'+');
  }
  function refresh(error=''){
    $('gta-preview').hidden=!width;$('gta-align-options').hidden=!width;
    $('gta-use-target').hidden=!transform;
    $('gta-opacity-row').hidden=!transform;
    $('gta-pick-target').textContent=pickAim?'Anuluj wskazywanie celu':'Zaznacz cel na screenie';
    note.textContent=error||(!width?'Wybierz pełny zrzut mapy GTA V.':pickAim?'Kliknij miejsce, które chcesz przenieść na mapę.':transform?'Dopasowano 3 punkty. Sprawdź też czwarty, np. kolejny zakręt.':pending?`Punkt ${sources.length+1}/3: ustaw celownik na tym samym obiekcie w FLAddon i naciśnij Enter.`:`Punkt ${sources.length+1}/3: kliknij rozpoznawalny obiekt na zrzucie.`);
    guide.hidden=!width;previewMarkers();paint();
  }
  function reset(){sources=[];targets=[];pending=null;transform=null;pickAim=false;refresh();}
  function clear(){++loadNr;if(url)URL.revokeObjectURL(url);url='';width=height=0;aimPoint=null;file.value='';preview.removeAttribute('src');layer.removeAttribute('src');reset();}
  file.onchange=async()=>{
    const selected=file.files[0];if(!selected)return;
    if(!['image/png','image/jpeg','image/webp'].includes(selected.type)||selected.size>24*1024*1024){refresh('Wybierz PNG, JPG lub WebP do 24 MiB.');return;}
    const next=URL.createObjectURL(selected), nr=++loadNr;
    const img=new Image();img.src=next;
    try{await img.decode();}catch{URL.revokeObjectURL(next);if(nr===loadNr)refresh('Nie udało się odczytać zrzutu.');return;}
    if(nr!==loadNr){URL.revokeObjectURL(next);return;}
    if(url)URL.revokeObjectURL(url);url=next;width=img.naturalWidth;height=img.naturalHeight;aimPoint=null;
    preview.src=layer.src=url;layer.style.width=`${width}px`;layer.style.height=`${height}px`;reset();
  };
  preview.onclick=e=>{
    const r=preview.getBoundingClientRect();if(!width||!r.width||!r.height)return;
    const p={x:(e.clientX-r.left)*width/r.width,y:(e.clientY-r.top)*height/r.height};
    if(pickAim){aimPoint=p;pickAim=false;refresh();return;}
    if(transform)return;
    pending=p;map.getContainer().focus({preventScroll:true});refresh();
  };
  $('gta-align-open').onclick=()=>{panel.hidden=!panel.hidden;refresh();};
  $('gta-align-close').onclick=()=>{panel.hidden=true;paint();map.getContainer().focus({preventScroll:true});};
  $('gta-align-reset').onclick=reset;
  $('gta-align-clear').onclick=clear;
  $('gta-pick-target').onclick=()=>{pickAim=!pickAim;refresh();};
  $('gta-opacity').oninput=paint;
  $('gta-use-target').onclick=()=>{
    if(!transform)return;
    const [a,b,c,d,e,f]=transform,{x,y}=aimPoint??{x:width/2,y:height/2};
    const latlng=map.unproject([a*x+c*y+e,b*x+d*y+f],5);
    if(!bounds.contains(latlng)){notify('Cel ze zrzutu wypada poza mapą. Sprawdź punkty kalibracji.');return;}
    // At overview zoom Leaflet's maxBounds can prevent centering a point near the edge.
    const zoom=map.getZoom(),p=map.project(latlng,zoom),view=map.getSize(),box=map.options.maxBounds;
    const nw=map.project(box.getNorthWest(),zoom),se=map.project(box.getSouthEast(),zoom);
    const need=Math.max(1,(view.x/2+2)/Math.min(p.x-nw.x,se.x-p.x),(view.y/2+2)/Math.min(p.y-nw.y,se.y-p.y));
    const snap=map.options.zoomSnap;
    const next=zoom+Math.ceil(Math.log2(need)/snap)*snap;
    map.setView(latlng,Math.min(next,map.getMaxZoom()),{animate:false});map.getContainer().focus({preventScroll:true});
  };
  map.on('zoom moveend viewreset resize',paint);
  return {
    setActive(value){active=value;if(!value)panel.hidden=true;paint();},
    confirm(center){
      if(!active||panel.hidden||!width||transform)return false;
      if(!pending||pickAim){refresh();return true;}
      if(!bounds.contains(center)){refresh('Punkt musi leżeć w obszarze mapy.');return true;}
      const p=map.project(center,5);
      if(sources.some(q=>Math.hypot(q.x-pending.x,q.y-pending.y)<width*.025)||targets.some(q=>q.distanceTo(p)<4)){
        refresh('Wybierz trzy różne miejsca, rozstawione na mapie.');return true;
      }
      if(sources.length===2){
        const result=fit([...sources,pending],[...targets,p]);
        if(!result){refresh('Punkty nie tworzą poprawnego trójkąta. Sprawdź pary albo zacznij od nowa.');return true;}
        transform=result;
      }
      sources.push(pending);targets.push(p);pending=null;refresh();return true;
    }
  };
};
})();

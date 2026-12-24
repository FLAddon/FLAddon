'use strict';
(() => {
const $=id=>document.getElementById(id);
window.createGtaOverlay=({map})=>{
  const panel=$('gta-align'), crop=$('gta-overlay-crop'), image=$('gta-overlay-image');
  const file=$('gta-file'), status=$('gta-align-status'), options=$('gta-align-options'), toggle=$('gta-toggle');
  const opacity=$('gta-opacity'), zoom=$('gta-image-zoom');
  const ready='Przesuń mapę pod zrzutem i zgraj drogi. Enter wybierze środek celownika.';
  let active=false, url='', visible=true, loadId=0;
  const focusMap=()=>map.getContainer().focus({preventScroll:true});
  function paint(){
    crop.hidden=!active||panel.hidden||!url||!visible;
    options.hidden=!url;
    crop.style.opacity=Number(opacity.value)/100;
    image.style.setProperty('--gta-image-scale',Number(zoom.value)/100);
    toggle.textContent=visible?'Ukryj zrzut':'Pokaż zrzut';
    toggle.setAttribute('aria-pressed',String(visible));
  }
  $('gta-align-open').onclick=()=>{panel.hidden=!panel.hidden;paint();if(!panel.hidden&&url)focusMap();};
  $('gta-align-close').onclick=()=>{panel.hidden=true;paint();focusMap();};
  toggle.onclick=()=>{visible=!visible;paint();focusMap();};
  opacity.oninput=zoom.oninput=paint;
  $('gta-align-clear').onclick=()=>{
    ++loadId;if(url)URL.revokeObjectURL(url);url='';image.removeAttribute('src');file.value='';
    status.textContent='Wybierz pełny zrzut mapy z GTA, z celownikiem na środku.';paint();
  };
  file.onchange=async()=>{
    const picked=file.files[0];if(!picked)return;
    const id=++loadId;
    if(!['image/png','image/jpeg','image/webp'].includes(picked.type)||picked.size>24*1024*1024){status.textContent='Wybierz PNG, JPG lub WebP do 24 MiB.';return;}
    const next=URL.createObjectURL(picked), probe=new Image();probe.src=next;
    try{await probe.decode();}catch{URL.revokeObjectURL(next);if(id===loadId)status.textContent='Nie udało się otworzyć zrzutu.';return;}
    if(id!==loadId){URL.revokeObjectURL(next);return;}
    if(url)URL.revokeObjectURL(url);url=next;image.src=url;visible=true;
    status.textContent=ready;paint();if(active&&!panel.hidden)focusMap();
  };
  return {setActive(value){active=value;if(!value)panel.hidden=true;paint();}};
};
})();

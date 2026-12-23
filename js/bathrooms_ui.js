/* Baños separados en dos subpantallas. Cambio exclusivamente visual/navegación del bloque de baños. */
(function(){
  let bathSubStep=0;
  const originalRender=window.renderStep;
  const originalSave=window.saveStep;
  const fields={
    bath:[['space','Espacio insuficiente para el uso de ayudas',2],['door','Anchura de la puerta < 85 cm',1],['obstacles','Presencia de obstáculos fijos',1]],
    wc:[['space','Espacio insuficiente para el uso de silla de ruedas',2],['height','Altura del WC inadecuada',1],['bar','Ausencia/inadecuación de barra lateral',1],['door','Anchura de la puerta < 85 cm',1],['lateral','Espacio lateral WC-pared < 80 cm',1]]
  };
  const keyFor=k=>k==='bath'?'bathTypes':'wcTypes';
  const titleFor=k=>k==='bath'?'Baños para higiene':'Baños con WC';
  const factorFor=k=>k==='bath'?'PMB':'PMWC';
  const help={bath:'Registro heredado de hospitalización (PMB). En servicios ambulatorios los baños se pueden describir, pero no puntúan en PMAMB.',wc:'Registro heredado de hospitalización (PMWC). El WC puede describirse como información complementaria, pero no puntúa en PMAMB ambulatorio.'};

  const hygieneAidKinds=[
    ['camillaDucha','Camilla para la ducha'],
    ['baneraErgonomica','Bañera ergonómica (baño asistido) adecuada'],
    ['duchaErgonomica','Ducha ergonómica (ducha asistida) adecuada'],
    ['elevadorBanera','Elevador para bañera fija']
  ];
  function hygieneAidsData(){formData.ayudasHigiene=formData.ayudasHigiene||{};return formData.ayudasHigiene;}
  function escapeHtml(value){return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  function hygieneRow(key,label,v,extra){
    return '<tr><td>'+(extra?'<div class="hygiene-aid-custom"><input type="text" data-hygiene-custom="'+key+'" value="'+escapeHtml(v.descripcion||'')+'" placeholder="Especificar ayuda" aria-label="Nombre de la ayuda adicional"><button type="button" class="secondary" data-hygiene-remove="'+key+'">Eliminar</button></div>':escapeHtml(label))+'</td><td><select data-hygiene-presence="'+key+'" aria-label="Presencia: '+escapeHtml(label)+'"><option value="" '+(v.presencia==null?'selected':'')+'>Sin indicar</option><option value="si" '+(v.presencia===true?'selected':'')+'>Sí</option><option value="no" '+(v.presencia===false?'selected':'')+'>No</option></select></td><td><input type="number" min="0" step="1" data-hygiene-count="'+key+'" value="'+escapeHtml(v.numero??'')+'" aria-label="Número: '+escapeHtml(label)+'"></td></tr>';
  }
  function renderHygieneAids(){
    const d=hygieneAidsData(),extras=formData.ayudasHigieneAdicionales||[];
    return '<section class="registry-card"><h3>Ayudas para la higiene del paciente</h3><p>Información complementaria sobre ayudas de higiene. No forma parte de la puntuación de ambiente ambulatorio.</p><div class="hygiene-aid-scroll"><table class="hygiene-aid-table"><colgroup><col><col class="hygiene-presence-col"><col class="hygiene-count-col"></colgroup><thead><tr><th scope="col">Ayuda</th><th scope="col">Presencia</th><th scope="col">Número</th></tr></thead><tbody>'+
      hygieneAidKinds.map(([key,label])=>hygieneRow(key,label,d[key]||{},false)).join('')+
      extras.map((v,i)=>hygieneRow('extra_'+i,v.descripcion||'Ayuda adicional',v,true)).join('')+
      '</tbody></table></div><button type="button" class="secondary" id="addHygieneAid">+ Añadir otra ayuda</button></section>';
  }
  function readHygieneAids(){
    const d=hygieneAidsData();
    hygieneAidKinds.forEach(([key])=>{const p=document.querySelector('[data-hygiene-presence="'+key+'"]'),n=document.querySelector('[data-hygiene-count="'+key+'"]');if(!p||!n)return;const v=d[key]||{};v.presencia=p.value==='si'?true:p.value==='no'?false:null;v.numero=n.value===''?'':Number(n.value);d[key]=v;});
    const inputs=document.querySelectorAll('[data-hygiene-custom]');
    if(inputs.length)formData.ayudasHigieneAdicionales=[...inputs].map(el=>{const key=el.dataset.hygieneCustom,p=document.querySelector('[data-hygiene-presence="'+key+'"]'),n=document.querySelector('[data-hygiene-count="'+key+'"]');return {descripcion:el.value,presencia:p?.value==='si'?true:p?.value==='no'?false:null,numero:n?.value===''?'':Number(n?.value||0)};});
  }
  function isBathModule(){return selectedStudy==='hospitalizacion'&&MAPO_STUDIES[selectedStudy]?.steps?.[currentStep]?.title==='Factor ambiente — baños';}
  function read(k){
    const key=keyFor(k),xs=(formData[key]||[]).slice();
    document.querySelectorAll(`[data-brk="${k}"]`).forEach(el=>{
      const i=+el.dataset.bri,f=el.dataset.brf;xs[i]??={};
      if(el.type==='radio'){if(el.checked)xs[i][f]=f==='doorInward'?(el.value==='yes'?'Sí':'No'):el.value==='yes';}
      else if(el.tagName==='SELECT')xs[i][f]=el.value==='yes'?true:el.value==='no'?false:null;
      else xs[i][f]=el.type==='number'?(el.value===''?'':+el.value):el.value;
    });
    formData[key]=xs;
    if(k==='bath')readHygieneAids();
    let units=0,total=0;
    xs.forEach(x=>{const u=Number(x.units||0);units+=u;total+=u*fields[k].reduce((s,f)=>s+(x[f[0]]===true?f[2]:0),0);});
    const out=document.getElementById(`bath_result_${k}`);
    if(out)out.innerHTML=`<strong>${factorFor(k)}</strong>: ${units?formatMapoNumber(total/units):'Pendiente'} · Unidades: ${units}`;
  }

  function renderRegistry(k){
    const xs=formData[keyFor(k)]||[];
    return `<div class="bath-registry-context"><span>${help[k]}</span></div>
      <p><strong>Puede agrupar unidades exactamente iguales.</strong> Si una unidad tiene alguna característica diferente, cree otro tipo. Máximo 50 tipos.</p>
      <button type="button" class="secondary bath-add-top" data-radd-local="${k}" ${xs.length>=50?'disabled':''}>${k==='bath'?'+ Añadir tipo de baño para higiene':'+ Añadir tipo de baño con WC'}</button>
      <div class="registry-list">${xs.map((x,i)=>`<div class="registry-card bath-registry-card"><div class="registry-card-head"><h4>Tipo ${i+1}</h4><div style="display:flex;align-items:center;gap:8px"><span class="bath-type-badge">${factorFor(k)}</span><button type="button" class="secondary" data-remove-bath-type="${i}" style="width:auto">Eliminar</button></div></div><div class="grid"><label>Descripción<input type="text" data-brk="${k}" data-bri="${i}" data-brf="description" value="${x.description||''}"></label><label>Número de unidades<input type="number" min="1" step="1" data-brk="${k}" data-bri="${i}" data-brf="units" value="${x.units??''}"></label></div><div class="registry-questions">${fields[k].map(f=>`<div><strong>${f[1]}</strong><div class="choice-row"><label class="choice"><input type="radio" name="${k}_${i}_${f[0]}" data-brk="${k}" data-bri="${i}" data-brf="${f[0]}" value="yes" ${x[f[0]]===true?'checked':''}> Sí</label><label class="choice"><input type="radio" name="${k}_${i}_${f[0]}" data-brk="${k}" data-bri="${i}" data-brf="${f[0]}" value="no" ${x[f[0]]===false?'checked':''}> No</label>${f[0]==='space'?'<button type="button" class="help-trigger" data-bath-space-help aria-label="Ayuda sobre el espacio para el uso y giro de ayudas" aria-haspopup="dialog">?</button>':f[0]==='height'?'<button type="button" class="help-trigger" data-bath-height-help aria-label="Ayuda sobre la altura del WC" aria-haspopup="dialog">?</button>':f[0]==='bar'?'<button type="button" class="help-trigger" data-bath-bar-help aria-label="Ayuda sobre la barra lateral" aria-haspopup="dialog">?</button>':f[0]==='lateral'?'<button type="button" class="help-trigger" data-bath-lateral-help aria-label="Ayuda sobre el espacio lateral WC-pared" aria-haspopup="dialog">?</button>':''}</div></div>`).join('')}${k==='bath'?'</div><div class="registry-questions">':''}${k==='bath'?[['doorInward','Apertura hacia dentro'],['shower','¿Existe ducha?'],['fixedBathtub','¿Existe bañera fija?']].map(([f,label])=>`<div><strong>${label}</strong><div class="choice-row">${[['yes','Sí'],['no','No']].map(([v,t])=>`<label class="choice"><input type="radio" name="bath_${i}_${f}" data-brk="bath" data-bri="${i}" data-brf="${f}" value="${v}" ${(v==='yes'?(x[f]===true||/^(sí|si|yes)$/i.test(String(x[f]))):(x[f]===false||/^no$/i.test(String(x[f]))))?'checked':''}> ${t}</label>`).join('')}</div></div>`).join(''):`<div><strong>Apertura hacia dentro</strong><div class="choice-row">${[['yes','Sí'],['no','No']].map(([v,t])=>`<label class="choice"><input type="radio" name="wc_${i}_doorInward" data-brk="wc" data-bri="${i}" data-brf="doorInward" value="${v}" ${(v==='yes'?(x.doorInward===true||/^(sí|si|yes)$/i.test(String(x.doorInward))):(x.doorInward===false||/^no$/i.test(String(x.doorInward))))?'checked':''}> ${t}</label>`).join('')}</div></div>`}</div></div>`).join('')}</div>
      <div class="schedule-preview" id="bath_result_${k}"></div>`;
  }

  function calculatePartialFamb(){
    read('bath');
    read('wc');
    const pmB=(formData.bathTypes||[]).length?meanLocal('bath'):null;
    const pmWC=(formData.wcTypes||[]).length?meanLocal('wc'):null;
    const rooms=formData.roomTypes||[];
    const pmH=rooms.length?meanLocalRoom(rooms):null;
    const out=document.getElementById('partial_famb');
    if(!out)return;
    out.hidden=false;
    if(pmB===null&&pmWC===null){
      out.innerHTML='<strong>No se puede calcular todavía.</strong><br>Debe introducir al menos un tipo de baño para higiene o un tipo de baño con WC.';
      return;
    }
    if(pmH===null){
      const subtotal=(pmB||0)+(pmWC||0);
      out.innerHTML=`<strong>Cálculo parcial de Famb</strong><br>PMB = ${pmB===null?'Pendiente':formatMapoNumber(pmB)} · PMWC = ${pmWC===null?'Pendiente':formatMapoNumber(pmWC)}<br><strong>Subtotal baños = ${formatMapoNumber(subtotal)}</strong><br><span>Famb completo queda pendiente de PMH (habitaciones). Este cálculo parcial no exige introducir habitaciones.</span>`;
      return;
    }
    const pmamb=pmB+pmWC+pmH;
    const famb=pmamb<=5.8?.75:pmamb<=11.6?1.25:1.5;
    out.innerHTML=`<strong>Factor ambiente (Famb) = ${formatMapoNumber(famb)}</strong><br>PMB = ${formatMapoNumber(pmB)} · PMWC = ${formatMapoNumber(pmWC)} · PMH = ${formatMapoNumber(pmH)} · PMamb = ${formatMapoNumber(pmamb)}`;
  }

  function meanLocal(k){
    const xs=formData[keyFor(k)]||[];let n=0,t=0;
    xs.forEach(x=>{const u=Number(x.units||0);if(u>0){n+=u;t+=u*fields[k].reduce((s,f)=>s+(x[f[0]]===true?f[2]:0),0);}});
    return n?t/n:null;
  }

  function meanLocalRoom(xs){
    const roomFields=[['between',2],['foot',2],['bedSection',1],['underbed',2],['chairHeight',.5]];let n=0,t=0;
    xs.forEach(x=>{const u=Number(x.units||0);if(u>0){n+=u;t+=u*roomFields.reduce((s,[f,p])=>s+(x[f]===true?p:0),0);}});
    return n?t/n:null;
  }

  function renderBathScreen(kind){
    const container=document.getElementById('formContainer');
    const title=titleFor(kind);
    container.innerHTML=`<div class="bath-screen-header"><div><h3>${title}</h3><p>${kind==='bath'?'Registre aquí exclusivamente los baños destinados a la higiene del paciente.':'Registre aquí exclusivamente los baños con WC.'}</p></div><div class="bath-screen-step">${kind==='bath'?'Pantalla 1 de 2':'Pantalla 2 de 2'}</div></div><div class="bath-screen-tabs"><button type="button" class="secondary ${kind==='bath'?'active':''}" data-bath-sub="0">Baños para higiene</button><button type="button" class="secondary ${kind==='wc'?'active':''}" data-bath-sub="1">Baños con WC</button></div><div id="bathRegistryHost">${renderRegistry(kind)}</div>${kind==='bath'?renderHygieneAids():''}${kind==='wc'?'<div class="bath-famb-note">El cálculo parcial disponible es de hospitalización. En ambulatorio PMAMB solo integra las consultas y las habitaciones de hospital de día.</div><div class="partial-factor-box"><button type="button" class="secondary" id="bathPartialFamb">Cálculo parcial de Famb</button><div id="partial_famb" class="schedule-preview" hidden></div></div>':''}`;

    container.querySelectorAll('[data-bath-lateral-help]').forEach(btn=>btn.onclick=()=>window.MAPODialog.alert("Criterio de hospitalización, solo como referencia descriptiva en ambulatorio. Es suficiente disponer de un espacio lateral libre de al menos 80 cm (≥ 80 cm) en uno de los lados del inodoro para permitir el acercamiento de una silla de ruedas o realizar una transferencia lateral."));
    container.querySelectorAll('[data-bath-bar-help]').forEach(btn=>btn.onclick=()=>window.MAPODialog.alert("Criterio de hospitalización, solo como referencia descriptiva en ambulatorio. La inadecuación de la barra de apoyo puede deberse a su ausencia, a que sea fija (no abatible o extraíble) o a que su altura o distancia al WC dificulten la movilización del paciente."));
    container.querySelectorAll('[data-bath-height-help]').forEach(btn=>btn.onclick=()=>window.MAPODialog.alert("Criterio de hospitalización, solo como referencia descriptiva en ambulatorio. Las alzas en WC para conseguir una altura de 45–50 cm se consideran adecuadas. Se considera adecuada una altura del plano del asiento del inodoro comprendida entre 45 y 50 cm, conforme a las recomendaciones ergonómicas y de accesibilidad. Valores ligeramente superiores no deben considerarse automáticamente desfavorables, ya que no existe evidencia que incrementen el riesgo por manipulación de pacientes y, por el contrario, pueden facilitar las transferencias en personas con movilidad reducida. La penalización debería reservarse para alturas claramente inferiores al rango recomendado o para situaciones en las que la configuración del puesto dificulte objetivamente la transferencia."));
    container.querySelectorAll('[data-bath-space-help]').forEach(btn=>btn.onclick=()=>window.MAPODialog.alert('Criterio de hospitalización, solo como referencia descriptiva en ambulatorio. Se considera insuficiente el espacio para el uso y giro de ayudas cuando no se dispone de un espacio libre de 1,5 m de diámetro.'));
    document.querySelectorAll('[data-bath-sub]').forEach(btn=>btn.onclick=()=>{read(kind);bathSubStep=+btn.dataset.bathSub;renderBathScreen(bathSubStep===0?'bath':'wc');});
    document.querySelectorAll(`[data-brk="${kind}"]`).forEach(el=>el.addEventListener(el.type==='radio'?'change':'input',()=>read(kind)));
    document.querySelectorAll('[data-remove-bath-type]').forEach(b=>b.onclick=async()=>{if(!await window.MAPODialog.confirm('¿Eliminar este tipo y todos sus datos?'))return;read(kind);formData[keyFor(kind)].splice(Number(b.dataset.removeBathType),1);renderBathScreen(kind);});
    document.querySelector('[data-radd-local]')?.addEventListener('click',()=>{
      const key=keyFor(kind);formData[key]=formData[key]||[];if(formData[key].length>=50)return;
      read(kind);formData[key].push({});renderBathScreen(kind);
      setTimeout(()=>document.querySelector(`[data-brk="${kind}"][data-bri="${formData[key].length-1}"]`)?.closest('.registry-card')?.scrollIntoView({behavior:'smooth',block:'center'}),0);
    });
    if(kind==='bath'){
      document.querySelectorAll('[data-hygiene-presence],[data-hygiene-count],[data-hygiene-custom]').forEach(el=>el.addEventListener('input',readHygieneAids));
      document.getElementById('addHygieneAid')?.addEventListener('click',()=>{read('bath');const extras=formData.ayudasHigieneAdicionales=formData.ayudasHigieneAdicionales||[];if(extras.length>=50)return;extras.push({descripcion:'',presencia:null,numero:''});renderBathScreen('bath');});
      document.querySelectorAll('[data-hygiene-remove]').forEach(btn=>btn.addEventListener('click',()=>{read('bath');formData.ayudasHigieneAdicionales.splice(Number(btn.dataset.hygieneRemove.slice(6)),1);renderBathScreen('bath');}));
    }
    read(kind);

    if(kind==='wc')document.getElementById('bathPartialFamb').onclick=calculatePartialFamb;

    document.getElementById('previousStep').hidden=currentStep===0;
    document.getElementById('nextStep').hidden=false;
    document.getElementById('calculate').hidden=true;
    document.getElementById('progressBar').style.width=`${(currentStep+1)/MAPO_STUDIES[selectedStudy].steps.length*100}%`;
  }

  window.MAPOBathrooms={selectKind:kind=>{bathSubStep=kind==='wc'?1:0;if(isBathModule())renderBathScreen(bathSubStep===0?'bath':'wc');}};
  window.renderStep=function(){
    if(isBathModule()){
      document.getElementById('studyTitle').textContent=MAPO_STUDIES[selectedStudy].title;
      document.getElementById('studyDescription').textContent=`${MAPO_STUDIES[selectedStudy].description} · Paso ${currentStep+1} de ${MAPO_STUDIES[selectedStudy].steps.length}: Factor ambiente — baños`;
      renderBathScreen(bathSubStep===0?'bath':'wc');return;
    }
    originalRender();
  };

  window.saveStep=function(){
    if(isBathModule()){read('bath');read('wc');return;}
    originalSave();
  };

  const next=document.getElementById('nextStep');
  next.addEventListener('click',e=>{
    if(isBathModule()&&bathSubStep===0){e.preventDefault();e.stopImmediatePropagation();read('bath');bathSubStep=1;renderBathScreen('wc');}
  },true);
  const prev=document.getElementById('previousStep');
  prev.addEventListener('click',e=>{
    if(isBathModule()&&bathSubStep===1){e.preventDefault();e.stopImmediatePropagation();read('wc');bathSubStep=0;renderBathScreen('bath');}
  },true);
})();

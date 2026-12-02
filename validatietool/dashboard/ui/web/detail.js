"use strict";
(()=>{
const root=()=>document.getElementById('act-detail');
let current=null,key=null,request=null,loadSerial=0,textSerial=0,listScroll=null;
const fieldNames={quote:trUI('Citaat'),provision:trUI('Artikel'),duty_bearer:trUI('Drager'),duty_bearer_kind:trUI('Soort drager'),recipient:trUI('Ontvanger'),recipient_kind:trUI('Soort ontvanger'),action:trUI('Handeling'),io_id:'IO-type',cost_category:trUI('Kostencategorie'),data_items:trUI('Datavelden'),admin_actions:trUI('Administratieve handelingen'),trigger:'Trigger',frequency:trUI('Frequentie'),keep_available:trUI('Beschikbaar houden'),is_new_here:trUI('Nieuw in deze act'),counts_as_ab:trUI('Meetellen volgens regelengine'),ab_scope:trUI('Doelgroep'),duty_origin:trUI('Oorsprong'),source_kind:trUI('Bronsoort'),source_ref:trUI('Bronverwijzing'),io_reason:trUI('IO-motivering'),ab_reason:trUI('AB-motivering'),rule_reason:trUI('Regelreden')};
const text=value=>value==null||value===''?trUI('Niet opgeslagen'):typeof value==='boolean'?(value?trUI('Ja'):trUI('Nee')):typeof value==='object'?JSON.stringify(value,null,2):String(value);
const pretty=value=>esc(text(value));
const raw=(value,title=trUI('Oorspronkelijke velden'))=>htmlUI`<details class="raw-fields"><summary>${esc(title)}</summary><pre>${esc(JSON.stringify(value,null,2))}</pre></details>`;
const pairs=items=>htmlUI`<dl class="detail-fields">${items.map(([label,value])=>htmlUI`<dt>${esc(label)}</dt><dd>${pretty(value)}</dd>`).join('')}</dl>`;
const date=value=>value?new Date(value).toLocaleDateString(UI.locale):trUI('Niet opgeslagen');
const badge=(label,kind='')=>htmlUI`<span class="pill ${kind}">${esc(label)}</span>`;
const verdictBadge=ab=>badge(ab===null?trUI('Onbekend'):ab?'AB':trUI('Geen AB'),ab===null?'unknown':ab?'yes':'no');
function review(r){const association=r.association;return htmlUI`<article class="judge-card"><div class="detail-row"><strong>${esc(r.decision)}</strong><span>${esc(r.reviewer)} · ${esc(date(r.decided_at))} · #${r.decision_id}</span></div><p class="association">${esc(association.kind)} · ${association.current_by_duty_id?trUI('Direct gekoppeld aan een duty in deze run'):htmlUI`Doelruns: ${association.run_ids.join(', ')||trUI('niet vastgelegd')}`}${association.ambiguous?' · Niet als zekere huidige-runbeslissing behandelen':''}</p><p class="preserve">${pretty(r.note)}</p>${pairs([['Confidence',r.confidence],[trUI('Gecorrigeerde velden'),r.corrected]])}</article>`;}
function claim(c,context='claim'){
 const id=context==='loose'?htmlUI`loose-${c.obligation_id}`:htmlUI`claim-${context}-${c.obligation_id}`;
 const extra=['provision','duty_bearer','duty_bearer_kind','recipient','recipient_kind','action','cost_category','trigger','frequency','keep_available','is_new_here','ab_scope','duty_origin','source_kind','source_ref','inherited_near_miss','counts_as_ab','rule_reason'];
 const actions=c.action_details.map(a=>htmlUI`<tr><td>${esc(a.aa_id)}</td><td>${pretty(a.action_en)}${a.phase?htmlUI`<small>${esc(a.phase)} · ${esc(a.target_group??'')}</small>`:''}</td><td>${a.std_minutes==null?trUI('Niet opgeslagen'):esc(a.std_minutes)+' min'}</td></tr>`).join('');
 const eu=c.eu_links.map(link=>htmlUI`<a href="${esc(link.url)}" target="_blank" rel="noopener noreferrer">EUR-Lex ${esc(link.celex)} ↗</a>${link.local_available?htmlUI` <button type="button" data-eu="${esc(link.celex)}" data-eu-target="eu-${id}-${esc(link.celex)}">Lokale EU-tekst</button><div id="eu-${id}-${esc(link.celex)}"></div>`:''}`).join(' ');
 return htmlUI`<article class="reader-claim" id="${id}"><div class="reader-heading"><strong>${esc(c.reader.model??trUI('Model onbekend'))}</strong><span>${esc(c.reader.role??trUI('rol onbekend'))} · lezing ${c.reading_id} · claim ${c.obligation_id}</span></div><div class="detail-badges">${badge(c.counts_as_ab===null?trUI('Meetellen onbekend'):c.counts_as_ab?trUI('Lezer: telt mee'):trUI('Lezer: telt niet mee'),c.counts_as_ab===null?'unknown':c.counts_as_ab?'yes':'no')}${badge(c.io_id??trUI('IO-type ontbreekt'))}</div><blockquote>${pretty(c.quote)}</blockquote><p><strong>${pretty(c.io_type?.name_short)}</strong></p><details class="taxonomy"><summary>Taxonomiedefinitie (bron)</summary><p class="preserve">${pretty(c.io_type?.description)}</p><p>Kostencategorie: ${pretty(c.cost_definition?.name)}</p></details><div class="motivation"><h4>Waarom administratieve last?</h4><p>${pretty(c.ab_reason)}</p><h4>Waarom dit IO-type?</h4><p>${pretty(c.io_reason)}</p></div><details class="claim-more"><summary>Drager, ontvanger, regels en overige kenmerken</summary>${pairs(extra.map(k=>[fieldNames[k]??k,c[k]]))}<h4>Gevraagde datavelden</h4>${(c.data_items??[]).length?htmlUI`<ul>${c.data_items.map(v=>htmlUI`<li>${pretty(v)}</li>`).join('')}</ul>`:trUI('<p>Niet opgeslagen.</p>')}<h4>Administratieve handelingen en standaardtijd</h4>${actions?htmlUI`<div class="inner-table"><table><thead><tr><th>Code</th><th>Handeling</th><th>Standaardtijd</th></tr></thead><tbody>${actions}</tbody></table></div><p class="muted">Taxonomische standaardtijd, geen gemeten kosten van deze act.</p>`:trUI('<p>Geen handelingen opgeslagen.</p>')}${eu?htmlUI`<div class="eu-links">${eu}</div>`:c.source_kind?.startsWith('eu_')?trUI('<p class="muted">Geen rechtstreeks gekoppelde lokale EU-tekst vastgesteld. De oorspronkelijke bronverwijzing blijft hierboven zichtbaar.</p>'):''}</details></article>`;
}
// Presentation only: all conclusions and motivations come from the stored sources.
const present=value=>value!==null&&value!==undefined&&value!=='';
function distinct(claims,field){return [...new Set(claims.map(c=>c[field]).filter(present).map(text))].join(' / ')||null;}
function reasons(claims,field){
 const groups=new Map();
 for(const c of claims){if(!present(c[field]))continue;const value=text(c[field]);if(!groups.has(value))groups.set(value,[]);groups.get(value).push(c);}
 if(!groups.size)return trUI('<p class="missing-reason">Geen inhoudelijke motivering opgeslagen.</p>');
 const outcomes=new Set(claims.map(c=>c.counts_as_ab));
 return [...groups].map(([value,sources],index)=>{
  const attribution=sources.map(c=>(c.reader.model??trUI('Onbekende lezer'))+' ('+(c.counts_as_ab===true?trUI('telt mee als AB'):c.counts_as_ab===false?trUI('telt niet mee als AB'):trUI('meetellen onbekend'))+')').join(', ');
  const body=htmlUI`<p class="reason-text">${esc(value)}</p><small class="reason-source">Bron: ${esc(attribution)}</small>`;
  // An opposing assessment must remain visible beside the first assessment.
  return index>0&&outcomes.size===1?htmlUI`<details class="alternative-reason"><summary>Motivering van de andere lezer</summary>${body}</details>`:htmlUI`<div class="reason-source-block">${body}</div>`;
 }).join('');
}
function obligation(claims,{id,provision,quote,positive,index=0,duty=null,loose=false}){
 const outcomes=new Set(claims.map(c=>c.counts_as_ab)),conflict=outcomes.size>1;
 const label=loose?trUI('Beoordeling zonder gekoppelde registerbepaling'):positive===null?trUI('AB-telling van registerbepaling onbekend'):positive?trUI('Als AB getelde registerbepaling'):trUI('Niet als AB getelde registerbepaling');
 const io=distinct(claims,'io_id'),name=[...new Set(claims.map(c=>c.io_type?.name_short).filter(present))].join(' / ');
 const title=provision||trUI('Artikel niet opgeslagen');
 const whyAb=claims.length&&claims.every(c=>c.counts_as_ab===false)?trUI('Waarom telt dit niet mee als AB?'):claims.length&&claims.every(c=>c.counts_as_ab===true)?trUI('Waarom telt dit mee als AB?'):trUI('Waarom wel of geen AB?');
 return htmlUI`<details class="obligation-card" id="${id}"${index===0?' open':''}><summary><span><strong>${esc(title)}</strong><small>${esc(io||trUI('IO-type niet opgeslagen'))}${name?' · '+esc(name):''}</small></span><span class="obligation-result">${loose?badge(trUI('Losse beoordeling')):verdictBadge(positive)}${conflict?badge(trUI('Lezers verschillen'),'unknown'):''}</span></summary><div class="obligation-body">
 ${loose?claims.slice(1).map(c=>htmlUI`<span id="loose-${c.obligation_id}" class="obligation-anchor"></span>`).join('')+trUI('<p class="muted">Deze beoordeling is niet aan een registerbepaling gekoppeld en telt hier niet als extra bepaling.</p>'):''}
 <h3>Wat wordt gevraagd?</h3>${pairs([[trUI('Wie?'),distinct(claims,'duty_bearer')],[trUI('Handeling'),distinct(claims,'action')],[trUI('Aan wie?'),distinct(claims,'recipient')]])}
 <blockquote class="canonical">${pretty(quote)}</blockquote>
 <div class="reasoning-step"><h3><span>1</span> Waarom een informatieverplichting (IO)?</h3>${io?htmlUI`<p class="io-description">${esc(io)}${name?' · '+esc(name):''}</p>`:''}${reasons(claims,'io_reason')}</div>
 <div class="reasoning-step"><h3><span>2</span> ${whyAb}</h3>${conflict?trUI('<p class="detail-notice">De lezers verschillen over het meetellen als AB. Hun motiveringen staan hieronder afzonderlijk.</p>'):''}${reasons(claims,'ab_reason')}<h4>Reden om in deze act wel of niet mee te tellen</h4>${reasons(claims,'rule_reason')}</div>
 ${duty&&positive!==null&&claims.some(c=>c.counts_as_ab===true)!==positive?trUI('<p class="detail-notice">De meetelvlaggen van de lezers sluiten niet aan bij de opgeslagen telling van deze bepaling. Beide bronuitkomsten blijven behouden.</p>'):''}
 <details class="supporting-evidence"><summary>Bronbeoordelingen en overige kenmerken</summary><p class="muted">${esc(label)}. De uitleg hierboven is overgenomen uit de opgeslagen beoordelingen; er is geen nieuw oordeel berekend.</p>${duty?pairs([[trUI('Register-ID'),duty.duty_id],['Status',duty.status],[trUI('Reviewreden'),duty.review_reason],[trUI('Oorsprong'),duty.duty_origin],[trUI('Opgeslagen claims / AB-claims'),htmlUI`${duty.n_claims??trUI('onbekend')} / ${duty.n_ab_claims??trUI('onbekend')}`],[trUI('Gekoppelde claims / AB-claims'),htmlUI`${duty.actual_claims} / ${duty.actual_ab_claims}`],[trUI('Lezersverschillen'),duty.differences.map(k=>fieldNames[k]??k).join(', ')||trUI('Geen veldverschillen opgeslagen')]]):''}<div class="reader-grid">${claims.map(c=>claim(c,id)).join('')||trUI('<p>Geen gekoppelde bronbeoordelingen. Daarom is geen inhoudelijke motivering beschikbaar.</p>')}</div>${duty?.reviews.length?htmlUI`<h4>Gekoppelde judge-beslissingen</h4>${duty.reviews.map(review).join('')}`:''}</details>
 </div></details>`;
}
// Compacte weergave: één motivering per stap, bij voorkeur van een lezer die de bepaling als AB telde.
function bestReason(claims,field){
 const usable=claims.filter(c=>present(c[field]));
 const chosen=usable.find(c=>c.counts_as_ab===true)??usable[0];
 return chosen?htmlUI`<p class="reason-text">${esc(text(chosen[field]))}</p>`:trUI('<p class="missing-reason">Geen inhoudelijke motivering opgeslagen.</p>');
}
function compactObligation(claims,{id,provision,quote,index=0}){
 const io=distinct(claims,'io_id'),name=[...new Set(claims.map(c=>c.io_type?.name_short).filter(present))].join(' / ');
 return htmlUI`<details class="obligation-card" id="${id}"${index===0?' open':''}><summary><span><strong>${esc(provision||trUI('Artikel niet opgeslagen'))}</strong><small>${esc(io||trUI('IO-type niet opgeslagen'))}${name?' · '+esc(name):''}</small></span><span class="obligation-result">${verdictBadge(true)}</span></summary><div class="obligation-body">
 <h3>Wat wordt gevraagd?</h3>${pairs([[trUI('Wie?'),distinct(claims,'duty_bearer')],[trUI('Handeling'),distinct(claims,'action')],[trUI('Aan wie?'),distinct(claims,'recipient')]])}
 <blockquote class="canonical">${pretty(quote)}</blockquote>
 <div class="reasoning-step"><h3><span>1</span> Waarom een informatieverplichting (IO)?</h3>${bestReason(claims,'io_reason')}</div>
 <div class="reasoning-step"><h3><span>2</span> Waarom telt dit mee als AB?</h3>${bestReason(claims,'ab_reason')}</div>
 </div></details>`;
}
function compactRender(d){
 const url=safeUrl(d.act.url),exportBase=htmlUI`/api/act/${d.act.act_id}/export.`;
 const positive=d.duties.filter(item=>item.n_ab_claims>0);
 const cards=positive.map((item,index)=>compactObligation(item.claims,{id:htmlUI`duty-${item.duty_id}`,provision:item.provision,quote:item.canonical_quote,index}));
 const evidence=abEvidence(d,false);
 root().innerHTML=htmlUI`<div class="detail-top"><a href="${esc(window.ABList.returnUrl())}" data-back>← ${esc(window.ABList.returnLabel())}</a><div class="detail-actions"><a class="export-link" href="${UI.url(`${exportBase}md?run_id=${d.run_id}`)}">Markdown ↓</a><a class="export-link" href="${UI.url(`${exportBase}pdf?run_id=${d.run_id}`)}">PDF ↓</a></div></div>
 <header class="act-identity"><p class="eyebrow">ACT · NUMAC ${esc(d.act.numac)}</p><h1 class="act-title">${esc(d.act.title??trUI('Titel ontbreekt'))}</h1><p class="act-facts">${esc(d.act.act_form??d.act.doc_type??trUI('Type onbekend'))} · Ondertekend ${esc(date(d.act.act_date))} · Gepubliceerd ${esc(date(d.act.pub_date))}${url?htmlUI` · <a href="${esc(url)}" target="_blank" rel="noopener noreferrer">Lees de publicatie ↗</a>`:''}</p></header>
 <section class="verdict-overview" id="verdict-block"><div class="detail-row"><h2>Waarom AB?</h2>${verdictBadge(d.verdict.ab)}</div><p>Bepalingen met een administratieve last in deze act: ${number(positive.length)}.</p>${evidence}</section>
 <section id="duties-block" class="obligations-section"><h2>Bepalingen met administratieve lasten</h2>${cards.length?htmlUI`<p class="muted">Open een bepaling voor de motivering.</p>${cards.join('')}`:trUI('<p class="detail-empty">Geen bepalingen met administratieve lasten opgeslagen.</p>')}</section>
 <details class="detail-panel" id="full-text"><summary>Volledige acttekst en gemarkeerde citaten</summary><div class="text-toolbar"><label>Tekstversie <select id="text-variant"><option value="raw">Ruwe opgeslagen tekst</option><option value="llm">Opgeschoonde leestekst</option></select></label><span id="text-status"></span></div><div id="text-legend"></div><div id="marker-links"></div><div id="text-content" class="full-act-text"></div></details>`;
 document.getElementById('full-text').addEventListener('toggle',event=>{if(event.target.open&&!event.target.dataset.loaded){event.target.dataset.loaded='yes';loadText();}});
 document.getElementById('text-variant').addEventListener('change',loadText);
 document.title=htmlUI`${d.act.numac} · AB-dashboard`;
}
function abEvidence(d,more=true){
 if(d.verdict.ab!==true)return '';
 const positiveDuties=d.duties.filter(item=>item.n_ab_claims>0),positiveIds=new Set(positiveDuties.map(item=>item.duty_id));
 const candidates=positiveDuties.map(item=>({quote:item.canonical_quote||item.claims.find(c=>c.counts_as_ab===true&&present(c.quote))?.quote,provision:item.provision,target:htmlUI`duty-${item.duty_id}`,source:trUI('Registerbepaling')}));
 for(const c of d.claims){
  if(!more)break;
  if(c.counts_as_ab!==true||(c.linked_duty_ids??[]).some(id=>positiveIds.has(id)))continue;
  const duty=d.duties.find(item=>item.claims.some(claim=>claim.obligation_id===c.obligation_id));
  const loose=d.loose_claims.find(item=>item.obligation_id===c.obligation_id);
  if(duty||loose)candidates.push({quote:c.quote,provision:c.provision,target:duty?htmlUI`duty-${duty.duty_id}`:htmlUI`loose-${c.obligation_id}`,source:'Positieve lezersbeoordeling'});
 }
 const seen=new Set(),items=candidates.filter(item=>{
  if(!present(item.quote))return false;
  const key=String(item.quote).replace(/\s+/g,' ').trim();
  if(seen.has(key))return false;seen.add(key);return true;
 });
 if(!items.length)return trUI('<p class="missing-reason">Bij dit AB-verdict is geen broncitaat gekoppeld aan een als AB getelde bepaling of positieve lezersbeoordeling. Er is daarom geen concrete tekst om hier als onderbouwing te tonen.</p>');
 const excerpt=item=>more?htmlUI`<figure class="verdict-excerpt"><blockquote>${pretty(item.quote)}</blockquote><figcaption><a href="#${item.target}" data-jump="${item.target}">${esc(item.provision||'Bekijk de verplichting')} · Bekijk de IO- en AB-motivering →</a><small>${esc(item.source)}</small></figcaption></figure>`:htmlUI`<figure class="verdict-excerpt"><blockquote>${pretty(item.quote)}</blockquote><figcaption><a href="#${item.target}" data-jump="${item.target}">${esc(item.provision||trUI('Bepaling'))} · Bekijk de motivering →</a></figcaption></figure>`;
 return htmlUI`<div class="verdict-evidence"><h3>Tekst waarop de AB-beoordeling steunt</h3>${items.slice(0,3).map(excerpt).join('')}${more&&items.length>3?htmlUI`<details class="alternative-reason"><summary>Meer broncitaten (${items.length-3})</summary>${items.slice(3).map(excerpt).join('')}</details>`:''}</div>`;
}
function processing(d){
 const roles={primary:'Hoofdlezer',secondary:'Tweede lezer',judge:'Controle'};
 const models=(d.run.models??[]).map(m=>htmlUI`<li><span class="processing-model-name">${pretty(m.model)}</span><span class="processing-role">${esc(roles[m.role]??m.role??'Rol onbekend')}</span></li>`).join('');
 const scope={business:trUI('Onderneming'),citizen:trUI('Burger'),both:trUI('Onderneming en burger')};
 return htmlUI`<section class="processing-block" aria-labelledby="processing-title"><div class="processing-heading"><h3 id="processing-title">Geselecteerde verwerking</h3><label for="detail-run">Run <select id="detail-run">${d.available_runs.map(r=>htmlUI`<option value="${r}"${r===d.run_id?' selected':''}>Run ${r}</option>`).join('')}</select></label></div>
 <div class="processing-grid"><div class="processing-meta"><h4>Gegevensversie</h4>${pairs([[trUI('Registermoment'),new Date(d.source.snapshot_utc).toLocaleString(UI.locale,{timeZone:'Europe/Brussels'})+' (Europe/Brussels)'],['Engine',d.run.engine_version]])}</div><div><h4>Gebruikte modellen</h4><ul class="processing-models">${models||trUI('<li>Geen modellen opgeslagen.</li>')}</ul></div></div>
 <div class="processing-result"><div><span class="processing-label">Actverdict</span>${verdictBadge(d.verdict.ab)}</div><div><span class="processing-label">AB-bepalingen in het register</span><strong>${number(d.explanation.ab_duties)}</strong></div><div><span class="processing-label">Review vereist</span><strong>${yesNo(d.verdict.needs_review)}</strong></div>${present(d.verdict.ab_scope)?htmlUI`<div><span class="processing-label">Doelgroep</span><strong>${esc(scope[d.verdict.ab_scope]??d.verdict.ab_scope)}</strong></div>`:''}</div>
 ${present(d.verdict.review_reason)?htmlUI`<p class="processing-review"><strong>Reviewreden</strong> ${pretty(d.verdict.review_reason)}</p>`:''}
 <details class="processing-source"><summary>Oorspronkelijke verdictvelden</summary>${pairs([[trUI('Oorspronkelijke reden'),d.verdict.reason],[trUI('Verdictteller'),d.verdict.n_ab_obligations],[trUI('Registertelling'),d.explanation.ab_duties],[trUI('Doelgroep van de act'),d.verdict.ab_scope],[trUI('Review vereist'),d.verdict.needs_review],[trUI('Reviewreden'),d.verdict.review_reason]])}</details>${d.explanation.notes.map(note=>htmlUI`<p class="detail-notice">${esc(note)}</p>`).join('')}</section>`;
}
function render(d){
 if(d.compact)return compactRender(d);
 const ab=d.verdict.ab,url=safeUrl(d.act.url),exportBase=htmlUI`/api/act/${d.act.act_id}/export.`;
 const ordered=[...d.duties].sort((a,b)=>Number(b.n_ab_claims>0)-Number(a.n_ab_claims>0));
 const cards=ordered.map((item,index)=>obligation(item.claims,{id:htmlUI`duty-${item.duty_id}`,provision:item.provision,quote:item.canonical_quote,positive:item.n_ab_claims==null?null:item.n_ab_claims>0,index,duty:item}));
 const loose=new Map();
 for(const c of d.loose_claims){const group=JSON.stringify([c.provision,c.quote_norm||c.quote]);if(!loose.has(group))loose.set(group,[]);loose.get(group).push(c);}
 for(const group of loose.values()){const c=group[0];cards.push(obligation(group,{id:htmlUI`loose-${c.obligation_id}`,provision:c.provision,quote:c.quote,positive:null,index:cards.length,loose:true}));}
 const amended=d.amended_acts.map(a=>htmlUI`<li>${pretty(a.reference)}${a.links.map(link=>htmlUI` <a href="#act/${link.act_id}">${esc(link.numac)} →</a>`).join('')}<small>Bron: ${esc(a.model)}</small></li>`).join('');
 root().innerHTML=htmlUI`<div class="detail-top"><a href="${esc(window.ABList.returnUrl())}" data-back>← ${esc(window.ABList.returnLabel())}</a><div class="detail-actions"><a class="export-link" href="${UI.url(`${exportBase}md?run_id=${d.run_id}`)}">Markdown ↓</a><a class="export-link" href="${UI.url(`${exportBase}pdf?run_id=${d.run_id}`)}">PDF ↓</a></div></div>
 <header class="act-identity"><p class="eyebrow">ACT · NUMAC ${esc(d.act.numac)}</p><h1 class="act-title">${esc(d.act.title??trUI('Titel ontbreekt'))}</h1><p class="act-facts">${esc(d.act.act_form??d.act.doc_type??trUI('Type onbekend'))} · Ondertekend ${esc(date(d.act.act_date))} · Gepubliceerd ${esc(date(d.act.pub_date))}${url?htmlUI` · <a href="${esc(url)}" target="_blank" rel="noopener noreferrer">Lees de publicatie ↗</a>`:''}</p></header>
 <section class="verdict-overview" id="verdict-block"><div class="detail-row"><h2>Waarom ${ab===null?trUI('onbekend'):ab?'AB':trUI('geen AB')}?</h2>${verdictBadge(ab)}</div><p>${esc(d.explanation.summary)}</p>${abEvidence(d)}${ab!==true?htmlUI`<p class="muted">${cards.length?trUI('Bekijk hieronder de IO- en AB-motiveringen per verplichting, in hun oorspronkelijke taal.'):trUI('Er zijn geen bepalingen of lezersclaims met een inhoudelijke IO-/AB-motivering opgeslagen voor deze run.')}</p>`:''}</section>
 <section id="duties-block" class="obligations-section"><h2>Verplichtingen en motivering</h2>${cards.length?htmlUI`<p class="muted">${ordered.length} registerbepaling${ordered.length===1?'':(UI.language==='en'?'s':'en')}${loose.size?htmlUI` · ${loose.size} losse beoordeling${loose.size===1?'':(UI.language==='en'?'s':'en')}`:''}. Open een bepaling om de onderbouwing te lezen.</p>${cards.join('')}`:trUI('<p class="detail-empty">Geen onderliggende verplichtingen beschikbaar. Het ontbreken van motivering wordt niet aangevuld met een nieuw oordeel.</p>')}</section>
 <details class="detail-panel" id="full-text"><summary>Volledige acttekst en gemarkeerde citaten</summary><div class="text-toolbar"><label>Tekstversie <select id="text-variant"><option value="raw">Ruwe opgeslagen tekst</option><option value="llm">Opgeschoonde leestekst</option></select></label><span id="text-status"></span></div><div id="text-legend"></div><div id="marker-links"></div><div id="text-content" class="full-act-text"></div></details>
 <details class="detail-panel" id="registration-block"><summary>Actgegevens, registratie en controles</summary>
 <h3>Act en bron</h3>${pairs([['NUMAC',d.act.numac],[trUI('Instrument'),d.act.act_form],[trUI('Niveau / entiteit'),htmlUI`${d.act.level??trUI('Onbekend')} / ${d.act.entity??trUI('Onbekend')}`],[trUI('Herkend overheidsorgaan'),d.orgaan],[trUI('Beleidsrubriek'),d.beleidsdomein],[trUI('Taal'),d.act.lang]])}
 ${d.authority_mapping?htmlUI`<details class="supporting-evidence"><summary>Herkomst van orgaan en beleidsrubriek</summary>${pairs([[trUI('Herkenning'),d.authority_mapping.status],[trUI('Hoofdingen gelezen'),d.authority_mapping.source?.snapshot_utc?new Date(d.authority_mapping.source.snapshot_utc).toLocaleString(UI.locale,{timeZone:'Europe/Brussels'})+' (Europe/Brussels)':null],[trUI('Methode'),trUI('Expliciete hoofding of benoemde uitgever; geen afleiding uit het onderwerp.')],[trUI('Beleidsrubriek'),d.authority_mapping.domain_method==='expliciete_voordragende_portefeuille'?trUI('Expliciet genoemde portefeuille van de voordragende minister; geen afleiding van een ministerie.'):d.authority_mapping.domain_method==='expliciete_diensthoofding'?trUI('Brede dashboardrubriek per expliciete diensthoofding.'):trUI('Geen beleidsrubriek vastgesteld.')]])}${d.authority_mapping.evidence.map(e=>htmlUI`<blockquote class="canonical">${pretty(e.text)}</blockquote>`).join('')||trUI('<p>Geen eenduidig herkenbare hoofding beschikbaar.</p>')}${(d.authority_mapping.domain_evidence||[]).length?htmlUI`<h4>Bronbewijs beleidsrubriek</h4>${d.authority_mapping.domain_evidence.map(e=>htmlUI`<blockquote class="canonical">${pretty(e.text)}</blockquote>`).join('')}`:''}<p class="muted">De beleidsrubriek is geen inhoudelijke classificatie van deze act. Bij vertalingen kan de hoofding de publicerende dienst benoemen. De koppeling is geen afzonderlijke toets van de juridische bevoegdheid.</p></details>`:''}
 ${processing(d)}
 <details class="supporting-evidence"><summary>Actrelaties en gewijzigde acts</summary>${d.readings.map(r=>htmlUI`<p><strong>${esc(r.model_slug)}</strong>: ${pretty(r.act_relation)}</p>`).join('')}${amended?htmlUI`<ul class="amended-list">${amended}</ul>`:trUI('<p>Geen gewijzigde acts opgeslagen.</p>')}</details>
 <details class="supporting-evidence" id="reviews-block"><summary>Judge-beslissingen (${d.reviews.length})</summary><p class="muted">Inclusief historie en ambigue koppelingen. Correcties worden niet op het actverdict toegepast.</p>${d.reviews.map(review).join('')||trUI('<p>Geen judge-beslissingen opgeslagen.</p>')}</details>
 <details class="supporting-evidence" id="quality-block"><summary>Tekstkwaliteit en lezersfouten</summary>${pairs([[trUI('Aantal artikels'),d.text_metadata?.n_articles],['Disposition',d.text_metadata?.disposition],['Cleaner',d.text_metadata?.cleaner_version],[trUI('Lengte ruwe tekst'),d.text_metadata?.raw_chars],[trUI('Lengte leestekst'),d.text_metadata?.llm_chars],[trUI('Mogelijke afkapping (precies 32.767 tekens)'),d.text_metadata?.raw_chars==null?null:d.text_metadata.raw_chars===32767]])}${d.readings.map(r=>htmlUI`<article><h4>${esc(r.model_slug)}</h4>${pairs([[trUI('Lezing'),r.reading_id],[trUI('Fout'),r.error],[trUI('Afgekapt volgens lezer'),r.text_truncated],[trUI('Tekens / verstuurd'),htmlUI`${r.text_chars??trUI('onbekend')} / ${r.text_chars_sent??trUI('onbekend')}`],['quote_reject_rate',r.quote_reject_rate],['n_contradictions',r.n_contradictions],['Prompt-ID',r.prompt_id],[trUI('Overige problemen'),r.problems]])}</article>`).join('')}</details>
 <p class="muted">Deze detailpagina en de exports bevatten de volledige geselecteerde act/run, ook buiten de filters van de actlijst.</p></details>`;
 document.getElementById('detail-run').addEventListener('change',event=>{location.hash=htmlUI`act/${d.act.act_id}/run/${event.target.value}`;});
 document.getElementById('full-text').addEventListener('toggle',event=>{if(event.target.open&&!event.target.dataset.loaded){event.target.dataset.loaded='yes';loadText();}});
 document.getElementById('text-variant').addEventListener('change',loadText);
 document.title=htmlUI`${d.act.numac} · AB-dashboard`;
}

function jump(target){let node=document.getElementById(target);if(!node)return;for(let ancestor=node;ancestor&&ancestor!==root();ancestor=ancestor.parentElement)if(ancestor.tagName==='DETAILS')ancestor.open=true;node.tabIndex=-1;node.scrollIntoView?.({behavior:'smooth',block:'start'});node.focus?.({preventScroll:true});}
function paintText(result){
 const content=document.getElementById('text-content'),status=document.getElementById('text-status');
 if(!result.available){status.textContent=result.message;content.textContent='';return;}
 let html='',position=0;const ios=new Set(),characters=Array.from(result.content);
 for(const segment of result.segments){html+=esc(characters.slice(position,segment.start).join(''));segment.io_ids.forEach(io=>ios.add(io));const cls=segment.io_ids.length===1?'io-'+segment.io_ids[0].toLowerCase().replace(/[^a-z0-9]/g,''):'io-multi';html+=htmlUI`<a class="quote-mark ${cls}" href="#${segment.targets[0]}" data-targets="${esc(segment.targets.join(','))}" title="${esc(segment.io_ids.join(', ')+' · '+segment.kinds.join(', ')+' · '+segment.targets.join(', '))}">${esc(characters.slice(segment.start,segment.end).join(''))}</a>`;position=segment.end;}
 html+=esc(characters.slice(position).join(''));content.innerHTML=html;
 status.textContent=htmlUI`${result.matched_occurrences} citaatvoorkomens · ${result.unmatched.length} markeerdoelen niet exact teruggevonden`;
 document.getElementById('text-legend').innerHTML=htmlUI`<p class="muted">Bron: ${esc(result.provenance.origin)}. Inhoud past bij de snapshot.</p><div class="detail-badges">${[...ios].sort().map(io=>htmlUI`<span class="io-legend io-${io.toLowerCase().replace(/[^a-z0-9]/g,'')}">${esc(io)}</span>`).join('')}</div>${result.unmatched.length?trUI('<p class="detail-notice">Sommige citaten zijn niet exact teruggevonden in deze tekstversie. Er zijn geen markeringen op basis van een geschatte overeenkomst gemaakt.</p>'):''}`;
}
async function loadText(){if(!current)return;const token=++textSerial,act=current;document.getElementById('text-status').textContent=trUI('Tekst laden…');try{const variant=document.getElementById('text-variant').value;const result=await window.ABList.api(htmlUI`/api/act/${act.act.act_id}/text?run_id=${act.run_id}&variant=${variant}`);if(token===textSerial&&current===act)paintText(result);}catch(error){if(token===textSerial)document.getElementById('text-status').textContent=error.message;}}
async function open(actId,runId){
 const nextKey=htmlUI`${actId}/${runId??''}`;if(key===nextKey&&!root().hidden)return;key=nextKey;
 if(!current)listScroll={y:window.scrollY??0,top:document.getElementById('tablebox').scrollTop??0,left:document.getElementById('tablebox').scrollLeft??0};
 window.ABList.hide();root().innerHTML=trUI('<p class="detail-loading" role="status">Actdetail laden…</p>');if(request)request.abort();request=new AbortController();const serial=++loadSerial;textSerial++;
 try{const result=await window.ABList.api(htmlUI`/api/act/${actId}${runId?htmlUI`?run_id=${runId}`:''}`,request.signal);if(serial!==loadSerial)return;current=result;render(result);window.scrollTo?.({top:0});}catch(error){if(error.name==='AbortError'||serial!==loadSerial)return;root().innerHTML=htmlUI`<a href="${esc(window.ABList.returnUrl())}" data-back>← ${esc(window.ABList.returnLabel())}</a><p class="error" role="alert">${esc(error.message)}</p>`;}
}
async function route(){const match=/^#act\/(\d+)(?:\/run\/(\d+))?$/.exec(location.hash??'');if(match)return open(Number(match[1]),match[2]?Number(match[2]):null);if(current||!root().hidden){key=null;current=null;loadSerial++;textSerial++;request?.abort();await window.ABList.restore();if(listScroll){document.getElementById('tablebox').scrollTop=listScroll.top;document.getElementById('tablebox').scrollLeft=listScroll.left;window.scrollTo?.({top:listScroll.y});}}else await window.ABList.showRoute?.();}
root().addEventListener('click',async event=>{
 const back=event.target.closest('[data-back]');if(back){event.preventDefault();history.pushState(null,'',window.ABList.returnUrl());await route();return;}
 const anchor=event.target.closest('[data-jump]');if(anchor){event.preventDefault();jump(anchor.dataset.jump);return;}
 const mark=event.target.closest('[data-targets]');if(mark){event.preventDefault();const targets=mark.dataset.targets.split(',');if(targets.length>1){const choices=document.getElementById('marker-links');choices.innerHTML=htmlUI`<p>Dit citaat hoort bij meerdere kaarten. Kies de kaart: ${targets.map(t=>htmlUI`<button type="button" data-jump="${esc(t)}">${esc(t)}</button>`).join(' ')}</p>`;choices.scrollIntoView?.({block:'nearest'});}else jump(targets[0]);return;}
 const eu=event.target.closest('[data-eu]');if(eu){const target=document.getElementById(eu.dataset.euTarget);target.textContent=trUI('EU-tekst laden…');try{const result=await window.ABList.api('/api/eu/'+encodeURIComponent(eu.dataset.eu));target.innerHTML=htmlUI`<p class="muted">Bronmoment: ${esc(result.source.snapshot_utc)}</p>${result.sections.map(s=>htmlUI`<h4>${esc(s.section_title??s.section_number??s.section_type??trUI('Sectie'))}</h4><p class="preserve">${pretty(s.content)}</p>`).join('')||trUI('<p>Geen secties beschikbaar.</p>')}`;}catch(error){target.textContent=error.message;}}
});
window.ABDetail={open,route,render,paintText};window.addEventListener('hashchange',route);
})();

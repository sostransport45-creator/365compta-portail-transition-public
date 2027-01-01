import {analyze} from './control.mjs';
const $=id=>document.getElementById(id);
let report=null;let generation=0;
function add(parent,tag,content,cls){const e=document.createElement(tag);if(content!==undefined)e.textContent=content;if(cls)e.className=cls;parent.append(e);return e}
function reset(){generation++;report=null;$('results').hidden=true;$('metrics').replaceChildren();$('counts').replaceChildren();$('issues').replaceChildren();$('state').className='notice';$('state').textContent='Aucun fichier sélectionné.'}
function render(r){
 const getCount=key=>r.counts.find(c=>c.key===key)?.count;
 for(const [label,n] of [['Sociétés',getCount('companies')],['Comptes bancaires',getCount('accounts')],['Références de pièces',getCount('documents')],['Rattachements à contrôler',r.summary.incompatible+r.summary.unassigned]]){
   const item=add($('metrics'),'div',undefined,'metric');add(item,'strong',n??'—');add(item,'span',label);
 }
 for(const c of r.counts){const tr=add($('counts'),'tr');add(tr,'td',c.label);add(tr,'td',c.count??'Absente');add(tr,'td',c.conflicts??'—');}
 for(const issue of r.issues)add($('issues'),'li',issue);
 $('results').hidden=false;
}
$('backup').addEventListener('change',async()=>{
 reset();
 const seq=generation;
 const f=$('backup').files?.[0];if(!f)return;
 if(location.protocol!=='https:' && location.protocol!=='file:' && !['localhost','127.0.0.1'].includes(location.hostname)){$('state').classList.add('error');$('state').textContent='Attendez un accès HTTPS valide avant de sélectionner un export.';$('backup').value='';return;}
 try{
   if(f.size>20*1024*1024)throw new Error('Fichier trop volumineux (20 Mo maximum pour ce contrôle).');
   $('state').textContent='Analyse locale en cours…';
   const raw=await f.text();if(seq!==generation)return;
   let parsed;try{parsed=JSON.parse(raw)}catch{throw new Error('Fichier JSON invalide.')}
   report=analyze(parsed);render(report);
   $('state').textContent='Contrôle effectué. La sauvegarde reste non validée pour restauration.';
 }catch(e){if(seq!==generation)return;$('state').classList.add('error');$('state').textContent=e instanceof Error?e.message:'Impossible de lire ce fichier.';$('backup').value='';}
});
$('clear').addEventListener('click',()=>{$('backup').value='';reset();});
$('download').addEventListener('click',()=>{if(!report)return;const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='365Compta_Rapport_Controle.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)});

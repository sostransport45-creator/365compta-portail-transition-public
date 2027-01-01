export const TABLES = Object.freeze({companies:'Sociétés',accounts:'Comptes bancaires',cards:'Cartes',transactions:'Transactions',documents:'Références de pièces',document_parts:'Parties de pièces',split_jobs:'Scissions',links:'Rapprochements',batches:'Imports',import_reviews:'Imports à contrôler',audit:'Journal d’audit'});
const relations = [
 ['accounts','company_id','companies',false],['cards','company_id','companies',false],['cards','account_id','accounts',true],
 ['transactions','company_id','companies',false],['transactions','account_id','accounts',false],['documents','company_id','companies',true],
 ['batches','company_id','companies',false],['batches','account_id','accounts',false],['import_reviews','company_id','companies',false],
 ['import_reviews','account_id','accounts',false],['import_reviews','batch_id','batches',false],
 ['links','transaction_id','transactions',false],['links','document_id','documents',false],['document_parts','job_id','split_jobs',false],
 ['document_parts','parent_id','documents',false],['document_parts','child_id','documents',true],['split_jobs','parent_id','documents',false]
];
export function analyze(input) {
 if(!input || typeof input!=='object' || !input.tables || Array.isArray(input.tables))throw new Error('Cet export JSON ne correspond pas au format attendu.');
 const rows={}, ids={}, counts=[], issues=[];
 let duplicates=0, missing=0, incompatible=0, unassigned=0;
 for(const [key,label] of Object.entries(TABLES)){
   const table=Object.hasOwn(input.tables,key) ? input.tables[key] : null;
   const source=Array.isArray(table?.rows)?table.rows:null;
   if(!source){issues.push(`Table absente ou illisible : ${label}.`);missing++;rows[key]=[];ids[key]=new Map();counts.push({key,label,count:null,conflicts:null});continue;}
   if(source.some(r=>!r || typeof r!=='object'||Array.isArray(r)))throw new Error(`La table ${label} contient des lignes invalides.`);
   rows[key]=source;ids[key]=new Map();
   let conflicts=0;
   for(const r of source){if(typeof r.id!=='string'||!r.id){conflicts++;continue;} if(ids[key].has(r.id)){conflicts++;continue;} ids[key].set(r.id,r);}
   duplicates+=conflicts; counts.push({key,label,count:source.length,conflicts});
 }
 for(const [child,field,parent,optional] of relations){
   let bad=0;
   for(const row of rows[child]){
     const id=row[field];
     if(id===null||id===undefined||id===''){if(!optional)bad++;else if(child==='documents'&&field==='company_id')unassigned++;continue;}
     const target=ids[parent].get(id);
     if(!target||target.owner!==row.owner){bad++;continue;}
     if(row.company_id && target.company_id && row.company_id!==target.company_id)bad++;
   }
   if(bad){incompatible+=bad;issues.push(`${bad} rattachement(s) à vérifier : ${TABLES[child]} → ${TABLES[parent]}.`);}
 }
 for(const row of rows.links){
   const t=ids.transactions.get(row.transaction_id),d=ids.documents.get(row.document_id);
   if(t && d && t.company_id && d.company_id && t.company_id!==d.company_id){incompatible++;issues.push('Rapprochement entre sociétés différentes : contrôle requis.');}
 }
 if(duplicates)issues.push(`${duplicates} identifiant(s) absent(s) ou répété(s) : ne pas importer automatiquement.`);
 if(unassigned)issues.push(`${unassigned} référence(s) de document à rattacher à une société.`);
 const warnings=Array.isArray(input.warnings)?input.warnings.length:0;
 if(warnings)issues.push(`L’export contient ${warnings} avertissement(s) de récupération. Consulter la source originale.`);
 issues.push('Les originaux PDF et autres pièces ne sont pas inclus dans ce contrôle JSON ; leur intégrité et leur disponibilité restent à vérifier.');
 issues.push('Le portail historique n’est pas représenté par cet export. Fusion et contrôle de complétude requis avant publication.');
 return {format:'365compta-controle-v1',status:'non-validé-pour-restauration',counts,summary:{duplicates,missing,incompatible,unassigned,warnings},issues};
}

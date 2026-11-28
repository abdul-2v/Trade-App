import {common,note,clauses,signatureLabels,documentFieldText,VERSION} from './professionalDocuments.mjs';
const escape=(v)=>String(v??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
const clean=(v)=>escape(v).replace(/\n/g,'<br/>');
const formatDate=(v)=>{if(!v)return '';const t=new Date(v+'T12:00:00Z');return Number.isNaN(t.getTime())?escape(v):
 t.toLocaleDateString('en-GB',{day:'2-digit',month:'long',year:'numeric',timeZone:'UTC'});};
const shown=(field,values)=>clean(documentFieldText(field,values));
export function tradarrDocumentHtml(template,values){
 const head=common.fields.filter(field=>String(values[field.key]||'').trim()).map(field=>
  '<div class="fact"><label>'+escape(field.label)+'</label><strong>'+shown(field,values)+'</strong></div>').join('');
 const metaKeys=new Set(common.fields.map(field=>field.key));
 const blocks=template.groups.filter(group=>group!==common).filter(group=>group.fields.some(field=>String(values[field.key]||'').trim())).map((group,index)=>{
  const fields=group.fields.filter(field=>!metaKeys.has(field.key)&&String(values[field.key]||'').trim());
  const body=fields.length?fields.map(field=>
   '<div class="value '+(field.multi?'wide':'')+'"><label>'+escape(field.label)+'</label><div>'+shown(field,values)+'</div></div>').join(''):
   '<div class="empty">No additional information recorded.</div>';
  return '<section class="section"><div class="sectionHead"><span>'+String(index+1).padStart(2,'0')+'</span><h3>'+escape(group.title)+'</h3></div>'+
   '<div class="fieldGrid">'+body+'</div></section>';
 }).join('');
 const sections=clauses(template,values);
 const renderTerm=section=>'<section class="terms'+(section.title==='Cancellation form (optional)'?' cancellationForm':'')+'"><h3>'+escape(section.title)+'</h3>'+section.body.map(p=>'<p>'+clean(p)+'</p>').join('')+'</section>';
 const terms=sections.filter(s=>s.title!=='Cancellation form (optional)').map(renderTerm).join('');
 const detachable=sections.filter(s=>s.title==='Cancellation form (optional)').map(renderTerm).join('');
 const labels=signatureLabels(template);
 const signatures=labels.length?'<section class="acceptance"><h3>'+ (template.contract?'Agreement acceptance — sign only once agreed':'Acknowledgement / review — complete only after review')+'</h3>'+labels.map(label=>'<div class="signature">'+escape(label)+'<div></div></div>').join('')+'</section>':'';
 const css=[
 '@page{size:A4;margin:16mm}*{box-sizing:border-box}',
 'html,body{margin:0;padding:0;width:100%;background:#fff;color:#263b3c;font-family:-apple-system,BlinkMacSystemFont,Arial,Helvetica,sans-serif;font-size:12px;line-height:1.55;-webkit-print-color-adjust:exact;print-color-adjust:exact}',
 '.sheet{width:100%;max-width:177mm;margin:0 auto}.terms{margin:18px 0}.terms h3,.acceptance h3{break-after:avoid}.acceptance{margin-top:18px}.cancellationForm{break-before:page;page-break-before:always}.cancellationForm p{margin:16px 0}.terms p{orphans:3;widows:3}.signature{margin:20px 0;break-inside:avoid}.signature div{height:36px;border-bottom:1px solid #879b96}',
 '.head{display:flex;align-items:flex-start;justify-content:space-between;gap:20px;border-bottom:2px solid #2b605a;padding-bottom:16px}',
 '.brand{font-size:20px;letter-spacing:1px;font-weight:850;color:#17524c}.brand span{display:block;font-size:8px;letter-spacing:2px;color:#899b96;font-weight:800;margin-top:2px}',
 '.tag{font-size:9px;letter-spacing:1.2px;font-weight:800;color:#5e7770;margin-top:12px}',
 '.draft{font-size:9px;font-weight:850;color:#b05c46;text-align:right;letter-spacing:.4px}',
 '.title{margin-top:23px;margin-bottom:17px}.title small{font-size:9px;letter-spacing:1px;color:#69847b;font-weight:850}',
 'h1{font-size:27px;color:#1d363b;line-height:1.28;letter-spacing:-.5px;margin:7px 0 7px;font-weight:850}.lead{margin:0;font-size:11px;color:#6a7d78}',
 '.facts{display:grid;grid-template-columns:1fr 1fr;gap:14px;background:#edf4f0;padding:18px;border-radius:5px;margin-bottom:24px}',
 '.fact{min-width:0}.fact label,.value label{font-size:9px;color:#69817a;font-weight:850;text-transform:uppercase;letter-spacing:.7px;display:block;margin-bottom:5px}',
 '.fact strong{font-weight:780;color:#23403d;white-space:normal;overflow-wrap:anywhere}',
 '.section{margin-bottom:25px}.sectionHead{break-after:avoid}.value label{break-after:avoid}.value div{orphans:3;widows:3}',
 '.sectionHead{display:flex;align-items:center;gap:9px;border-bottom:1px solid #d9e5dd;padding-bottom:10px;margin-bottom:14px}',
 '.sectionHead span{font-size:11px;font-weight:850;color:#7b9990}',
 '.sectionHead h3{font-size:13px;letter-spacing:0;margin:0;color:#263c3f}',
 '.fieldGrid{display:grid;grid-template-columns:1fr 1fr;gap:14px 22px}', '@media print{.fieldGrid{display:block}.value{margin:0 0 10px}.value label{break-after:avoid}.head{break-inside:avoid}.sectionHead{break-after:avoid}}',
 '.value{min-width:0;overflow-wrap:anywhere}.value div{font-size:12px;line-height:1.6;color:#273f40}',
 '.wide{grid-column:1/-1}.empty{font-size:10px;color:#92a49e}',
 'footer{border-top:1px solid #d9e5dd;display:flex;justify-content:space-between;gap:20px;padding-top:14px;margin-top:30px;color:#70857d;font-size:9px}',
 '@media screen and (max-width:650px){.sheet{width:100%;min-height:0;margin:0;padding:23px 17px}.facts{gap:10px}.brand{font-size:17px}h1{font-size:23px}.fieldGrid{gap:11px}}'
 ].join('');
 return '<!doctype html><html lang="en"><head><meta charset="utf-8"/><meta http-equiv="Content-Security-Policy" content="default-src &#39;none&#39;; style-src &#39;unsafe-inline&#39;; img-src data:; base-uri &#39;none&#39;; form-action &#39;none&#39;"/><meta name="viewport" content="width=device-width,initial-scale=1"/>'+
  '<style>'+css+'</style></head><body><main class="sheet"><header class="head"><div><div class="brand">TRADARR<span>DOCUMENTS</span></div>'+
  '<div class="tag">'+escape(template.tag)+'</div></div><div class="draft">DRAFT · REVIEW BEFORE SHARING</div></header>'+
  '<div class="title"><small>WORK & PROPERTY DOCUMENT</small><h1>'+escape(template.title)+'</h1><p class="lead">'+escape(template.intro)+'</p></div>'+
  '<div class="facts">'+head+'</div>'+blocks+terms+signatures+detachable+'<footer><span>'+escape(note(template.id))+'</span><span>Tradarr · '+
  formatDate(values.date||'')+' · '+VERSION+'</span></footer></main></body></html>';
}

'use strict';

const state={herd:null,mastitis:null,mastaplex:null,dairysmart:null,result:null};
const ids=['farmName','vetName','seasonYear','herdTests','herdTestsGuard','peakCows','firstCalvers','sccTs','sccLa','useLaThreshold','laThresholdField','preferredLaProductField','dairyCompany','supplyNumber','ptptCode','heifersSealed','bmsccPrevious','bmsccCurrent','calvingStart','expectedDryOff','prescriptionStatus','herdFile','mastitisFile','mastaplexFile','dairySmartFile','herdStatus','mastitisStatus','mastaplexStatus','dairySmartStatus','treatmentAudit','mappingPanel','generateBtn','viewReportBtn','generateStatus','demoBtn','errorBox','report','reportTitle','reportMeta','consultFacts','dataQuality','kpis','executiveSummary','mastitisChart','mastitisChartTooltip','monthlyTable','caseTiming','caseSummary','drugSummary','sccSummary','sccVerification','sccTrends','sccTransitions','quarterSummary','mastaplexReportCard','mastaplexSummary','dairySmartReportCard','dairySmartSummary','treatmentResponseCard','treatmentResponseSummary','treatmentResponsePathogenFilter','treatmentResponseOutcomeFilter','treatmentResponseFilterStatus','previousDctSummary','dctSummary','dctOrder','setDctProductsBtn','preReportDctProducts','preReportProductStatus','preferredSaProduct','preferredLaProduct','cowTable','cowCountText','cowSearch','cowCsvBtn','csvBtn','printBtn','paperPrintBtn','newFarmBtn'];
const els=Object.fromEntries(ids.map(id=>[id,document.getElementById(id)]));
els.seasonYear.value=new Date().getFullYear()-1;
function defaultCalvingStartFromSeason(){
  const y=Number(els.seasonYear.value);
  if(Number.isFinite(y)&&y>=2000&&y<=2100){
    els.calvingStart.value=`${y+1}-08-01`;
  }
}
defaultCalvingStartFromSeason();
els.sccTs.value=150;
els.sccLa.value=250;

const clean=s=>String(s??'').trim();
const norm=s=>clean(s).toLowerCase().replace(/[\s_\-\/\\().]+/g,'').replace(/[^a-z0-9]/g,'');
const safe=s=>String(s??'').replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
const num=v=>{if(typeof v==='number'&&Number.isFinite(v))return v;const x=parseFloat(String(v??'').replace(/,/g,''));return Number.isFinite(x)?x:null};
const fmt=n=>n==null?'—':Number(n).toLocaleString();
const pct=(a,b,d=1)=>b!=null&&b!==0&&a!=null?`${(a/b*100).toFixed(d)}%`:'N/A';
const median=arr=>{const a=arr.filter(Boolean).map(d=>d.getTime()).sort((x,y)=>x-y);if(!a.length)return null;const m=Math.floor(a.length/2);return new Date(a.length%2?a[m]:(a[m-1]+a[m])/2)};
const separateLaEnabled=()=>els.useLaThreshold?.checked!==false;

// Preferred DCT product catalogue. The timing threshold is used as a safety flag,
// not as a substitute for the current NZ product label or veterinarian judgement.
// Sources reviewed Sep 2026: MPI reassessment summary; Virbac NZ Quadrant DC label;
// MSD Animal Health NZ Cepravin label; Zoetis NZ udder-health comparison material.
const DCT_PRODUCTS={
  duramast500:{name:'Duramast DC 500',tier:'SA',active:'Ampicillin + cloxacillin',thresholdDays:30,milkRule:'30-day dry-period / milk-withholding threshold + 8 milkings',source:'NZ label/reassessment'},
  orbeninDryCow:{name:'Orbenin Dry Cow',tier:'SA',active:'Cloxacillin',thresholdDays:30,milkRule:'30-day dry-period threshold; 8 milkings (96 h) after calving',source:'NZ manufacturer material'},
  quadrant:{name:'Quadrant DC',tier:'LA',active:'Cephalonium 250 mg',thresholdDays:49,milkRule:'If calving ≥49 days after treatment: 8 milkings; if <49 days: 49 days after treatment + 8 milkings',source:'Virbac NZ label'},
  duramast600:{name:'Duramast DC 600',tier:'LA',active:'Ampicillin + cloxacillin',thresholdDays:49,milkRule:'49-day dry-period / milk-withholding threshold + 8 milkings',source:'NZ label/reassessment'},
  cepravin:{name:'Cepravin Dry Cow',tier:'LA',active:'Cephalonium 250 mg',thresholdDays:49,milkRule:'Treatment at least 49 days before calving; discard first 8 milkings',source:'MSD Animal Health NZ label'},
  otherSa:{name:'Other SA product',tier:'SA',active:'Not entered',thresholdDays:null,milkRule:'Manual label check required',source:'Manual'},
  otherLa:{name:'Other LA product',tier:'LA',active:'Not entered',thresholdDays:null,milkRule:'Manual label check required',source:'Manual'}
};
const DAY_MS=86400000;
function selectedDctProduct(tier){
  const key=tier==='SA'?els.preferredSaProduct?.value:els.preferredLaProduct?.value;
  return key&&DCT_PRODUCTS[key]?DCT_PRODUCTS[key]:null;
}
function productForCow(cow){
  const useLa=state.result?.useLaThreshold ?? separateLaEnabled();
  if(cow.dct==='SA DCT/Sealant Combo')return selectedDctProduct('SA');
  if(cow.dct==='LA DCT/Sealant Combo')return useLa?selectedDctProduct('LA'):selectedDctProduct('SA');
  if(['Mastitis - Clinical','Mastitis - Subclinical'].includes(cow.dct))return useLa?selectedDctProduct('LA'):selectedDctProduct('SA');
  return null;
}
function dryPeriodProductCheck(cow,product){
  if(!product)return{status:'not-selected',days:null,text:''};
  if(product.thresholdDays==null)return{status:'manual',days:cow.days!=null?Math.round(cow.days):null,text:'Manual label check required'};
  let days=cow.days!=null?Math.round(cow.days):null;
  if(days==null&&cow.expectedCalving&&cow.targetDate)days=Math.round((cow.expectedCalving-cow.targetDate)/DAY_MS);
  if(days==null||!Number.isFinite(days))return{status:'unknown',days:null,text:'Dry-period timing unavailable — check label manually'};
  if(days>=product.thresholdDays)return{status:'good',days,text:`Calculated dry period ${days} days · product threshold ${product.thresholdDays} days`};
  return{status:'warn',days,text:`Calculated dry period ${days} days · ${product.thresholdDays}-day product threshold — check label/withholding before authorising`};
}
function productCheckSummary(cows,tier,product,useLaThreshold=true){
  const relevant=cows.filter(c=>{
    if(tier==='SA')return useLaThreshold?c.dct==='SA DCT/Sealant Combo':['SA DCT/Sealant Combo','LA DCT/Sealant Combo','Mastitis - Clinical','Mastitis - Subclinical'].includes(c.dct);
    return useLaThreshold&&['LA DCT/Sealant Combo','Mastitis - Clinical','Mastitis - Subclinical'].includes(c.dct);
  });
  if(!product)return{total:relevant.length,good:0,warn:0,unknown:relevant.length,manual:0};
  const out={total:relevant.length,good:0,warn:0,unknown:0,manual:0};
  for(const c of relevant){const x=dryPeriodProductCheck(c,product);if(x.status in out)out[x.status]++;else out.unknown++;}
  return out;
}
function productSummaryHtml(tier,product,summary){
  const label=tier==='SA'?'SA DCT':'LA DCT';
  if(!product)return`<div class="dct-selected-product neutral"><div><strong>${label}: no preferred product selected</strong><span>Select a product above to run the individual dry-period timing check.</span></div></div>`;
  const badge=product.thresholdDays==null?'<span class="product-check-badge manual">MANUAL CHECK</span>':summary.warn?`<span class="product-check-badge warn">${fmt(summary.warn)} TIMING FLAG${summary.warn===1?'':'S'}</span>`:'<span class="product-check-badge good">TIMING CHECK OK</span>';
  const coverage=product.thresholdDays==null?'No automatic threshold stored.':`${fmt(summary.good)} of ${fmt(summary.total)} cows meet the ${product.thresholdDays}-day threshold${summary.unknown?`; ${fmt(summary.unknown)} timing unavailable`:''}.`;
  return`<div class="dct-selected-product"><div><strong>${label}: ${safe(product.name)}</strong><span>${safe(product.active)} · ${safe(product.milkRule)}</span><small>${safe(coverage)}</small></div>${badge}</div>`;
}

function parseDate(v){
  if(!v&&v!==0)return null;
  if(v instanceof Date&&!isNaN(v))return new Date(v.getFullYear(),v.getMonth(),v.getDate());
  const fromExcelSerial=n=>{if(!Number.isFinite(n)||n<=20000||n>=80000)return null;const d=new Date(Date.UTC(1899,11,30));d.setUTCDate(d.getUTCDate()+n);return new Date(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate())};
  if(typeof v==='number'){const excel=fromExcelSerial(v);if(excel)return excel;}
  const s=clean(v);if(!s)return null;
  if(/^\d{5}(?:\.\d+)?$/.test(s)){const excel=fromExcelSerial(Number(s));if(excel)return excel;}
  let m=s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})(?:\s|T|$)/);
  if(m){let y=+m[3];if(y<100)y+=2000;const d=new Date(y,+m[2]-1,+m[1]);if(d.getFullYear()===y&&d.getMonth()===+m[2]-1&&d.getDate()===+m[1])return d;}
  m=s.match(/^(20\d{2})[\/\-.](\d{1,2})[\/\-.](\d{1,2})(?:\s|T|$)/);
  if(m){const d=new Date(+m[1],+m[2]-1,+m[3]);if(d.getFullYear()===+m[1]&&d.getMonth()===+m[2]-1&&d.getDate()===+m[3])return d;}
  const months={jan:0,january:0,feb:1,february:1,mar:2,march:2,apr:3,april:3,may:4,jun:5,june:5,jul:6,july:6,aug:7,august:7,sep:8,sept:8,september:8,oct:9,october:9,nov:10,november:10,dec:11,december:11};
  m=s.match(/^(\d{1,2})\s+([A-Za-z]{3,9})[\s,.-]+(\d{2,4})/);
  if(m){let y=+m[3];if(y<100)y+=2000;const mo=months[m[2].toLowerCase()];if(mo!=null){const d=new Date(y,mo,+m[1]);if(d.getFullYear()===y&&d.getMonth()===mo&&d.getDate()===+m[1])return d;}}
  m=s.match(/^([A-Za-z]{3,9})\s+(\d{1,2})[\s,.-]+(\d{2,4})/);
  if(m){let y=+m[3];if(y<100)y+=2000;const mo=months[m[1].toLowerCase()];if(mo!=null){const d=new Date(y,mo,+m[2]);if(d.getFullYear()===y&&d.getMonth()===mo&&d.getDate()===+m[2])return d;}}
  const d=new Date(s);return isNaN(d)?null:new Date(d.getFullYear(),d.getMonth(),d.getDate());
}
function isoDate(d){return d?d.toLocaleDateString('en-NZ',{day:'2-digit',month:'short',year:'numeric'}):''}
function dateKey(d){return d?`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`:''}
function daysBetween(a,b){if(!a||!b)return null;return Math.round((a.getTime()-b.getTime())/86400000)}

function parseCsvMatrix(text){
  const rows=[];let row=[],cell='',quoted=false;
  for(let i=0;i<text.length;i++){const ch=text[i],next=text[i+1];if(ch==='"'&&quoted&&next==='"'){cell+='"';i++}else if(ch==='"')quoted=!quoted;else if(ch===','&&!quoted){row.push(cell);cell=''}else if((ch==='\n'||ch==='\r')&&!quoted){if(ch==='\r'&&next==='\n')i++;row.push(cell);cell='';if(row.some(x=>clean(x)))rows.push(row);row=[]}else cell+=ch}
  if(cell||row.length){row.push(cell);if(row.some(x=>clean(x)))rows.push(row)}return rows;
}
function headerScore(row,kind){
  const s=row.map(norm).join('|');let score=0;const has=(...x)=>x.some(k=>s.includes(norm(k)));
  if(has('tag','animal','cow','id'))score+=3;
  if(kind==='herd'){if(has('scc','herdtest','somatic'))score+=3;if(has('calving','pregnancy','bcs'))score+=2}
  if(kind==='mastitis'||kind==='dct'){if(has('treatment','product','remedy','medicine'))score+=3;if(has('date','condition','quarter','teat'))score+=2}
  if(kind==='mastaplex'){if(has('species','organism','growth','result','bacteria'))score+=4;if(has('quarter','sample','date'))score+=1}
  if(kind==='dairysmart'){if(has('pathogenresult','pathogenstatus','fulldiagnosis'))score+=4;if(has('whencaptured','cownumber','teat'))score+=2}
  score+=Math.min(2,row.filter(x=>clean(x)).length/5);return score;
}
function matrixToObjects(matrix,kind){
  if(!matrix.length)return[];let best=0,bestScore=-1;
  for(let i=0;i<Math.min(10,matrix.length);i++){const sc=headerScore(matrix[i],kind);if(sc>bestScore){bestScore=sc;best=i}}
  const headers=matrix[best].map((h,i)=>clean(h)||`Column ${i+1}`);const seen={};
  headers.forEach((h,i)=>{if(seen[h])headers[i]=`${h} ${i+1}`;seen[headers[i]]=1});
  return matrix.slice(best+1).filter(r=>r.some(x=>clean(x))).map(r=>{
    const obj=Object.fromEntries(headers.map((h,i)=>[h,r[i]??'']));
    // Some Mastatest exports contain unquoted commas in the free-text Reference field.
    // The stable fields at the end of the row are recovered from the right-hand side so
    // Client / Account / Product (plate type) / Lapbox remain aligned.
    if(kind==='mastaplex'&&r.length>headers.length){
      const tail=['Lapbox ID','Product','Account name','Client name'];
      tail.forEach((name,j)=>{const h=headers.find(x=>norm(x)===norm(name));if(h)obj[h]=r[r.length-1-j]??obj[h];});
    }
    return obj;
  });
}
let xlsxLoadPromise=null;
function ensureXlsx(){
  if(typeof XLSX!=='undefined')return Promise.resolve();
  if(xlsxLoadPromise)return xlsxLoadPromise;
  xlsxLoadPromise=new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src='https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';
    script.async=true;
    const timer=setTimeout(()=>reject(new Error('Excel reader could not be loaded. For reliable offline use, export the MINDA file as CSV.')),8000);
    script.onload=()=>{clearTimeout(timer);typeof XLSX!=='undefined'?resolve():reject(new Error('Excel reader loaded but was unavailable. Please use CSV.'))};
    script.onerror=()=>{clearTimeout(timer);reject(new Error('Excel reader could not be loaded. Please use the original MINDA CSV export.'))};
    document.head.appendChild(script);
  }).catch(e=>{xlsxLoadPromise=null;throw e});
  return xlsxLoadPromise;
}
async function readTabular(file,kind){
  const ext=file.name.split('.').pop().toLowerCase();let matrix;
  if(ext==='csv')matrix=parseCsvMatrix(await file.text());
  else{await ensureXlsx();const data=await file.arrayBuffer();const wb=XLSX.read(data,{type:'array',cellDates:true});const ws=wb.Sheets[wb.SheetNames[0]];matrix=XLSX.utils.sheet_to_json(ws,{header:1,defval:'',raw:true})}
  return matrixToObjects(matrix,kind);
}
function headersOf(rows){return rows?.length?Object.keys(rows[0]):[]}
function findHeader(headers,aliases,contains=[]){const byNorm=new Map(headers.map(h=>[norm(h),h]));for(const a of aliases)if(byNorm.has(norm(a)))return byNorm.get(norm(a));for(const h of headers)if(contains.some(x=>norm(h).includes(norm(x))))return h;return null}

function parseSccHeaderDate(header){
  const s=clean(header);
  // Only inspect SCC / herd-test headings, but accept the common MINDA date styles:
  // Apr 2025 SCC, 24 Apr 2025 SCC, 24/04/2025 SCC and 2025-04-24 SCC.
  if(!/(scc|somatic|herd\s*test)/i.test(s))return null;
  const months={jan:0,january:0,feb:1,february:1,mar:2,march:2,apr:3,april:3,may:4,jun:5,june:5,jul:6,july:6,aug:7,august:7,sep:8,sept:8,september:8,oct:9,october:9,nov:10,november:10,dec:11,december:11};
  let m=s.match(/\b(20\d{2})[\/.-](\d{1,2})[\/.-](\d{1,2})\b/);
  if(m){const d=new Date(+m[1],+m[2]-1,+m[3]);return isNaN(d)?null:d;}
  m=s.match(/\b(\d{1,2})[\/.-](\d{1,2})[\/.-](20\d{2})\b/);
  if(m){const d=new Date(+m[3],+m[2]-1,+m[1]);return isNaN(d)?null:d;}
  m=s.match(/\b(\d{1,2})?\s*([A-Za-z]{3,9})[\s,.-]+(20\d{2})\b/i);
  if(m){const month=months[m[2].toLowerCase()];if(month!=null){const d=new Date(+m[3],month,m[1]?+m[1]:1);return isNaN(d)?null:d;}}
  m=s.match(/\b([A-Za-z]{3,9})[\s,.-]+(20\d{2})\b/i);
  if(m){const month=months[m[1].toLowerCase()];if(month!=null)return new Date(+m[2],month,1);}
  return null;
}
function sccDateLabel(d){return d?d.toLocaleDateString('en-NZ',{month:'short',year:'numeric'}):''}
function detectHerd(rows){
  const h=headersOf(rows);const map={
    tag:findHeader(h,['Tag','Animal ID','Animal-Animal ID','Cow Number','Cow No','Animal','PTPT','ID'],['animalanimalid','tag','cow','animalid']),
    yearBorn:findHeader(h,['Animal-Year Born','Year Born','Birth Year'],['yearborn']),
    calving:findHeader(h,['Animal-Calving Date','Calving date','Calving Date (this season)','Calved'],['calvingdate']),
    bcs:findHeader(h,['Animal-BCS','BCS','Body Condition Score'],['bcs','bodycondition']),
    preg:findHeader(h,['Mating-Pregnancy Diagnosis','Pregnancy Diagnosis','Preg Diagnosis','Pregnancy Status'],['pregnancy','pregdiag']),
    expectedCalving:findHeader(h,['Pre-Calving-Expected Calving Date','Expected Calving date','Expected Calving Date','Due Date'],['expectedcalving','duedate'])
  };
  const dated=h.map(header=>({header,date:parseSccHeaderDate(header)})).filter(x=>x.date).sort((a,b)=>b.date-a.date);
  if(dated.length){
    const seasonYear=+els.seasonYear.value||new Date().getFullYear()-1,start=new Date(seasonYear,5,1),end=new Date(seasonYear+1,5,1);
    const current=dated.filter(x=>x.date>=start&&x.date<end);const previous=dated.filter(x=>x.date<start)[0]||null;
    const selected=[...current,...(previous?[previous]:[])];map.scc=selected.map(x=>x.header);map.sccDates=selected.map(x=>sccDateLabel(x.date));map.sccAll=dated.map(x=>x.header);map.sccAllDates=dated.map(x=>sccDateLabel(x.date));map.currentHerdTests=current.length;map.previousHerdTest=previous?sccDateLabel(previous.date):'';map.herdTestMode='dated';
  }else{
    const explicit=['Most recent H/T','2nd','3rd','4th','5th','6th','7th','8th','9th','10th'].map(x=>findHeader(h,[x])).filter(Boolean);
    const sccLike=h.filter(x=>/scc|herd.?test|h\/t/i.test(x)&&!Object.values(map).includes(x));
    map.scc=[...new Set([...explicit,...sccLike])].slice(0,11);
    // With generic MINDA H/T labels, reserve the oldest available column as the
    // previous/pre-dry comparison when there is more than one SCC column.
    map.currentHerdTests=map.scc.length?Math.min(10,Math.max(1,map.scc.length-(map.scc.length>1?1:0))):0;
    map.previousHerdTestHeader=map.scc[map.currentHerdTests]||'';map.herdTestMode='generic';
  }
  if(!map.tag&&h.length)map.tag=h[0];return map;
}
function detectTreatment(rows){
  const h=headersOf(rows);const map={
    tag:findHeader(h,['Animal No','Tag','Animal ID','Cow Number','Cow No','Animal','ID'],['animalno','tag','cow','animalid']),
    historic:findHeader(h,['IsHistoricAnimal','Historic Animal'],['historic']),
    category:findHeader(h,['Condition','Category','Case Type','Treatment Type','Diagnosis','Reason'],['condition','category','diagnosis']),
    date:findHeader(h,['Created Date','Treatment Date','Date','Event Date','Start Date'],['createddate','treatmentdate','eventdate','date']),
    quarter:findHeader(h,['Areas Affected','Quarter','Affected Quarter','Teat'],['areasaffected','quarter','teat']),
    drug:findHeader(h,['Treatment Used','Product','Drug','Treatment','Remedy','Medicine'],['treatmentused','product','drug','remedy','medicine','treatment']),
    duration:findHeader(h,['No of Doses','No. of Doses','Number of Doses','Days','Duration','Treatments','Number of treatments','No. Treatments'],['noofdoses','numberofdoses','duration','days','treatments']),
    interval:findHeader(h,['Interval'],['interval']),amount:findHeader(h,['Amount'],['amount']),lastTreatment:findHeader(h,['Last Treatment Date'],['lasttreatmentdate']),milkWithholding:findHeader(h,['Milk Withholding Period'],['milkwithholding']),meatWithholding:findHeader(h,['Meat Withholding Period'],['meatwithholding']),returnToVat:findHeader(h,['Return to Vat'],['returntovat']),completed:findHeader(h,['Completed Date'],['completeddate'])
  };
  if(!map.tag&&h.length)map.tag=h[0];return map;
}
function detectMastaplex(rows){
  const h=headersOf(rows);
  const map={
    tag:findHeader(h,['Tag','Animal ID','Cow Number','Cow No','Animal','ID','Cow'],['tag','cow','animalid']),
    species:findHeader(h,['Species','Organism','Growth','Result','Bacteria','Pathogen','Identification'],['species','organism','growth','bacteria','pathogen','identification']),
    quarter:findHeader(h,['Quarter','Affected Quarter'],['quarter']),
    plateType:findHeader(h,['Product','Plate Type','Plate','Cartridge Type','Cartridge'],['platetype','cartridgetype','product']),
    date:findHeader(h,['Sample Date','Test Date','Collection Date','Culture Date','Result Date','Date','Date/Time','Date Time','Test Date/Time','Sample Date/Time','Created Date','Created At','Date Created','Started Date','Start Date','Test Started','Started At','Completed Date','Completed At'],['sampledate','testdate','collectiondate','culturedate','resultdate','datetime','createddate','createdat','datecreated','startdate','teststarted','startedat','completeddate','completedat'])
  };
  if(!map.date){
    const candidates=h.filter(x=>/(date|time|created|started|start|collected|collection|completed)/i.test(x));
    let best=null,bestScore=0;
    for(const header of candidates){
      const vals=rows.slice(0,200).map(r=>r[header]).filter(v=>clean(v));
      if(!vals.length)continue;
      const parsed=vals.filter(v=>parseDate(v)).length;
      const score=parsed/vals.length;
      if(score>bestScore){bestScore=score;best=header;}
    }
    if(best&&bestScore>=0.5)map.date=best;
  }
  if(!map.tag&&h.length>=3)map.tag=h[2];
  if(!map.species&&h.length>=5)map.species=h[4];
  return map;
}
function detectDairySmart(rows){
  const h=headersOf(rows);
  const map={
    tag:findHeader(h,['CowNumber','Cow Number','Cow No','Tag','Animal ID'],['cownumber','cowno','tag','animalid']),
    eid:findHeader(h,['CowEID','Cow EID','EID'],['coweid','eid']),
    date:findHeader(h,['WhenCaptured','When Captured','Sample Date','Test Date','Date'],['whencaptured','sampledate','testdate','date']),
    quarter:findHeader(h,['Teat','Quarter','Affected Quarter'],['teat','quarter']),
    pathogen:findHeader(h,['PathogenResult','Pathogen Result','Result','Pathogen'],['pathogenresult','result','pathogen']),
    status:findHeader(h,['PathogenStatus','Pathogen Status','Status'],['pathogenstatus','status']),
    diagnosis:findHeader(h,['FullDiagnosis','Full Diagnosis','Diagnosis'],['fulldiagnosis','diagnosis']),
    notes:findHeader(h,['Notes','Comment','Comments'],['notes','comment','comments']),
    incubation:findHeader(h,['IncubationTimeDays','Incubation Time Days','Incubation'],['incubationtimedays','incubation']),
    plateType:findHeader(h,['PlateType','Plate Type'],['platetype'])
  };
  return map;
}
function confidence(kind,map){const req=kind==='herd'?['tag','scc']:kind==='mastaplex'?['tag','species','date']:kind==='dairysmart'?['tag','date','pathogen','status']:['tag','date','drug'];return req.filter(k=>Array.isArray(map[k])?map[k].length:map[k]).length/req.length}
function statusElement(kind){return kind==='dairysmart'?els.dairySmartStatus:els[`${kind}Status`]}
function setStatus(kind,rows,map,name){
  const el=statusElement(kind),c=confidence(kind,map);el.className=`file-status ${c>=.99?'good':c>=.5?'warn':'bad'}`;
  if(kind==='herd'&&map.sccAllDates?.length){
    const currentCount=map.currentHerdTests||0;
    const currentSelected=(map.sccDates||[]).slice(0,currentCount).join(', ');
    el.textContent=currentCount
      ? `${rows.length.toLocaleString()} rows · ${map.sccAllDates.length} dated herd tests detected · using ${currentSelected} · ${name}`
      : `${rows.length.toLocaleString()} rows · ${map.sccAllDates.length} dated herd tests detected · 0 current-season herd tests in the selected season · ${name}`;
  }
  else if(kind==='herd'&&(map.scc||[]).length===0)el.textContent=`${rows.length.toLocaleString()} rows · no SCC/H/T columns detected · select 0 current-season herd tests if none were completed · ${name}`;
  else if(kind==='mastaplex')el.textContent=`${rows.length.toLocaleString()} rows · ${c>=.99?'columns recognised':c>=.5?'check detected columns':'column match poor'} · date column: ${map.date||'NOT FOUND'} · ${name}`;
  else if(kind==='dairysmart')el.textContent=`${rows.length.toLocaleString()} rows · ${c>=.99?'columns recognised':c>=.5?'check detected columns':'column match poor'} · date: ${map.date||'NOT FOUND'} · pathogen: ${map.pathogen||'NOT FOUND'} · ${name}`;
  else if(kind==='mastitis'){const a=treatmentRegisterAudit(state.mastitis,+els.seasonYear.value);el.className=`file-status ${a.noRelevant?'bad':a.startsLate?'warn':c>=.99?'good':'warn'}`;el.textContent=a.noRelevant?`${rows.length.toLocaleString()} rows · no MQR-relevant mastitis or dry-cow records detected · ${name}`:`${rows.length.toLocaleString()} rows · ${a.mastitisRows.toLocaleString()} mastitis rows in selected season · ${a.prevDctRows.toLocaleString()} previous DCT/ITS rows detected · ${name}`;renderTreatmentAudit()}
  else el.textContent=`${rows.length.toLocaleString()} rows · ${c>=.99?'columns recognised':c>=.5?'check detected columns':'column match poor'} · ${name}`;
  renderMappings();
}
function renderMappings(){const labels={herd:'Herd',mastitis:'Full Treatment Register',mastaplex:'Mastaplex',dairysmart:'DairySmart'};const items=[];for(const kind of Object.keys(labels)){const d=state[kind];if(!d)continue;const parts=Object.entries(d.map).filter(([k])=>!['sccAll'].includes(k)).map(([k,v])=>`${k}: ${Array.isArray(v)?v.join(', '):(v||'not found')}`);items.push(`<div class="mapping-row"><strong>${labels[kind]}:</strong><span>${safe(parts.join(' · '))}</span></div>`)}els.mappingPanel.innerHTML=items.join('');els.mappingPanel.classList.toggle('hidden',!items.length)}
function syncHerdTestSafety(){
  const guard=els.herdTestsGuard,select=els.herdTests;
  if(!guard||!select)return;
  if(!state.herd){select.disabled=false;guard.className='herd-test-guard neutral';guard.textContent='Load the herd / SCC file to verify this automatically. Select 0 if no herd tests were completed this season.';return;}
  const map=state.herd.map||{},count=map.currentHerdTests||0,total=(map.scc||[]).length;
  if(map.herdTestMode==='dated'){
    select.disabled=true;
    if(count>=1&&count<=10){select.value=String(count);guard.className='herd-test-guard good';guard.textContent=`Auto-detected and locked: ${count} current-season herd test${count===1?'':'s'} from dated MINDA SCC headings.`;}
    else if(count>10){guard.className='herd-test-guard bad';guard.textContent=`${count} current-season herd tests were detected, but this build supports up to 10. Review the source file before generating recommendations.`;}else{select.value='0';guard.className='herd-test-guard warn';guard.textContent='Auto-detected: 0 current-season herd tests. The report can still be generated, but SCC-based DCT allocation and dry-period SCC outcomes will be unavailable.';}
    return;
  }
  select.disabled=false;
  if(!select.dataset.userSet){
    if(count>=1&&count<=10)select.value=String(count);
    else if(total===0)select.value='0';
  }
  const chosen=+select.value||0,pre=chosen>0?(map.scc||[])[chosen]||'':'';
  guard.className='herd-test-guard warn';
  if(chosen===0){guard.textContent=total?`Manual confirmation: 0 current-season herd tests selected. ${total} SCC/H/T column${total===1?' was':'s were'} detected but will not be used as current-season SCC data.`:'Manual confirmation: 0 current-season herd tests selected. SCC-based DCT allocation will be unavailable.';}
  else guard.textContent=total?`Manual confirmation required: ${total} SCC/H/T columns detected. With ${chosen} current-season test${chosen===1?'':'s'}, ${pre?`“${pre}” will be used as the pre-dry comparison.`:'no separate pre-dry SCC column is available.'}`:'Manual confirmation required: dated SCC headings were not detected.';
}
async function handleFile(kind,file){if(!file)return;try{const rows=await readTabular(file,kind);if(!rows.length)throw new Error('No data rows found.');const map=kind==='herd'?detectHerd(rows):kind==='mastaplex'?detectMastaplex(rows):kind==='dairysmart'?detectDairySmart(rows):detectTreatment(rows);state[kind]={rows,map,name:file.name};if(kind==='herd'){delete els.herdTests.dataset.userSet;syncHerdTestSafety()}setStatus(kind,rows,map,file.name)}catch(e){const el=statusElement(kind);el.className='file-status bad';el.textContent=e.message}}
els.herdFile.addEventListener('change',e=>handleFile('herd',e.target.files[0]));els.mastitisFile.addEventListener('change',e=>handleFile('mastitis',e.target.files[0]));els.mastaplexFile.addEventListener('change',e=>handleFile('mastaplex',e.target.files[0]));els.dairySmartFile.addEventListener('change',e=>handleFile('dairysmart',e.target.files[0]));
els.herdTests.addEventListener('change',()=>{els.herdTests.dataset.userSet='1';syncHerdTestSafety()});

els.seasonYear.addEventListener('change',()=>{defaultCalvingStartFromSeason();updatePrescriptionFields();if(state.herd){state.herd.map=detectHerd(state.herd.rows);delete els.herdTests.dataset.userSet;syncHerdTestSafety();setStatus('herd',state.herd.rows,state.herd.map,state.herd.name)}if(state.mastitis)setStatus('mastitis',state.mastitis.rows,state.mastitis.map,state.mastitis.name)});

const prescriptionFieldIds=['dairyCompany','supplyNumber','ptptCode','heifersSealed','bmsccPrevious','bmsccCurrent','calvingStart','expectedDryOff'];
function updatePrescriptionFields(){
  let complete=0;
  for(const id of prescriptionFieldIds){
    const input=els[id],field=input?.closest('[data-prescription-field]');
    if(!input||!field)continue;
    const filled=clean(input.value)!=='';
    field.classList.toggle('prescription-complete',filled);
    field.classList.toggle('prescription-missing',!filled);
    if(filled)complete++;
  }
  if(els.prescriptionStatus){
    const missing=prescriptionFieldIds.length-complete;
    els.prescriptionStatus.innerHTML=missing
      ? `<strong>${missing} prescription detail${missing===1?'':'s'} still needed.</strong> You can still generate the consultation report.`
      : '<strong>Prescription details complete.</strong>';
    els.prescriptionStatus.classList.toggle('complete',missing===0);
  }
}
// LIC / MyHerd PTPT codes are conventionally entered in capitals. Normalise the
// stored value as the user types so reports and exports also receive uppercase text.
els.ptptCode?.addEventListener('input',e=>{
  const input=e.target,start=input.selectionStart,end=input.selectionEnd;
  const upper=input.value.toUpperCase();
  if(input.value!==upper){input.value=upper;try{input.setSelectionRange(start,end)}catch{}}
});
for(const id of prescriptionFieldIds){els[id]?.addEventListener('input',updatePrescriptionFields);els[id]?.addEventListener('change',updatePrescriptionFields)}
updatePrescriptionFields();

const DCT_DRUGS=['quadrant dc','duramast dc 500','duramast dc 600','cepravin dry cow','cefa-safe','dryclox dc','ceprotect dc','juraclox','orbenin dry','noroclox dc 600','cloxamp dc 500','cloxamp dc'];
const SEALANTS=['dryzen','duraseal','dryseal','teatseal','sureseal'];
const NSAIDS=['metacam 20mg/ml for injection','metacam 20mg/ml','key injection','norflunix','metacam'];
function isNSAID(drug){const d=clean(drug).toLowerCase();return NSAIDS.some(x=>d.includes(x))}
function isDctDrug(drug){const d=clean(drug).toLowerCase();return DCT_DRUGS.some(x=>d.includes(x))}
function isSealant(drug){const d=clean(drug).toLowerCase();return SEALANTS.some(x=>d.includes(x))}

// AMR reference catalogue. Categories follow the NZVA antimicrobial traffic-light
// guidance checked August 2026. Product aliases are stored locally so the report
// remains fully offline. Combination products use the highest recognised category.
const AMR_CATALOGUE_VERSION='NZVA traffic-light guidance · checked Aug 2026 · MPI ACVM product matching trial';
const AMR_CATALOGUE=[
  {aliases:['intracillin milking cow platinum','intracillin platinum','intracillin mc platinum'],active:'Procaine penicillin G + hydrocortisone aceponate',category:'green'},
  {aliases:['intracillin 1000 milking cow','intracillin 1000','intracillin mc','masticillin'],active:'Procaine penicillin G',category:'green'},
  {aliases:['mamyzin','penthaone'],active:'Penethamate hydriodide',category:'green'},
  {aliases:['engemycin','bivatop 200','bivatop','oxytetracycline'],active:'Oxytetracycline',category:'green'},
  {aliases:['penclox'],active:'Procaine penicillin G + cloxacillin',category:'yellow'},
  {aliases:['clavulox lc','synulox lc','combiclav lc'],active:'Amoxicillin + clavulanic acid',category:'yellow'},
  {aliases:['albiotic'],active:'Lincomycin + neomycin',category:'yellow'},
  {aliases:['mastiplan'],active:'Cephapirin',category:'yellow'},
  {aliases:['rilexine'],active:'Cephalexin (1st-generation cephalosporin)',category:'yellow'},
  {aliases:['cepravin','quadrant dc','ceprotect'],active:'Cefalonium (1st-generation cephalosporin)',category:'yellow'},
  {aliases:['cefa-safe','cefa safe'],active:'Cephapirin (1st-generation cephalosporin)',category:'yellow'},
  {aliases:['dryclox dc','duramast dc 500'],active:'Ampicillin + cloxacillin',category:'yellow'},
  {aliases:['duramast dc 600','juraclox','orbenin dry','orbenin enduro','orbenin la','noroclox dc 600','cloxamp dc'],active:'Cloxacillin',category:'yellow'},
  {aliases:['amphoprim'],active:'Trimethoprim + sulphonamide',category:'yellow'},
  {aliases:['mastalone'],active:'Oleandomycin + oxytetracycline + neomycin',category:'red'},
  {aliases:['tylan','tylosin'],active:'Tylosin (macrolide)',category:'red'},
  {aliases:['cobactan','cefquinome'],active:'Cefquinome (4th-generation cephalosporin)',category:'red'},
  {aliases:['excenel','excede','ceftiofur'],active:'Ceftiofur (3rd-generation cephalosporin)',category:'red'},
  {aliases:['baytril','enrofloxacin'],active:'Enrofloxacin (fluoroquinolone)',category:'red'},
  {aliases:['gentamicin','gentamycin'],active:'Gentamicin',category:'red'},
  {aliases:['teatseal','sureseal','u-seal','useal','dryseal','duraseal','dryzen'],active:'Internal teat sealant · non-antibiotic',category:'non-antibiotic'}
];
function normaliseMedicineName(value){
  return clean(value).toLowerCase().replace(/[®™]/g,'').replace(/&/g,' and ').replace(/[^a-z0-9]+/g,' ').replace(/\s+/g,' ').trim();
}
const MPI_PRODUCT_INDEX=(()=>{
  const map=new Map();
  for(const p of (window.MPI_ACVM_PRODUCTS||[])){
    const key=normaliseMedicineName(p.n);
    if(key&&!map.has(key))map.set(key,p);
  }
  return map;
})();
function mpiProductMatch(drug){
  const d=normaliseMedicineName(drug);
  if(!d)return null;
  if(MPI_PRODUCT_INDEX.has(d))return MPI_PRODUCT_INDEX.get(d);
  // Conservative fallback: only accept a single unique containment match and
  // require a substantial name so short/generic product fragments cannot mis-match.
  if(d.length<8)return null;
  const hits=[];
  for(const [name,p] of MPI_PRODUCT_INDEX){
    if((name.includes(d)||d.includes(name))&&Math.min(name.length,d.length)>=8)hits.push([name.length,p]);
  }
  hits.sort((a,b)=>b[0]-a[0]);
  if(hits.length===1)return hits[0][1];
  if(hits.length>1&&hits[0][0]>hits[1][0]+4)return hits[0][1];
  return null;
}
function mpiIngredientCategory(product){
  if(!product)return null;
  const types=(product.t||[]).join(' ').toLowerCase();
  const ingredients=(product.i||[]).join(' ').toLowerCase();
  const isAntimicrobial=/antibiotic|antimicrobial/.test(types);
  if(!isAntimicrobial){
    if(/teat sealant/.test(types))return'non-antibiotic';
    return null;
  }
  // Highest recognised category wins for combination products.
  if(/ceftiofur|cefquinome|enrofloxacin|marbofloxacin|danofloxacin|tylosin|erythromycin|spiramycin|oleandomycin|gentamicin|gentamycin/.test(ingredients))return'red';
  if(/cloxacillin|ampicillin|cephapirin|cefapirin|cefalonium|cephalonium|cephalexin|cefalexin|lincomycin/.test(ingredients))return'yellow';
  if((/amoxicillin|amoxycillin/.test(ingredients)&&/clavulan/.test(ingredients))||(/trimethoprim/.test(ingredients)&&/sulf|sulph/.test(ingredients)))return'yellow';
  if(/penicillin g procaine|procaine penicillin|penethamate|tetracycline|oxytetracycline/.test(ingredients))return'green';
  return'unclassified';
}
function mpiIngredientLabel(product){
  if(!product||!(product.i||[]).length)return'Ingredient not listed in MPI catalogue';
  return product.i.join(' + ');
}
function amrInfo(drug){
  const d=normaliseMedicineName(drug);
  if(!d)return{category:'unclassified',active:'Active ingredient not identified',source:'None'};
  // Preserve the current curated catalogue first: these mappings are already
  // clinically reviewed and remain the fallback if the MPI file is absent.
  const exact=AMR_CATALOGUE.find(item=>item.aliases.some(alias=>d.includes(normaliseMedicineName(alias))));
  if(exact)return{...exact,source:'Curated local catalogue'};

  const mpi=mpiProductMatch(drug);
  if(mpi){
    const category=mpiIngredientCategory(mpi);
    return{
      category:category||'unclassified',
      active:mpiIngredientLabel(mpi),
      source:'MPI ACVM register',
      registration:mpi.r||'',
      matchedTradeName:mpi.n||'',
      productTypes:mpi.t||[]
    };
  }

  // Generic active-ingredient fallbacks help with brands that include the ingredient
  // in their exported product name, while still refusing to guess unknown brands.
  if(/procaine penicillin|penicillin g procaine|penethamate|tetracycline|oxytetracycline/.test(d))return{category:'green',active:'Active ingredient recognised from product name',source:'Product-name fallback'};
  if(/cloxacillin|ampicillin|cephapirin|cefapirin|cefalonium|cephalonium|cephalexin|cefalexin|lincomycin/.test(d))return{category:'yellow',active:'Active ingredient recognised from product name',source:'Product-name fallback'};
  if((/amoxicillin|amoxycillin/.test(d)&&/clavulan/.test(d))||(/trimethoprim/.test(d)&&/sulfa|sulpho/.test(d)))return{category:'yellow',active:'Active ingredient combination recognised from product name',source:'Product-name fallback'};
  if(/ceftiofur|cefquinome|enrofloxacin|marbofloxacin|danofloxacin|tylosin|erythromycin|spiramycin|oleandomycin|gentamicin|gentamycin/.test(d))return{category:'red',active:'Active ingredient recognised from product name',source:'Product-name fallback'};
  if(isSealant(drug))return{category:'non-antibiotic',active:'Internal teat sealant · non-antibiotic',source:'Local product list'};
  return{category:'unclassified',active:'AMR category not classified',source:'No confident match'};
}
function amrBadgeHtml(info){const labels={green:'GREEN',yellow:'YELLOW',red:'RED','non-antibiotic':'NON-ANTIBIOTIC',unclassified:'UNCLASSIFIED'};return`<span class="amr-badge amr-${info.category}">${labels[info.category]||'UNCLASSIFIED'}</span>`}
function amrBarsHtml(items,total){return items.map(([name,n])=>{const info=amrInfo(name),width=total?Math.min(100,n/total*100):0;const mpiMeta=info.registration?`<small class="mpi-match-note">MPI ACVM ${safe(info.registration)} · matched as ${safe(info.matchedTradeName)}</small>`:'';return`<div class="bar-row amr-row"><div class="bar-label"><span class="amr-product"><span class="amr-product-title">${safe(name)} ${amrBadgeHtml(info)}</span><small>${safe(info.active)}</small>${mpiMeta}</span><span class="bar-value"><strong>${fmt(n)}</strong>${total?`<small>${pct(n,total)}</small>`:''}</span></div><div class="bar-track"><div class="bar-fill amr-fill amr-${info.category}" style="width:${width}%"></div></div></div>`}).join('')}
function classifyMastitis(cat){const c=clean(cat).toLowerCase();if(c.includes('subclinical'))return'Mastitis - Subclinical';if(c.includes('clinical')||c.includes('mastitis'))return'Mastitis - Clinical';return''}
function isSevereClinicalMastitis(cat){const c=clean(cat).toLowerCase().replace(/[-_/]+/g,' ').replace(/\s+/g,' ').trim();return c.includes('mastitis')&&(c.includes('black')||c.includes('necrotic'))}
function parseQuarters(v){const raw=clean(v).toUpperCase();if(!raw)return[];return [...new Set(raw.split(/[^A-Z]+/).filter(q=>['LF','RF','LR','RR'].includes(q)))]}
function dairySeasonWindow(seasonYear){const start=new Date(seasonYear,5,1),end=new Date(seasonYear+1,5,1);return{start,end,label:`1 Jun ${seasonYear}–31 May ${seasonYear+1}`}}
function inDairySeason(date,seasonYear){if(!date)return false;const {start,end}=dairySeasonWindow(seasonYear);return date>=start&&date<end}
function dryOffWindow(seasonYear){return{start:new Date(seasonYear,2,1),end:new Date(seasonYear,7,1),label:`1 Mar–31 Jul ${seasonYear}`}}
function treatmentRegisterAudit(data,seasonYear){
  const all=treatmentRecords(data,'mastitis'),mastitis=all.filter(r=>r.category&&inDairySeason(r.date,seasonYear));
  const dct=treatmentRecords(data,'dct').filter(r=>r.category&&r.date),prevWindow=dryOffWindow(seasonYear),nextWindow=dryOffWindow(seasonYear+1);
  const prev=dct.filter(r=>r.date>=prevWindow.start&&r.date<prevWindow.end),next=dct.filter(r=>r.date>=nextWindow.start&&r.date<nextWindow.end);
  const dates=all.map(r=>r.date).filter(Boolean).sort((a,b)=>a-b),firstDate=dates[0]||null,lastDate=dates[dates.length-1]||null;
  const relevant=new Set([...mastitis,...prev,...next].map(r=>r.index));
  const recommendedStart=prevWindow.start,startsLate=!!(firstDate&&firstDate>recommendedStart);
  return{totalRows:all.length,datedRows:dates.length,undatedRows:Math.max(0,all.length-dates.length),mastitisRows:mastitis.length,clinicalRows:mastitis.filter(r=>r.category==='Mastitis - Clinical').length,subclinicalRows:mastitis.filter(r=>r.category==='Mastitis - Subclinical').length,prevDctRows:prev.length,nextDctRows:next.length,ignoredRows:Math.max(0,all.length-relevant.size),firstDate,lastDate,recommendedStart,startsLate,noRelevant:mastitis.length===0&&prev.length===0&&next.length===0,prevWindow,nextWindow};
}
function latestPreviousDryOffRecords(dctCandidates,herdById,seasonYear){
  // For cows in the current herd, identify the latest dry-off episode before that
  // cow's current-season calving date. This is safer than imposing a hard May/July
  // cut-off and still prevents the following dry-off period being mistaken for the
  // previous one. Cows without a usable calving date use the conservative Mar–Jul window.
  const window=dryOffWindow(seasonYear),searchEnd=new Date(seasonYear+1,5,1),byCow=new Map();
  for(const r of dctCandidates){if(!r.date||r.date<window.start||r.date>=searchEnd||!herdById.has(r.id))continue;if(!byCow.has(r.id))byCow.set(r.id,[]);byCow.get(r.id).push(r)}
  const records=[],duplicateCowIds=[],selectedDates=new Map();
  for(const [id,rows] of byCow){
    const cow=herdById.get(id),eligible=cow?.calving?rows.filter(r=>r.date<=cow.calving):rows.filter(r=>r.date<window.end);
    if(!eligible.length)continue;
    const dates=[...new Set(eligible.map(r=>dateKey(r.date)))].sort();
    if(dates.length>1)duplicateCowIds.push(id);
    const chosen=dates[dates.length-1];selectedDates.set(id,chosen);
    const seen=new Set();
    for(const r of eligible.filter(r=>dateKey(r.date)===chosen)){const key=`${r.id}|${chosen}|${r.category}|${normaliseMedicineName(r.drug)}`;if(seen.has(key))continue;seen.add(key);records.push(r)}
  }
  return{records,duplicateCowIds,selectedDates,window,candidateCows:byCow.size};
}
function renderTreatmentAudit(){
  if(!els.treatmentAudit)return;
  if(!state.mastitis){els.treatmentAudit.classList.add('hidden');els.treatmentAudit.innerHTML='';return}
  const y=+els.seasonYear.value||new Date().getFullYear()-1,a=treatmentRegisterAudit(state.mastitis,y);
  const tone=a.noRelevant?'bad':a.startsLate?'warn':'good',range=a.firstDate?`${isoDate(a.firstDate)} – ${isoDate(a.lastDate)}`:'No usable treatment dates';
  const warning=a.noRelevant?'<div class="treatment-audit-warning bad"><strong>No MQR-relevant data detected.</strong><span>This looks like the wrong Treatment Register or a register without mastitis / dry-cow treatment records.</span></div>':a.startsLate?`<div class="treatment-audit-warning warn"><strong>Lookback may be incomplete.</strong><span>The first treatment date is ${safe(isoDate(a.firstDate))}; for this season the recommended export starts ${safe(isoDate(a.recommendedStart))}.</span></div>`:'';
  els.treatmentAudit.className=`treatment-audit ${tone}`;
  els.treatmentAudit.innerHTML=`<div class="treatment-audit-head"><strong>Automatic register check</strong><span>${safe(range)}</span></div><div class="treatment-audit-grid"><span><b>${fmt(a.mastitisRows)}</b>Mastitis rows in season</span><span><b>${fmt(a.prevDctRows)}</b>Previous DCT / ITS rows</span><span><b>${fmt(a.nextDctRows)}</b>Later dry-off rows</span><span><b>${fmt(a.ignoredRows)}</b>Other / ignored rows</span></div>${warning}`;
}
function treatmentRecords(data,mode){
  const out=[],m=data?.map||{};
  (data?.rows||[]).forEach((r,i)=>{const id=clean(r[m.tag]);if(!id)return;const drug=clean(r[m.drug]),cat=clean(r[m.category]),quarter=clean(r[m.quarter]).toUpperCase();out.push({id,date:parseDate(r[m.date]),quarter,quarters:parseQuarters(quarter),drug,duration:num(r[m.duration]),historic:m.historic?clean(r[m.historic]):'',rawCategory:cat,forceClinicalCase:mode==='mastitis'&&isSevereClinicalMastitis(cat),category:mode==='mastitis'?classifyMastitis(cat):isDctDrug(drug)?'DCT':isSealant(drug)?'Sealant':'',lastTreatmentDate:m.lastTreatment?parseDate(r[m.lastTreatment]):null,returnToVatDate:m.returnToVat?parseDate(r[m.returnToVat]):null,returnToVatRaw:m.returnToVat?clean(r[m.returnToVat]):'',completedDate:m.completed?parseDate(r[m.completed]):null,raw:r,index:i})});
  return out;
}
function indexByCow(records){const m=new Map();for(const r of records){if(!m.has(r.id))m.set(r.id,[]);m.get(r.id).push(r)}return m}
function indexMastaplex(data,seasonYear){
  const byCow=new Map(),records=[],plateCounts={},m=data?.map||{};
  let recognised=0,inSeason=0,outOfSeason=0,undated=0,firstParsed=null,lastParsed=null;
  for(const r of data?.rows||[]){
    const id=clean(r[m.tag]),species=clean(r[m.species]),plateType=m.plateType?clean(r[m.plateType]):'';
    if(id&&species)recognised++;
    const date=m.date?parseDate(r[m.date]):null;
    if(!date){if(id||species||plateType)undated++;continue;}
    if(!firstParsed||date<firstParsed)firstParsed=date;
    if(!lastParsed||date>lastParsed)lastParsed=date;
    if(!inDairySeason(date,seasonYear)){if(id||species||plateType)outOfSeason++;continue;}
    // A dated test row represents a plate/cartridge used even when the culture was
    // no-growth or not evaluable. Keep plate utilisation separate from growth classification.
    if(plateType)plateCounts[plateType]=(plateCounts[plateType]||0)+1;
    if(!id||!species)continue;
    inSeason++;
    records.push({id,date,species,quarter:clean(r[m.quarter]),plateType});
    if(!byCow.has(id))byCow.set(id,[]);
    byCow.get(id).push(species);
  }
  const platesTotal=Object.values(plateCounts).reduce((a,b)=>a+b,0);
  return{byCow,records,plateCounts,platesTotal,recognised,inSeason,outOfSeason,undated,dateHeader:m.date||'',plateTypeHeader:m.plateType||'',firstParsed,lastParsed};
}
function mastaplexGroup(result){
  const s=clean(result).toLowerCase().replace(/[._-]+/g,' ').replace(/\s+/g,' ').trim();
  if(!s)return'Other / unclassified';
  if(/no (bacterial )?growth|no growth|negative culture|nothing isolated/.test(s))return'No bacterial growth';
  if(/mixed|contamin/.test(s))return'Mixed / contaminated';
  if(/gram\s*negative|gram\s*-ve|e\.?\s*coli|escherichia|klebsiella|serratia|enterobacter|pseudomonas|proteus|citrobacter/.test(s))return'Gram negative';
  if(/gram\s*positive|gram\s*\+ve|staph|staphyl|coagulase|\bcns\b|\bnas\b|strep|strept|enterococcus|aerococcus|corynebacter|bacillus|trueperella|arcanobacter/.test(s))return'Gram positive';
  return'Other / unclassified';
}

function dairySmartQuarter(v){
  const s=clean(v).toLowerCase().replace(/[^a-z]/g,'');
  const map={frontleft:'LF',leftfront:'LF',frontl:'LF',lf:'LF',frontright:'RF',rightfront:'RF',frontr:'RF',rf:'RF',backleft:'LR',rearleft:'LR',leftrear:'LR',leftback:'LR',lr:'LR',backright:'RR',rearright:'RR',rightrear:'RR',rightback:'RR',rr:'RR'};
  return map[s]||clean(v);
}
function dairySmartGroup(rec){
  const status=clean(rec.status).toLowerCase(),path=clean(rec.pathogen).toLowerCase(),diag=clean(rec.diagnosis).toLowerCase();
  const all=`${status} ${path} ${diag}`;
  if(/contagious/.test(status)||/staph\.?\s*aureus|s\.?\s*aureus/.test(all))return'Contagious';
  if(/no growth|no significant isolate|no pathogens|nothing isolated/.test(all))return'No bacterial growth';
  if(/gneg|gram\s*negative|e\.?\s*coli|serratia|klebsiella|pseudomonas|enterobacter/.test(all))return'Gram negative';
  if(/gpos|gram\s*positive|strep|staph|cns|coagulase|enterococcus/.test(all))return'Gram positive';
  return'Other / unclassified';
}
function indexDairySmart(data,seasonYear){
  const byCow=new Map(),m=data?.map||{},records=[];
  let recognised=0,inSeason=0,outOfSeason=0,undated=0,firstParsed=null,lastParsed=null;
  for(const r of data?.rows||[]){
    const id=clean(r[m.tag]),date=m.date?parseDate(r[m.date]):null;
    const rec={id,eid:clean(r[m.eid]),date,quarter:dairySmartQuarter(r[m.quarter]),pathogen:clean(r[m.pathogen]),status:clean(r[m.status]),diagnosis:clean(r[m.diagnosis]),notes:clean(r[m.notes]),incubation:num(r[m.incubation]),plateType:clean(r[m.plateType])};
    if(!id&&!rec.pathogen&&!rec.status&&!rec.diagnosis)continue;
    recognised++;
    if(!date){undated++;continue;}
    if(!firstParsed||date<firstParsed)firstParsed=date;if(!lastParsed||date>lastParsed)lastParsed=date;
    if(!inDairySeason(date,seasonYear)){outOfSeason++;continue;}
    inSeason++;rec.group=dairySmartGroup(rec);records.push(rec);
    if(id){if(!byCow.has(id))byCow.set(id,[]);byCow.get(id).push(rec);}
  }
  return{byCow,records,recognised,inSeason,outOfSeason,undated,dateHeader:m.date||'',firstParsed,lastParsed};
}
function dairySmartDisplay(rec){
  const result=rec.pathogen||rec.diagnosis||rec.status||'Result pending / unclassified';
  return [rec.quarter,result].filter(Boolean).join(' · ');
}

// Experimental v0.7.45: link positive DairySmart cultures to mastitis treatment episodes.
// This is an operational response measure, not proof of bacteriological cure.
function isPositiveDairySmart(rec){
  const all=`${clean(rec.pathogen)} ${clean(rec.status)} ${clean(rec.diagnosis)}`.toLowerCase();
  if(!all.trim())return false;
  if(rec.group==='No bacterial growth'||/no pathogens|no significant isolate|no bacterial growth|no growth|nothing isolated/.test(all))return false;
  if(/pending|re-?incubat|re incubat|auto-diagnosed as blank/.test(all)&&!clean(rec.pathogen))return false;
  return !!(clean(rec.pathogen)||/major|minor|gpos|gneg|contagious/.test(all));
}
function quarterCompatible(a,b){
  const aa=[...(a||[])].filter(Boolean),bb=[...(b||[])].filter(Boolean);
  if(!aa.length||!bb.length)return true;
  return aa.some(q=>bb.includes(q));
}
function episodeQuarterLabel(ep){const q=[...ep.quarters];return q.length?q.join(' '):'Not recorded'}
function buildMastitisTreatmentEpisodes(records){
  const rows=records.filter(r=>r.category&&!isNSAID(r.drug)&&r.date).slice().sort((a,b)=>a.id.localeCompare(b.id)||a.date-b.date);
  const byCow=new Map();
  for(const r of rows){if(!byCow.has(r.id))byCow.set(r.id,[]);byCow.get(r.id).push(r)}
  const episodes=[];
  for(const [id,cowRows] of byCow){
    const cowEpisodes=[];
    for(const r of cowRows){
      let best=null;
      for(let i=cowEpisodes.length-1;i>=0;i--){
        const ep=cowEpisodes[i],gap=daysBetween(r.date,ep.lastCreatedDate);
        if(gap==null||gap>7)break;
        if(gap>=0&&quarterCompatible(r.quarters,[...ep.quarters])){best=ep;break}
      }
      if(!best){best={id,startDate:r.date,lastCreatedDate:r.date,rows:[],quarters:new Set(),antibiotics:new Set(),maxDoses:0,returnToVatDate:null,lastTreatmentDate:null,completedDate:null};cowEpisodes.push(best);episodes.push(best)}
      best.rows.push(r);if(r.date>best.lastCreatedDate)best.lastCreatedDate=r.date;for(const q of r.quarters)best.quarters.add(q);if(r.drug)best.antibiotics.add(r.drug);best.maxDoses=Math.max(best.maxDoses,r.duration||0);
      if(r.returnToVatDate&&(!best.returnToVatDate||r.returnToVatDate>best.returnToVatDate))best.returnToVatDate=r.returnToVatDate;
      if(r.lastTreatmentDate&&(!best.lastTreatmentDate||r.lastTreatmentDate>best.lastTreatmentDate))best.lastTreatmentDate=r.lastTreatmentDate;
      if(r.completedDate&&(!best.completedDate||r.completedDate>best.completedDate))best.completedDate=r.completedDate;
    }
  }
  episodes.sort((a,b)=>a.id.localeCompare(b.id)||a.startDate-b.startDate);
  return episodes;
}
function samePathogen(a,b){
  const x=clean(a?.pathogen).toLowerCase().replace(/[^a-z0-9]+/g,' '),y=clean(b?.pathogen).toLowerCase().replace(/[^a-z0-9]+/g,' ');
  if(!x||!y)return false;
  return x===y||x.includes(y)||y.includes(x);
}
function buildPathogenTreatmentResponse(dairyRecords,mastitisRecords){
  const positive=(dairyRecords||[]).filter(isPositiveDairySmart).slice().sort((a,b)=>a.date-b.date),episodes=buildMastitisTreatmentEpisodes(mastitisRecords||[]),results=[];
  const episodesByCow=new Map();for(const ep of episodes){if(!episodesByCow.has(ep.id))episodesByCow.set(ep.id,[]);episodesByCow.get(ep.id).push(ep)}
  const dairyByCow=new Map();for(const rec of dairyRecords||[]){if(!rec.id)continue;if(!dairyByCow.has(rec.id))dairyByCow.set(rec.id,[]);dairyByCow.get(rec.id).push(rec)}
  for(const rec of positive){
    const candidates=(episodesByCow.get(rec.id)||[]).map(ep=>{const delta=daysBetween(ep.startDate,rec.date);const qExact=rec.quarter&&ep.quarters.has(rec.quarter);const qFallback=!ep.quarters.size;return{ep,delta,qExact,qFallback}}).filter(x=>x.delta!=null&&x.delta>=-2&&x.delta<=7&&(x.qExact||x.qFallback||!rec.quarter)).sort((a,b)=>(b.qExact-a.qExact)||Math.abs(a.delta)-Math.abs(b.delta));
    const match=candidates[0]?.ep||null;
    const base={cow:rec.id,quarter:rec.quarter||'Not recorded',pathogen:rec.pathogen||rec.diagnosis||rec.status||'Unclassified',sampleDate:rec.date,treatment:'—',returnToVat:null,outcome:'unknown',reason:'No confident treatment match found',matchQuality:'none'};
    if(!match){results.push(base);continue}
    base.treatment=[...match.antibiotics].join(' + ')||'Antibiotic treatment';base.returnToVat=match.returnToVatDate;base.matchQuality=match.quarters.has(rec.quarter)?'cow + quarter + date':'cow + date (treatment quarter not recorded)';
    const changed=match.antibiotics.size>1;
    const treatmentDates=new Set(match.rows.filter(x=>!isNSAID(x.drug)).map(x=>dateKey(x.date)).filter(Boolean));
    const repeatedSameDrug=match.antibiotics.size===1&&treatmentDates.size>1;
    const extended=match.maxDoses>3||repeatedSameDrug;
    if(changed||extended){base.outcome='failure';base.reason=[match.maxDoses>3?'Treatment extended (>3 doses)':repeatedSameDrug?'Treatment extended across multiple treatment dates':'',changed?'Antibiotic changed during treatment episode':''].filter(Boolean).join('; ');results.push(base);continue}
    if(!match.returnToVatDate){base.reason='Return to Vat date not recorded';results.push(base);continue}
    const laterEpisodes=(episodesByCow.get(rec.id)||[]).filter(ep=>ep!==match&&ep.startDate>match.returnToVatDate&&daysBetween(ep.startDate,match.returnToVatDate)<=30&&quarterCompatible([rec.quarter],[...ep.quarters]));
    if(laterEpisodes.length){const d=daysBetween(laterEpisodes[0].startDate,match.returnToVatDate);base.outcome='failure';base.reason=`Same-quarter mastitis retreatment ${d} day${d===1?'':'s'} after Return to Vat`;results.push(base);continue}
    const follow=(dairyByCow.get(rec.id)||[]).filter(x=>x!==rec&&x.date>match.returnToVatDate&&daysBetween(x.date,match.returnToVatDate)<=30&&(!rec.quarter||x.quarter===rec.quarter)).sort((a,b)=>a.date-b.date)[0];
    if(follow&&isPositiveDairySmart(follow)&&samePathogen(rec,follow)){base.outcome='failure';base.reason='Same pathogen re-isolated from the same quarter after Return to Vat';results.push(base);continue}
    base.outcome='success';
    if(follow&&follow.group==='No bacterial growth')base.reason='Return to Vat recorded; follow-up sample showed no bacterial growth';
    else if(follow&&isPositiveDairySmart(follow)&&!samePathogen(rec,follow))base.reason='Return to Vat recorded; later different pathogen may represent a new infection';
    else base.reason='Return to Vat recorded with no extension, treatment change, or 30-day same-quarter retreatment';
    results.push(base);
  }
  const success=results.filter(x=>x.outcome==='success').length,failure=results.filter(x=>x.outcome==='failure').length,unknown=results.filter(x=>x.outcome==='unknown').length,assessable=success+failure;
  const byPathogen={};for(const x of results){const k=x.pathogen||'Unclassified';if(!byPathogen[k])byPathogen[k]={pathogen:k,total:0,success:0,failure:0,unknown:0,treatments:new Set()};const g=byPathogen[k];g.total++;g[x.outcome]++;if(x.treatment&&x.treatment!=='—')g.treatments.add(x.treatment)}
  return{results,positiveSamples:positive.length,success,failure,unknown,assessable,successRate:assessable?success/assessable:null,byPathogen:Object.values(byPathogen).sort((a,b)=>b.total-a.total),matchWindow:'Treatment start from 2 days before to 7 days after the DairySmart sample'};
}

function dctAdvice(scc,preg,treatments,herdTests,ts,la,useLaThreshold=true){
  if(/empty/i.test(preg))return'Empty';
  if(herdTests<1){
    if(treatments.some(x=>x.category==='Mastitis - Clinical'))return'Mastitis - Clinical';
    if(treatments.some(x=>x.category==='Mastitis - Subclinical'))return'Mastitis - Subclinical';
    return'No current H/T — review';
  }
  if(scc[0]==null||scc[0]===0)return'Absent from H/T (Culled/Carryover)';
  if(treatments.some(x=>x.category==='Mastitis - Clinical'))return'Mastitis - Clinical';
  if(treatments.some(x=>x.category==='Mastitis - Subclinical'))return'Mastitis - Subclinical';
  // Assess every available current-season herd test. One high result anywhere
  // in the season is enough to move the cow into the appropriate DCT band.
  const relevant=scc.slice(0,Math.max(1,herdTests)).filter(v=>v!=null&&v!==0);
  const highest=relevant.length?Math.max(...relevant):null;
  if(highest==null)return'Absent from H/T (Culled/Carryover)';
  if(highest<ts)return'Teat Sealant only';
  if(useLaThreshold&&highest>=la)return'LA DCT/Sealant Combo';
  return'SA DCT/Sealant Combo';
}
function dryPeriodStatus(scc,herdTests,threshold){
  if(herdTests<1)return{status:'Not available',pre:null,post:null,note:'No current herd test detected'};
  const firstCurrentIndex=Math.max(0,herdTests-1),preIndex=herdTests,post=scc[firstCurrentIndex],pre=scc[preIndex];
  if(pre==null||pre===0)return{status:'Not available',pre,post,note:'Pre-dry SCC unavailable'};
  if(post==null||post===0)return{status:'Missed H/T',pre,post,note:'First post-calving herd test unavailable'};
  if(pre<threshold&&post>=threshold)return{status:'New Infection',pre,post,note:''};
  if(pre>=threshold&&post<threshold)return{status:'Cured',pre,post,note:''};
  if(pre>=threshold&&post>=threshold)return{status:'Retained Infection',pre,post,note:''};
  return{status:'Low SCC',pre,post,note:''};
}

function sccTrendSeasonOffset(d,seasonYear){
  if(!d)return null;
  return Math.round((d-new Date(seasonYear,5,1))/DAY_MS);
}
function sccTrendSeasonYear(d){return d?(d.getMonth()>=5?d.getFullYear():d.getFullYear()-1):null;}
function sccTrendSeasonLabel(y){return y==null?'Undated':`${y}/${String(y+1).slice(-2)}`;}
function sccTrendInterval(rows,tagHeader,fromTest,toTest,threshold,seasonYear){
  let usable=0,priorLow=0,priorHigh=0,newInfection=0,cured=0,retainedHigh=0,remainedLow=0;
  const seen=new Set();
  for(const row of rows){
    const id=clean(row[tagHeader]);if(!id||seen.has(id))continue;seen.add(id);
    const a=num(row[fromTest.header]),b=num(row[toTest.header]);
    if(a==null||a<=0||b==null||b<=0)continue;
    usable++;
    if(a<threshold){priorLow++;if(b>=threshold)newInfection++;else remainedLow++;}
    else{priorHigh++;if(b<threshold)cured++;else retainedHigh++;}
  }
  const rate=(n,d)=>d?n/d*100:null;
  const intervalDays=fromTest.date&&toTest.date?Math.max(1,daysBetween(toTest.date,fromTest.date)):null;
  const intervalMonths=intervalDays!=null?intervalDays/30.44:null;
  return{
    from:fromTest,to:toTest,seasonYear,usable,priorLow,priorHigh,newInfection,cured,retainedHigh,remainedLow,
    newRate:rate(newInfection,priorLow),cureRate:rate(cured,priorHigh),retainedRate:rate(retainedHigh,priorHigh),lowRate:rate(remainedLow,priorLow),
    startOffset:fromTest.date?sccTrendSeasonOffset(fromTest.date,seasonYear):null,
    endOffset:toTest.date?sccTrendSeasonOffset(toTest.date,seasonYear):null,
    intervalDays,intervalMonths,
    newPerMonth:intervalMonths?newInfection/intervalMonths:null,
    curePerMonth:intervalMonths?cured/intervalMonths:null,
    mastitisCases:null,mastitisPerMonth:null,mastitisAvailable:false
  };
}
function buildSccTrendAnalysis(rows,hm,seasonYear,threshold,herdTests){
  const labelTest=t=>t.date?sccDateLabel(t.date):clean(t.header);
  const makeIntervals=(tests,y)=>tests.slice(1).map((to,i)=>sccTrendInterval(rows,hm.tag,tests[i],to,threshold,y));
  let dated=false,currentTests=[],previousTests=[],allSeasons=[];
  if(hm.herdTestMode==='dated'){
    dated=true;
    const all=(hm.sccAll||[]).map(header=>({header,date:parseSccHeaderDate(header)})).filter(x=>x.date).sort((a,b)=>a.date-b.date);
    const grouped=new Map();
    for(const t of all){const y=sccTrendSeasonYear(t.date);if(!grouped.has(y))grouped.set(y,[]);grouped.get(y).push({...t,label:labelTest(t)});}
    allSeasons=[...grouped.entries()].sort((a,b)=>a[0]-b[0]).map(([y,tests])=>({seasonYear:y,label:sccTrendSeasonLabel(y),tests,intervals:makeIntervals(tests,y)}));
    currentTests=(grouped.get(seasonYear)||[]).map(t=>({...t,label:labelTest(t)}));
    previousTests=(grouped.get(seasonYear-1)||[]).map(t=>({...t,label:labelTest(t)}));
  }else if(herdTests>0){
    currentTests=(hm.scc||[]).slice(0,herdTests).map(header=>({header,date:null,label:clean(header)})).reverse();
    allSeasons=[{seasonYear,label:sccTrendSeasonLabel(seasonYear),tests:currentTests,intervals:makeIntervals(currentTests,seasonYear)}];
  }
  const currentGroup=allSeasons.find(x=>x.seasonYear===seasonYear);
  const previousGroup=allSeasons.find(x=>x.seasonYear===seasonYear-1);
  const currentIntervals=currentGroup?currentGroup.intervals:makeIntervals(currentTests,seasonYear);
  const previousIntervals=previousGroup?previousGroup.intervals:makeIntervals(previousTests,seasonYear-1);
  const seasonComparisons=[];
  if(dated&&currentIntervals.length&&previousIntervals.length){
    const used=new Set(),toleranceDays=45;
    for(const cur of currentIntervals){
      let best=null;
      for(let i=0;i<previousIntervals.length;i++){
        if(used.has(i))continue;
        const prev=previousIntervals[i];
        if(cur.startOffset==null||cur.endOffset==null||prev.startOffset==null||prev.endOffset==null)continue;
        const startDiff=Math.abs(cur.startOffset-prev.startOffset),endDiff=Math.abs(cur.endOffset-prev.endOffset),maxDiff=Math.max(startDiff,endDiff),score=startDiff+endDiff;
        if(maxDiff>toleranceDays)continue;
        if(!best||score<best.score)best={index:i,prev,startDiff,endDiff,score};
      }
      if(best){used.add(best.index);seasonComparisons.push({current:cur,previous:best.prev,startDiff:best.startDiff,endDiff:best.endDiff});}
    }
  }
  return{dated,currentTests,previousTests,currentIntervals,previousIntervals,allSeasons,seasonComparisons,matchToleranceDays:45};
}
function clinicalCaseEventsForTrend(records){
  const rows=(records||[]).filter(r=>r.category==='Mastitis - Clinical'&&r.date),groups=new Map();
  for(const r of rows){const key=`${r.id}|${dateKey(r.date)}`;if(!groups.has(key))groups.set(key,{id:r.id,date:r.date,hasAntibiotic:false,force:false});const g=groups.get(key);if(r.forceClinicalCase)g.force=true;if(!isNSAID(r.drug)&&r.drug)g.hasAntibiotic=true;}
  return[...groups.values()].filter(x=>x.hasAntibiotic||x.force).sort((a,b)=>a.date-b.date);
}
function annotateSccTrendMastitis(trends,records,coverageStart,coverageEnd){
  if(!trends)return trends;
  const events=clinicalCaseEventsForTrend(records),intervals=trends.allSeasons?.flatMap(s=>s.intervals)||trends.currentIntervals||[];
  for(const x of intervals){
    if(!x.from.date||!x.to.date||!x.intervalMonths)continue;
    const covered=!!(coverageStart&&coverageEnd&&x.from.date>=coverageStart&&x.to.date<=coverageEnd);
    x.mastitisAvailable=covered;
    if(covered){x.mastitisCases=events.filter(e=>e.date>x.from.date&&e.date<=x.to.date).length;x.mastitisPerMonth=x.mastitisCases/x.intervalMonths;}
  }
  return trends;
}
function sccTrendRateText(n,d){return d?`${pct(n,d)} (${fmt(n)}/${fmt(d)})`:'N/A';}
function sccTrendMonthlyText(v){return v==null?'N/A':`${v.toFixed(1)}/month`;}
function sccTrendRateCell(n,d,perMonth=null){return d?`<strong>${pct(n,d)}</strong><small>${fmt(n)} / ${fmt(d)}${perMonth!=null?` · ${perMonth.toFixed(1)}/month`:''}</small>`:'<strong>N/A</strong><small>No cows at risk</small>';}
function sccTrendMastitisCell(x){return x.mastitisAvailable?`<strong>${fmt(x.mastitisCases)}</strong><small>${sccTrendMonthlyText(x.mastitisPerMonth)}</small>`:'<strong>N/A</strong><small>Treatment-register coverage unavailable</small>';}
function sccTrendDeltaCell(current,previous,betterDirection){
  if(current==null||previous==null)return'<span class="scc-trend-delta neutral">N/A</span>';
  const delta=current-previous,abs=Math.abs(delta),arrow=delta>0.049?'↑':delta<-0.049?'↓':'→';
  let tone='neutral';if(abs>=0.05)tone=(betterDirection==='up'?(delta>0?'good':'bad'):(delta<0?'good':'bad'));
  return`<span class="scc-trend-delta ${tone}">${arrow} ${abs.toFixed(1)} pp</span>`;
}
function sccTrendIntervalLabel(x){return`${safe(x.from.label)} → ${safe(x.to.label)}`;}
function renderSccMonthlyChart(trends){
  if(!trends?.dated)return'';
  const intervals=(trends.allSeasons||[]).flatMap(s=>s.intervals).filter(x=>x.intervalMonths&&x.newPerMonth!=null&&x.curePerMonth!=null);
  if(!intervals.length)return'';
  const W=Math.max(900,intervals.length*122),H=330,L=54,R=22,T=28,B=76,plotW=W-L-R,plotH=H-T-B;
  const vals=intervals.flatMap(x=>[x.newPerMonth,x.curePerMonth,x.mastitisAvailable?x.mastitisPerMonth:null]).filter(v=>v!=null&&Number.isFinite(v));
  const max=Math.max(1,...vals),nice=Math.ceil(max/5)*5||5,groupW=plotW/intervals.length,barW=Math.min(19,groupW/5);
  let grid='',bars='',labels='';
  for(let i=0;i<=4;i++){const v=nice*i/4,y=T+plotH-(v/nice)*plotH;grid+=`<line class="scc-month-grid" x1="${L}" y1="${y}" x2="${W-R}" y2="${y}"></line><text class="scc-month-axis" x="${L-8}" y="${y+4}" text-anchor="end">${v.toFixed(v<10?1:0)}</text>`;}
  intervals.forEach((x,i)=>{const cx=L+groupW*(i+.5),items=[['new',x.newPerMonth],['cure',x.curePerMonth],['mastitis',x.mastitisAvailable?x.mastitisPerMonth:null]];items.forEach(([cls,v],j)=>{if(v==null)return;const h=(v/nice)*plotH,xx=cx+(j-1)*barW*1.35-barW/2;bars+=`<rect class="scc-month-bar ${cls}" x="${xx}" y="${T+plotH-h}" width="${barW}" height="${h}" rx="3"><title>${safe(x.from.label)} to ${safe(x.to.label)} · ${cls}: ${v.toFixed(1)}/month</title></rect>`;});labels+=`<text class="scc-month-label" x="${cx}" y="${H-B+20}" text-anchor="middle"><tspan x="${cx}" dy="0">${safe(x.from.label)}</tspan><tspan x="${cx}" dy="13">→ ${safe(x.to.label)}</tspan></text>`;});
  return`<div class="scc-month-chart-shell"><h4>Average monthly movement between herd tests</h4><p class="context-note">Counts are monthlyised using the actual number of days between herd tests (30.44 days per month). Clinical mastitis is shown only where the Treatment Register covers the full interval.</p><div class="scc-month-chart-scroll"><svg class="scc-month-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Monthly average new infections, cures and clinical mastitis cases by herd-test interval">${grid}<line class="scc-month-axis-line" x1="${L}" y1="${T+plotH}" x2="${W-R}" y2="${T+plotH}"></line>${bars}${labels}</svg></div><div class="scc-month-legend"><span><i class="new"></i>New infections / month</span><span><i class="cure"></i>Cures / month</span><span><i class="mastitis"></i>Clinical mastitis / month</span></div></div>`;
}
function renderSccTrends(trends,threshold){
  if(!els.sccTrends)return;
  if(!trends?.currentIntervals?.length){els.sccTrends.innerHTML='<p class="na-copy">N/A — at least two usable current-season herd-test columns are required for interval trend analysis.</p>';return;}
  const latest=trends.currentIntervals[trends.currentIntervals.length-1];
  const snapshot=metricsHtml([
    ['Intervals analysed',fmt(trends.currentIntervals.length),`${fmt(trends.currentTests.length)} current-season herd tests`],
    ['Latest interval',`${safe(latest.from.label)} → ${safe(latest.to.label)}`,`${fmt(latest.usable)} cows comparable · ${latest.intervalMonths?latest.intervalMonths.toFixed(1)+' months':'interval timing unavailable'}`],
    ['Latest new-infection rate',sccTrendRateText(latest.newInfection,latest.priorLow),`Average ${sccTrendMonthlyText(latest.newPerMonth)}`],
    ['Latest cure rate',sccTrendRateText(latest.cured,latest.priorHigh),`Average ${sccTrendMonthlyText(latest.curePerMonth)}`]
  ]);
  const allRows=(trends.allSeasons||[]).slice().reverse().flatMap(season=>season.intervals.map((x,i)=>`<tr><td>${i===0?`<strong>${safe(season.label)}</strong>`:''}</td><td><strong>${sccTrendIntervalLabel(x)}</strong><small>${x.intervalMonths?x.intervalMonths.toFixed(1)+' months':''}</small></td><td>${fmt(x.usable)}</td><td class="scc-rate-cell">${sccTrendRateCell(x.newInfection,x.priorLow,x.newPerMonth)}</td><td class="scc-rate-cell">${sccTrendRateCell(x.cured,x.priorHigh,x.curePerMonth)}</td><td class="scc-rate-cell">${sccTrendRateCell(x.retainedHigh,x.priorHigh)}</td><td class="scc-rate-cell">${sccTrendRateCell(x.remainedLow,x.priorLow)}</td><td class="scc-rate-cell">${sccTrendMastitisCell(x)}</td></tr>`)).join('');
  let compareHtml='';
  if(trends.seasonComparisons.length){
    const prevSeason=sccTrendSeasonLabel(trends.seasonComparisons[0].previous.seasonYear);
    const compRows=trends.seasonComparisons.map(x=>`<tr><td><strong>${sccTrendIntervalLabel(x.current)}</strong></td><td>${sccTrendIntervalLabel(x.previous)}</td><td class="scc-compare-cell"><span>${sccTrendRateText(x.current.newInfection,x.current.priorLow)}</span><small>vs ${sccTrendRateText(x.previous.newInfection,x.previous.priorLow)}</small>${sccTrendDeltaCell(x.current.newRate,x.previous.newRate,'down')}</td><td class="scc-compare-cell"><span>${sccTrendRateText(x.current.cured,x.current.priorHigh)}</span><small>vs ${sccTrendRateText(x.previous.cured,x.previous.priorHigh)}</small>${sccTrendDeltaCell(x.current.cureRate,x.previous.cureRate,'up')}</td><td class="scc-compare-cell"><span>${sccTrendRateText(x.current.retainedHigh,x.current.priorHigh)}</span><small>vs ${sccTrendRateText(x.previous.retainedHigh,x.previous.priorHigh)}</small>${sccTrendDeltaCell(x.current.retainedRate,x.previous.retainedRate,'down')}</td><td class="scc-compare-cell"><span>${x.current.mastitisAvailable?sccTrendMonthlyText(x.current.mastitisPerMonth):'N/A'}</span><small>vs ${x.previous.mastitisAvailable?sccTrendMonthlyText(x.previous.mastitisPerMonth):'N/A'}</small></td></tr>`).join('');
    compareHtml=`<div class="scc-trend-subsection"><h4>Same-stage season comparison</h4><p class="context-note">Current intervals are matched to the closest interval in ${safe(prevSeason)} when both herd-test boundaries fall within ${fmt(trends.matchToleranceDays)} days of the same stage of season. Green deltas moved in the favourable direction (lower new infection/retained-high, or higher cure); red deltas moved in the opposite direction. Mastitis/month is shown only where treatment-register coverage is available. This is a trend flag, not a diagnosis.</p><div class="table-wrap no-max"><table class="compact-table scc-trend-table scc-season-table"><thead><tr><th>Current interval</th><th>Previous comparable interval</th><th>New infection</th><th>Cure</th><th>Retained high</th><th>Clinical mastitis / month</th></tr></thead><tbody>${compRows}</tbody></table></div></div>`;
  }else compareHtml=`<div class="scc-trend-subsection"><h4>Same-stage season comparison</h4><p class="na-copy">N/A — no comparable previous-season dated herd-test interval was available within the ${fmt(trends.matchToleranceDays)}-day matching tolerance.</p><p class="context-note">Leave older dated SCC herd-test columns in the MINDA export to enable season-on-season comparison. Legacy “Most recent / 2nd / 3rd…” headings can be compared within the current season but cannot be aligned reliably to a previous season.</p></div>`;
  els.sccTrends.innerHTML=`<div class="scc-trend-snapshot">${snapshot}</div>${renderSccMonthlyChart(trends)}<div class="scc-trend-subsection"><h4>All available herd-test intervals</h4><p class="context-note">Every dated season found in the SCC export is listed below. Only cows with a usable SCC at both tests are compared. New infection uses cows below ${fmt(threshold)} at the first test as its denominator; cure and retained-high use cows at or above ${fmt(threshold)} at the first test.</p><div class="table-wrap no-max"><table class="compact-table scc-trend-table all-season-scc-table"><thead><tr><th>Season</th><th>Interval</th><th>Comparable cows</th><th>New infection</th><th>Cure</th><th>Retained high</th><th>Remained low</th><th>Clinical mastitis</th></tr></thead><tbody>${allRows}</tbody></table></div></div>${compareHtml}`;
}

function dryOffTiming(cow,seasonYear){
  if(/empty/i.test(cow.preg))return{advice:'Cull/Carryover',targetDate:null,timingBasis:'empty'};
  if(!cow.expectedCalving)return{advice:'N/A — expected calving date missing',targetDate:null,timingBasis:'unavailable'};

  // When BCS is available, retain the established BCS-adjusted timing calculation.
  // When BCS is unavailable, fall back to a standard 50-day dry period from the
  // cow's expected calving date so a useful dry-off recommendation can still be made.
  const target=cow.yearBorn===seasonYear-2?5.5:5;
  const hasBcs=cow.bcs!=null;
  const days=hasBcs ? (target-cow.bcs-.3)/.5*30+50 : 50;
  const d=new Date(cow.expectedCalving);
  d.setDate(d.getDate()-Math.round(days));
  const adjustedMonth=d.getDate()>15?d.getMonth()+1:d.getMonth();
  let advice='';
  if(adjustedMonth===3)advice='1st April Dry Off';else if(adjustedMonth===4)advice='1st May Dry Off';else if(adjustedMonth>=5)advice='Dry Off End of Season';else advice='Dry Off NOW';
  return{advice,targetDate:d,targetBCS:hasBcs?target:null,days,timingBasis:hasBcs?'BCS + expected calving':'Expected calving date only'};
}

function buildCaseAnalysis(records,herdById,seasonYear,peak,firstCalvers){
  // Clinical MQR/SMARTSAMM case analysis deliberately excludes subclinical records.
  // Subclinical mastitis remains in the cow treatment history and can still override DCT advice.
  const mastitisRows=records.filter(r=>r.category==='Mastitis - Clinical');const antibioticRows=mastitisRows.filter(r=>!isNSAID(r.drug));const nsaidRows=mastitisRows.filter(r=>isNSAID(r.drug));
  const groups=new Map();
  for(const r of mastitisRows){const key=`${r.id}|${dateKey(r.date)||'nodate-'+r.index}`;if(!groups.has(key))groups.set(key,{id:r.id,date:r.date,rows:[],quarters:new Set(),antibiotics:new Set(),nsaid:false,maxDoses:0,forceClinicalCase:false,historic:false});const g=groups.get(key);g.rows.push(r);if(r.forceClinicalCase)g.forceClinicalCase=true;if(clean(r.historic).toUpperCase()==='H')g.historic=true;for(const qt of r.quarters)g.quarters.add(qt);if(isNSAID(r.drug))g.nsaid=true;else{if(r.drug)g.antibiotics.add(r.drug);g.maxDoses=Math.max(g.maxDoses,r.duration||0)}}
  // Standard mastitis events continue to require a recorded non-NSAID treatment row.
  // Black mastitis / enzootic necrotic mastitis are severe clinical diagnoses and
  // must count as cases even when treatment is supportive, euthanasia, or blank.
  const cases=[...groups.values()].filter(g=>g.antibiotics.size>0||g.forceClinicalCase).sort((a,b)=>(a.date||0)-(b.date||0));
  const byCow=new Map();for(const c of cases){if(!byCow.has(c.id))byCow.set(c.id,[]);byCow.get(c.id).push(c)}
  const repeatCowIds=[...byCow.entries()].filter(([,v])=>v.length>1).map(([id])=>id);
  let repeatQuarterCowIds=[];for(const [id,arr] of byCow){if(arr.length<2)continue;let repeat=false;const seen=new Set();for(const c of arr){for(const q of c.quarters){if(seen.has(q))repeat=true;seen.add(q)}}if(repeat)repeatQuarterCowIds.push(id)}
  const combo=cases.filter(c=>c.nsaid).length,extended=cases.filter(c=>c.maxDoses>3).length,txChanges=cases.filter(c=>c.antibiotics.size>1).length;
  const productCounts={};for(const r of antibioticRows){if(r.drug)productCounts[r.drug]=(productCounts[r.drug]||0)+1}
  const quarters={LF:0,RF:0,LR:0,RR:0,Multi:0,'No quarter':0};for(const c of cases){const qs=[...c.quarters];if(qs.length>1)quarters.Multi++;else if(qs.length===1)quarters[qs[0]]++;else quarters['No quarter']++}
  const timing={d0_7:0,d8_30:0,over30:0,pre:0,unavailable:0,matched:0};
  for(const c of cases){const cow=herdById.get(c.id);if(!cow||!cow.calving||!c.date){timing.unavailable++;continue}const days=daysBetween(c.date,cow.calving);if(days==null){timing.unavailable++;continue}if(days < -30){timing.unavailable++;continue}timing.matched++;if(days<0)timing.pre++;else if(days<=7)timing.d0_7++;else if(days<=30)timing.d8_30++;else timing.over30++}
  const months=[5,6,7,8,9,10,11,0,1,2,3,4],names=['June','July','August','September','October','November','December','January','February','March','April','May'],triggers=[.01,.025,.04,.025,.01,.01,.01,.01,.01,.01,.01,.01];let cumulative=0;
  const matureCows=peak!=null&&firstCalvers!=null?Math.max(0,peak-firstCalvers):null;
  const monthly=months.map((m,i)=>{const cs=cases.filter(c=>c.date&&c.date.getMonth()===m);const nr=nsaidRows.filter(r=>r.date&&r.date.getMonth()===m);const heifer=cs.filter(c=>herdById.get(c.id)?.yearBorn===seasonYear-2).length;const mature=cs.filter(c=>herdById.has(c.id)&&herdById.get(c.id)?.yearBorn!==seasonYear-2).length;const rate=peak?cs.length/peak:null;const heiferRate=firstCalvers?heifer/firstCalvers:null;const matureRate=matureCows?mature/matureCows:null;if(rate!=null)cumulative+=rate;return{name:names[i],cases:cs.length,nsaid:nr.length,heifer,mature,rate,heiferRate,matureRate,trigger:triggers[i],seasonPct:rate==null?null:cumulative,overTrigger:rate!=null&&rate>triggers[i]}});
  const unmatchedCases=cases.filter(c=>!herdById.has(c.id));
  const historicUnmatchedCases=unmatchedCases.filter(c=>c.historic);
  const otherUnmatchedCases=unmatchedCases.filter(c=>!c.historic);
  const historicUnmatchedCowIds=new Set(historicUnmatchedCases.map(c=>c.id));
  const otherUnmatchedCowIds=new Set(otherUnmatchedCases.map(c=>c.id));
  const unmatchedCowCases=unmatchedCases.length;
  return{mastitisRows,antibioticRows,nsaidRows,cases,uniqueCows:byCow.size,repeatCows:repeatCowIds.length,repeatCowIds,repeatQuarterCows:repeatQuarterCowIds.length,repeatQuarterCowIds,combo,extended,txChanges,productCounts,quarters,timing,monthly,unmatchedCowCases,historicUnmatchedCases:historicUnmatchedCases.length,historicUnmatchedCows:historicUnmatchedCowIds.size,otherUnmatchedCases:otherUnmatchedCases.length,otherUnmatchedCows:otherUnmatchedCowIds.size};
}

function buildResult(){
  const errors=[];if(!state.herd)errors.push('Load the herd / SCC file.');if(!state.mastitis)errors.push('Load the full MINDA Treatment Register.');const ts=num(els.sccTs.value),useLaThreshold=separateLaEnabled(),la=useLaThreshold?num(els.sccLa.value):null;if(ts==null)errors.push('Enter the SCC sealant / antibiotic DCT threshold.');if(useLaThreshold&&la==null)errors.push('Enter the SCC cut-off for LA DCT, or turn off the separate LA threshold.');if(useLaThreshold&&ts!=null&&la!=null&&ts>=la)errors.push('The SCC sealant / antibiotic DCT threshold should be lower than the LA DCT cut-off.');
  const hm=state.herd?.map||{},detectedHerdTests=hm.herdTestMode==='dated'?hm.currentHerdTests:null,manualHerdTests=+els.herdTests.value;
    if(hm.herdTestMode==='dated'&&detectedHerdTests>10)errors.push(`The herd file contains ${detectedHerdTests} current-season herd tests; this build supports up to 10. Please review the file before generating recommendations.`);
  if(hm.herdTestMode!=='dated'&&manualHerdTests>0&&((hm.scc||[]).length===0))errors.push('Current-season herd tests is above 0, but no SCC / herd-test columns were detected in the herd file. Select 0 if no herd tests were completed this season.');
  if(hm.herdTestMode!=='dated'&&manualHerdTests>(hm.scc||[]).length)errors.push(`Current-season herd tests is set to ${manualHerdTests}, but only ${(hm.scc||[]).length} SCC/H/T columns were detected. Correct the herd-test count before generating recommendations.`);
  if(errors.length)throw new Error(errors.join('\n'));
  const seasonYear=+els.seasonYear.value,herdTests=hm.herdTestMode==='dated'?(detectedHerdTests??0):manualHerdTests,seasonWindow=dairySeasonWindow(seasonYear),treatmentAudit=treatmentRegisterAudit(state.mastitis,seasonYear);
  if(treatmentAudit.noRelevant)throw new Error('No MQR-relevant mastitis or dry-cow treatment records were detected in the Treatment Register for the selected season. Check that the full MINDA Treatment Register has been supplied.');
  const allMastitisRecords=treatmentRecords(state.mastitis,'mastitis').filter(r=>r.category);
  const mastitisUndated=allMastitisRecords.filter(r=>!r.date).length;
  const mastitisOutOfSeason=allMastitisRecords.filter(r=>r.date&&!inDairySeason(r.date,seasonYear)).length;
  const mastitisRecords=allMastitisRecords.filter(r=>inDairySeason(r.date,seasonYear));
  const allDctCandidates=treatmentRecords(state.mastitis,'dct').filter(r=>r.category&&r.date);
  const mastitisByCow=indexByCow(mastitisRecords),mastaSeason=indexMastaplex(state.mastaplex,seasonYear),mastaIndex=mastaSeason.byCow,dairySmartSeason=indexDairySmart(state.dairysmart,seasonYear),dairySmartIndex=dairySmartSeason.byCow;const cows=[];
  for(const r of state.herd.rows){const id=clean(r[hm.tag]);if(!id)continue;const scc=(hm.scc||[]).map(h=>num(r[h]));const cow={id,yearBorn:Math.trunc(num(r[hm.yearBorn])??0),calving:parseDate(r[hm.calving]),bcs:num(r[hm.bcs]),preg:clean(r[hm.preg]),expectedCalving:parseDate(r[hm.expectedCalving]),scc,treatments:mastitisByCow.get(id)||[],mastaplex:mastaIndex.get(id)||[],dairysmart:(dairySmartIndex.get(id)||[]).map(dairySmartDisplay)};cow.dct=dctAdvice(scc,cow.preg,cow.treatments,herdTests,ts,la,useLaThreshold);cow.dryPeriod=dryPeriodStatus(scc,herdTests,ts);Object.assign(cow,dryOffTiming(cow,seasonYear));const missing=[];if(!cow.preg)missing.push('pregnancy');if(cow.bcs==null)missing.push('BCS');if(!/empty/i.test(cow.preg)&&!cow.expectedCalving)missing.push('expected calving');if(herdTests<1)missing.push('no current H/T');else if(cow.scc.slice(0,herdTests).some(v=>v==null||v===0))missing.push('partial SCC');cow.dataNote=missing.join(', ');cows.push(cow)}
  const herdById=new Map(cows.map(c=>[c.id,c])),previousDryOff=latestPreviousDryOffRecords(allDctCandidates,herdById,seasonYear),dctRecords=previousDryOff.records,peak=num(els.peakCows.value)||cows.length,firstCalvers=num(els.firstCalvers.value)||cows.filter(c=>c.yearBorn===seasonYear-2).length,recent=herdTests>0?cows.map(c=>c.scc[0]).filter(x=>x!=null&&x>0):[],sccBuckets={b0_149:0,b150_500:0,over500:0,over1000:0};for(const x of recent){if(x<150)sccBuckets.b0_149++;else if(x<=500)sccBuckets.b150_500++;else sccBuckets.over500++;if(x>1000)sccBuckets.over1000++}
  const sccVerification=Array.from({length:herdTests},(_,i)=>{
    const values=cows.map(c=>c.scc[i]).filter(v=>v!=null&&v>0);
    const label=(hm.sccDates&&hm.sccDates[i])||((hm.scc&&hm.scc[i])?clean(hm.scc[i]):`Herd test ${i+1}`);
    return{
      index:i,
      label,
      tested:values.length,
      missing:Math.max(0,cows.length-values.length),
      belowThreshold:values.filter(v=>v<ts).length,
      shortActingBand:values.filter(v=>v>=ts&&(!useLaThreshold||v<la)).length,
      longActingBand:useLaThreshold?values.filter(v=>v>=la).length:0,
      over500:values.filter(v=>v>500).length,
      over1000:values.filter(v=>v>1000).length
    };
  });
  const sccTrends=buildSccTrendAnalysis(state.herd.rows,hm,seasonYear,ts,herdTests);
  const dctCounts={};for(const c of cows)dctCounts[c.dct]=(dctCounts[c.dct]||0)+1;const clinical=dctCounts['Mastitis - Clinical']||0,subclinical=dctCounts['Mastitis - Subclinical']||0,sealantOnly=dctCounts['Teat Sealant only']||0,sa=dctCounts['SA DCT/Sealant Combo']||0,laBase=dctCounts['LA DCT/Sealant Combo']||0,saOrder=sa+(useLaThreshold?0:clinical+subclinical+laBase),laOrder=useLaThreshold?laBase+clinical+subclinical:0,sealantCows=sealantOnly+saOrder+laOrder,sealantTubes=sealantCows*4,saDctTubes=saOrder*4,laDctTubes=laOrder*4;const pregnant=cows.filter(c=>/pregnant/i.test(c.preg)).length;const pregnantSa=cows.filter(c=>/pregnant/i.test(c.preg)&&(c.dct==='SA DCT/Sealant Combo'||(!useLaThreshold&&['LA DCT/Sealant Combo','Mastitis - Clinical','Mastitis - Subclinical'].includes(c.dct)))).length;const pregnantLa=useLaThreshold?cows.filter(c=>/pregnant/i.test(c.preg)&&['LA DCT/Sealant Combo','Mastitis - Clinical','Mastitis - Subclinical'].includes(c.dct)).length:0;const pregnantSealant=cows.filter(c=>/pregnant/i.test(c.preg)&&c.dct==='Teat Sealant only').length;const emptyHeifers=cows.filter(c=>/empty/i.test(c.preg)&&c.yearBorn===seasonYear-2).length;
  const caseAnalysis=buildCaseAnalysis(mastitisRecords,herdById,seasonYear,peak,firstCalvers);
  annotateSccTrendMastitis(sccTrends,allMastitisRecords,treatmentAudit.firstDate,treatmentAudit.lastDate);
  const treatmentResponse=buildPathogenTreatmentResponse(dairySmartSeason.records,mastitisRecords);
  const transitionCounts={'Cured':0,'Retained Infection':0,'New Infection':0,'Low SCC':0,'Missed H/T':0,'Not available':0};for(const c of cows)transitionCounts[c.dryPeriod.status]=(transitionCounts[c.dryPeriod.status]||0)+1;const transitionAvailable=cows.length-(transitionCounts['Not available']||0)-(transitionCounts['Missed H/T']||0);
  const prevProducts={},prevCowDct=new Set(),prevCowSeal=new Set(),prevTreatmentByCow=new Map();
  for(const r of dctRecords){
    if(r.drug)prevProducts[r.drug]=(prevProducts[r.drug]||0)+1;
    if(r.category==='DCT')prevCowDct.add(r.id);
    if(r.category==='Sealant')prevCowSeal.add(r.id);
    if(!prevTreatmentByCow.has(r.id))prevTreatmentByCow.set(r.id,{dct:false,sealant:false});
    const p=prevTreatmentByCow.get(r.id);if(r.category==='DCT')p.dct=true;if(r.category==='Sealant')p.sealant=true;
  }
  const prevComboCurrent=new Set(),prevSealantOnlyCurrent=new Set();
  for(const [id,p] of prevTreatmentByCow){
    if(!herdById.has(id))continue;
    if(p.dct&&p.sealant)prevComboCurrent.add(id);
    else if(p.sealant&&!p.dct)prevSealantOnlyCurrent.add(id);
  }
  const currentSeasonMastitisCows=new Set(caseAnalysis.cases.map(c=>c.id));
  const prevComboMastitis=[...prevComboCurrent].filter(id=>currentSeasonMastitisCows.has(id)).length;
  const prevSealantOnlyMastitis=[...prevSealantOnlyCurrent].filter(id=>currentSeasonMastitisCows.has(id)).length;
  const species={},mastaplexGroups={'Gram positive':{},'Gram negative':{},'No bacterial growth':{},'Mixed / contaminated':{},'Other / unclassified':{}};for(const arr of mastaIndex.values())for(const s of arr){species[s]=(species[s]||0)+1;const g=mastaplexGroup(s);mastaplexGroups[g][s]=(mastaplexGroups[g][s]||0)+1;}
  const dairySmartPathogens={},dairySmartGroups={'Gram positive':{},'Gram negative':{},'Contagious':{},'No bacterial growth':{},'Other / unclassified':{}};for(const rec of dairySmartSeason.records){const label=rec.pathogen||rec.diagnosis||rec.status||'Pending / unclassified';dairySmartPathogens[label]=(dairySmartPathogens[label]||0)+1;const g=rec.group||'Other / unclassified';dairySmartGroups[g][label]=(dairySmartGroups[g][label]||0)+1;}
  const expectedDates=cows.map(c=>c.expectedCalving).filter(Boolean),calvingStart=expectedDates.length?new Date(Math.min(...expectedDates.map(d=>d.getTime()))):null,midCalving=median(expectedDates);
  const coverage={preg:cows.filter(c=>c.preg).length,bcs:cows.filter(c=>c.bcs!=null).length,expected:cows.filter(c=>c.expectedCalving).length,latestScc:recent.length,transition:transitionAvailable,caseCalving:caseAnalysis.timing.matched,caseTotal:caseAnalysis.cases.length,mastitisRecognised:allMastitisRecords.length,mastitisInSeason:mastitisRecords.length,mastitisOutOfSeason,mastitisUndated,dctLoaded:dctRecords.length>0,dctDuplicateCows:previousDryOff.duplicateCowIds.length,treatmentTotalRows:treatmentAudit.totalRows,treatmentIgnoredRows:treatmentAudit.ignoredRows,treatmentStartsLate:treatmentAudit.startsLate,treatmentFirstDate:treatmentAudit.firstDate,treatmentRecommendedStart:treatmentAudit.recommendedStart,nextDryOffRows:treatmentAudit.nextDctRows,mastaplexLoaded:!!state.mastaplex,mastaplexRecognised:mastaSeason.recognised,mastaplexInSeason:mastaSeason.inSeason,mastaplexOutOfSeason:mastaSeason.outOfSeason,mastaplexUndated:mastaSeason.undated,mastaplexDateHeader:mastaSeason.dateHeader,mastaplexFirstParsed:mastaSeason.firstParsed,mastaplexLastParsed:mastaSeason.lastParsed,dairySmartLoaded:!!state.dairysmart,dairySmartRecognised:dairySmartSeason.recognised,dairySmartInSeason:dairySmartSeason.inSeason,dairySmartOutOfSeason:dairySmartSeason.outOfSeason,dairySmartUndated:dairySmartSeason.undated,dairySmartDateHeader:dairySmartSeason.dateHeader,dairySmartFirstParsed:dairySmartSeason.firstParsed,dairySmartLastParsed:dairySmartSeason.lastParsed};
  return{cows,peak,firstCalvers,recent,sccBuckets,dctCounts,clinical,subclinical,sealantOnly,sa,saOrder,laBase,laOrder,sealantCows,sealantTubes,saDctTubes,laDctTubes,pregnant,pregnantSa,pregnantLa,pregnantSealant,emptyHeifers,caseAnalysis,transitionCounts,transitionAvailable,dctRecords,previousDryOff,treatmentAudit,prevProducts,prevCowDct,prevCowSeal,prevComboCurrent,prevSealantOnlyCurrent,prevComboMastitis,prevSealantOnlyMastitis,species,mastaplexGroups,mastaplexPlateCounts:mastaSeason.plateCounts,mastaplexPlatesTotal:mastaSeason.platesTotal,dairySmartPathogens,dairySmartGroups,dairySmartRecords:dairySmartSeason.records,treatmentResponse,calvingStart,midCalving,coverage,seasonWindow,herdTests,sccVerification,sccTrends,threshold:ts,laThreshold:la,useLaThreshold};
}

function metricsHtml(items){return`<div class="metric-list">${items.map(([a,b,c])=>`<div class="metric-row"><span class="metric-name">${safe(a)}</span><span class="metric-value"><strong>${safe(b)}</strong>${c?`<small>${safe(c)}</small>`:''}</span></div>`).join('')}</div>`}
function barsHtml(items,total){return items.map(([name,n])=>`<div class="bar-row"><div class="bar-label"><span class="bar-name">${safe(name)}</span><span class="bar-value"><strong>${fmt(n)}</strong>${total?`<small>${pct(n,total)}</small>`:''}</span></div><div class="bar-track"><div class="bar-fill" style="width:${total?Math.min(100,n/total*100):0}%"></div></div></div>`).join('')}
function udderDistributionHtml(quarters,total){
  const keys=['LF','RF','LR','RR'],vals=keys.map(k=>quarters[k]||0),max=Math.max(1,...vals);
  if(!vals.some(Boolean))return'<p class="na-copy">N/A — no single-quarter information detected.</p>';
  const cell=k=>{const n=quarters[k]||0,share=total?n/total*100:0,intensity=Math.max(.08,n/max*.55);return`<div class="udder-quarter" style="--quarter-share:${share.toFixed(1)}%;--quarter-intensity:${intensity.toFixed(2)}"><span class="udder-code">${k}</span><strong>${fmt(n)}</strong><small>${total?pct(n,total):'—'}</small></div>`;};
  const multi=quarters.Multi||0,missing=quarters['No quarter']||0;
  return`<div class="udder-visual"><div class="udder-axis-label front">Front</div><div class="udder-grid">${cell('LF')}${cell('RF')}${cell('LR')}${cell('RR')}</div><div class="udder-axis-label rear">Rear</div></div><div class="udder-extra"><span><b>${fmt(multi)}</b> Multi-quarter</span><span><b>${fmt(missing)}</b> Quarter not recorded</span></div><p class="context-note">Each box represents one udder quarter. Percentages use all clinical case events as the denominator; multi-quarter cases are shown separately rather than duplicated across quarters.</p>`;
}
function piePoint(cx,cy,r,angle){const a=(angle-90)*Math.PI/180;return{x:cx+r*Math.cos(a),y:cy+r*Math.sin(a)}}
function pieSlicePath(cx,cy,r,start,end){const a=piePoint(cx,cy,r,start),b=piePoint(cx,cy,r,end),large=end-start>180?1:0;return`M ${cx} ${cy} L ${a.x.toFixed(2)} ${a.y.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${b.x.toFixed(2)} ${b.y.toFixed(2)} Z`;}
function mastaplexPieHtml(items){
  if(!items?.length)return'';
  const sorted=items.slice().sort((a,b)=>b[1]-a[1]),head=sorted.slice(0,6),rest=sorted.slice(6).reduce((a,x)=>a+x[1],0),shown=rest?[...head,['Other results',rest]]:head,total=shown.reduce((a,x)=>a+x[1],0);
  if(!total)return'';
  const colors=['#5c4b3a','#5f7f8f','#c99e72','#7b9270','#a79075','#8a6f63','#b9ada1'];let angle=0,paths='';
  shown.forEach(([name,n],i)=>{const sweep=n/total*360;if(sweep>=359.999)paths+=`<circle cx="110" cy="110" r="88" fill="${colors[i%colors.length]}"><title>${safe(name)}: ${fmt(n)}</title></circle>`;else{paths+=`<path d="${pieSlicePath(110,110,88,angle,angle+sweep)}" fill="${colors[i%colors.length]}"><title>${safe(name)}: ${fmt(n)} (${pct(n,total)})</title></path>`;}angle+=sweep;});
  const legend=shown.map(([name,n],i)=>`<div class="mastaplex-pie-legend-row"><i style="background:${colors[i%colors.length]}"></i><span>${safe(name)}</span><strong>${fmt(n)}</strong><small>${pct(n,total)}</small></div>`).join('');
  return`<section class="mastaplex-pie-card"><h4>Culture-result distribution</h4><div class="mastaplex-pie-layout"><svg class="mastaplex-pie" viewBox="0 0 220 220" role="img" aria-label="Mastaplex cultured growth distribution">${paths}<circle cx="110" cy="110" r="42" fill="#fff"></circle><text x="110" y="105" text-anchor="middle" class="mastaplex-pie-total">${fmt(total)}</text><text x="110" y="124" text-anchor="middle" class="mastaplex-pie-label">results</text></svg><div class="mastaplex-pie-legend">${legend}</div></div></section>`;
}
function mastaplexPlateHtml(counts,total){
  const items=Object.entries(counts||{}).sort((a,b)=>b[1]-a[1]);if(!items.length)return'';
  return`<section class="mastaplex-plate-card"><h4>Plates / cartridges used</h4><div class="plate-total"><strong>${fmt(total)}</strong><span>Total tests in selected season</span></div><div class="plate-list">${items.map(([name,n])=>`<div><span>${safe(name)}</span><strong>${fmt(n)}</strong><small>${pct(n,total)}</small></div>`).join('')}</div><p class="context-note">Counts use the exported Product / plate-type field. No-growth and not-evaluated tests are included because a plate/cartridge was still used.</p></section>`;
}
function statusBadge(text,tone='neutral'){return`<span class="status-badge ${tone}">${safe(text)}</span>`}
function coverageBox(label,have,total,note=''){const available=total?have/total:null,tone=available==null?'neutral':available>=.95?'good':available>=.7?'warn':'bad';const value=total?`${fmt(have)} / ${fmt(total)} · ${pct(have,total)}`:safe(have);return`<div class="coverage-item ${tone}"><b>${safe(label)}</b><strong>${value}</strong>${note?`<span>${safe(note)}</span>`:''}</div>`}
function ratioPct(v,d=1){return v==null?'N/A':`${(v*100).toFixed(d)}%`}
function mastitisAxisLabel(v){const n=v*100;return `${n.toFixed(Math.abs(n-Math.round(n))<1e-8?0:1)}%`}
function renderMastitisChart(rows){
  if(!els.mastitisChart)return;
  if(!rows?.length){els.mastitisChart.innerHTML='<p class="na-copy">N/A — no monthly mastitis data.</p>';return}
  const W=1180,H=500,L=72,R=80,T=30,B=72,plotW=W-L-R,plotH=H-T-B;
  const allMonthly=rows.flatMap(x=>[x.heiferRate,x.matureRate,x.rate,x.trigger]).filter(v=>v!=null&&Number.isFinite(v));
  const seasonValues=rows.map(x=>x.seasonPct).filter(v=>v!=null&&Number.isFinite(v));
  const monthlyMax=Math.max(.04,...allMonthly),leftMax=Math.max(.05,Math.ceil(monthlyMax*1.08/.01)*.01);
  const seasonMax=Math.max(.14,...seasonValues),rightMax=Math.max(.14,Math.ceil(seasonMax*1.05/.02)*.02);
  const leftStep=leftMax<=.08?.01:leftMax<=.16?.02:.05,rightStep=rightMax<=.20?.02:.05;
  const yLeft=v=>T+plotH-(Math.max(0,v)/leftMax)*plotH;
  const yRight=v=>T+plotH-(Math.max(0,v)/rightMax)*plotH;
  const groupW=plotW/rows.length,barW=Math.min(17,groupW*.19),gap=4;
  const esc=safe;
  let svg=`<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" aria-labelledby="mastitisChartTitle mastitisChartDesc"><title id="mastitisChartTitle">Clinical mastitis monthly and seasonal trend</title><desc id="mastitisChartDesc">Grouped monthly bars show heifer, mature-age cow and whole-herd clinical mastitis rates. Whole-herd monthly bars turn red when they exceed the SMARTSAMM monthly trigger. The red line is the trigger and the orange line is cumulative season percentage.</desc>`;
  for(let v=0;v<=leftMax+1e-9;v+=leftStep){const y=yLeft(v);svg+=`<line class="chart-grid" x1="${L}" y1="${y}" x2="${W-R}" y2="${y}"/><text class="chart-axis-label left" x="${L-10}" y="${y+4}">${mastitisAxisLabel(v)}</text>`}
  for(let v=0;v<=rightMax+1e-9;v+=rightStep){const y=yRight(v);svg+=`<text class="chart-axis-label right" x="${W-R+10}" y="${y+4}">${mastitisAxisLabel(v)}</text>`}
  svg+=`<line class="chart-axis" x1="${L}" y1="${T}" x2="${L}" y2="${T+plotH}"/><line class="chart-axis" x1="${W-R}" y1="${T}" x2="${W-R}" y2="${T+plotH}"/><line class="chart-axis" x1="${L}" y1="${T+plotH}" x2="${W-R}" y2="${T+plotH}"/><text class="chart-axis-title" x="20" y="${T+plotH/2}" transform="rotate(-90 20 ${T+plotH/2})">Cases per month (%)</text><text class="chart-axis-title" x="${W-18}" y="${T+plotH/2}" transform="rotate(90 ${W-18} ${T+plotH/2})">Accumulated season %</text>`;
  const triggerPts=[],seasonPts=[];
  rows.forEach((x,i)=>{
    const cx=L+groupW*(i+.5),baseY=T+plotH,barStart=cx-(barW*1.5+gap);
    if(x.overTrigger)svg+=`<rect class="trigger-breach-zone" x="${L+groupW*i+2}" y="${T}" width="${Math.max(0,groupW-4)}" height="${plotH}" rx="4"/>`;
    const vals=[['heifer',x.heiferRate],['mature',x.matureRate],['monthly',x.rate]];
    vals.forEach(([cls,v],j)=>{if(v==null)return;const y=yLeft(v),h=Math.max(0,baseY-y),breach=cls==='monthly'&&x.overTrigger?' over-trigger':'';svg+=`<rect class="mastitis-bar ${cls}${breach}" x="${barStart+j*(barW+gap)}" y="${y}" width="${barW}" height="${h}" rx="1"/>`;if(cls==='monthly'&&x.overTrigger){const bx=barStart+j*(barW+gap)+barW/2,by=Math.max(T+10,y-11);svg+=`<circle class="breach-dot" cx="${bx}" cy="${by}" r="8"/><text class="breach-mark" x="${bx}" y="${by+3.5}" text-anchor="middle">!</text>`}});
    triggerPts.push(`${cx},${yLeft(x.trigger)}`);if(x.seasonPct!=null)seasonPts.push(`${cx},${yRight(x.seasonPct)}`);
    svg+=`<text class="chart-month ${x.overTrigger?'over-trigger':''}" x="${cx}" y="${baseY+25}" text-anchor="middle">${esc(x.name.slice(0,3))}</text><rect class="mastitis-hit" data-index="${i}" tabindex="0" x="${L+groupW*i}" y="${T}" width="${groupW}" height="${plotH+38}" fill="transparent"><title>${esc(x.name)} — Heifer ${ratioPct(x.heiferRate)}, MA cows ${ratioPct(x.matureRate)}, Monthly ${ratioPct(x.rate)}, Trigger ${ratioPct(x.trigger)}, Season ${ratioPct(x.seasonPct)}${x.overTrigger?', ABOVE TRIGGER':''}</title></rect>`;
  });
  svg+=`<polyline class="mastitis-line trigger-line" points="${triggerPts.join(' ')}"/><polyline class="mastitis-line season-line" points="${seasonPts.join(' ')}"/>`;
  seasonPts.forEach(pt=>{const [x,y]=pt.split(',');svg+=`<circle class="season-point" cx="${x}" cy="${y}" r="3.5"/>`});
  svg+='</svg>';els.mastitisChart.innerHTML=svg;
  const showMonth=i=>{const x=rows[i];if(!x||!els.mastitisChartTooltip)return;els.mastitisChartTooltip.innerHTML=`<strong>${esc(x.name)}</strong><span>Cases: ${fmt(x.cases)}</span><span>Heifer: ${ratioPct(x.heiferRate)}</span><span>MA cows: ${ratioPct(x.matureRate)}</span><span>Whole herd: ${ratioPct(x.rate)}</span><span>Trigger: ${ratioPct(x.trigger)}</span><span>Season to date: ${ratioPct(x.seasonPct)}</span>`};
  els.mastitisChart.querySelectorAll('.mastitis-hit').forEach(hit=>{const i=Number(hit.dataset.index);hit.addEventListener('mouseenter',()=>showMonth(i));hit.addEventListener('focus',()=>showMonth(i));hit.addEventListener('click',()=>showMonth(i))});
}
function renderMonthly(rows){
  els.monthlyTable.querySelector('tbody').innerHTML=rows.map(x=>{const monthly=x.overTrigger?`<span class="trigger-breach-value"><strong>${pct(x.rate,1)}</strong><small>Above trigger</small></span>`:pct(x.rate,1);return`<tr class="${x.overTrigger?'trigger-row':''}"><td>${x.name}${x.overTrigger?' <span class="table-alert-dot" title="Above SMARTSAMM trigger">!</span>':''}</td><td>${fmt(x.cases)}</td><td>${fmt(x.nsaid)}</td><td>${fmt(x.heifer)}</td><td>${fmt(x.mature)}</td><td>${monthly}</td><td>${pct(x.trigger,1)}</td><td>${pct(x.seasonPct,1)}</td></tr>`}).join('')+`<tr class="total-row"><td>Total</td><td>${fmt(rows.reduce((a,x)=>a+x.cases,0))}</td><td>${fmt(rows.reduce((a,x)=>a+x.nsaid,0))}</td><td>${fmt(rows.reduce((a,x)=>a+x.heifer,0))}</td><td>${fmt(rows.reduce((a,x)=>a+x.mature,0))}</td><td>${pct(rows.reduce((a,x)=>a+x.cases,0),state.result?.peak)}</td><td>14.0%</td><td>${pct(rows.length?rows[rows.length-1].seasonPct:null,1)}</td></tr>`;
  renderMastitisChart(rows);
}
function treatmentResponseFilterKey(v){return clean(v).toLowerCase()}
function applyTreatmentResponseFilters(){
  const card=els.treatmentResponseCard;if(!card)return;
  const pathogen=els.treatmentResponsePathogenFilter?.value||'all',outcome=els.treatmentResponseOutcomeFilter?.value||'all';
  let visible=0,total=0;
  card.querySelectorAll('.response-pathogen-row').forEach(row=>{
    const show=pathogen==='all'||row.dataset.pathogen===pathogen;
    row.classList.toggle('response-filter-hidden',!show);
  });
  card.querySelectorAll('.response-case-row').forEach(row=>{
    total++;
    const pathOk=pathogen==='all'||row.dataset.pathogen===pathogen;
    const outOk=outcome==='all'||row.dataset.outcome===outcome;
    const show=pathOk&&outOk;
    row.classList.toggle('response-filter-hidden',!show);
    if(show)visible++;
  });
  const details=card.querySelector('.response-detail');
  let empty=details?.querySelector('.response-filter-empty');
  if(details){
    if(!empty){empty=document.createElement('p');empty.className='response-filter-empty na-copy hidden';empty.textContent='No matched cultured cases meet the selected filters.';details.appendChild(empty)}
    empty.classList.toggle('hidden',visible>0);
  }
  if(els.treatmentResponseFilterStatus){
    const pathLabel=pathogen==='all'?'All pathogens':els.treatmentResponsePathogenFilter?.selectedOptions?.[0]?.textContent||pathogen;
    const outLabel=outcome==='all'?'all outcomes':els.treatmentResponseOutcomeFilter?.selectedOptions?.[0]?.textContent||outcome;
    els.treatmentResponseFilterStatus.textContent=`Showing ${visible} of ${total} matched cultured cases · ${pathLabel} · ${outLabel}`;
  }
}
function configureTreatmentResponseFilters(tr){
  if(!els.treatmentResponsePathogenFilter||!els.treatmentResponseOutcomeFilter)return;
  const paths=[...new Set((tr?.results||[]).map(x=>x.pathogen).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
  els.treatmentResponsePathogenFilter.innerHTML='<option value="all">All pathogens</option>'+paths.map(p=>`<option value="${safe(treatmentResponseFilterKey(p))}">${safe(p)}</option>`).join('');
  els.treatmentResponsePathogenFilter.value='all';
  els.treatmentResponseOutcomeFilter.value='all';
  els.treatmentResponsePathogenFilter.onchange=applyTreatmentResponseFilters;
  els.treatmentResponseOutcomeFilter.onchange=applyTreatmentResponseFilters;
}

function renderResult(r){
  state.result=r;els.report.classList.remove('hidden');els.errorBox.classList.add('hidden');const farm=clean(els.farmName.value)||'Unnamed farm',vet=clean(els.vetName.value)||'Veterinarian not entered';els.reportTitle.textContent=farm;els.reportMeta.textContent=`${vet} · Season ${els.seasonYear.value}/${String(+els.seasonYear.value+1).slice(-2)} · Generated ${new Date().toLocaleDateString('en-NZ')}`;
  const herdMap=state.herd?.map||{},herdDates=herdMap.sccDates||[],herdTests=r.herdTests??+els.herdTests.value;
  const currentDates=herdDates.slice(0,herdTests);
  const previousSource=herdMap.previousHerdTest||herdDates[herdTests]||herdMap.previousHerdTestHeader||herdMap.scc?.[herdTests]||'';
  const firstCurrentSource=herdTests>0?((currentDates.length?currentDates[currentDates.length-1]:herdMap.scc?.[herdTests-1])||''):'';
  const comparisonSource=herdTests<1?'N/A — no current-season herd tests':previousSource&&firstCurrentSource?`${previousSource} → ${firstCurrentSource}`:(previousSource||'N/A — previous/pre-dry H/T not detected');
  const currentTestDisplay=herdTests<1?'None — 0 current-season herd tests':currentDates.length?currentDates.join(', '):(herdMap.scc?.slice(0,herdTests).join(', ')||String(herdTests));
  const enteredStart=parseDate(els.calvingStart.value),expectedDry=parseDate(els.expectedDryOff.value);
  const facts=[['Veterinarian',vet],['Analysis season',r.seasonWindow.label],['Dairy company',clean(els.dairyCompany.value)||'N/A'],['Supply number',clean(els.supplyNumber.value)||'N/A'],['LIC / MyHerd',clean(els.ptptCode.value).toUpperCase()||'N/A'],['Heifers teat sealed?',clean(els.heifersSealed.value)||'N/A'],['Previous-season BMSCC',clean(els.bmsccPrevious.value)||'N/A'],['Current-season BMSCC',clean(els.bmsccCurrent.value)||'N/A'],['Current herd tests',currentTestDisplay],['Dry-period SCC comparison source',comparisonSource],['Peak cows',fmt(r.peak)],['First calvers',fmt(r.firstCalvers)],['SCC DCT threshold mode',r.useLaThreshold?`Two cut-offs: SA ≥ ${r.threshold}; LA ≥ ${r.laThreshold}`:`Single cut-off: antibiotic DCT ≥ ${r.threshold} (SA product)`],['Plan start of calving',isoDate(enteredStart||r.calvingStart)||'N/A'],['Expected mid-calving',isoDate(r.midCalving)||'N/A'],['Expected dry-off',isoDate(expectedDry)||'N/A']];els.consultFacts.innerHTML=facts.map(([a,b])=>`<div class="fact"><b>${safe(a)}</b><span>${safe(b)}</span></div>`).join('');

  els.dataQuality.innerHTML=[
    coverageBox('Pregnancy status',r.coverage.preg,r.cows.length,'Used for DCT/carryover classification'),
    coverageBox('BCS',r.coverage.bcs,r.cows.length,'Used for BCS-adjusted dry-off timing'),
    coverageBox('Expected calving date',r.coverage.expected,r.cows.length,'Required for individual dry-off timing'),
    r.herdTests<1?coverageBox('Latest SCC','N/A',null,'No current-season herd tests completed'):coverageBox('Latest SCC',r.coverage.latestScc,r.cows.length,'Cows present at the latest selected H/T'),
    coverageBox('Dry-period SCC comparison',r.coverage.transition,r.cows.length,'Requires pre-dry + first post-calving SCC'),
    coverageBox('Case-to-calving match',r.coverage.caseCalving,r.coverage.caseTotal,'Unmatched cases remain in season totals'),
    coverageBox('Mastitis rows in selected season',r.coverage.mastitisInSeason,r.coverage.mastitisRecognised,`${fmt(r.coverage.mastitisOutOfSeason)} outside ${r.seasonWindow.label}; ${fmt(r.coverage.mastitisUndated)} undated excluded`),
    coverageBox('Treatment Register auto-classification',`${fmt(r.coverage.treatmentTotalRows-r.coverage.treatmentIgnoredRows)} relevant rows`,null,`${fmt(r.coverage.treatmentIgnoredRows)} unrelated / out-of-scope rows ignored · ${fmt(r.coverage.nextDryOffRows)} later dry-off rows detected`),
    coverageBox('Previous DCT / ITS',r.coverage.dctLoaded?`${fmt(new Set(r.dctRecords.map(x=>x.id)).size)} cows`:'None detected',null,`Auto-extracted from the full Treatment Register${r.coverage.dctDuplicateCows?` · ${fmt(r.coverage.dctDuplicateCows)} cow${r.coverage.dctDuplicateCows===1?'':'s'} had multiple dry-off dates; latest qualifying episode used`:''}`),
    r.coverage.mastaplexLoaded?coverageBox('Mastaplex results in selected season',r.coverage.mastaplexInSeason,r.coverage.mastaplexRecognised,`${fmt(r.coverage.mastaplexOutOfSeason)} outside ${r.seasonWindow.label}; ${fmt(r.coverage.mastaplexUndated)} undated excluded · date column: ${r.coverage.mastaplexDateHeader||'not detected'}${r.coverage.mastaplexFirstParsed?` · parsed range ${isoDate(r.coverage.mastaplexFirstParsed)}–${isoDate(r.coverage.mastaplexLastParsed)}`:''}`):coverageBox('Mastaplex','Not supplied',null,'Optional'),
    r.coverage.dairySmartLoaded?coverageBox('DairySmart results in selected season',r.coverage.dairySmartInSeason,r.coverage.dairySmartRecognised,`${fmt(r.coverage.dairySmartOutOfSeason)} outside ${r.seasonWindow.label}; ${fmt(r.coverage.dairySmartUndated)} undated excluded · date column: ${r.coverage.dairySmartDateHeader||'not detected'}${r.coverage.dairySmartFirstParsed?` · parsed range ${isoDate(r.coverage.dairySmartFirstParsed)}–${isoDate(r.coverage.dairySmartLastParsed)}`:''}`):coverageBox('DairySmart','Not supplied',null,'Optional')
  ].join('');

  const seasonCases=r.caseAnalysis.cases.length,over500=r.sccBuckets.over500,monthsOverRows=r.caseAnalysis.monthly.filter(x=>x.overTrigger),monthsOver=monthsOverRows.length,monthsOverNames=monthsOverRows.map(x=>x.name),early30=r.caseAnalysis.timing.d0_7+r.caseAnalysis.timing.d8_30;
  els.kpis.innerHTML=[['Clinical case events',fmt(seasonCases)],['Season case %',pct(seasonCases,r.peak)],['Latest SCC >500',pct(over500,r.recent.length)],['Repeat cows',fmt(r.caseAnalysis.repeatCows)],['Retained post-DCT',fmt(r.transitionCounts['Retained Infection'])]].map(([label,value])=>`<div class="kpi"><div class="value">${safe(value)}</div><div class="label">${safe(label)}</div></div>`).join('');

  const summary=[];
  summary.push(`There were ${fmt(seasonCases)} clinical mastitis case events across ${fmt(r.caseAnalysis.uniqueCows)} cows (${pct(seasonCases,r.peak)} of peak cow numbers by case count).`);
  if(r.coverage.mastitisOutOfSeason||r.coverage.mastitisUndated)summary.push(`Treatment analysis was restricted to ${r.seasonWindow.label}. ${fmt(r.coverage.mastitisOutOfSeason)} recognised mastitis treatment row${r.coverage.mastitisOutOfSeason===1?' was':'s were'} outside the selected season and ${fmt(r.coverage.mastitisUndated)} row${r.coverage.mastitisUndated===1?' was':'s were'} undated; these were excluded from case calculations and cow DCT treatment-history overrides.`);
  if(r.coverage.treatmentStartsLate)summary.push(`The full Treatment Register starts ${isoDate(r.coverage.treatmentFirstDate)}, after the recommended ${isoDate(r.coverage.treatmentRecommendedStart)} lookback start. Previous DCT/ITS coverage may therefore be incomplete.`);
  if(r.coverage.dctDuplicateCows)summary.push(`${fmt(r.coverage.dctDuplicateCows)} cow${r.coverage.dctDuplicateCows===1?' had':'s had'} more than one qualifying previous dry-off date. The latest qualifying dry-off episode was used to avoid double-counting.`);
  if(monthsOver){const monthList=monthsOverNames.length===1?monthsOverNames[0]:monthsOverNames.length===2?`${monthsOverNames[0]} and ${monthsOverNames[1]}`:`${monthsOverNames.slice(0,-1).join(', ')} and ${monthsOverNames[monthsOverNames.length-1]}`;summary.push(`${fmt(monthsOver)} month${monthsOver===1?'':'s'} exceeded the monthly SMARTSAMM trigger: ${monthList}.`);}else summary.push('No months exceeded the monthly SMARTSAMM trigger.');
  if(r.caseAnalysis.timing.matched)summary.push(`${fmt(early30)} of ${fmt(r.caseAnalysis.timing.matched)} cases with a usable calving-date match occurred within 30 days after calving; ${fmt(r.caseAnalysis.timing.unavailable)} case${r.caseAnalysis.timing.unavailable===1?' was':'s were'} unavailable for timing analysis.`);else summary.push('Case timing from calving is unavailable because no treatment cases could be matched to a usable season calving date.');
  if(r.transitionAvailable)summary.push(`Dry-period SCC outcome was calculable for ${fmt(r.transitionAvailable)} cows: ${fmt(r.transitionCounts['Cured'])} cured, ${fmt(r.transitionCounts['Retained Infection'])} retained infections, ${fmt(r.transitionCounts['New Infection'])} new infections and ${fmt(r.transitionCounts['Low SCC'])} remained low.`);else summary.push('Dry-period SCC cure/new/retained status could not be calculated from the supplied herd-test history.');
  if(r.sccTrends?.currentIntervals?.length){
    const latestTrend=r.sccTrends.currentIntervals[r.sccTrends.currentIntervals.length-1];
    let trendSentence=`Latest herd-test interval (${latestTrend.from.label} to ${latestTrend.to.label}): new infection ${sccTrendRateText(latestTrend.newInfection,latestTrend.priorLow)} among cows previously below the SCC threshold, and cure ${sccTrendRateText(latestTrend.cured,latestTrend.priorHigh)} among cows previously at/above threshold.`;
    const latestCompare=(r.sccTrends.seasonComparisons||[]).find(x=>x.current===latestTrend);
    if(latestCompare)trendSentence+=` At the comparable stage last season, new infection was ${sccTrendRateText(latestCompare.previous.newInfection,latestCompare.previous.priorLow)} and cure was ${sccTrendRateText(latestCompare.previous.cured,latestCompare.previous.priorHigh)}.`;
    summary.push(trendSentence);
  }
  if(r.coverage.preg < r.cows.length*0.95)summary.push(`Pregnancy status is available for ${fmt(r.coverage.preg)} of ${fmt(r.cows.length)} cows. The DCT order should be treated as provisional because empty cows cannot be reliably excluded where pregnancy status is missing.`);
  if(r.herdTests<1)summary.push(`No current-season herd tests were completed. SCC-based DCT allocation is unavailable for ${fmt(r.dctCounts['No current H/T — review']||0)} cow${(r.dctCounts['No current H/T — review']||0)===1?'':'s'}; only mastitis-history overrides and other non-SCC report sections are calculated.`);
  summary.push(r.useLaThreshold?`Current DCT tube estimate: ${fmt(r.saDctTubes)} SA DCT tubes, ${fmt(r.laDctTubes)} LA DCT tubes (including clinical/subclinical cows), and ${fmt(r.sealantTubes)} teat sealant tubes across all cows receiving sealant.`:`Current DCT tube estimate: ${fmt(r.saDctTubes)} SA DCT tubes using the single-cutoff protocol, no LA DCT tubes, and ${fmt(r.sealantTubes)} teat sealant tubes across all cows receiving sealant.`);
  els.executiveSummary.innerHTML=summary.map(x=>`<div class="summary-point"><span>•</span><p>${safe(x)}</p></div>`).join('');

  renderMonthly(r.caseAnalysis.monthly);
  const t=r.caseAnalysis.timing;els.caseTiming.innerHTML=metricsHtml([['0–7 days',fmt(t.d0_7),`${pct(t.d0_7,t.matched)} of matched cases`],['8–30 days',fmt(t.d8_30),`${pct(t.d8_30,t.matched)} of matched cases`],['Over 30 days',fmt(t.over30),`${pct(t.over30,t.matched)} of matched cases`],['Pre-calving',fmt(t.pre),`${pct(t.pre,t.matched)} of matched cases`],['Timing unavailable',fmt(t.unavailable),'Missing/unusable calving-date match'],['Usable timing coverage',`${fmt(t.matched)} / ${fmt(r.caseAnalysis.cases.length)}`,pct(t.matched,r.caseAnalysis.cases.length)]]);
  els.caseSummary.innerHTML=metricsHtml([['Cows with mastitis case events',fmt(r.caseAnalysis.uniqueCows)],['Repeat cows',fmt(r.caseAnalysis.repeatCows),`${pct(r.caseAnalysis.repeatCows,r.peak)} of peak cows`],['Repeat cow + same quarter',fmt(r.caseAnalysis.repeatQuarterCows)],['Ab + NSAID combination cases',fmt(r.caseAnalysis.combo),`${pct(r.caseAnalysis.combo,r.caseAnalysis.cases.length)} of clinical case events`],['Extended antibiotic cases (>3 doses)',fmt(r.caseAnalysis.extended)],['Treatment change within same case',fmt(r.caseAnalysis.txChanges)],['Historic-animal mastitis cases (H)',fmt(r.caseAnalysis.historicUnmatchedCases),`${fmt(r.caseAnalysis.historicUnmatchedCows)} cow${r.caseAnalysis.historicUnmatchedCows===1?'':'s'} · included in season totals`],['Other unmatched mastitis cases',fmt(r.caseAnalysis.otherUnmatchedCases),r.caseAnalysis.otherUnmatchedCases?`${fmt(r.caseAnalysis.otherUnmatchedCows)} cow${r.caseAnalysis.otherUnmatchedCows===1?'':'s'} · check cow IDs / herd-file coverage`:'No unexplained unmatched cases']]);
  const products=Object.entries(r.caseAnalysis.productCounts).sort((a,b)=>b[1]-a[1]);els.drugSummary.innerHTML=products.length?amrBarsHtml(products,r.caseAnalysis.antibioticRows.length)+`<div class="amr-legend"><span>${amrBadgeHtml({category:'green'})} first-line</span><span>${amrBadgeHtml({category:'yellow'})} restricted</span><span>${amrBadgeHtml({category:'red'})} critically important</span></div><p class="amr-note">NZVA traffic-light category by recognised active ingredient. This trial build first checks the existing curated product mappings, then matches unknown trade names against the bundled MPI ACVM register and classifies only recognised ingredients. Combination products use the highest recognised ingredient category. Unknown or ambiguous products remain Unclassified. ${safe(AMR_CATALOGUE_VERSION)}.</p>`+metricsHtml([['Antibiotic treatment rows',fmt(r.caseAnalysis.antibioticRows.length)],['NSAID treatment rows',fmt(r.caseAnalysis.nsaidRows.length)],['NSAID-paired case events',fmt(r.caseAnalysis.combo)]]):'<p class="na-copy">N/A — no antibiotic treatment products detected.</p>';
  const q=Object.entries(r.caseAnalysis.quarters).filter(([,n])=>n>0);els.quarterSummary.innerHTML=q.length?udderDistributionHtml(r.caseAnalysis.quarters,r.caseAnalysis.cases.length):'<p class="na-copy">N/A — no quarter information detected.</p>';
  if(r.sccVerification?.length){
    const verificationRows=r.sccVerification.map(x=>r.useLaThreshold?`<tr><td><strong>${safe(x.label)}</strong></td><td>${fmt(x.tested)}</td><td>${fmt(x.missing)}</td><td>${fmt(x.belowThreshold)}</td><td>${fmt(x.shortActingBand)}</td><td>${fmt(x.longActingBand)}</td><td>${fmt(x.over500)}</td><td>${fmt(x.over1000)}</td></tr>`:`<tr><td><strong>${safe(x.label)}</strong></td><td>${fmt(x.tested)}</td><td>${fmt(x.missing)}</td><td>${fmt(x.belowThreshold)}</td><td>${fmt(x.shortActingBand)}</td><td>${fmt(x.over500)}</td><td>${fmt(x.over1000)}</td></tr>`).join('');
    const herdMap=state.herd?.map||{};
    const currentHeaders=(herdMap.scc||[]).slice(0,r.herdTests);
    const cowHeader=currentHeaders.map((h,i)=>`<th>${safe((herdMap.sccDates&&herdMap.sccDates[i])||h||`H/T ${i+1}`)}</th>`).join('');
    const cowRows=r.cows.map(c=>`<tr><td><strong>${safe(c.id)}</strong></td>${Array.from({length:r.herdTests},(_,i)=>{const v=c.scc[i];return`<td class="${v==null||v===0?'scc-missing-cell':''}">${v==null||v===0?'—':fmt(v)}</td>`}).join('')}</tr>`).join('');
    els.sccVerification.innerHTML=`<div class="scc-verification-summary"><div class="table-wrap no-max"><table class="compact-table scc-verification-table"><thead>${r.useLaThreshold?`<tr><th>Herd test</th><th>Cows with SCC</th><th>Missing / 0</th><th>&lt; ${fmt(r.threshold)}</th><th>≥ ${fmt(r.threshold)} and &lt; ${fmt(r.laThreshold)}</th><th>≥ ${fmt(r.laThreshold)}</th><th>&gt;500</th><th>&gt;1,000</th></tr>`:`<tr><th>Herd test</th><th>Cows with SCC</th><th>Missing / 0</th><th>&lt; ${fmt(r.threshold)}</th><th>≥ ${fmt(r.threshold)} — antibiotic DCT</th><th>&gt;500</th><th>&gt;1,000</th></tr>`}</thead><tbody>${verificationRows}</tbody></table></div><p class="context-note"><strong>Verification bands:</strong> ${r.useLaThreshold?`&lt;${fmt(r.threshold)} = sealant-only SCC band; ${fmt(r.threshold)} to &lt;${fmt(r.laThreshold)} = short-acting DCT SCC band; ≥${fmt(r.laThreshold)} = long-acting DCT SCC band. The three DCT bands are mutually exclusive and should add to “Cows with SCC”.`:`&lt;${fmt(r.threshold)} = sealant-only SCC band; ≥${fmt(r.threshold)} = antibiotic DCT using the selected SA product. The two bands are mutually exclusive and should add to “Cows with SCC”.`} &gt;500 and &gt;1,000 are additional high-SCC flags. Blank and 0 SCC values are shown as unavailable.</p></div><details class="scc-source-details no-print"><summary>View individual cow SCC values imported from MINDA</summary><p class="context-note">This is the source-data verification view. Values are shown exactly as interpreted by the site for the selected current season; “—” means blank, zero or unavailable.</p><div class="table-wrap scc-source-table-wrap"><table class="compact-table scc-source-table"><thead><tr><th>Cow</th>${cowHeader}</tr></thead><tbody>${cowRows}</tbody></table></div></details>`;
  }else els.sccVerification.innerHTML='<p class="na-copy">N/A — no current-season SCC herd tests were available for verification.</p>';
  renderSccTrends(r.sccTrends,r.threshold);
  els.sccSummary.innerHTML=r.recent.length?barsHtml([['0–150',r.sccBuckets.b0_149],['150–500',r.sccBuckets.b150_500],['Over 500',r.sccBuckets.over500],['Over 1,000',r.sccBuckets.over1000]],r.recent.length)+metricsHtml([['Cows with latest SCC',fmt(r.recent.length)]])+`<p class="context-note">For threshold handling, an SCC of exactly 150 is counted in the 150–500 group. Over 1,000 is a subset of Over 500. SCC values of 0 are treated as unavailable rather than a true SCC result.</p>`:'<p class="na-copy">N/A — no usable latest herd-test SCC values.</p>';
  const transitionItems=[['Cured',r.transitionCounts['Cured']],['Retained infection',r.transitionCounts['Retained Infection']],['New infection',r.transitionCounts['New Infection']],['Remained low',r.transitionCounts['Low SCC']]];els.sccTransitions.innerHTML=r.transitionAvailable?barsHtml(transitionItems,r.transitionAvailable)+metricsHtml([['Usable comparisons',`${fmt(r.transitionAvailable)} / ${fmt(r.cows.length)}`],['Missed first post-calving H/T',fmt(r.transitionCounts['Missed H/T'])],['Pre-dry comparison unavailable',fmt(r.transitionCounts['Not available'])],['Threshold used',`${fmt(r.threshold)} ×1000`]]):'<p class="na-copy">N/A — pre-dry and first post-calving SCC values were not both available.</p>';
  const pp=Object.entries(r.prevProducts).sort((a,b)=>b[1]-a[1]);
  if(pp.length){
    const comboDen=r.prevComboCurrent.size,sealDen=r.prevSealantOnlyCurrent.size;
    const comboOutcome=comboDen?`${fmt(r.prevComboMastitis)} / ${fmt(comboDen)}`:'N/A';
    const sealOutcome=sealDen?`${fmt(r.prevSealantOnlyMastitis)} / ${fmt(sealDen)}`:'N/A';
    const comboOutcomeNote=comboDen?`${pct(r.prevComboMastitis,comboDen)} · ≥1 current-season case`:'No matched previous combo cows';
    const sealOutcomeNote=sealDen?`${pct(r.prevSealantOnlyMastitis,sealDen)} · ≥1 current-season case`:'No matched previous sealant-only cows';
    const selectiveNote=sealDen
      ? 'Rates use cows matched to the current herd file. Mastitis means at least one current-season mastitis case event; this is an outcome comparison, not proof that the previous dry-off treatment caused or prevented a case.'
      : 'No previous sealant-only cows were detected among cows matched to the current herd. A selective-treatment comparison is therefore not available for this season.';
    const duplicateNote=r.previousDryOff.duplicateCowIds.length?`<p class="context-note warning-note"><strong>${fmt(r.previousDryOff.duplicateCowIds.length)} cow${r.previousDryOff.duplicateCowIds.length===1?'':'s'} had multiple qualifying dry-off dates.</strong> The latest qualifying episode on or before current-season calving was used, avoiding duplicate counting.</p>`:'';
    els.previousDctSummary.innerHTML=`<div class="previous-dct-layout"><div><h4>Previous dry-off products</h4>${amrBarsHtml(pp,Math.max(1,r.dctRecords.length))}<p class="amr-note">Antibiotic products use the NZVA AMR traffic-light category; combination products use the highest recognised ingredient category, and teat sealants are marked Non-antibiotic. Unknown products remain Unclassified.</p>${metricsHtml([['Cows with DCT',fmt(r.prevCowDct.size)],['Cows with sealant',fmt(r.prevCowSeal.size)]])}${duplicateNote}</div><div class="order-box selective-dct-box"><h4>Current-season mastitis by previous treatment</h4>${metricsHtml([['Previous DCT + sealant combo cows',fmt(comboDen),'Matched to current herd'],['DCT combo → mastitis this season',comboOutcome,comboOutcomeNote],['Previous sealant-only cows',fmt(sealDen),'Matched to current herd'],['Sealant only → mastitis this season',sealOutcome,sealOutcomeNote]])}<p class="context-note">${safe(selectiveNote)}</p></div></div>`;
  }else{
    const late=r.coverage.treatmentStartsLate?` The source register starts ${safe(isoDate(r.coverage.treatmentFirstDate))}, after the recommended ${safe(isoDate(r.coverage.treatmentRecommendedStart))} lookback start, so previous DCT coverage may be incomplete.`:'';
    els.previousDctSummary.innerHTML=`<p class="na-copy">No recognised previous DCT / ITS episode was detected automatically in the full Treatment Register.</p><p class="context-note">The app starts the dry-off lookback on 1 March. Where a current-season calving date is available, it uses the latest qualifying dry-off episode on or before calving; cows without a usable calving date use the conservative March–July fallback window.${late}</p>`;
  }
  // Optional mastitis-testing sections only appear when their source file was supplied.
  // Data coverage still records whether each source was supplied, but empty report cards are hidden.
  if(els.mastaplexReportCard)els.mastaplexReportCard.classList.toggle('hidden',!r.coverage.mastaplexLoaded);
  if(els.dairySmartReportCard)els.dairySmartReportCard.classList.toggle('hidden',!r.coverage.dairySmartLoaded);
  if(els.treatmentResponseCard)els.treatmentResponseCard.classList.toggle('hidden',!r.coverage.dairySmartLoaded);
  const sp=Object.entries(r.species).sort((a,b)=>b[1]-a[1]);
  if(state.mastaplex){
    if(sp.length){
      const gp=Object.entries(r.mastaplexGroups['Gram positive']||{}).sort((a,b)=>b[1]-a[1]);
      const gn=Object.entries(r.mastaplexGroups['Gram negative']||{}).sort((a,b)=>b[1]-a[1]);
      const ng=Object.entries(r.mastaplexGroups['No bacterial growth']||{}).sort((a,b)=>b[1]-a[1]);
      const mix=Object.entries(r.mastaplexGroups['Mixed / contaminated']||{}).sort((a,b)=>b[1]-a[1]);
      const other=Object.entries(r.mastaplexGroups['Other / unclassified']||{}).sort((a,b)=>b[1]-a[1]);
      const gpN=gp.reduce((a,x)=>a+x[1],0),gnN=gn.reduce((a,x)=>a+x[1],0),bacterialN=gpN+gnN,total=sp.reduce((a,x)=>a+x[1],0);
      const groupMetrics=metricsHtml([['Gram-positive growths',fmt(gpN),bacterialN?pct(gpN,bacterialN)+' of classified bacterial growths':'No classified bacterial growths'],['Gram-negative growths',fmt(gnN),bacterialN?pct(gnN,bacterialN)+' of classified bacterial growths':'No classified bacterial growths']]);
      const groupBlock=(title,items,cls)=>`<section class="mastaplex-group ${cls}"><h4>${safe(title)}</h4>${items.length?barsHtml(items,Math.max(1,total)):'<p class="na-copy">None detected.</p>'}</section>`;
      const otherItems=[...ng,...mix,...other].sort((a,b)=>b[1]-a[1]);
      const visualRow=`<div class="mastaplex-visual-grid">${mastaplexPieHtml(sp)}${mastaplexPlateHtml(r.mastaplexPlateCounts,r.mastaplexPlatesTotal)}</div>`;
      els.mastaplexSummary.innerHTML=`<div class="mastaplex-overview">${groupMetrics}</div>${visualRow}<div class="mastaplex-group-grid">${groupBlock('Gram-positive organisms',gp,'gram-positive')}${groupBlock('Gram-negative organisms',gn,'gram-negative')}</div>${otherItems.length?`<div class="mastaplex-other">${groupBlock('Other Mastaplex results',otherItems,'other-results')}</div>`:''}<p class="context-note">Only Mastaplex results dated within ${safe(r.seasonWindow.label)} are included. Gram percentages compare classified bacterial growths only. No-growth, mixed/contaminated and unclassified results are shown separately. Plate/cartridge totals use the exported Product field and include all dated tests in the selected season. ${fmt(r.coverage.mastaplexOutOfSeason)} result${r.coverage.mastaplexOutOfSeason===1?' was':'s were'} outside the selected season and ${fmt(r.coverage.mastaplexUndated)} result${r.coverage.mastaplexUndated===1?' was':'s were'} undated; these were excluded.</p>`;
    }else els.mastaplexSummary.innerHTML=`<p class="na-copy">Mastaplex file loaded, but no cultured-growth results fell within ${safe(r.seasonWindow.label)}.</p><p class="context-note">Date column used: <strong>${safe(r.coverage.mastaplexDateHeader||'not detected')}</strong>. ${r.coverage.mastaplexFirstParsed?`Parsed date range: ${safe(isoDate(r.coverage.mastaplexFirstParsed))}–${safe(isoDate(r.coverage.mastaplexLastParsed))}. `:''}${fmt(r.coverage.mastaplexOutOfSeason)} result${r.coverage.mastaplexOutOfSeason===1?' was':'s were'} outside the selected season and ${fmt(r.coverage.mastaplexUndated)} result${r.coverage.mastaplexUndated===1?' was':'s were'} undated; these were excluded.</p>`;
  }else els.mastaplexSummary.innerHTML='<p class="na-copy">N/A — Mastaplex data not supplied.</p>';

  if(state.dairysmart){
    if(r.coverage.dairySmartInSeason){
      const gp=Object.entries(r.dairySmartGroups['Gram positive']||{}).sort((a,b)=>b[1]-a[1]);
      const gn=Object.entries(r.dairySmartGroups['Gram negative']||{}).sort((a,b)=>b[1]-a[1]);
      const contagious=Object.entries(r.dairySmartGroups['Contagious']||{}).sort((a,b)=>b[1]-a[1]);
      const noGrowth=Object.entries(r.dairySmartGroups['No bacterial growth']||{}).sort((a,b)=>b[1]-a[1]);
      const other=Object.entries(r.dairySmartGroups['Other / unclassified']||{}).sort((a,b)=>b[1]-a[1]);
      const total=r.coverage.dairySmartInSeason,contN=contagious.reduce((a,x)=>a+x[1],0),gpN=gp.reduce((a,x)=>a+x[1],0),gnN=gn.reduce((a,x)=>a+x[1],0),ngN=noGrowth.reduce((a,x)=>a+x[1],0);
      const dsMetrics=metricsHtml([['Samples in selected season',fmt(total)],['Contagious results',fmt(contN)],['Other Gram-positive results',fmt(gpN)],['Gram-negative results',fmt(gnN)],['No pathogen / no growth',fmt(ngN)]]);
      const block=(title,items,cls)=>`<section class="mastaplex-group ${cls}"><h4>${safe(title)}</h4>${items.length?barsHtml(items,Math.max(1,total)):'<p class="na-copy">None detected.</p>'}</section>`;
      const detailRows=r.dairySmartRecords.slice().sort((a,b)=>b.date-a.date).map(x=>`<tr><td>${safe(isoDate(x.date))}</td><td>${safe(x.id||'—')}</td><td>${safe(x.quarter||'—')}</td><td>${safe(x.pathogen||'—')}</td><td>${safe(x.status||'—')}</td><td>${safe(x.diagnosis||'—')}</td></tr>`).join('');
      els.dairySmartSummary.innerHTML=`<div class="mastaplex-overview">${dsMetrics}</div><div class="mastaplex-group-grid">${block('Contagious results',contagious,'gram-positive')}${block('Gram-negative results',gn,'gram-negative')}${block('Other Gram-positive results',gp,'gram-positive')}${block('No growth / other', [...noGrowth,...other].sort((a,b)=>b[1]-a[1]),'other-results')}</div><div class="table-wrap dairy-smart-table-wrap"><table class="compact-table"><thead><tr><th>Date</th><th>Cow</th><th>Quarter</th><th>Pathogen</th><th>Status</th><th>Diagnosis</th></tr></thead><tbody>${detailRows}</tbody></table></div><p class="context-note">Only DairySmart results dated within ${safe(r.seasonWindow.label)} are included. DairySmart PathogenStatus is used where available; Staph. aureus is also treated as contagious. Teat names are normalised to LF/RF/LR/RR. ${fmt(r.coverage.dairySmartOutOfSeason)} result${r.coverage.dairySmartOutOfSeason===1?' was':'s were'} outside the selected season and ${fmt(r.coverage.dairySmartUndated)} result${r.coverage.dairySmartUndated===1?' was':'s were'} undated; these were excluded.</p>`;
    }else els.dairySmartSummary.innerHTML=`<p class="na-copy">DairySmart file loaded, but no sample results fell within ${safe(r.seasonWindow.label)}.</p><p class="context-note">Date column used: <strong>${safe(r.coverage.dairySmartDateHeader||'not detected')}</strong>. ${fmt(r.coverage.dairySmartOutOfSeason)} result${r.coverage.dairySmartOutOfSeason===1?' was':'s were'} outside the selected season and ${fmt(r.coverage.dairySmartUndated)} result${r.coverage.dairySmartUndated===1?' was':'s were'} undated; these were excluded.</p>`;
  }else els.dairySmartSummary.innerHTML='<p class="na-copy">N/A — DairySmart data not supplied.</p>';

  if(els.treatmentResponseSummary){
    const tr=r.treatmentResponse;
    if(!r.coverage.dairySmartLoaded){els.treatmentResponseSummary.innerHTML='<p class="na-copy">N/A — DairySmart data not supplied.</p>'}
    else if(!tr.positiveSamples){els.treatmentResponseSummary.innerHTML='<p class="na-copy">No positive DairySmart pathogen results were available to assess.</p>'}
    else{
      const cards=`<div class="response-kpi-grid"><div class="response-kpi success"><span class="response-symbol">✓</span><div><strong>${fmt(tr.success)}</strong><span>Apparent success</span></div></div><div class="response-kpi failure"><span class="response-symbol">✕</span><div><strong>${fmt(tr.failure)}</strong><span>Apparent non-response / escalation</span></div></div><div class="response-kpi unknown"><span class="response-symbol">?</span><div><strong>${fmt(tr.unknown)}</strong><span>Unable to assess</span></div></div><div class="response-kpi rate"><span class="response-symbol">%</span><div><strong>${tr.successRate==null?'N/A':Math.round(tr.successRate*100)+'%'}</strong><span>Apparent success among assessable cases</span></div></div></div>`;
      const pathogenRows=tr.byPathogen.map(x=>`<tr class="response-pathogen-row" data-pathogen="${safe(treatmentResponseFilterKey(x.pathogen))}"><td class="response-pathogen-name">${safe(x.pathogen)}</td><td>${fmt(x.total)}</td><td class="response-success-cell response-tint-success"><span class="response-mini-badge success">✓</span>${fmt(x.success)}</td><td class="response-failure-cell response-tint-failure"><span class="response-mini-badge failure">✕</span>${fmt(x.failure)}</td><td class="response-unknown-cell response-tint-unknown"><span class="response-mini-badge unknown">?</span>${fmt(x.unknown)}</td><td>${safe([...x.treatments].join(', ')||'—')}</td></tr>`).join('');
      const detailRows=tr.results.slice().sort((a,b)=>b.sampleDate-a.sampleDate).map(x=>{const outcomeClass=x.outcome==='success'?'success':x.outcome==='failure'?'failure':'unknown',symbol=x.outcome==='success'?'✓':x.outcome==='failure'?'✕':'?';return `<tr class="response-case-row ${outcomeClass}" data-pathogen="${safe(treatmentResponseFilterKey(x.pathogen))}" data-outcome="${outcomeClass}"><td class="response-outcome-cell"><span class="response-outcome-badge ${outcomeClass}">${symbol}</span></td><td>${safe(isoDate(x.sampleDate))}</td><td>${safe(x.cow)}</td><td>${safe(x.quarter)}</td><td>${safe(x.pathogen)}</td><td>${safe(x.treatment)}</td><td>${safe(x.returnToVat?isoDate(x.returnToVat):'—')}</td><td>${safe(x.reason)}</td><td>${safe(x.matchQuality)}</td></tr>`}).join('');
      els.treatmentResponseSummary.innerHTML=`${cards}<div class="table-wrap no-max response-pathogen-table"><table class="compact-table"><thead><tr><th>Pathogen</th><th>Positive samples</th><th>✓ Success</th><th>✕ Non-response</th><th>? Unable</th><th>Treatments matched</th></tr></thead><tbody>${pathogenRows}</tbody></table></div><details class="response-detail no-print"><summary>View matched cultured cases and treatment response</summary><div class="table-wrap no-max"><table class="compact-table"><thead><tr><th>Outcome</th><th>Sample date</th><th>Cow</th><th>Quarter</th><th>Pathogen</th><th>Treatment</th><th>Return to Vat</th><th>Reason</th><th>Match</th></tr></thead><tbody>${detailRows}</tbody></table></div></details><p class="context-note"><strong>Experimental operational measure:</strong> ✓ means Return to Vat was recorded with no treatment extension (&gt;3 doses), antibiotic change, or same-quarter retreatment within 30 days. ✕ flags extension, treatment change, same-quarter retreatment, or the same pathogen being re-isolated after Return to Vat. ? means the case could not be assessed confidently. Treatment matching uses cow + quarter where available, with treatment start from 2 days before to 7 days after the DairySmart sample. This is a treatment-response proxy, not proof of bacteriological cure.</p>`;
      configureTreatmentResponseFilters(tr);applyTreatmentResponseFilters();
    }
  }

  renderDctSections(r);
  renderCowTable(r.cows);els.report.scrollIntoView({behavior:'smooth',block:'start'});
}
function renderDctSections(r){
  const order=[['Teat Sealant only',r.sealantOnly],['SA DCT/Sealant Combo',r.sa],['LA DCT/Sealant Combo',r.laBase],['Mastitis - Clinical',r.clinical],['Mastitis - Subclinical',r.subclinical],['Empty',r.dctCounts.Empty||0],['Absent from H/T',r.dctCounts['Absent from H/T (Culled/Carryover)']||0],['No current H/T — review',r.dctCounts['No current H/T — review']||0]];
  const saProduct=selectedDctProduct('SA'),laProduct=selectedDctProduct('LA');
  const saCheck=productCheckSummary(r.cows,'SA',saProduct,r.useLaThreshold),laCheck=productCheckSummary(r.cows,'LA',laProduct,r.useLaThreshold);
  els.dctSummary.innerHTML=barsHtml(order,r.cows.length)+`<p class="amr-note">${r.useLaThreshold?'Two-cutoff mode is active: SCC results can allocate cows to SA or LA DCT bands.':'Single-cutoff mode is active: all cows requiring antibiotic DCT use the selected SA product; the LA threshold is ignored.'} Preferred product selection is checked separately against each cow's calculated dry-period timing.</p>`;
  const selectedProducts=`<div class="dct-selected-products"><h4>Preferred products & dry-period check</h4>${productSummaryHtml('SA',saProduct,saCheck)}${r.useLaThreshold?productSummaryHtml('LA',laProduct,laCheck):'<div class="dct-selected-product neutral"><div><strong>LA DCT: not used for this herd</strong><span>Single-cutoff mode is active.</span></div></div>'}<p class="context-note">Timing uses the BCS + expected-calving dry-off calculation (or the 50-day fallback where BCS is missing). It is a safety flag only: confirm the current NZ product label and actual dry-off date before authorising treatment.</p></div>`;
  els.dctOrder.innerHTML=`<div class="order-box"><h4>Order estimate</h4>${metricsHtml([['SA DCT combo cows',fmt(r.saOrder),r.useLaThreshold?'SCC SA band':'Includes all antibiotic-DCT cows in single-cutoff mode'],['LA DCT combo cows',fmt(r.laOrder),r.useLaThreshold?'Includes clinical/subclinical cows':'Not used — single-cutoff mode'],['Sealant-only cows',fmt(r.sealantOnly)],['Total sealant cows',fmt(r.sealantCows)],['Total sealant tubes',fmt(r.sealantTubes)],['Pregnant cows',fmt(r.pregnant)],['Pregnant SA combo',fmt(r.pregnantSa)],['Pregnant LA combo',fmt(r.pregnantLa)],['Pregnant sealant only',fmt(r.pregnantSealant)],['Empty heifers / carryover candidates',fmt(r.emptyHeifers)],['Pregnancy-data coverage',`${fmt(r.coverage.preg)} / ${fmt(r.cows.length)}`,r.coverage.preg<r.cows.length?'Order provisional where pregnancy is missing':'Complete']])}${selectedProducts}</div>`;
}
function updatePreReportProductStatus(){
  const useLa=separateLaEnabled(),sa=selectedDctProduct('SA'),la=selectedDctProduct('LA');
  if(!els.preReportProductStatus)return;
  const open=els.preReportDctProducts&&!els.preReportDctProducts.classList.contains('hidden');
  const complete=!!(sa&&(!useLa||la));
  if(complete){
    els.preReportProductStatus.textContent=useLa?`SA: ${sa.name} • LA: ${la.name}`:`Single-cutoff herd • ${sa.name}`;
    els.preReportProductStatus.classList.add('complete');
    els.setDctProductsBtn?.classList.add('products-set');
  }else{
    const missing=[];
    if(!sa)missing.push('SA');
    if(useLa&&!la)missing.push('LA');
    els.preReportProductStatus.textContent=`${missing.join(' + ')} product${missing.length>1?'s':''} not set — CSV product fields will be blank where not selected.`;
    els.preReportProductStatus.classList.remove('complete');
    els.setDctProductsBtn?.classList.remove('products-set');
  }
  if(els.setDctProductsBtn){
    const label=open?'Close products':complete?'Edit products':'Set products';
    els.setDctProductsBtn.innerHTML=`<span>${label}</span>`;
  }
}
function updateDctThresholdMode(){
  const useLa=separateLaEnabled();
  if(els.sccLa){els.sccLa.disabled=!useLa;els.sccLa.setAttribute('aria-disabled',String(!useLa));}
  els.laThresholdField?.classList.toggle('disabled-mode',!useLa);
  if(els.preferredLaProduct){els.preferredLaProduct.disabled=!useLa;els.preferredLaProduct.setAttribute('aria-disabled',String(!useLa));}
  els.preferredLaProductField?.classList.toggle('la-product-unavailable',!useLa);
  els.preReportDctProducts?.classList.toggle('single-product-mode',!useLa);
  updatePreReportProductStatus();
}
function refreshPreferredProducts(){
  updatePreReportProductStatus();
  if(!state.result)return;
  renderDctSections(state.result);
  renderCowTable(state.result.cows);
}
els.setDctProductsBtn?.addEventListener('click',()=>{
  const open=els.preReportDctProducts.classList.toggle('hidden')===false;
  els.setDctProductsBtn.setAttribute('aria-expanded',String(open));
  updatePreReportProductStatus();
  if(open)els.preferredSaProduct?.focus();
});
els.preferredSaProduct?.addEventListener('change',refreshPreferredProducts);
els.preferredLaProduct?.addEventListener('change',refreshPreferredProducts);
els.useLaThreshold?.addEventListener('change',()=>{updateDctThresholdMode();if(state.result){try{renderResult(buildResult())}catch(e){state.result=null;els.report.classList.add('hidden');els.generateStatus.textContent='DCT threshold mode changed — generate the report again.';}}});
updateDctThresholdMode();
function renderCowTable(cows){
  const q=clean(els.cowSearch.value).toLowerCase(),filtered=cows.filter(c=>!q||[c.id,c.dct,c.advice,c.dryPeriod.status,c.dryPeriod.pre,c.dryPeriod.post,c.preg,c.dataNote,...c.mastaplex,...c.dairysmart].join(' ').toLowerCase().includes(q));els.cowCountText.textContent=`Showing ${filtered.length.toLocaleString()} of ${cows.length.toLocaleString()} cows`;
  const threshold=state.result?.threshold;
  els.cowTable.querySelector('tbody').innerHTML=filtered.map(c=>{
    const tone=c.dryPeriod.status==='Cured'||c.dryPeriod.status==='Low SCC'?'good':c.dryPeriod.status==='Retained Infection'||c.dryPeriod.status==='New Infection'?'warn':'neutral';
    const hasPair=c.dryPeriod.pre!=null&&c.dryPeriod.pre!==0&&c.dryPeriod.post!=null&&c.dryPeriod.post!==0;
    const comparison=hasPair?`<div class="scc-status-explain"><strong>${safe(c.dryPeriod.pre)} → ${safe(c.dryPeriod.post)}</strong><span>cutoff ${safe(threshold)}</span></div>`:'';
    const clinicalMastitis=c.dct==='Mastitis - Clinical',subclinicalMastitis=c.dct==='Mastitis - Subclinical';
    const mastitisFlag=clinicalMastitis?'<span class="mastitis-history-flag clinical">CLINICAL MASTITIS THIS SEASON</span>':subclinicalMastitis?'<span class="mastitis-history-flag subclinical">SUBCLINICAL MASTITIS THIS SEASON</span>':'';
    const baseDctDisplay=(clinicalMastitis||subclinicalMastitis)?`${mastitisFlag}<div class="dct-reason"><strong>${state.result?.useLaThreshold?'LA':'SA'} DCT + sealant</strong><span>Reason: mastitis history</span></div>`:safe(c.dct);
    const selectedProduct=productForCow(c),productCheck=dryPeriodProductCheck(c,selectedProduct);
    const productDetail=selectedProduct?`<div class="cow-product-check ${safe(productCheck.status)}"><strong>${safe(selectedProduct.name)}</strong><span>${safe(productCheck.text)}</span></div>`:'';
    const dctDisplay=`${baseDctDisplay}${productDetail}`;
    return`<tr><td><span class="tag">${safe(c.id)}</span></td><td>${state.result?.herdTests>0?(c.scc[0]??''):''}</td><td>${c.dryPeriod.pre??''}</td><td>${c.dryPeriod.post??''}</td><td>${safe(c.preg||'N/A')}</td><td>${dctDisplay}</td><td>${safe(c.advice)}</td><td>${statusBadge(c.dryPeriod.status,tone)}${comparison}</td><td>${safe(c.dataNote||'—')}</td><td>${safe(c.mastaplex.join(', '))}</td><td>${safe(c.dairysmart.join(', '))}</td></tr>`
  }).join('');
}
els.cowSearch.addEventListener('input',()=>state.result&&renderCowTable(state.result.cows));
els.generateBtn.addEventListener('click',()=>{
  els.generateBtn.disabled=true;els.generateBtn.textContent='Generating…';els.generateStatus.textContent='';els.viewReportBtn.classList.add('hidden');
  try{renderResult(buildResult());els.generateBtn.textContent='Report generated ✓';els.generateStatus.textContent='The report is below.';els.viewReportBtn.classList.remove('hidden')}
  catch(e){els.errorBox.textContent=`Report could not be generated: ${e.message}`;els.errorBox.classList.remove('hidden');els.report.classList.add('hidden');els.generateBtn.textContent='Generate report';els.generateStatus.textContent='Check the message below.';els.errorBox.scrollIntoView({behavior:'smooth',block:'center'})}
  finally{els.generateBtn.disabled=false}
});
els.viewReportBtn.addEventListener('click',()=>els.report.scrollIntoView({behavior:'smooth',block:'start'}));
const HTML2CANVAS_CDN='https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js';
const JSPDF_CDN='https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
let pdfLibrariesPromise=null;
function loadExternalScript(id,src,isReady){
  if(isReady())return Promise.resolve();
  return new Promise((resolve,reject)=>{
    const existing=document.getElementById(id);
    const script=existing||document.createElement('script');
    let settled=false;
    const finish=(ok)=>{if(settled)return;settled=true;ok&&isReady()?resolve():reject(new Error(`${id} unavailable`));};
    script.id=id;script.src=src;script.crossOrigin='anonymous';script.referrerPolicy='no-referrer';script.async=true;
    script.onload=()=>finish(true);script.onerror=()=>finish(false);
    if(!existing)document.head.appendChild(script);
    setTimeout(()=>finish(isReady()),12000);
  });
}
function ensurePdfLibrariesLoaded(){
  if(typeof window.html2canvas==='function'&&typeof window.jspdf?.jsPDF==='function')return Promise.resolve();
  if(pdfLibrariesPromise)return pdfLibrariesPromise;
  pdfLibrariesPromise=Promise.all([
    loadExternalScript('html2canvasLibrary',HTML2CANVAS_CDN,()=>typeof window.html2canvas==='function'),
    loadExternalScript('jsPdfLibrary',JSPDF_CDN,()=>typeof window.jspdf?.jsPDF==='function')
  ]).catch(e=>{pdfLibrariesPromise=null;throw e});
  return pdfLibrariesPromise;
}
function pdfSafeFilenamePart(value){
  return clean(value).replace(/[^a-z0-9_-]+/gi,'-').replace(/^-+|-+$/g,'')||'farm';
}
function clonePdfTableWithRows(sourceTable,rows){
  const table=sourceTable.cloneNode(false);
  table.removeAttribute('id');
  const head=sourceTable.querySelector('thead');
  if(head)table.appendChild(head.cloneNode(true));
  const body=document.createElement('tbody');
  rows.forEach(row=>body.appendChild(row.cloneNode(true)));
  table.appendChild(body);
  return table;
}
function balancedPdfChunks(rows,maxRows=16){
  if(!rows.length)return[];
  const chunkCount=Math.max(1,Math.ceil(rows.length/maxRows));
  const base=Math.floor(rows.length/chunkCount);
  const extra=rows.length%chunkCount;
  const chunks=[];let start=0;
  for(let i=0;i<chunkCount;i++){
    const size=base+(i<extra?1:0);
    chunks.push(rows.slice(start,start+size));
    start+=size;
  }
  return chunks;
}
function pdfContinuationHeading(title,label='Continued'){
  const row=document.createElement('div');
  row.className='card-title-row pdf-continuation-title-row';
  const left=document.createElement('div');
  const h=document.createElement('h3');h.textContent=title;
  const p=document.createElement('p');p.textContent='Continuation of the previous report section.';
  left.append(h,p);
  const pill=document.createElement('span');pill.className='mini-note';pill.textContent=label;
  row.append(left,pill);
  return row;
}
function splitDairySmartForPdf(clone){
  const card=clone.querySelector('#dairySmartReportCard');
  if(!card)return;
  const wrap=card.querySelector('.dairy-smart-table-wrap');
  const table=wrap?.querySelector('table');
  const body=table?.querySelector('tbody');
  if(!wrap||!table||!body)return;
  const rows=[...body.rows];
  if(rows.length<=12)return;

  const context=card.querySelector('.context-note');
  // Keep the main DairySmart card as a clean summary in the PDF. All detailed
  // sample rows move into balanced continuation cards so the paginator never
  // has to split the summary card halfway through its raw-data table.
  wrap.remove();
  context?.remove();

  let anchor=card;
  const chunks=balancedPdfChunks(rows,16);
  chunks.forEach((chunk,index)=>{
    const continuation=document.createElement('article');
    continuation.className='report-card full-width pdf-continuation-card dairy-smart-pdf-continuation';
    continuation.appendChild(pdfContinuationHeading('DairySmart mastitis results'));
    const chunkWrap=document.createElement('div');
    chunkWrap.className='table-wrap no-max pdf-continuation-table';
    chunkWrap.appendChild(clonePdfTableWithRows(table,chunk));
    continuation.appendChild(chunkWrap);
    if(index===chunks.length-1&&context)continuation.appendChild(context.cloneNode(true));
    anchor.after(continuation);
    anchor=continuation;
  });
}
function splitTreatmentResponseForPdf(clone){
  const card=clone.querySelector('#treatmentResponseCard');
  if(!card)return;
  const details=card.querySelector('.response-detail');
  const table=details?.querySelector('table');
  const body=table?.querySelector('tbody');
  if(!details||!table||!body)return;
  const rows=[...body.rows];
  if(!rows.length){details.remove();return;}

  const note=card.querySelector('.context-note');
  // Keep only the response KPIs + pathogen summary in the main card. The audit
  // trail becomes balanced continuation cards, each starting on a fresh PDF
  // page. This avoids a large card being sliced mid-table and avoids tiny final
  // continuation boxes caused by fixed row counts.
  details.remove();
  note?.remove();

  let anchor=card;
  const chunks=balancedPdfChunks(rows,16);
  chunks.forEach((chunk,index)=>{
    const continuation=document.createElement('article');
    continuation.className='report-card full-width pdf-continuation-card treatment-response-pdf-continuation';
    continuation.appendChild(pdfContinuationHeading('Pathogen treatment response - matched cases'));
    const chunkWrap=document.createElement('div');
    chunkWrap.className='table-wrap no-max pdf-continuation-table';
    chunkWrap.appendChild(clonePdfTableWithRows(table,chunk));
    continuation.appendChild(chunkWrap);
    if(index===chunks.length-1&&note)continuation.appendChild(note.cloneNode(true));
    anchor.after(continuation);
    anchor=continuation;
  });
}
function buildPdfExportClone(){
  const clone=els.report.cloneNode(true);
  clone.id='pdfExportReport';
  clone.classList.remove('hidden');
  clone.classList.add('pdf-export-report');
  for(const selector of ['.report-actions','#cowRecommendationsSection','.scc-source-details','.mastitis-chart-tooltip','.response-heading-tools','.response-filter-status','.response-filter-empty']){
    clone.querySelectorAll(selector).forEach(el=>el.remove());
  }
  clone.querySelectorAll('.response-filter-hidden').forEach(el=>el.classList.remove('response-filter-hidden'));
  // Long data tables are split into separate PDF-only continuation cards so a
  // page break never leaves a detached strip of rows without its heading/header.
  splitDairySmartForPdf(clone);
  splitTreatmentResponseForPdf(clone);
  // Capture the report at its normal desktop width. We do not squeeze/reflow the
  // report to A4 before capture; the finished canvas is scaled into the PDF.
  clone.querySelectorAll('.table-wrap,.mastitis-chart-scroll,.dairy-smart-table-wrap').forEach(el=>{
    el.style.maxHeight='none';el.style.overflow='visible';
  });
  const chart=clone.querySelector('.mastitis-chart');
  if(chart){chart.style.minWidth='860px';chart.style.width='100%';}
  return clone;
}
function pdfPageSlices(clone,canvas,usableWidthMm=194,usableHeightMm=277){
  const maxSlicePx=canvas.width*(usableHeightMm/usableWidthMm);
  const cloneRect=clone.getBoundingClientRect();
  const cssHeight=Math.max(clone.scrollHeight,cloneRect.height,1);
  const yScale=canvas.height/cssHeight;

  // Treat every top-level report block as a box. The paginator may place several
  // boxes on one PDF page, but if the natural page edge lands inside a box that
  // can fit on a page by itself, move that whole box to the next page instead of
  // slicing through it. Oversized blocks may still be sliced as a last resort.
  const blocks=[...clone.children].map(el=>{
    const r=el.getBoundingClientRect();
    return{
      el,
      top:Math.max(0,Math.round((r.top-cloneRect.top)*yScale)),
      bottom:Math.min(canvas.height,Math.round((r.bottom-cloneRect.top)*yScale))
    };
  }).filter(b=>b.bottom>b.top+2).sort((a,b)=>a.top-b.top);

  const candidates=[...new Set(blocks.flatMap(b=>[b.top,b.bottom]))]
    .filter(v=>v>0&&v<canvas.height)
    .sort((a,b)=>a-b);

  const slices=[];
  let y=0;
  while(y<canvas.height-2){
    const remaining=canvas.height-y;
    if(remaining<=maxSlicePx){slices.push([y,remaining]);break;}

    const target=y+maxSlicePx;
    const minUseful=y+maxSlicePx*0.40;
    const containing=blocks.find(b=>b.top<target-6&&b.bottom>target+6);
    let cut=null;

    if(containing){
      const blockHeight=containing.bottom-containing.top;
      const usedBeforeBlock=containing.top-y;
      // If this block fits on a page and there is a reasonable amount of content
      // already on the current page, start the block on the next page.
      if(blockHeight<=maxSlicePx*0.97&&usedBeforeBlock>=maxSlicePx*0.28){
        cut=containing.top;
      }
    }

    if(cut==null){
      // Prefer the latest clean box boundary near the natural page end. This
      // allows multiple continuation cards to share a page when they fit.
      const safe=candidates.filter(v=>v>minUseful&&v<=target-6);
      if(safe.length)cut=safe[safe.length-1];
    }

    if(cut==null||cut<=y+40)cut=Math.round(target);
    slices.push([y,cut-y]);
    y=cut;
  }
  return slices;
}
function sliceCanvas(source,y,height){
  const out=document.createElement('canvas');
  out.width=source.width;
  out.height=Math.max(1,Math.min(height,source.height-y));
  const ctx=out.getContext('2d',{alpha:false});
  ctx.fillStyle='#ffffff';ctx.fillRect(0,0,out.width,out.height);
  ctx.drawImage(source,0,y,source.width,out.height,0,0,out.width,out.height);
  return out;
}
async function downloadReportPdf(){
  if(!state.result||els.report.classList.contains('hidden')){
    alert('Generate the consultation report before downloading the PDF.');
    return;
  }
  const originalText=els.printBtn.textContent;
  els.printBtn.disabled=true;
  els.printBtn.textContent='Creating PDF…';
  let host=null,screen=null;
  try{
    await ensurePdfLibrariesLoaded();
    const clone=buildPdfExportClone();
    // Cover the viewport while the temporary full-size report clone is mounted.
    // This prevents browsers briefly painting the capture copy on screen (the
    // apparent 'phantom PDF') while still allowing html2canvas to render it.
    screen=document.createElement('div');
    screen.className='pdf-capture-screen';
    screen.setAttribute('role','status');
    screen.setAttribute('aria-live','polite');
    screen.innerHTML='<div class="pdf-capture-screen-card"><span class="pdf-capture-spinner" aria-hidden="true"></span><strong>Creating PDF…</strong><span>Preparing the consultation report.</span></div>';
    document.body.appendChild(screen);
    host=document.createElement('div');
    host.className='pdf-export-host';
    host.setAttribute('aria-hidden','true');
    host.appendChild(clone);
    document.body.appendChild(host);
    // Let layout/fonts settle before rasterisation.
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));

    const canvas=await window.html2canvas(clone,{
      scale:1.35,
      useCORS:true,
      backgroundColor:'#ffffff',
      logging:false,
      scrollX:0,
      scrollY:0,
      width:1120,
      windowWidth:1180
    });
    if(!canvas||!canvas.width||!canvas.height)throw new Error('Report capture failed');
    const pdf=new window.jspdf.jsPDF({unit:'mm',format:'a4',orientation:'portrait',compress:true});

    const pageWidth=210,pageHeight=297,marginX=8,marginY=8;
    const usableWidth=pageWidth-(marginX*2),usableHeight=pageHeight-(marginY*2);
    const slices=pdfPageSlices(clone,canvas,usableWidth,usableHeight);
    slices.forEach(([y,h],i)=>{
      if(i>0)pdf.addPage('a4','portrait');
      const pageCanvas=sliceCanvas(canvas,y,h);
      const img=pageCanvas.toDataURL('image/jpeg',0.94);
      const drawHeight=usableWidth*(pageCanvas.height/pageCanvas.width);
      pdf.addImage(img,'JPEG',marginX,marginY,usableWidth,drawHeight,undefined,'FAST');
    });

    const season=+els.seasonYear.value;
    const filename=`${pdfSafeFilenamePart(els.farmName.value)}-MQR-DCT-${season}-${season+1}.pdf`;
    pdf.save(filename);
  }catch(err){
    console.error('PDF export failed',err);
    alert('The PDF could not be created. Try the Print button as a fallback.');
  }finally{
    host?.remove();
    screen?.remove();
    els.printBtn.disabled=false;
    els.printBtn.textContent=originalText;
  }
}
els.printBtn.addEventListener('click',downloadReportPdf);
els.paperPrintBtn?.addEventListener('click',()=>window.print());
function resetForNewFarm(){
  const confirmed=window.confirm('Start a new report? Current farm details, uploaded files and generated results will be cleared.');
  if(!confirmed)return;

  state.herd=null;state.mastitis=null;state.mastaplex=null;state.dairysmart=null;state.result=null;

  // Reset consult inputs to a clean new-farm state while retaining the agreed defaults.
  const clearIds=['farmName','vetName','peakCows','firstCalvers','dairyCompany','supplyNumber','ptptCode','bmsccPrevious','bmsccCurrent','expectedDryOff'];
  for(const id of clearIds)if(els[id])els[id].value='';
  if(els.heifersSealed)els.heifersSealed.value='';
  if(els.preferredSaProduct)els.preferredSaProduct.value='';
  if(els.preferredLaProduct)els.preferredLaProduct.value='';
  if(els.preReportDctProducts)els.preReportDctProducts.classList.add('hidden');
  if(els.setDctProductsBtn)els.setDctProductsBtn.setAttribute('aria-expanded','false');
  updatePreReportProductStatus();
  if(els.seasonYear)els.seasonYear.value=String(new Date().getFullYear()-1);
  if(els.herdTests){els.herdTests.disabled=false;els.herdTests.value='4';delete els.herdTests.dataset.userSet;}
  if(els.sccTs)els.sccTs.value='150';
  if(els.sccLa)els.sccLa.value='250';
  if(els.useLaThreshold)els.useLaThreshold.checked=true;
  updateDctThresholdMode();
  defaultCalvingStartFromSeason();

  // Clear the browser file inputs as well as the in-memory data so the same
  // filename can be selected again for the next client if necessary.
  for(const id of ['herdFile','mastitisFile','mastaplexFile','dairySmartFile'])if(els[id])els[id].value='';
  for(const kind of ['herd','mastitis','mastaplex','dairysmart']){
    const el=statusElement(kind);
    if(el){el.className='file-status neutral';el.textContent='No file loaded';}
  }

  if(els.treatmentAudit){els.treatmentAudit.innerHTML='';els.treatmentAudit.classList.add('hidden');}
  if(els.mappingPanel){els.mappingPanel.innerHTML='';els.mappingPanel.classList.add('hidden');}
  if(els.cowSearch)els.cowSearch.value='';
  if(els.errorBox){els.errorBox.textContent='';els.errorBox.classList.add('hidden');}
  if(els.report)els.report.classList.add('hidden');
  if(els.viewReportBtn)els.viewReportBtn.classList.add('hidden');
  if(els.generateBtn){els.generateBtn.disabled=false;els.generateBtn.textContent='Generate report';}
  if(els.generateStatus)els.generateStatus.textContent='';

  syncHerdTestSafety();
  updatePrescriptionFields();
  window.scrollTo({top:0,behavior:'smooth'});
}
els.newFarmBtn?.addEventListener('click',resetForNewFarm);
function exportCowRecommendations(){
  if(!state.result)return;
  const needsSa=state.result.cows.some(c=>c.dct==='SA DCT/Sealant Combo'||(!state.result.useLaThreshold&&['LA DCT/Sealant Combo','Mastitis - Clinical','Mastitis - Subclinical'].includes(c.dct)));
  const needsLa=state.result.useLaThreshold&&state.result.cows.some(c=>['LA DCT/Sealant Combo','Mastitis - Clinical','Mastitis - Subclinical'].includes(c.dct));
  const missing=[];
  if(needsSa&&!selectedDctProduct('SA'))missing.push('SA');
  if(needsLa&&!selectedDctProduct('LA'))missing.push('LA');
  if(missing.length&&!window.confirm(`${missing.join(' and ')} preferred DCT product${missing.length>1?'s are':' is'} not selected. The CSV can still be exported, but the Selected DCT Product field will be blank for those cows. Export anyway?`))return;
  const rows=[['Cow Tag','Latest SCC','Pre-dry SCC','First comparison SCC','SCC antibiotic DCT cutoff','DCT threshold mode','LA DCT cutoff','Pregnancy Diagnosis','Expected Calving Date','BCS','Individual DCT Recommendation','Selected DCT Product','Calculated Dry Period Days','Product Dry-period Threshold Days','Product Timing Check','Dry-off Advice','Dry-period SCC Status','Dry-period SCC comparison','Data Note','Mastaplex Result','DairySmart Result']];
  for(const c of state.result.cows){const p=productForCow(c),check=dryPeriodProductCheck(c,p);rows.push([c.id,state.result.herdTests>0?(c.scc[0]??''):'',c.dryPeriod.pre??'',c.dryPeriod.post??'',state.result.threshold??'',state.result.useLaThreshold?'Two cut-offs':'Single cut-off',state.result.useLaThreshold?(state.result.laThreshold??''):'',c.preg,isoDate(c.expectedCalving),c.bcs??'',c.dct,p?.name||'',check.days??'',p?.thresholdDays??'',check.text||'',c.advice,c.dryPeriod.status,(c.dryPeriod.pre&&c.dryPeriod.post)?`${c.dryPeriod.pre} -> ${c.dryPeriod.post}`:'',c.dataNote,c.mastaplex.join('; '),c.dairysmart.join('; ')]);}
  const csv='\uFEFF'+rows.map(r=>r.map(x=>`"${String(x??'').replace(/"/g,'""')}"`).join(',')).join('\r\n');
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
  a.download=`${(clean(els.farmName.value)||'farm').replace(/[^a-z0-9]+/gi,'-')}-individual-cow-recommendations.csv`;
  document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(a.href);
}
// The report-header button owns the export action.
// The lower button calls this control directly from its inline click so it also works
// during the first load after a PWA update when an older cached app.js may still be active.
els.csvBtn.addEventListener('click',exportCowRecommendations);

function demoData(){
  els.farmName.value='Demo Dairy';els.vetName.value='Dr Example';els.seasonYear.value=2025;els.peakCows.value=20;els.firstCalvers.value=5;els.sccTs.value=150;els.sccLa.value=250;if(els.useLaThreshold)els.useLaThreshold.checked=true;updateDctThresholdMode();els.herdTests.value=4;els.dairyCompany.value='Fonterra Co-operative Group';els.supplyNumber.value='12345';els.ptptCode.value='ABCD';els.heifersSealed.value='Y';els.bmsccPrevious.value=145;els.bmsccCurrent.value=128;els.calvingStart.value='2026-08-01';els.expectedDryOff.value='2026-05-20';updatePrescriptionFields();
  const herd=Array.from({length:20},(_,i)=>({'Tag':String(101+i),'Animal-Year Born':i<5?2023:2021,'Calving date':new Date(2025,6,(i%20)+1),'BCS':[4.2,4.5,4.7,5,5.2][i%5],'Most recent H/T':[82,116,188,275,520,73,146,205,340,110,620,95,155,230,410,90,180,260,780,130][i],'2nd':[95,120,170,260,480,80,160,190,315,135,590,120,140,250,390,100,160,240,650,145][i],'3rd':[110,130,160,240,450,88,180,175,290,150,550,140,130,270,360,120,145,220,580,160][i],'4th':[120,140,175,220,430,95,190,165,280,160,510,145,120,260,330,125,140,210,560,170][i],'5th':[130,155,140,200,400,110,150,155,250,170,470,160,110,240,300,140,130,190,520,180][i],'Pregnancy Diagnosis':i===18?'Empty':'Pregnant','Expected Calving date':new Date(2026,6,(i%20)+1)}));
  const mastitis=[{'Cow Number':'103','Condition':'Mastitis - Clinical','Treatment Date':new Date(2025,7,12),'Quarter':'LF','Product':'Intracillin 1000 Milking Cow','Days':3},{'Cow Number':'103','Condition':'Mastitis - Clinical','Treatment Date':new Date(2025,7,12),'Quarter':'','Product':'Metacam 20mg/Ml For Injection','Days':1},{'Cow Number':'103','Condition':'Mastitis - Clinical','Treatment Date':new Date(2025,9,4),'Quarter':'LF','Product':'Intracillin 1000 Milking Cow','Days':3},{'Cow Number':'107','Condition':'Mastitis - Clinical','Treatment Date':new Date(2025,8,7),'Quarter':'RR','Product':'Intracillin 1000 Milking Cow','Days':5},{'Cow Number':'111','Condition':'Mastitis - Subclinical','Treatment Date':new Date(2025,10,10),'Quarter':'RF','Product':'Albiotic','Days':3},{'Cow Number':'111','Condition':'Mastitis - Subclinical','Treatment Date':new Date(2025,10,10),'Quarter':'','Product':'Metacam 20mg/Ml For Injection','Days':1}];
  const dct=[{'Cow Number':'101','Treatment Date':new Date(2025,4,20),'Product':'Dryzen'},{'Cow Number':'101','Treatment Date':new Date(2025,4,20),'Product':'Duramast DC 500'},{'Cow Number':'102','Treatment Date':new Date(2025,4,20),'Product':'Dryzen'},{'Cow Number':'102','Treatment Date':new Date(2025,4,20),'Product':'Quadrant DC'},{'Cow Number':'103','Treatment Date':new Date(2025,4,20),'Product':'Dryzen'},{'Cow Number':'107','Treatment Date':new Date(2025,4,20),'Product':'Dryzen'},{'Cow Number':'107','Treatment Date':new Date(2025,4,20),'Product':'Quadrant DC'}];const mp=[{'Cow Number':'103','Species':'Staph. aureus','Quarter':'LF','Sample Date':new Date(2025,7,13)},{'Cow Number':'107','Species':'Strep. uberis','Quarter':'RR','Sample Date':new Date(2025,8,8)},{'Cow Number':'111','Species':'CNS','Quarter':'RF','Sample Date':new Date(2025,10,11)},{'Cow Number':'102','Species':'E. coli','Quarter':'LR','Sample Date':new Date(2024,9,1)}];const ds=[{'WhenCaptured':new Date(2025,7,14),'CowNumber':'103','Teat':'Front Left','PathogenResult':'Staph. aureus','PathogenStatus':'Major, GPos, Contagious','FullDiagnosis':'S. aureus Heavy'},{'WhenCaptured':new Date(2025,8,9),'CowNumber':'107','Teat':'Back Right','PathogenResult':'Strep','PathogenStatus':'Major, GPos','FullDiagnosis':'Strep. uberis Heavy'}];
  const treatment=[...mastitis,...dct,{'Cow Number':'108','Condition':'Between Claw/Footrot','Treatment Date':new Date(2025,8,3),'Quarter':'LR','Product':'Depocillin','Days':3}];state.herd={rows:herd,map:detectHerd(herd),name:'Demo herd data'};state.mastitis={rows:treatment,map:detectTreatment(treatment),name:'Demo full Treatment Register'};state.mastaplex={rows:mp,map:detectMastaplex(mp),name:'Demo Mastaplex'};state.dairysmart={rows:ds,map:detectDairySmart(ds),name:'Demo DairySmart'};for(const k of ['herd','mastitis','mastaplex','dairysmart'])setStatus(k,state[k].rows,state[k].map,state[k].name);try{renderResult(buildResult());els.generateBtn.textContent='Report generated ✓';els.generateStatus.textContent='Demo report loaded below.';els.viewReportBtn.classList.remove('hidden')}catch(e){els.errorBox.textContent=`Demo report could not be generated: ${e.message}`;els.errorBox.classList.remove('hidden');els.report.classList.add('hidden')}
}
els.demoBtn.addEventListener('click',demoData);
if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('./sw.js').catch(()=>{});

(()=>{"use strict";
const hosts=[...document.querySelectorAll("[data-semantic-field]")];if(!hosts.length)return;
const NS="http://www.w3.org/2000/svg",ar=document.documentElement.lang==="ar",L=(en,a)=>ar?a:en;
const el=(tag,text,cls)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=text;if(cls)x.className=cls;return x};
const svg=(tag,attrs={},text)=>{const x=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))x.setAttribute(k,String(v));if(text!==undefined)x.textContent=text;return x};
const link=(name,url,cls)=>{const a=el("a",name,cls);a.href=url;return a};
const button=(name,fn,cls)=>{const b=el("button",name,cls);b.type="button";b.addEventListener("click",fn);return b};
const get=p=>fetch("/"+p).then(r=>{if(!r.ok)throw Error(p);return r.json()});
const label=x=>ar?x.ar:x.en;
const norm=s=>String(s??"").normalize("NFKC").toLocaleLowerCase().trim();
const modeKind={topics:"topic",questions:"question",papers:"paper"};
Promise.all([get("data/atlas-view.json"),get("data/semantic-bridges.json"),get("graph/citations.json")]).then(([data,bridges,citations])=>{
const ts=data.topics,qs=data.questions,ps=data.papers;
const bt=new Map(ts.map(t=>[t.slug,t])),bq=new Map(qs.map(q=>[q.key,q])),bp=new Map(ps.map(p=>[p.id,p]));
const bib=new Map(citations.publications.map(p=>[p.id,p])),ext=new Map(citations.externalReferences.map(p=>[p.doi,p]));
const bs=new Map(bridges.bridges.map(b=>[b.explorerUrl.split("#connection-").pop(),b]));
const records={topic:ts,question:qs,paper:ps},lookup={topic:bt,question:bq,paper:bp};
const key=(x,k)=>k==="topic"?x.slug:k==="question"?x.key:x.id;
const title=(x,k)=>k==="paper"?x.title:label(x);
const url=(x,k)=>k==="topic"?"/explore/?topic="+encodeURIComponent(x.slug):k==="question"?(ar&&x.arPage?x.arPage:x.page):x.url;
const kindName=k=>k==="topic"?L("Subject","موضوع"):k==="question"?L("Connection","صلة بحثية"):L("Publication","بحث");
const modeName=k=>k==="topic"?L("Subjects","الموضوعات"):k==="question"?L("Connections","الصلات"):L("Evidence","الأدلة");
const memberships=new Map(ts.map(t=>[t.slug,{q:qs.filter(q=>q.topics.includes(t.slug)),p:ps.filter(p=>p.topics.includes(t.slug))}]));
function shared(a,b){const x=memberships.get(a),y=memberships.get(b);const q=x.q.filter(v=>y.q.includes(v)),p=x.p.filter(v=>y.p.includes(v));return {q,p,n:q.length+p.length,score:(q.length+p.length)/Math.max(1,x.q.length+x.p.length+y.q.length+y.p.length-q.length-p.length)}}
const neighbors=new Map(ts.map(t=>[t.slug,ts.filter(u=>u!==t).map(u=>({x:u,...shared(t.slug,u.slug)})).filter(x=>x.n).sort((a,b)=>b.score-a.score||b.n-a.n||label(a.x).localeCompare(label(b.x)))]));
const byEdge=new Map(ps.map(p=>[p.id,[]]));for(const e of citations.edges){byEdge.get(e.sourcePublicationId)?.push(e);if(e.targetPublicationId!==e.sourcePublicationId)byEdge.get(e.targetPublicationId)?.push(e)}
const relation=e=>e.relation==="bibliographicCoupling"?L("Shared references","مراجع مشتركة"):e.relation==="citationTitleYearMatch"?L("Citation matched by title and year","استشهاد مطابق بالعنوان والسنة"):L("Resolved DOI reference","مرجع بمعرف DOI");
const nameCount=(q,p)=>ar?p+" بحث · "+q+" صلة":p+" paper"+(p===1?"":"s")+" · "+q+" guide"+(q===1?"":"s");
const meta=(x,k)=>{if(k==="topic"){const m=memberships.get(x.slug);return nameCount(m.q.length,m.p.length)}if(k==="paper"){const b=bib.get(x.id);return [x.year,b?.venue].filter(Boolean).join(" · ")}return (ar?x.arDescription:x.description)||""};
const searchRecords=Object.entries(records).flatMap(([k,rows])=>rows.map(x=>({k,x,hay:norm([title(x,k),x.en,x.ar,x.title,x.doi,x.year,x.description,x.arDescription,bib.get(x.id)?.venue,...(x.topics||[]).map(s=>bt.get(s)?.en||s)].filter(Boolean).join(" "))})));
const params=new URLSearchParams(location.search);
for(const [instance,host] of hosts.entries()){
 const controls=host.querySelector(".semantic-interactive"),topic=host.querySelector("[data-field-topic]"),scale=host.querySelector("[data-field-scale]"),map=host.querySelector("[data-field-map]"),inspector=host.querySelector("[data-field-inspector]"),list=host.querySelector("[data-field-list]"),method=host.querySelector(".semantic-method");
 if(!controls||!topic||!scale||!map||!inspector||!list||!method)continue;
 host.dataset.knowledgeMap="true";const initial=qs.find(q=>q.key===host.dataset.initial);
 for(const t of ts){const o=el("option",label(t));o.value=t.slug;topic.append(o)}
 topic.value=bt.has(params.get("topic"))?params.get("topic"):bt.has(host.dataset.topic)?host.dataset.topic:initial?.topics[0]||ts[0].slug;
 if(["topics","questions","papers"].includes(params.get("view")))scale.value=params.get("view");
 let compact=host.clientWidth<690,pageSize=compact?4:8;let state={topic:topic.value,mode:scale.value,record:null,page:0,all:false,network:false},history=[],filter="",zoom=1,pan={x:0,y:0},lastFocus=null;
 const initialRecord=params.get("record");if(initialRecord&&lookup[modeKind[state.mode]].has(initialRecord)){const r=lookup[modeKind[state.mode]].get(initialRecord);if(state.mode==="topics")state.topic=r.slug;else if(r.topics.includes(state.topic))state.record=initialRecord}
 const toolbar=host.querySelector(".semantic-toolbar");
 const overview=el("div",undefined,"km-overview"),counts=el("div",undefined,"km-counts");
 for(const [k,n] of [["topic",ts.length],["question",qs.length],["paper",ps.length]]){
   const b=button("",()=>navigate({mode:k==="topic"?"topics":k==="question"?"questions":"papers",record:null,page:0,all:k==="topic"},{focus:"mode"}),"km-count");
   b.dataset.mode=k;b.append(el("strong",String(n)),el("span",modeName(k)));counts.append(b)
 }
 const summary=el("div",undefined,"km-summary");overview.append(el("p",L("Indexed research corpus · select a view","المجموعة البحثية المفهرسة · اختر عرضاً"),"km-index-label"),counts,summary);toolbar.before(overview);
 const searchBox=el("div",undefined,"km-search");const searchLabel=el("label",L("Find any subject, connection or paper","ابحث عن موضوع أو صلة أو بحث"));const search=el("input");search.type="search";search.placeholder=L("Search titles, subjects, DOI…","ابحث بالعناوين والموضوعات ومعرف DOI…");search.autocomplete="off";search.id="km-search-"+instance;searchLabel.htmlFor=search.id;const hits=el("div",undefined,"km-search-results");hits.hidden=true;hits.setAttribute("aria-live","polite");searchBox.append(searchLabel,search,hits);toolbar.after(searchBox);
 const actions=el("div",undefined,"km-actions");const back=button(L("Back","رجوع"),()=>{const prev=history.pop();if(prev){state=prev;filter="";dirFilter.value="";resetView();render();if(back.disabled)scale.focus();else back.focus()}},"km-back");const reset=button(L("Start over","البداية"),()=>navigate({topic:initial?.topics[0]||ts[0].slug,mode:"topics",record:null,page:0,all:false},{focus:"mode"}));const share=link(L("Share this view","شارك هذا العرض"),location.pathname,"km-share");actions.append(back,reset,share);if(document.fullscreenEnabled&&host.requestFullscreen){const expand=button(L("Expand map","توسيع الخريطة"),()=>{const p=document.fullscreenElement===host?document.exitFullscreen():host.requestFullscreen();p?.catch(()=>{})},"km-expand");actions.insertBefore(expand,share);document.addEventListener("fullscreenchange",()=>{expand.textContent=document.fullscreenElement===host?L("Exit full screen","إنهاء ملء الشاشة"):L("Expand map","توسيع الخريطة")})}searchBox.after(actions);
 const graphHeader=el("div",undefined,"km-graph-header"),graphTitle=el("h3"),graphSub=el("p"),viewTools=el("div",undefined,"km-view-tools");
 const fit=button(L("Fit","ملاءمة"),()=>{resetView();setView()});const minus=button("−",()=>changeZoom(-.25));minus.setAttribute("aria-label",L("Zoom out","تصغير"));const plus=button("+",()=>changeZoom(.25));plus.setAttribute("aria-label",L("Zoom in","تكبير"));const zoomLabel=el("span","100%","km-zoom");viewTools.append(minus,zoomLabel,plus,fit);graphHeader.append(graphTitle,graphSub,viewTools);
 const viewport=el("div",undefined,"km-viewport");viewport.tabIndex=0;viewport.setAttribute("role","region");viewport.setAttribute("aria-label",L("Relationship map. When zoomed, drag empty space or use arrow keys to pan.","خريطة العلاقات. عند التكبير اسحب المساحة الفارغة أو استخدم مفاتيح الأسهم للتحريك."));const legend=el("div",undefined,"km-legend");const directory=el("div",undefined,"km-directory");const dirTitle=el("div",undefined,"km-directory-title"),dirLabel=el("h4"),dirStatus=el("span");dirStatus.setAttribute("role","status");dirTitle.append(dirLabel,dirStatus);
 const dirFilter=el("input");dirFilter.type="search";dirFilter.placeholder=L("Filter this view…","تصفية هذا العرض…");dirFilter.setAttribute("aria-label",L("Filter this view","تصفية هذا العرض"));const buttons=el("div",undefined,"atlas-record-buttons");const pagination=el("div",undefined,"km-pagination");const prevPage=button(L("Previous","السابق"),()=>changePage(-1));const pageLabel=el("span");const nextPage=button(L("Next","التالي"),()=>changePage(1));pagination.append(prevPage,pageLabel,nextPage);directory.append(dirTitle,dirFilter,buttons,pagination);
 map.replaceChildren(graphHeader,viewport,legend);map.parentElement.append(directory);const mapToggle=button(L("Open interactive map","افتح الخريطة التفاعلية"),()=>{const opened=host.classList.toggle("km-map-open");mapToggle.setAttribute("aria-expanded",String(opened));mapToggle.textContent=opened?L("Close interactive map","أغلق الخريطة التفاعلية"):L("Open interactive map","افتح الخريطة التفاعلية");},"km-mobile-toggle");map.id=map.id||"relationship-map-"+Array.from(document.querySelectorAll("[data-semantic-field]")).indexOf(host);mapToggle.setAttribute("aria-controls",map.id);mapToggle.setAttribute("aria-expanded","false");directory.before(mapToggle);if(location.search.includes("network=1")){host.classList.add("km-map-open");mapToggle.setAttribute("aria-expanded","true");mapToggle.textContent=L("Close interactive map","أغلق الخريطة التفاعلية")}
 const status=el("p",undefined,"km-status");status.setAttribute("role","status");actions.after(status);
 let graph=null,W=960,H=440,nodeRefs=new Map();
 function resetView(){zoom=1;pan={x:0,y:0}}
 function setView(){if(!graph)return;const w=W/zoom,h=H/zoom;pan.x=Math.max(0,Math.min(W-w,pan.x));pan.y=Math.max(0,Math.min(H-h,pan.y));graph.setAttribute("viewBox",[pan.x,pan.y,w,h].join(" "));zoomLabel.textContent=Math.round(zoom*100)+"%";minus.disabled=zoom<=1;plus.disabled=zoom>=3}
 function changeZoom(delta){const z=Math.max(1,Math.min(3,zoom+delta)),cx=pan.x+W/zoom/2,cy=pan.y+H/zoom/2;zoom=z;pan={x:cx-W/z/2,y:cy-H/z/2};setView()}
 let drag=null;viewport.addEventListener("pointerdown",e=>{if(e.button!==0||e.target.closest("[data-node-key]")||zoom<=1)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,px:pan.x,py:pan.y};viewport.setPointerCapture(e.pointerId);viewport.classList.add("km-dragging")});
 viewport.addEventListener("pointermove",e=>{if(!drag||e.pointerId!==drag.id)return;const r=graph.getBoundingClientRect();pan={x:drag.px-(e.clientX-drag.x)*W/(r.width*zoom),y:drag.py-(e.clientY-drag.y)*H/(r.height*zoom)};setView()});
 for(const event of ["pointerup","pointercancel","lostpointercapture"])viewport.addEventListener(event,()=>{drag=null;viewport.classList.remove("km-dragging")});
 viewport.addEventListener("wheel",e=>{if(!e.ctrlKey&&!e.metaKey)return;e.preventDefault();changeZoom(e.deltaY<0?.25:-.25)},{passive:false});
 viewport.addEventListener("keydown",e=>{if(e.target!==viewport||zoom<=1)return;const v={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(v){e.preventDefault();pan.x+=v[0]*W/(zoom*8);pan.y+=v[1]*H/(zoom*8);setView()}});
 function navigate(patch,opt={}){history.push({...state});if(history.length>50)history.shift();state={...state,network:false,...patch};filter="";dirFilter.value="";resetView();render();if(opt.focus==="mode")scale.focus();else if(opt.focus==="inspector")focusDetails();else if(opt.focus==="hub"){graph?.querySelector(".km-hub")?.focus({preventScroll:true});viewport.scrollIntoView({block:"nearest",behavior:"instant"})}}
 function focusDetails(){inspector.querySelector("h3")?.focus({preventScroll:true});inspector.scrollIntoView({block:"nearest",behavior:"instant"})}
 function networkEdges(a,b){return (byEdge.get(a)||[]).filter(e=>(e.sourcePublicationId===a&&e.targetPublicationId===b)||(e.targetPublicationId===a&&e.sourcePublicationId===b))}
 function networkLabel(a,b){const ee=networkEdges(a,b);return [...new Set(ee.map(e=>e.relation==="bibliographicCoupling"?L("Shared references","مراجع مشتركة"):e.sourcePublicationId===a?L("Outgoing citation","استشهاد صادر"):L("Incoming citation","استشهاد وارد")))].join(" · ")}
 function trace(x,focus="inspector"){const t=x.topics.includes(state.topic)?state.topic:x.topics.find(v=>bt.has(v));if(!t)return;navigate({topic:t,mode:"papers",record:x.id,page:0,all:false,network:true},{focus})}
 function currentItems(){const k=modeKind[state.mode],m=memberships.get(state.topic);if(state.network){const a=state.record;return [...new Set((byEdge.get(a)||[]).map(e=>e.sourcePublicationId===a?e.targetPublicationId:e.sourcePublicationId))].filter(id=>id!==a&&bp.has(id)).map(id=>bp.get(id)).sort((a,b)=>b.year-a.year||a.title.localeCompare(b.title))}
  if(k==="topic")return state.all?[...ts].sort((a,b)=>a.slug===state.topic?-1:b.slug===state.topic?1:label(a).localeCompare(label(b))):neighbors.get(state.topic).map(v=>v.x);
  return k==="question"?m.q:[...m.p].sort((a,b)=>b.year-a.year||a.title.localeCompare(b.title));
 }
 function filteredItems(){const k=modeKind[state.mode];return currentItems().filter(x=>!filter||norm([title(x,k),meta(x,k),x.doi].filter(Boolean).join(" ")).includes(filter))}
 function changePage(d){state.page=Math.max(0,state.page+d);resetView();render();(d>0?nextPage:prevPage).focus()}
 function openRecord(k,x,focus="inspector"){if(k==="topic"){navigate({topic:x.slug,mode:"topics",record:null,page:0,all:false},{focus});return}
  const t=x.topics.includes(state.topic)?state.topic:x.topics.find(s=>bt.has(s));if(!t)return;const mode=k==="question"?"questions":"papers",m=memberships.get(t),items=k==="question"?m.q:[...m.p].sort((a,b)=>b.year-a.year||a.title.localeCompare(b.title));navigate({topic:t,mode,record:key(x,k),page:Math.max(0,Math.floor(items.indexOf(x)/pageSize)),all:false},{focus:"inspector"})
 }
 function selectRecord(x,k,source="directory"){const focus=source==="graph"?"hub":"inspector";if(state.network&&k==="paper"){trace(x,focus);return}if(k==="topic"&&x.slug!==state.topic){openRecord(k,x,focus);return}state.record=key(x,k);updateSelection();show(x,k);updateShare();focusDetails()}
 function updateShare(){const u=new URL(location.href);u.searchParams.set("topic",state.topic);u.searchParams.set("view",state.mode);if(state.record)u.searchParams.set("record",state.record);else u.searchParams.delete("record");if(state.all)u.searchParams.set("scope","all");else u.searchParams.delete("scope");if(state.network)u.searchParams.set("network","1");else u.searchParams.delete("network");share.href=u.pathname+u.search}
 function updateSelection(){for(const [id,refs] of nodeRefs){const on=id===(state.record||"topic:"+state.topic);for(const v of refs)v.setAttribute("aria-pressed",String(on))}}
 function section(name){const s=el("section",undefined,"km-inspector-section");s.append(el("h4",name));inspector.append(s);return s}
 function entry(parent,name,detail,action,destination){const row=el("div",undefined,"km-inspector-entry");const a=action?button(name,action):link(name,destination);row.append(a);if(detail)row.append(el("p",detail));parent.append(row);return row}
 function show(x,k){inspector.replaceChildren();const eyebrow=el("p",kindName(k),"km-eyebrow"),h=el("h3",title(x,k));h.tabIndex=-1;inspector.append(eyebrow,h);
  const primary=el("div",undefined,"km-inspector-actions");primary.append(link(k==="topic"?L("Search this subject","ابحث في هذا الموضوع"):k==="question"?L("Read the guide","اقرأ الدليل"):L("View publication","عرض البحث"),url(x,k),"km-primary-link"));inspector.append(primary);
  if(k==="topic"){const m=memberships.get(x.slug),r=neighbors.get(x.slug);inspector.append(el("p",nameCount(m.q.length,m.p.length),"km-inspector-meta"));
   for(const [mode,count,name] of [["questions",m.q.length,L("Explore connections","استكشف الصلات")],["papers",m.p.length,L("Explore evidence","استكشف الأدلة")]]){const b=button(name+" ("+count+")",()=>navigate({topic:x.slug,mode,record:null,page:0,all:false},{focus:"mode"}));b.disabled=!count;primary.append(b)}
   const s=section(L("Strongest documented overlaps","أقوى التداخلات الموثقة"));s.append(el("p",L("Ranked by the proportion of shared indexed papers and guides, not causal influence.","الترتيب وفق نسبة الأبحاث والأدلة المشتركة المفهرسة، لا التأثير السببي.")));
   for(const t of r.slice(0,6)){const row=entry(s,label(t.x),nameCount(t.q.length,t.p.length),()=>openRecord("topic",t.x));const d=el("details"),sum=el("summary",L("See shared records","عرض السجلات المشتركة"));d.append(sum);for(const v of [...t.q.map(x=>({x,k:"question"})),...t.p.map(x=>({x,k:"paper"}))]){const a=link(title(v.x,v.k),url(v.x,v.k));a.className="km-shared-record";d.append(a)}row.append(d)}
   if(!r.length)s.append(el("p",L("No shared indexed records.","لا سجلات مشتركة مفهرسة.")));
  }
  if(k==="question"){inspector.append(el("p",ar?x.arDescription:x.description));const b=bs.get(x.key);if(b){const p=el("p",b.relationship,"km-inspector-meta");p.lang="en";inspector.append(p);const s=section(L("Scope and limitations","النطاق والحدود"));const lim=el("p",b.limitations);lim.lang="en";s.append(lim)}
   const s=section(L("Supporting sources","المصادر الداعمة"));for(const e of x.evidence)entry(s,e.title,e.type,null,e.url);
  }
  if(k==="paper"){const b=bib.get(x.id);inspector.append(el("p",[x.year,b?.venue].filter(Boolean).join(" · "),"km-inspector-meta"));if(b?.authors?.length)inspector.append(el("p",b.authors.join("; ")));if(x.doi)primary.append(link("DOI "+x.doi,"https://doi.org/"+x.doi));const canTrace=(byEdge.get(x.id)||[]).some(e=>bp.has(e.sourcePublicationId===x.id?e.targetPublicationId:e.sourcePublicationId));if(!state.network){const tr=button(L("Trace citation network","تتبع شبكة الاستشهادات"),()=>trace(x));tr.disabled=!canTrace;primary.append(tr)}else primary.append(button(L("Return to subject evidence","العودة إلى أدلة الموضوع"),()=>openRecord("paper",x)));const s=section(L("Recorded citation and reference relationships","علاقات الاستشهاد والمراجع المسجلة"));s.append(el("p",L("Conservative title/year or DOI matches and shared references; not a comprehensive citation index.","مطابقات محافظة للعناوين والسنوات أو معرفات DOI ومراجع مشتركة؛ ليست فهرس استشهادات شاملاً.")));
   const edges=byEdge.get(x.id)||[];for(const e of edges){const outgoing=e.sourcePublicationId===x.id,other=bp.get(outgoing?e.targetPublicationId:e.sourcePublicationId),dest=outgoing?e.target:e.source,external=ext.get(String(dest).replace(/^https?:\/\/doi\.org\//,""));const direction=e.relation==="bibliographicCoupling"?"":outgoing?L(" · outgoing"," · صادر"):L(" · incoming"," · وارد");entry(s,other?.title||external?.title||dest,relation(e)+direction,other?()=>state.network?trace(other):openRecord("paper",other):null,other?.url||dest)}
   if(!edges.length)s.append(el("p",L("No relationship recorded in this index.","لا علاقة مسجلة في هذا الفهرس.")));
  }
  if(k!=="topic"){const s=section(L("Indexed subjects","الموضوعات المفهرسة"));for(const slug of x.topics){const t=bt.get(slug);if(t)entry(s,label(t),null,()=>openRecord("topic",t))}}
  status.textContent=L("Selected: ","المحدد: ")+title(x,k)
 }
 function lines(text,max=24,limit=3){const out=[];let line="";for(const w of String(text).split(/\s+/)){if(line&&line.length+w.length+1>max){out.push(line);line=w}else line+=(line?" ":"")+w}if(line)out.push(line);if(out.length>limit){out.length=limit;out[limit-1]=out[limit-1].replace(/…$/,"")+"…"}return out}
 function addRef(id,g){if(!nodeRefs.has(id))nodeRefs.set(id,[]);nodeRefs.get(id).push(g)}
 function graphNode(x,k,pos,isHub=false,detail=""){const id=isHub&&k==="topic"?"topic:"+x.slug:key(x,k),name=title(x,k),g=svg("g",{role:"button",tabindex:0,"aria-label":name+(detail?", "+detail:""),"aria-pressed":"false","data-node-key":key(x,k),class:"km-node"+(isHub?" km-hub":"")});const width=isHub?254:242,height=isHub?116:88;
  g.append(svg("title",{},name+(detail?" — "+detail:"")),svg("rect",{x:pos.x-width/2,y:pos.y-height/2,width,height,rx:12,class:"km-node-box"}));
  const type=svg("text",{x:pos.x,y:pos.y-height/2+16,"text-anchor":"middle",class:"km-node-type"},isHub?(k==="paper"?L("FOCUS PUBLICATION","البحث المحوري"):L("FOCUS SUBJECT","الموضوع المحوري")):kindName(k));g.append(type);
  const ll=lines(name,isHub?25:28,isHub?3:2),start=pos.y-(ll.length-1)*9+(isHub?-2:-1);
  const t=svg("text",{x:pos.x,y:start,"text-anchor":"middle",class:"km-node-title",direction:ar&&k!=="paper"?"rtl":"ltr"});ll.forEach((v,i)=>t.append(svg("tspan",{x:pos.x,dy:i?18:0},v)));g.append(t);
  let note=isHub?(k==="paper"?String(x.year):meta(x,"topic")):detail|| (k==="paper"?String(x.year):"");if(note.length>35)note=note.slice(0,32)+"…";if(note)g.append(svg("text",{x:pos.x,y:pos.y+height/2-12,"text-anchor":"middle",class:"km-node-meta"},note));
  const choose=()=>{if(isHub){state.record=k==="paper"?x.id:null;show(x,k);updateSelection();updateShare();focusDetails()}else selectRecord(x,k,"graph")};g.addEventListener("click",choose);g.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();choose()}});
  addRef(id,g);return g
 }
 function draw(t,k,visible){nodeRefs=new Map();const half=Math.ceil(visible.length/2),rows=Math.max(1,half,visible.length-half);
  W=compact?340:960;H=compact?Math.max(200,174+visible.length*104):Math.max(350,rows*104+48);
  graph=svg("svg",{viewBox:"0 0 "+W+" "+H,role:"group","aria-label":L("Named scientific relationship map","خريطة العلاقات العلمية المسماة"),"data-atlas-scale":state.mode,class:"km-graph"});
  const center=compact?{x:180,y:70}:{x:480,y:H/2};
  const points=visible.map((x,i)=>compact?{x:196,y:174+i*104}:{x:i<half?143:817,y:((i<half?i:i-half)+.5)*104+(H-rows*104)/2});
  const hub=state.network?bp.get(state.record):t,hk=state.network?"paper":"topic";
  const edges=svg("g",{"aria-hidden":"true",class:"km-edges"});
  const defs=svg("defs"),markerId="km-arrow-"+instance;
  const marker=svg("marker",{id:markerId,viewBox:"0 0 10 10",refX:9,refY:5,markerWidth:6,markerHeight:6,orient:"auto-start-reverse"});marker.append(svg("path",{d:"M0 0L10 5L0 10Z",class:"km-arrow"}));defs.append(marker);graph.append(defs);
  visible.forEach((x,i)=>{const p=points[i],s=k==="topic"?shared(t.slug,x.slug):null;if(k==="topic"&&!s.n)return;
   const left=p.x<center.x,from=center.x+(left?-127:127),to=p.x+(left?121:-121);
   const d=compact?"M53 "+center.y+" H18 V"+p.y+" H75":"M"+from+" "+center.y+" C"+(from+(left?-34:34))+" "+center.y+" "+(to+(left?34:-34))+" "+p.y+" "+to+" "+p.y;
   const attrs={d,fill:"none",class:"km-edge","stroke-width":k==="topic"?1.2+3*s.score:1.5};
   if(state.network){const ee=networkEdges(hub.id,x.id),out=ee.some(e=>e.relation!=="bibliographicCoupling"&&e.sourcePublicationId===hub.id),inc=ee.some(e=>e.relation!=="bibliographicCoupling"&&e.targetPublicationId===hub.id);if(out)attrs["marker-end"]="url(#"+markerId+")";if(inc)attrs["marker-start"]="url(#"+markerId+")";if(!out&&!inc)attrs["stroke-dasharray"]="5 5";attrs["stroke-width"]=2}
   const edge=svg("path",attrs);if(state.network)edge.append(svg("title",{},networkLabel(hub.id,x.id)));edges.append(edge);
  });graph.append(edges);
  graph.append(graphNode(hub,hk,center,true));
  visible.forEach((x,i)=>{const s=k==="topic"?shared(t.slug,x.slug):null;graph.append(graphNode(x,k,points[i],false,state.network?networkLabel(hub.id,x.id):k==="topic"?nameCount(s.q.length,s.p.length):k==="paper"?String(x.year):""))});
  viewport.replaceChildren(graph);setView()
 }
 function render(){
  topic.value=state.topic;scale.value=state.mode;back.disabled=!history.length;
  const t=bt.get(state.topic),k=modeKind[state.mode],m=memberships.get(t.slug);
  summary.textContent=L("Current subject: ","الموضوع الحالي: ")+label(t)+" · "+nameCount(m.q.length,m.p.length);
  for(const b of counts.querySelectorAll("button"))b.setAttribute("aria-pressed",String(b.dataset.mode===k));
  const raw=filteredItems(),items=k==="topic"?raw.filter(x=>x.slug!==t.slug):raw;const maxPage=Math.max(0,Math.ceil(items.length/pageSize)-1);state.page=Math.min(state.page,maxPage);const start=state.page*pageSize,visible=items.slice(start,start+pageSize);
  graphTitle.textContent=state.network?L("Publication citation network","شبكة استشهادات البحث"):k==="topic"?L("Subject relationships","علاقات الموضوعات"):k==="question"?L("Research connections","الصلات البحثية"):L("Publication evidence","الأدلة البحثية");
  graphSub.textContent=state.network?L("Follow a linked publication to trace its own recorded relationships.","اتبع بحثاً مرتبطاً لتتبع علاقاته المسجلة."):k==="topic"?L("Select a named subject to follow its evidence.","اختر موضوعاً باسمه لتتبع أدلته."):L("Select a record to examine its sources and context.","اختر سجلاً لفحص مصادره وسياقه.");
  draw(t,k,visible);
  legend.replaceChildren(el("span",L("● Focus subject","● الموضوع المحوري")),el("span",k==="topic"?L("Line = shared indexed papers or guides","الخط = أبحاث أو أدلة مشتركة"):L("Line = indexed subject membership","الخط = انتماء إلى موضوع مفهرس")));
  if(state.network){legend.replaceChildren(el("span",L("Arrow = recorded citation direction","السهم = اتجاه الاستشهاد المسجل")),el("span",L("Dashed line = shared references","خط متقطع = مراجع مشتركة")),el("span",L("Internal indexed publications only; external references are in the inspector.","الأبحاث الداخلية المفهرسة فقط؛ المراجع الخارجية في العارض.")))}
  if(k==="topic"){const toggle=button(state.all?L("Related only","المرتبط فقط"):L("All subjects","كل الموضوعات"),()=>navigate({all:!state.all,page:0,record:null}));legend.append(toggle)}
  dirLabel.textContent=modeName(k);dirStatus.textContent=(items.length?start+1:0)+"–"+Math.min(start+pageSize,items.length)+" / "+items.length;
  buttons.replaceChildren();for(const x of visible){const id=key(x,k),b=button("",()=>selectRecord(x,k),"km-record");b.setAttribute("aria-pressed","false");b.append(el("strong",title(x,k)),el("span",state.network?networkLabel(state.record,x.id):k==="topic"?nameCount(shared(t.slug,x.slug).q.length,shared(t.slug,x.slug).p.length):meta(x,k)));addRef(id,b);buttons.append(b)}
  if(!visible.length)buttons.append(el("p",L("No matching records in this view. Choose another subject or clear the filter.","لا سجلات مطابقة في هذا العرض. اختر موضوعاً آخر أو امسح التصفية.")));
  prevPage.disabled=state.page===0;nextPage.disabled=state.page>=maxPage;pageLabel.textContent=(state.page+1)+" / "+(maxPage+1);
  list.replaceChildren();for(const x of raw){const li=el("li");li.append(link(title(x,k),url(x,k)));list.append(li)}
  const chosen=state.record&&lookup[k].get(state.record);if(chosen&&(state.network||k==="topic"||chosen.topics.includes(t.slug)))show(chosen,k);else{state.record=null;show(t,"topic")}
  updateSelection();updateShare();method.textContent=L("Connections are based on indexed records and subject membership, not causal influence. The publication inspector distinguishes citations from shared references.","تستند الصلات إلى السجلات المفهرسة والانتماء الموضوعي، ولا تعني التأثير السببي. يميز عارض الأبحاث بين الاستشهادات والمراجع المشتركة.")
 }
 topic.addEventListener("change",()=>navigate({topic:topic.value,record:null,page:0,all:false}));scale.addEventListener("change",()=>navigate({mode:scale.value,record:null,page:0,all:false}));dirFilter.addEventListener("input",()=>{filter=norm(dirFilter.value);state.page=0;resetView();render()});
 search.addEventListener("input",()=>{const q=norm(search.value),words=q.split(/\s+/).filter(Boolean);hits.replaceChildren();hits.hidden=!q;if(!q)return;const matches=searchRecords.filter(r=>words.every(w=>r.hay.includes(w))).sort((a,b)=>Number(norm(title(b.x,b.k)).startsWith(q))-Number(norm(title(a.x,a.k)).startsWith(q)));if(matches.length)hits.append(el("p",L("Showing ","عرض ")+Math.min(matches.length,10)+" / "+matches.length+L(" matches"," نتائج"),"km-search-count"));for(const r of matches.slice(0,10)){const b=button("",()=>{search.value="";hits.hidden=true;openRecord(r.k,r.x)});b.append(el("strong",title(r.x,r.k)),el("span",kindName(r.k)+" · "+meta(r.x,r.k)));hits.append(b)}if(!matches.length)hits.append(el("p",L("No matching records.","لا سجلات مطابقة.")))});
 search.addEventListener("keydown",e=>{if(e.key==="Escape")hits.hidden=true;else if(e.key==="Enter"){e.preventDefault();hits.querySelector("button")?.click()}else if(e.key==="ArrowDown"){e.preventDefault();hits.querySelector("button")?.focus()}});searchBox.addEventListener("focusout",()=>queueMicrotask(()=>{if(!searchBox.contains(document.activeElement))hits.hidden=true}));search.addEventListener("focus",()=>{if(search.value.trim()&&hits.childElementCount)hits.hidden=false});
 if(params.get("scope")==="all"&&state.mode==="topics")state.all=true;
 if(params.get("network")==="1"&&state.mode==="papers"&&bp.has(state.record))state.network=true;
 if(state.record){const all=currentItems();const i=all.findIndex(x=>key(x,modeKind[state.mode])===state.record);if(i>=0)state.page=Math.floor(i/pageSize)}
 render();controls.hidden=false;if(typeof ResizeObserver!=="undefined")new ResizeObserver(()=>{const next=host.clientWidth<690;if(next!==compact){const offset=state.page*pageSize;compact=next;pageSize=compact?4:8;state.page=Math.floor(offset/pageSize);resetView();render()}}).observe(host);const fallback=host.querySelector("[data-field-fallback]");if(fallback)fallback.hidden=true;
}
}).catch(e=>{console.warn("Knowledge map unavailable; static links remain available.",e)});
})();
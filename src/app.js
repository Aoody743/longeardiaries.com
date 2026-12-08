import { mountGlobe } from './globe.js';
import { createPublicPages } from './storybook.js';
import { marked } from './vendor/marked.esm.js';
import DOMPurify from './vendor/purify.es.mjs';

const app=document.querySelector('#app');
const hostedDemo=Boolean(window.LONGEAR_HOSTED_DEMO);
const escape=(s='')=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const md=s=>DOMPurify.sanitize(marked.parse(s||''),{FORBID_TAGS:['img','iframe','style'],FORBID_ATTR:['style']});
const icons={arrow:'M5 12h14m-6-6 6 6-6 6',external:'M6 18 18 6M6 6h12v12',search:'m20 20-5-5M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0',leaf:'M20 4C7 2 2 9 6 16s17 2 14-12ZM5 20 16 9',globe:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18Z',pin:'M19 10c0 6-7 11-7 11S5 16 5 10a7 7 0 1 1 14 0Z M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',book:'M12 6c-3-3-7-3-10-1v15c3-2 7-2 10 1m0-15c3-3 7-3 10-1v15c-3-2-7-2-10 1V6Z',heart:'M20 5c-3-3-7-1-8 2-1-3-5-5-8-2-5 5 8 15 8 15S25 10 20 5Z',plus:'M12 5v14M5 12h14',close:'m6 6 12 12M6 18 18 6',mail:'M3 5h18v14H3V5Zm0 0 9 8 9-8',calendar:'M5 5h14v16H5V5ZM8 2v6m8-6v6M5 11h14',check:'m5 12 4 4L19 6',download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',rotate:'M3 10a9 9 0 1 1 2 8M3 4v6h6',people:'M8 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM1 21v-3c0-6 14-6 14 0v3M17 4c5 0 5 7 0 7m1 3c5 1 5 4 5 7',spark:'m12 2 2.8 7.2L22 12l-7.2 2.8L12 22l-2.8-7.2L2 12l7.2-2.8L12 2Z'};
Object.assign(icons,{pause:'M9 5v14M15 5v14',play:'m8 4 12 8-12 8V4Z',pen:'m5 19 2-6L18 2l4 4L11 17l-6 2ZM14 6l4 4M3 22h18',sun:'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10ZM12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2'});
const icon=(name,cls='')=>`<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[name]||icons.spark}"/></svg>`;
const arrow=()=>icon('external');
const objectUrls=new Map();
let shownUpload=()=>null;
const IMAGE_FIELDS=new Set(['image','teamPhoto']);
function dataUrlToBlob(value){
  const comma=value.indexOf(',');
  const mime=(value.slice(0,comma).match(/^data:(.*?)(?:;base64)?$/)||[])[1]||'image/png';
  const binary=atob(value.slice(comma+1).replace(/\s/g,''));
  const bytes=new Uint8Array(binary.length);
  for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
  return new Blob([bytes],{type:mime});
}
function allowedImagePath(value){
  const image=String(value||'').trim();
  if(!image)return true;
  if(/^(assets\/|uploads\/)/.test(image))return true;
  if(/^data:image\/(?:png|jpe?g|webp);base64,/i.test(image))return true;
  return false;
}
function displaySrc(src){
  const value=String(src||'').trim();
  if(!value)return 'assets/expedition-hero.png';
  const path=value.startsWith('/uploads/')?value.slice(1):value;
  if(path.startsWith('assets/'))return path;
  if(path.startsWith('uploads/')){const local=shownUpload(path);if(local)return local;return hostedDemo?'assets/expedition-hero.png':path;}
  if(/^data:image\/(?:png|jpe?g|webp);base64,/i.test(value)){
    const cached=objectUrls.get(value);
    if(cached)return cached;
    try{const url=URL.createObjectURL(dataUrlToBlob(value));objectUrls.set(value,url);return url;}catch{return 'assets/expedition-hero.png';}
  }
  // Reject computer paths like /Users/... so broken local files never become image URLs.
  return 'assets/expedition-hero.png';
}
const image=(src,alt,cls='',eager=false)=>`<img src="${escape(displaySrc(src))}" alt="${escape(alt)}" class="${cls}" loading="${eager?'eager':'lazy'}" decoding="async">`;
function tag(text,cls=''){return `<span class="tag ${cls}">${escape(text)}</span>`;}
function kicker(text){return `<span class="eyebrow">${text}</span>`;}
let state,member=null,inbox=[],world=null,adminTab='overview',requestId=0,toastTimer;
let filter='All',query='';
function toast(text){const box=document.querySelector('#toast');box.textContent=text;box.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>box.classList.remove('show'),4200);}
async function api(path,method='GET',data){if(hostedDemo)return (await import('./demo-api.js')).demoApi(path,method,data);const r=await fetch(path,{method,headers:data?{'Content-Type':'application/json'}:{},body:data?JSON.stringify(data):undefined});let result;try{result=await r.json();}catch{throw Error('The field office returned an unreadable response.');}if(!r.ok)throw Error(result.error||'This request could not be completed.');return result;}
async function loadPublic(){state=await api('/api/content');}
async function persistDataImages(node,seen=new Set()){
  if(!node||typeof node!=='object'||seen.has(node))return false;
  seen.add(node);
  let changed=false;
  const entries=Array.isArray(node)?node.entries():Object.entries(node);
  for(const [key,value] of entries){
    if(!Array.isArray(node)&&IMAGE_FIELDS.has(key)&&typeof value==='string'&&value.startsWith('data:image/')){
      const comma=value.indexOf(',');
      const result=await api('/api/admin/upload','POST',{data:comma>=0?value.slice(comma+1):''});
      node[key]=result.url;changed=true;
    }else if(value&&typeof value==='object')changed=await persistDataImages(value,seen)||changed;
  }
  return changed;
}
function assertImagePaths(node,seen=new Set()){
  if(!node||typeof node!=='object'||seen.has(node))return;
  seen.add(node);
  if(Array.isArray(node)){for(const item of node)assertImagePaths(item,seen);return;}
  for(const [key,value] of Object.entries(node)){
    if(IMAGE_FIELDS.has(key)&&!allowedImagePath(value))throw Error('Use Upload illustration, or an assets/… / uploads/… image path. Computer file paths like /Users/… cannot be saved.');
    if(value&&typeof value==='object')assertImagePaths(value,seen);
  }
}
async function save(){await persistDataImages(state);assertImagePaths(state);state=await api('/api/admin/state','PUT',state);}
const published=key=>(state[key]||[]).filter(x=>x.published!==false&&!x.archived);
function field(name,label,type='text',value='',required=false){return `<label>${label}<input name="${name}" type="${type}" value="${escape(value)}" ${required?'required':''} ${type==='number'?'step="any"':''}></label>`;}
function select(name,label,options,value){return `<label>${label}<select name="${name}">${options.map(o=>`<option ${o===value?'selected':''}>${escape(o)}</option>`).join('')}</select></label>`;}
function checkbox(name,label,checked=false){return `<label class="checkbox"><input type="checkbox" name="${name}" ${checked?'checked':''}><span>${label}</span></label>`;}
function loginPage(){return `<section class="page-shell login-layout"><div>${kicker('LONGEAR DIARIES')}<h1>Field office</h1><p>Manage species journals, events and community stories.</p>${hostedDemo?'<p class="office-note">This is a front-end demo. Sign in with any email and password to explore the editing tools — everything stays in this browser and no live content is changed.</p>':''}${icon('book')}</div><form class="contact-form" id="loginForm"><h2>Sign in</h2>${field('email','Email address','email','',true)}${field('password','Password','password','',true)}<p class="form-error" role="alert"></p><button class="btn btn-primary">Sign in ${arrow()}</button>${hostedDemo?'<small class="form-caption">Demo sandbox — any email and password opens the office in this browser.</small>':''}</form></section>`;}
function officePage(){const tabs=[['overview','globe','Overview'],['species','book','Species & diaries'],['stories','heart','Volunteer stories'],['events','calendar','Events'],['team','people','Team profiles'],['partners','leaf','Partners'],['members','people','Accounts'],['inbox','mail','Inbox'],['settings','leaf','Settings']];return `<section class="office-shell"><aside class="office-sidebar"><a class="office-label" href="#admin">${icon('book')} FIELD OFFICE</a><div class="office-user"><span>${escape(member.name[0])}</span><div><strong>${escape(member.name)}</strong><small>${escape(member.role)} · ${hostedDemo?'Demo workspace':'Cloud workspace'}</small></div></div><nav aria-label="Office sections">${tabs.filter(x=>member.role==='admin'||x[0]!=='members').map(([id,i,text])=>`<button data-tab="${id}" class="${adminTab===id?'active':''}">${icon(i)}${text}${id==='inbox'?`<small>${inbox.filter(x=>x.status==='new').length}</small>`:''}</button>`).join('')}</nav><div class="office-bottom"><a href="#home">← Return to the little world</a><button data-action="logout">Sign out</button></div></aside><div class="office-content">${officeContent()}</div></section>`;}
function officeHead(label,title,action=''){return `<div class="office-heading"><div>${kicker(label)}<h1>${title}</h1></div>${action}</div>`;}
function addButton(key,text){return `<button class="btn btn-primary" data-edit="${key}" data-id="new">${icon('plus')}${text}</button>`;}
function officeTeam(){
  const people=(state.team||[]).slice().sort((a,b)=>(+a.order||0)-(+b.order||0));
  return `${officeHead('OUR TEAM · PUBLIC PROFILES','Team profiles',addButton('team','Add profile'))}<p class="office-note">Set the name, position, introduction and portrait for each person. Use the arrows or Display order to arrange the page. Sign-in accounts are managed separately.</p><div class="office-records">${people.map((p,i)=>`<article class="office-record"><div class="team-order"><button data-team-move="${escape(p.id)}" data-direction="-1" aria-label="Move ${escape(p.name)} up" ${i===0?'disabled':''}>↑</button><span>${i+1}</span><button data-team-move="${escape(p.id)}" data-direction="1" aria-label="Move ${escape(p.name)} down" ${i===people.length-1?'disabled':''}>↓</button></div>${p.image?image(p.image,p.name):`<span class="record-avatar">${escape(p.name[0])}</span>`}<div><h3>${escape(p.name)}</h3><p>${escape(p.title)}</p>${tag(p.public!==false?'Visible':'Hidden',p.public!==false?'green':'sample')} ${p.example?tag('Demo','sample'):''}</div><div class="record-actions"><button class="btn btn-outline btn-small" data-edit="team" data-id="${escape(p.id)}">Edit ${arrow()}</button></div></article>`).join('')||'<p class="paper-card">No public team profiles yet.</p>'}</div>`;
}
function officeContent(){
  if(adminTab==='team')return officeTeam();
  if(adminTab==='overview')return `${officeHead('YOUR COLLECTION AT A GLANCE','Your collection',addButton('species','Add species'))}<div class="metric-grid">${[[state.species.length,'Species records','globe'],[state.species.reduce((n,s)=>n+s.diary.length,0),'Diary entries','book'],[inbox.filter(x=>x.status==='new').length,'Unread dispatches','mail'],[state.events.length,'Events in the journal','calendar']].map(([n,t,i])=>`<article>${icon(i)}<strong>${n}</strong><span>${t}</span></article>`).join('')}</div><div class="office-welcome"><div>${kicker('SPECIES DIARIES')}<h2>Publish a field journal</h2><p>Add a species, place it on the globe, and write its first chapter. ${hostedDemo?'Published records appear in this browser’s demo collection.':'Published records appear in the public collection immediately.'}</p><button class="text-button" data-tab="species">Open the species journal ${arrow()}</button></div><div class="office-sketch">${icon('book')}</div></div><div class="office-note">${icon('check')} ${hostedDemo?'Front-end demo · changes are saved only in this browser. Return to the little world to preview your collection.':'Saved to this workspace’s local files. Every edit retains a previous version.'}</div>`;
  if(['species','stories','events','partners','members'].includes(adminTab)){
    const key=adminTab;const titles={species:['THE LIVING COLLECTION','Species & diaries','Add species'],stories:['THE COMMUNITY COLLECTION','Volunteer stories','Add story'],events:['GATHERINGS & FIELD DAYS','Events','Add event'],partners:['ALLIED ORGANIZATIONS','Partners','Add partner'],members:['SIGN-IN & PERMISSIONS','Accounts','Add account']};const [label,title,add]=titles[key];
    return `${officeHead(label,title,addButton(key,add))}<div class="office-records">${(state[key]||[]).map(s=>`<article class="office-record">${key==='members'?`<span class="record-avatar">${escape(s.name[0])}</span>`:key==='partners'?`<span class="record-avatar">${icon('leaf')}</span>`:image(s.image,s.name||s.title)}<div><h3>${escape(s.name||s.title)}</h3><p>${escape(key==='species'?s.scientific:key==='members'?s.email:s.location||s.author||'')}</p>${tag(key==='members'?(s.active?'Active':'Inactive'):s.archived?'Archived':s.published?'Published':'Draft',s.published||s.active?'green':'sample')}</div><div class="record-actions">${key==='species'?`<small>${s.diary.length} ${s.diary.length===1?'entry':'entries'}</small>`:''}<button class="btn btn-outline btn-small" data-edit="${key}" data-id="${escape(s.id)}">Edit ${arrow()}</button></div></article>`).join('')||'<div class="empty-state"><h3>A blank page, full of possibility.</h3><p>Add your first record to begin.</p></div>'}</div>`;
  }
  if(adminTab==='inbox')return `${officeHead('CONTACTS, STORIES & RESERVATIONS','The dispatch box.')}<div class="inbox-toolbar"><span>${inbox.length} ${inbox.length===1?'message':'messages'} · ${inbox.filter(x=>x.status==='new').length} unread</span><button class="text-button" data-action="refresh-inbox">Refresh ${icon('rotate')}</button></div><div class="message-list">${inbox.slice().reverse().map(m=>`<article class="message-card ${m.status==='new'?'unread':''}"><div class="meta-line">${tag(m.type)}<small>${escape((m.createdAt||'').slice(0,16).replace('T',' '))} UTC</small></div><h3>${escape(m.subject)}</h3><p class="message-sender">${escape(m.name||'')} &lt;${escape(m.from)}&gt;</p><p class="message-body">${escape(m.text)}</p>${m.location?`<p class="message-sender">Location: ${escape(m.location)}</p>`:''}${m.photoUrl?`<p class="message-sender">Photo reference: ${escape(m.photoUrl)}</p>`:''}${m.storyId?`<button class="btn btn-outline btn-small" data-edit="stories" data-id="${escape(m.storyId)}">Review story draft ${icon('book')}</button>`:''}<div class="card-foot"><span>${hostedDemo?'Saved in this browser’s demo inbox · no email sent':m.delivery==='sent'?'Email delivered':m.delivery==='failed'?'Saved locally · email delivery failed':'Saved in local inbox & email outbox'}</span><button class="text-button" data-message="${escape(m.id||'')}" data-status="${m.status==='new'?'handled':'new'}">${m.status==='new'?'Mark handled':'Mark unread'} ${icon('check')}</button></div></article>`).join('')||'<div class="empty-state"><h3>All quiet in the field.</h3><p>New messages and registrations will appear here.</p></div>'}</div>`;
  return `${officeHead('THE LITTLE DETAILS','Workspace settings')}<form class="contact-form settings-form" id="settingsForm">${field('siteName','Site name','text',state.settings.siteName,true)}${field('email','Office email','email',state.settings.email,true)}${imageFields(state.settings.teamPhoto||'','teamPhoto')}${checkbox('showDemo','Show demo stories, events, team profiles and partners',state.settings.showDemo!==false)}<p class="form-error" role="alert"></p><button class="btn btn-primary">Save settings ${icon('check')}</button></form><div class="paper-card"><h3>Keep every chapter.</h3><p>${hostedDemo?'Explore the editing tools, export your demo collection, or reset this browser’s preview.':'Records and earlier versions stay in this workspace. Download a copy or import data from the previous browser-only prototype.'}</p><div class="hero-actions"><button class="btn btn-outline" data-action="export">Export collection ${icon('download')}</button>${hostedDemo?'<button class="text-button" data-action="reset-demo">Reset demo collection</button>':'<button class="text-button" data-action="import-legacy">Import previous browser data</button>'}</div><p class="source-note">${hostedDemo?'This is a front-end demo. Submissions stay in this browser; no email is sent.':'Mail is stored locally. SMTP delivery can be configured in the server environment when you’re ready.'}</p></div>`;
}
function modal(title,body,wide=false){document.querySelector('#dialog')?.remove();const dialog=document.createElement('dialog');dialog.id='dialog';dialog.setAttribute('aria-label',title);dialog.className='modal '+(wide?'wide':'');dialog.innerHTML=`<div class="modal-head"><div>${kicker('LONGEAR FIELD OFFICE')}<h2>${title}</h2></div><button class="icon-button" data-close aria-label="Close dialog">${icon('close')}</button></div>${body}`;document.body.append(dialog);dialog.showModal();dialog.querySelector('[data-close]').onclick=()=>dialog.close();dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});dialog.addEventListener('close',()=>dialog.remove());return dialog;}
function imageFields(src,name='image'){return `<div class="image-editor">${image(src,'Current illustration')}<div>${field(name,'Image path','text',src)}<label class="upload-button">${icon('plus')} Upload illustration<input id="imageUpload" data-image-field="${escape(name)}" type="file" accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"></label><small>PNG, JPEG or WebP · up to 5 MB</small></div></div>`;}
async function bindImageUpload(root,name='image'){root.querySelector('#imageUpload')?.addEventListener('change',async e=>{const file=e.target.files[0];if(!file)return;const fieldName=e.target.dataset.imageField||name;try{if(/heic|heif/i.test(file.type||file.name||''))throw Error('This photo is in HEIC format. Export it as JPEG or PNG, then upload it again.');if(file.size>5*1024*1024)throw Error('Choose an image smaller than 5 MB.');const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result||'').split(',')[1]||'');reader.onerror=()=>reject(Error('This image could not be read. Try a PNG, JPEG or WebP file.'));reader.readAsDataURL(file);});const result=await api('/api/admin/upload','POST',{data});const input=root.querySelector(`[name="${CSS.escape(fieldName)}"]`);if(!input)throw Error('The illustration could not be attached to this form.');input.value=result.url;const preview=root.querySelector('.image-editor img');if(preview)preview.src=displaySrc(result.url);toast('Illustration added to your workspace.');}catch(err){toast(err.message);}});}
function newId(prefix){return prefix+'-'+crypto.randomUUID().slice(0,8);}
async function editRecord(key,id){
  const existing=id==='new'?null:state[key].find(x=>x.id===id);if(existing)await persistDataImages(existing);const s=existing?structuredClone(existing):{};
  const isSpecies=key==='species',isMember=key==='members',isTeam=key==='team';
  let fields='';
  if(isSpecies){fields=`<div class="editor-tabs"><button type="button" class="active" data-editor-view="profile">Species profile</button><button type="button" data-editor-view="diary">Diary entries <small>${s.diary?.length||0}</small></button></div><div data-editor-panel="profile">${imageFields(s.image||'assets/expedition-hero.png')}<div class="form-grid">${field('name','Species name','text',s.name,true)}${field('scientific','Scientific name','text',s.scientific,true)}${field('slug','URL slug','text',s.slug||'',false)}${field('family','Family','text',s.family)}${field('habitat','Habitat / region','text',s.habitat,true)}${select('biome','Biome',['Desert','Grassland','Rainforest','Taiga','Ocean','Wetland'],s.biome)}${field('latitude','Latitude (regional)','number',s.latitude??0,true)}${field('longitude','Longitude (regional)','number',s.longitude??0,true)}${field('size','Size','text',s.size)}${field('population','Population / source note','text',s.population)}${field('status','Conservation status (editor review)','text',s.status||'Needs review')}${field('location','Location label','text',s.location||s.habitat||'')}</div><label>Profile introduction<textarea name="summary" rows="3">${escape(s.summary||'')}</textarea></label>${field('factNote','Editorial source note','text',s.factNote||'Species facts awaiting editorial review.')}</div><div data-editor-panel="diary" hidden><div class="diary-editor-head"><p>Each entry is kept as its own chapter.</p><button type="button" class="btn btn-outline btn-small" id="addEntry">${icon('plus')}Add an entry</button></div><div id="entryEditors"></div></div>`;}
  else if(isTeam){fields=`<div class="form-grid">${field('name','Full name','text',s.name,true)}${field('title','Position / title','text',s.title,true)}${field('order','Display order','number',s.order??(state.team?.length||0)+1,true)}${field('image','Portrait image path (optional)','text',s.image||'')}</div><label>Introduction<textarea name="bio" rows="5" required>${escape(s.bio||'')}</textarea></label><label class="upload-button">${icon('plus')} Upload portrait<input id="imageUpload" type="file" accept="image/png,image/jpeg,image/webp"></label>${checkbox('public','Show on Our Team',s.public!==false)}${checkbox('example','Demo profile',s.example!==false)}`;}
  else if(key==='partners'){fields=`${field('title','Organization name','text',s.title,true)}<label>Partnership / introduction<textarea name="body" rows="4" required>${escape(s.body||'')}</textarea></label>${checkbox('example','Demo partner',s.example!==false)}`;}
  else if(isMember){fields=`<div class="form-grid">${field('name','Full name','text',s.name,true)}${field('email','Email address','email',s.email,true)}${select('role','Office role',['editor','admin'],s.role||'editor')}${field('title','Public role / title','text',s.title)}${field('password',existing?'New password (leave blank to keep)':'Password (at least 10 characters)','password','',!existing)}</div><label>Short biography<textarea name="bio">${escape(s.bio||'')}</textarea></label>${checkbox('active','Allow this member to sign in',s.active!==false)}`;}
  else {fields=`${imageFields(s.image||'assets/expedition-hero.png')}<div class="form-grid">${field('title','Title','text',s.title,true)}${field('location','Location','text',s.location)}${key==='events'?field('date','Date (e.g. 15 Nov 2026)','text',s.date,true)+select('kind','Event type',['Workshop','Field day','Community','Online lab'],s.kind):field('author','Author / group','text',s.author,true)}</div><div class="markdown-editor"><label>${key==='events'?'Description':'Story in Markdown'}<textarea name="body" id="bodyMarkdown" rows="7" required>${escape(s.body||'')}</textarea></label><div><span class="input-label">LIVE PREVIEW</span><div class="prose markdown-preview" id="bodyPreview">${md(s.body||'Your story will appear here.')}</div></div></div>${checkbox('example','Label as an example record',s.example!==false)}`;}
  const dialog=modal(existing?'Edit this chapter.':'Start a new chapter.',`<form id="recordForm">${fields}${!isMember&&!isTeam?`<div class="publishing-row">${checkbox('published','Published · visible in the public collection',s.published||false)}${checkbox('archived','Archive this record (keep its content)',s.archived||false)}</div>`:''}<p class="form-error" role="alert"></p><div class="editor-footer"><small>${hostedDemo?'Demo changes stay in this browser.':'All previous versions are retained.'}</small><button class="btn btn-primary">Save chapter ${icon('check')}</button></div></form>`,true);
  const form=dialog.querySelector('form');const entries=structuredClone(s.diary||[]);
  function showEntries(){const root=dialog.querySelector('#entryEditors');root.innerHTML=entries.map((e,i)=>`<section class="entry-editor" data-entry-index="${i}"><div class="entry-editor-heading"><strong>CHAPTER ${String(i+1).padStart(2,'0')}</strong><button type="button" class="text-button" data-remove-entry="${i}">Remove from this version ${icon('close')}</button></div><div class="form-grid">${field('entryTitle'+i,'Entry title','text',e.title,true)}${field('entryDate'+i,'Date','text',e.date,true)}</div><div class="markdown-editor"><label>Field note in Markdown<textarea name="entryBody${i}" data-entry-body="${i}" rows="7">${escape(e.body||'')}</textarea></label><div><span class="input-label">LIVE PREVIEW</span><div class="markdown-preview prose" data-entry-preview="${i}">${md(e.body)}</div></div></div>${checkbox('entryExample'+i,'Illustrative / example field note',e.example!==false)}</section>`).join('')||'<p class="office-note">A fresh notebook. Add a first entry when you’re ready.</p>';
    root.querySelectorAll('[data-entry-body]').forEach(ta=>ta.addEventListener('input',()=>root.querySelector(`[data-entry-preview="${ta.dataset.entryBody}"]`).innerHTML=md(ta.value)));
    root.querySelectorAll('[data-remove-entry]').forEach(b=>b.onclick=()=>{readEntries();entries.splice(+b.dataset.removeEntry,1);showEntries();});
  }
  function readEntries(){entries.forEach((e,i)=>{e.title=form.elements['entryTitle'+i]?.value||e.title;e.date=form.elements['entryDate'+i]?.value||e.date;e.body=form.elements['entryBody'+i]?.value??e.body;e.example=!!form.elements['entryExample'+i]?.checked;});}
  if(isSpecies){showEntries();dialog.querySelector('#addEntry').onclick=()=>{readEntries();entries.unshift({id:newId('entry'),title:'Field observation',date:new Intl.DateTimeFormat('en-GB',{day:'2-digit',month:'short',year:'numeric',timeZone:'Asia/Singapore'}).format(new Date()),body:'## Field observation\n\n',example:true});showEntries();};dialog.querySelectorAll('[data-editor-view]').forEach(b=>b.onclick=()=>{dialog.querySelectorAll('[data-editor-view]').forEach(x=>x.classList.toggle('active',x===b));dialog.querySelectorAll('[data-editor-panel]').forEach(x=>x.hidden=x.dataset.editorPanel!==b.dataset.editorView);});}
  dialog.querySelector('#bodyMarkdown')?.addEventListener('input',e=>dialog.querySelector('#bodyPreview').innerHTML=md(e.target.value));bindImageUpload(dialog);
  form.addEventListener('invalid',e=>{const panel=e.target.closest('[data-editor-panel]');if(panel?.hidden)dialog.querySelector(`[data-editor-view="${panel.dataset.editorPanel}"]`)?.click();},true);
  form.onsubmit=async e=>{e.preventDefault();const error=form.querySelector('.form-error'),submit=form.querySelector('[type="submit"]')||form.querySelector('.editor-footer .btn');error.textContent='';submit.disabled=true;
    try{const fd=new FormData(form),p=Object.fromEntries(fd.entries());let record={...s,id:s.id||newId(key),...p};
      for(const k of Object.keys(record))if(k.startsWith('entry'))delete record[k];
      if(isSpecies){readEntries();record.diary=entries;record.latitude=Number(p.latitude);record.longitude=Number(p.longitude);if(Math.abs(record.latitude)>90||Math.abs(record.longitude)>180)throw Error('Please enter a latitude from −90 to 90 and longitude from −180 to 180.');record.slug=(p.slug||p.name).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');if(state.species.some(x=>x.slug===record.slug&&x.id!==record.id))throw Error('That diary address is already in use. Choose a different URL slug.');}
      if(isTeam){record.order=Number(p.order);if(!Number.isFinite(record.order))throw Error('Enter a valid display order.');record.public=fd.has('public');record.example=fd.has('example');record.archived=false;}
      else if(isMember){record.active=fd.has('active');record.public=fd.has('public');record.example=fd.has('example');}
      else{record.published=fd.has('published');record.archived=fd.has('archived');record.example=fd.has('example');}
      const old=structuredClone(state);if(existing)state[key][state[key].findIndex(x=>x.id===id)]=record;else state[key].push(record);
      try{await save();}catch(err){state=old;throw err;}
      dialog.close();await render(false);toast('Changes saved.');
    }catch(err){error.textContent=err.message;}finally{submit.disabled=false;}
  };
}
function registration(eventId){const event=published('events').find(x=>x.id===eventId);if(!event)return;const d=modal('Save your place.',`<p class="dialog-intro">${escape(event.title)}<br><small>${escape(event.date)} · ${escape(event.location)}</small></p><form id="rsvpForm"><div class="form-grid">${field('name','Your name','text','',true)}${field('email','Email address','email','',true)}</div><label>A note for the team (optional)<textarea name="message" rows="3" placeholder="Accessibility needs, questions, or a little hello…"></textarea></label><p class="form-error" role="alert"></p><button class="btn btn-primary">Reserve my place ${arrow()}</button><small class="form-caption">${event.example?'This is an example event. Your registration is saved in the demo inbox.':'We’ll receive your registration in the field office.'}</small></form>`);d.querySelector('form').onsubmit=e=>submitDispatch(e,{type:'Event RSVP',eventId:event.id,subject:'RSVP: '+event.title},d);}
async function submitDispatch(e,extra={},dialog=null){
  e.preventDefault();const form=e.target,btn=form.querySelector('button[type="submit"],button.btn'),error=form.querySelector('.form-error');
  btn.disabled=true;error.textContent='';const values=Object.fromEntries(new FormData(form));
  if(extra.type==='Event RSVP'&&!values.message)values.message='Please reserve a place for me.';
  try{
    const result=await api('/api/contact','POST',{...values,...extra});
    const title=extra.type==='Volunteer story'?'Story submitted':extra.type==='Event RSVP'?'Registration received':'Message received';
    const text=hostedDemo?'Saved in this browser’s demo inbox. No email was sent.':extra.type==='Volunteer story'?'Thank you. The team will review your story before publication.':extra.type==='Event RSVP'?'Your request has been received. The team will contact you with details.':'Thank you for writing to LongEar Diaries.';
    const success=`<div class="submission-success">${icon('check')}<h2>${title}</h2><p>${text}</p>${dialog?'<button class="btn btn-primary" data-close-success>Close</button>':''}</div>`;
    if(dialog){dialog.innerHTML=success;dialog.querySelector('[data-close-success]').onclick=()=>dialog.close();}else form.innerHTML=success;
    toast(result.delivery==='failed'?'Message saved. Email delivery needs attention.':title+'.');
  }catch(err){error.textContent=err.message;btn.disabled=false;}
}
function applyFilter(){let count=0;document.querySelectorAll('.species-card').forEach(c=>{const match=(filter==='All'||c.dataset.biome===filter)&&c.dataset.search.includes(query.toLowerCase());c.hidden=!match;if(match)count++;});const empty=document.querySelector('#speciesEmpty');if(empty)empty.hidden=count!==0;const label=document.querySelector('#collectionCount');if(label)label.textContent=`${count} ${count===1?'journal':'journals'}`;}
function bind(){
  if(hostedDemo)app.querySelectorAll('#contactForm,#storySubmit,#partnerForm').forEach(form=>{const note=document.createElement('p');note.className='form-caption';note.textContent='Demo form · saved only in this browser. No email is sent.';form.append(note);});
  app.querySelectorAll('[data-team-move]').forEach(b=>b.onclick=async()=>{
    const old=structuredClone(state);b.disabled=true;
    try{const list=(state.team||[]).slice().sort((a,b)=>(+a.order||0)-(+b.order||0));const index=list.findIndex(p=>p.id===b.dataset.teamMove),next=index+Number(b.dataset.direction);if(next<0||next>=list.length)return;[list[index],list[next]]=[list[next],list[index]];list.forEach((p,i)=>p.order=i+1);await save();await render(false);toast('Team order saved.');}catch(error){state=old;toast(error.message);b.disabled=false;}
  });
  app.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{filter=b.dataset.filter;app.querySelectorAll('[data-filter]').forEach(x=>{x.classList.toggle('active',x===b);x.setAttribute('aria-pressed',String(x===b));});applyFilter();});
  app.querySelector('#speciesSearch')?.addEventListener('input',e=>{query=e.target.value;applyFilter();});
  app.querySelectorAll('[data-rsvp]').forEach(b=>b.onclick=()=>registration(b.dataset.rsvp));
  app.querySelectorAll('[data-tab]').forEach(b=>b.onclick=async()=>{adminTab=b.dataset.tab;await render(false);});
  app.querySelectorAll('[data-edit]').forEach(b=>b.onclick=async()=>{try{await editRecord(b.dataset.edit,b.dataset.id);}catch(err){toast(err.message);}});
  app.querySelectorAll('[data-message]').forEach(b=>b.onclick=async()=>{try{await api('/api/admin/inbox','PUT',{id:b.dataset.message,status:b.dataset.status});inbox=(await api('/api/admin/inbox')).messages;await render(false);toast('Dispatch updated.');}catch(e){toast(e.message);}});
  app.querySelector('#contactForm')?.addEventListener('submit',e=>submitDispatch(e));
  app.querySelector('#storySubmit')?.addEventListener('submit',e=>submitDispatch(e,{type:'Volunteer story'}));
  app.querySelector('#partnerForm')?.addEventListener('submit',e=>submitDispatch(e,{type:'Partnership inquiry',subject:'Partnership inquiry'}));
  app.querySelector('#loginForm')?.addEventListener('submit',async e=>{e.preventDefault();const form=e.target;form.querySelector('.btn').disabled=true;try{const result=await api('/api/login','POST',Object.fromEntries(new FormData(form)));member=result.member;await render();toast('Welcome to the field office.');}catch(error){form.querySelector('.form-error').textContent=error.message;form.querySelector('.btn').disabled=false;}});
  bindImageUpload(app);
  app.querySelector('#settingsForm')?.addEventListener('submit',async e=>{e.preventDefault();const backup=structuredClone(state);try{Object.assign(state.settings,Object.fromEntries(new FormData(e.target)));state.settings.showDemo=new FormData(e.target).has('showDemo');await save();toast('Settings saved.');}catch(err){state=backup;e.target.querySelector('.form-error').textContent=err.message;}});
  app.querySelectorAll('[data-action]').forEach(b=>b.addEventListener('click',async e=>{const action=b.dataset.action;
    if(action==='read-entries'){e.preventDefault();document.querySelector('#fieldEntries')?.scrollIntoView({behavior:'smooth'});}
    if(action==='copy'){try{await navigator.clipboard.writeText(location.href);toast('Diary link copied.');}catch{toast('Copy this page’s address to share the diary.');}}
    if(action==='clear-filters'){filter='All';query='';await render(false);}

    if(action==='reset-demo'){await api('/api/demo/reset','POST',{});state=await api('/api/admin/state');inbox=[];await render(false);toast('Your demo collection has been reset.');}
    if(action==='logout'){await api('/api/logout','POST',{});member=null;await loadPublic();await render();toast('The field office is closed for now.');}
    if(action==='refresh-inbox'){try{inbox=(await api('/api/admin/inbox')).messages;await render(false);toast('Dispatch box refreshed.');}catch(err){toast(err.message);}}
    if(action==='export'){const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));link.download='longear-collection.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);}
    if(action==='import-legacy'){try{const legacy=JSON.parse(localStorage.getItem('longear-diaries-local-v1')||'null');if(!legacy)throw Error('No previous collection was found in this browser.');const result=await api('/api/admin/import-legacy','POST',{legacy});state=result.content;await render(false);toast(`${result.imported} records imported. Conflicting versions are retained as drafts; original browser data is untouched.`);}catch(err){toast(err.message);}}
  }));
  if(document.querySelector('#speciesGrid'))applyFilter();
}
async function render(scroll=true){
  const thisRequest=++requestId;world?.dispose();world=null;
  const route=decodeURIComponent(location.hash.slice(1)||'home');const page=route.split('/')[0];
  document.body.dataset.page=page;document.body.classList.toggle('home-mode',page==='home');
  if(page==='admin'){
    try{if(!member)member=(await api('/api/session')).member;if(member){const values=await Promise.all([api('/api/admin/state'),api('/api/admin/inbox')]);state=values[0];inbox=values[1].messages;}}
    catch(err){if(err.message.includes('sign in'))member=null;else toast(err.message);}
  }else{try{await loadPublic();}catch(err){app.innerHTML=`<section class="page-shell empty-state"><h1>The field office is resting.</h1><p>${escape(err.message)}</p><button class="btn btn-primary" onclick="location.reload()">Try again</button></section>`;return;}}
  if(thisRequest!==requestId)return;
  const pages=createPublicPages({state,published,escape,image,icon,md,field,tag,filter,query});
  app.innerHTML=page==='admin'?(member?officePage():loginPage()):page==='species'&&route.includes('/')?pages.speciesDetail(route.slice(8)):(pages[page]||pages.notFound)();
  document.body.classList.toggle('office-mode',page==='admin'&&!!member);
  document.querySelectorAll('[data-nav]').forEach(a=>{a.classList.toggle('active',a.dataset.nav===page);if(a.dataset.nav===page)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
  setMenuOpen(false);
  document.title=`${{home:'Earth',species:'Species Diaries',events:'Events',volunteer:'Volunteer',team:'Our Team',about:'Our Story',partner:'Partner',contact:'Contact',admin:'Field Office'}[page]||'Off the trail'} — LongEar Diaries`;
  bind();
  if(page==='home')world=mountGlobe(document.querySelector('#worldStage'),published('species').map(species=>({...species,image:species.image?displaySrc(species.image):''})));
  if(scroll){window.scrollTo({top:0,behavior:'instant'});document.querySelector('#main-content').focus({preventScroll:true});}
}
function setMenuOpen(open){
  document.querySelector('.main-nav').classList.toggle('open',open);
  const toggle=document.querySelector('#menuToggle');
  toggle.setAttribute('aria-expanded',String(open));
  toggle.setAttribute('aria-label',open?'Close menu':'Open menu');
}
document.querySelector('#menuToggle').addEventListener('click',()=>setMenuOpen(!document.querySelector('.main-nav').classList.contains('open')));
window.addEventListener('hashchange',()=>render());
window.addEventListener('keydown',e=>{if(e.key==='Escape')setMenuOpen(false);});
if(hostedDemo){const demo=await import('./demo-api.js');shownUpload=demo.shownUpload;await demo.prepareUploads();}
await render(false);

document.querySelector('.skip-link').addEventListener('click',e=>{e.preventDefault();document.querySelector('#main-content').focus();});

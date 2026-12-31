// The Study • local case progress, reading and journal
if(window.StudyStore)StudyStore.migrate(state)
const field=state.field??={solved:[],entries:[],marks:[],position:{},volume:3,site:0}
const volumes=['Matthew','Mark','Luke','John','Acts','1 Corinthians'],ids=['Matt','Mark','Luke','John','Acts','1Cor']
const questions=[
 ['What does Tacitus report?','An execution under Pilate','The precise year of the execution',0,'The passage names the official. It does not resolve AD 30 versus AD 33.',4,3,18],
 ['Which comparison tests the disputed wording?','Pliny on worship','Josephus on James',1,'Compare Antiquities 20.9.1 with 18.3.3. Ask which details appear independently of the disputed lines.',0,4,12],
 ['Where does Pliny have first-hand access?','The trial in Jerusalem','His examination of Christians',1,'His correspondence describes people in his province decades later. It can illuminate their practices.',3,4,11],
 ['Which part does Paul present as his own experience?','An appearance to him','The burial itself',0,'Follow the change to first person in verse 8. Distinguish the received account from Paul’s own claim.',2,5,15],
 ['What can the inscription establish?','The charge against Jesus','Pilate’s office in Judea',1,'The stone supplies a name and office. For the charge, compare the trial narrative in John 18.',6,3,18],
 ['Does a matching name settle identity?','No, context still matters','Yes, the name is conclusive',0,'A name supports a possible identification. Compare the object with the person described in John 11.',7,3,11],
 ['What is being dated by the handwriting?','The original trial','The surviving copy',1,'Dating a copy gives evidence for circulation. It cannot give the day of the event described.',1,3,18],
 ['Whose remains were found?','Yehohanan’s','Jesus’s',0,'This find illustrates a Roman practice. Compare it with John 19 while keeping the two individuals distinct.',5,3,19]
]
const sequence=[4,0,1,6,5,7,2,3]
const exhibitPhoto={
 4:{src:'exhibits/pilate-stone.jpg',credit:'Photograph: BRBurton · CC0 · <a href="https://commons.wikimedia.org/wiki/File:Pontius_Pilate_Inscription.JPG" target="_blank" rel="noopener">Wikimedia Commons</a>'},
 5:{src:'exhibits/caiaphas-ossuary.jpg',credit:'Photograph: BRBurton · CC0 · <a href="https://commons.wikimedia.org/wiki/File:Kayafa%27s_Ossuary_3.JPG" target="_blank" rel="noopener">Wikimedia Commons</a>'},
 6:{src:'exhibits/p52-recto.jpg',credit:'Photograph: RylandsImaging, John Rylands Library · CC BY-SA 4.0 · <a href="https://commons.wikimedia.org/wiki/File:JRL19060215_(cropped).jpg" target="_blank" rel="noopener">Wikimedia Commons</a>'}
}
const clean=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
function welcomeCase(){
 $('trail')?.remove()
 if(lab||room)return
 const next=sequence.find(i=>!field.solved.includes(i))
 const b=document.createElement('button');b.id='trail'
 b.textContent=next===undefined?'Review Case File 01  ›':(field.solved.length?'Continue':'Start')+' Case File 01  ·  '+field.solved.length+'/8  ›'
 b.onclick=()=>go(next===undefined?'index':'e'+next)
 document.body.append(b)
}
function studyView(k){
 if(!['index','books','notes','pen','map','reader'].includes(k)&&!/^e[0-7]$/.test(k))return false
 $('back').style.visibility=historyStack.length>1?'visible':'hidden'
 $('caption').textContent=k==='reader'?'Reference shelf  /  KJV':label(k)
 modal.className='wide field';content.style.padding='';modal.scrollTop=0
 if(k==='index')caseIndex()
 else if(k==='map')relief()
 else if(k==='books')shelf()
 else if(k==='reader')readVolume()
 else if(k==='notes'||k==='pen')journal(k)
 else inspectSource(+k[1])
 return true
}
function caseIndex(){
 const done=field.solved.length
 const C=window.STUDY?STUDY.cases.yeshua:{title:'Case File 01 · Yeshua',intro:'',partA:'Part A · The eight sources',partB:'Part B · The six investigations',archive:'Research archive'}
 const A=window.STUDY?STUDY.cases.abraham:{title:"Case File 02 · Abraham's Journey",intro:''}
 content.innerHTML=`<small>${C.title}</small><h2>${C.question||'What can the evidence establish?'}</h2>
 <p>${C.intro}</p>
 <div class="meter"><i style="width:${done*12.5}%"></i></div>
 <p>${done} of 8 sources reviewed · Compare each source with a second witness or object.</p>
 <h3>${C.partA}</h3>
 <div class="grid">${sequence.map((i,j)=>`<button class="pick" onclick="go('e${i}')"><small>${field.solved.includes(i)?'✓ Reviewed':String(j+1).padStart(2,'0')+' / 08'} · ${i<4?'Witness':'Exhibit'}</small><strong>${evidence[i][0]}</strong></button>`).join('')}</div>
 <h3>${C.partB}</h3>
 <div class="grid steps">${(window.STUDY?STUDY.steps:steps.map((name,i)=>({n:i+1,name}))).map((s,i)=>`<button class="pick" onclick="go('s${i+1}')"><small>${window.STUDY?STUDY.stepLabel(i):s}</small><strong>${window.STUDY?s.name:steps[i]}</strong>${window.STUDY&&s.subtitle?`<span>${s.subtitle}</span>`:''}</button>`).join('')}</div>
 <nav><button class="gold" id="verdict">Write your finding</button><button onclick="go('board')">Connect clues</button><button onclick="go('map')">Map</button><button onclick="go('books')">Books</button><button onclick="go('notes')">Journal</button></nav>
 <a class="caseLink" href="./abraham/">✦ &nbsp; ${A.title} · Genesis 11–22 &nbsp; ›</a>
 <p class="muted">${A.intro||''}</p>
 <h3>${C.archive}</h3>
 ${list(['library','pins','search','world'])}`
 $('verdict').onclick=()=>newEntry('My finding','Sources reviewed · '+field.solved.map(i=>evidence[i][0]).join(' / ')+'\n\nMy conclusion\n\nStrongest support\n\nWhat remains uncertain\n')
}
function inspectSource(i){
 const [title,sub,desc,prompt,pageNum,step]=evidence[i],k='e'+i,j=i-3
 const [ask,a,b,answer,why,other,book,ch]=questions[i]
 if(!state.read.includes(k))state.read.push(k)
 save();dossier()
 const photo=exhibitPhoto[i]
 const kind=i<4?'Witness record':photo?'Photograph':'Illustrative reconstruction'
 content.innerHTML=`<div class="split"><section class="specimen"><small>${kind} · ${String(sequence.indexOf(i)+1).padStart(2,'0')} / 08</small>
 ${photo?`<button id="object" aria-label="Magnify exhibit" class="photo real"><img src="${photo.src}" alt="${title}"></button><p class="credit">${photo.credit}</p>`:i>=4?`<button id="object" aria-label="Magnify exhibit" class="photo" style="aspect-ratio:${shapes[j][2]}/${shapes[j][3]};${crop(j)}"></button><p class="credit">AI illustration · lettering is not the real inscription</p>`:`<div class="seal">${['T','J','P','XV'][i]}</div>`}
 <h2>${title}</h2><small>${sub}</small><p>${desc}</p></section>
 <section class="test"><small>Weigh the evidence</small><h2>${ask}</h2><div id="choices"><button class="row">${a}</button><button class="row">${b}</button></div>
 <div id="feedback" aria-live="polite"></div><nav><button id="compare">Compare</button><button id="bookmark"></button><button id="record">Journal</button></nav>
 <section id="contrast" hidden><h3>${evidence[other][0]}</h3><p>${evidence[other][2]}</p>${button('Inspect this source','e'+other)}</section>
 <details><summary>Follow the sources</summary><button class="row" onclick="openVolume(${book},${ch})">${volumes[book]} ${ch}</button>${button('Research page '+pageNum,'p'+pageNum)+button(steps[step-1],'s'+step)+button('Regional map','map')+button('Evidence board','board')}</details></section></div>`
 if($('object'))$('object').onclick=e=>e.currentTarget.classList.toggle('enlarged')
 $('compare').onclick=()=>{$('contrast').hidden=!$('contrast').hidden}
 $('record').onclick=()=>newEntry(title,prompt+'\n\n',k)
 const mark=()=>{$('bookmark').textContent=state.pins.includes(k)?'★ Saved':'☆ Save'}
 mark();$('bookmark').onclick=()=>{state.pins=state.pins.includes(k)?state.pins.filter(x=>x!==k):[...state.pins,k];save();mark()}
 function respond(n){
 const ok=n===answer
 Array.from($('choices').children).forEach((el,j)=>el.className='row'+(n===j?' '+(ok?'yes':'retry'):''))
 if(ok&&!field.solved.includes(i)){field.solved.push(i);save();welcomeCase()}
 const next=sequence.find(x=>!field.solved.includes(x))
 $('feedback').innerHTML=ok?`<p>✓ ${why}</p><button class="gold" onclick="go('${next===undefined?'index':'e'+next}')">${next===undefined?'Review findings':'Next clue'} · ${field.solved.length}/8  ›</button>`:`<p>Look again. ${prompt}</p>`
 welcomeCase();dossier()
 }
 Array.from($('choices').children).forEach((el,n)=>el.onclick=()=>respond(n))
 if(field.solved.includes(i))respond(answer)
}

function saveResearch(k){
 const selection=String(window.getSelection()||'').trim().slice(0,3000)
 newEntry(label(k),(selection?selection+'\n\n':'')+'My observations\n',k)
}
const texts={},bookColors=['#78372d','#244641','#363f57','#59354b','#785127','#29475a']
function shelf(){
 content.innerHTML='<small>Reading room · King James Version</small><h2>Gospels & early witnesses</h2><a class="caseLink" href="./abraham/">✦ &nbsp; Case File 02 · Abraham\'s Journey · Genesis 11–22 &nbsp; ›</a><div class="shelf">'+volumes.map((t,i)=>`<button class="cover" style="--leather:${bookColors[i]}" onclick="openVolume(${i})"><small>K J V</small><strong>${t}</strong><span>✦</span><small>${field.position[i]?'Resume · '+field.position[i]:'Open book'}</small></button>`).join('')+'</div><nav><button onclick="go(\'library\')">Research archive</button><button onclick="go(\'world\')">Perspectives</button><button onclick="go(\'notes\')">Journal</button></nav><details><summary>Saved chapters · '+field.marks.length+'</summary>'+field.marks.map(m=>{const [i,c]=m.split('-');return `<button class="row" onclick="openVolume(${i},${c})">${volumes[i]} ${c}</button>`}).join('')+'</details><p class="credit">Complete books from Hive Scribe · KJV, eBible.org eng-kjv. Brackets mark supplied words.</p>'
}
function openVolume(i,ch,v){
 field.volume=i;field.position[i]=ch||field.position[i]||1;field.verse=v||0;save()
 if(historyStack.at(-1)==='reader')show('reader');else go('reader')
}
async function readVolume(){
 const i=field.volume,c=field.position[i],mark=i+'-'+c,ref=volumes[i]+' '+c
 content.innerHTML='<div id="binding">Opening '+ref+'…</div>'
 const host=$('binding')
 try{
 if(!texts[i]){const r=await fetch('shelf/'+ids[i]+'.json');if(!r.ok)throw Error();texts[i]=await r.json()}
 if(!host.isConnected)return
 const book=texts[i],chapter=book[c],chosen=new Set()
 host.innerHTML=`<nav><button onclick="go('books')">Books</button><button id="prev" ${c==1?'disabled':''}>‹</button><select aria-label="Chapter" id="chapter">${Object.keys(book).map(n=>`<option ${n==c?'selected':''} value="${n}">${volumes[i]} ${n}</option>`).join('')}</select><button id="next" ${book[c+1]?'':'disabled'}>›</button><button id="mark"></button><button id="quote">Journal</button></nav>
 <div class="paper" id="leaves"><h2>${ref}</h2><small>Tap verses to collect</small>${Object.entries(chapter).map(([n,t])=>`<button class="verse" data-v="${n}"><sup>${n}</sup> ${clean(t)}</button>`).join('')}</div>`
 $('prev').onclick=()=>openVolume(i,c-1);$('next').onclick=()=>openVolume(i,c+1);$('chapter').onchange=e=>openVolume(i,+e.target.value)
 const toggle=()=>$('mark').textContent=field.marks.includes(mark)?'★ Saved':'☆ Save'
 toggle();$('mark').onclick=()=>{field.marks=field.marks.includes(mark)?field.marks.filter(x=>x!==mark):[...field.marks,mark];toggle();save()}
 for(const b of host.querySelectorAll('.verse')){const n=b.dataset.v
 b.onclick=()=>{if(chosen.has(n))chosen.delete(n);else chosen.add(n);b.classList.toggle('highlight',chosen.has(n));$('quote').textContent='Journal'+(chosen.size?' · '+chosen.size:'')}
 if(n==field.verse){b.click();b.scrollIntoView({block:'center'})}}
 $('quote').onclick=()=>newEntry(ref+' · KJV',[...chosen].sort((a,b)=>a-b).map(n=>ref+':'+n+'  '+chapter[n]).join('\n')+'\n\n','book:'+i+':'+c)
 }catch{host.innerHTML='<p>Book unavailable. Check your connection.</p><button onclick="readVolume()">Retry</button>'}
}
if(window.StudyStore)StudyStore.migrate(state)
else if(state.notes&&!field.migrated){field.entries.unshift({title:'Original field notes',body:state.notes,date:'Imported'});field.migrated=true;save()}
function newEntry(title='',body='',source=''){
 field.entries.unshift({title,body,source,date:new Date().toLocaleDateString()});field.entry=0;save()
 if(['notes','pen'].includes(historyStack.at(-1)))journal('notes');else go('notes')
 $('writing').focus()
}
function journal(k){
 if(!field.entries.length){field.entries.push({title:'',body:'',date:new Date().toLocaleDateString()});field.entry=0}
 if(k==='pen'){historyStack[historyStack.length-1]='notes';if(field.entries[0].body||field.entries[0].title)return newEntry();field.entry=0}
 const entries=field.entries,entry=entries[field.entry||0],src=entry.source
 content.innerHTML=`<figure class="deskWhole" id="deskJournal"><img src="objects/journal.webp" alt="Complete field journal"><figcaption>AI illustration · the whole journal</figcaption></figure><div class="journal"><aside><small>Field journal · ${entries.length}</small><nav><button id="fresh">＋ Entry</button><button id="export">Export text</button><button id="backup">Backup</button><button id="restore">Import</button><input type="file" hidden id="archiveFile" accept=".json,application/json"></nav><input type="search" id="noteFind" placeholder="Find an entry" aria-label="Search entries"><div id="entries"></div></aside>
 <section class="paper"><small id="saved">${entry.date} · This browser</small>
 <input id="heading" placeholder="Entry title" aria-label="Entry title"><textarea id="writing" aria-label="Journal text" placeholder="What did you notice? Which source supports it?"></textarea>
 <nav><button id="attach">Attach evidence</button>${src?'<button id="origin">Open source</button>':''}<button onclick="go('pins')">Bookmarks</button></nav><div id="attachments" hidden></div></section></div>`
 const refresh=()=>{$('entries').innerHTML=entries.map((e,i)=>(e.title+' '+e.body).toLowerCase().includes($('noteFind').value.toLowerCase())?`<button class="row ${entry===e?'on':''}" onclick="field.entry=${i};save();journal('notes')">${clean((e.title||e.body||'Untitled').slice(0,44))}</button>`:'').join('')||'No results'}
 refresh();$('noteFind').oninput=refresh;$('fresh').onclick=()=>newEntry()
 $('heading').value=entry.title;$('writing').value=entry.body
 function update(){entry.title=$('heading').value;entry.body=$('writing').value;if(entry.source&&entry.source.indexOf('abraham:')===0&&window.StudyStore){const stop=entry.source.slice(8);const label=(STUDY.abrahamStops.find(s=>s[0]===stop)||[stop,stop])[1];StudyStore.saveAbrahamNote(stop,label,entry.body)}refresh();$('saved').textContent=save()?'Saved locally · '+entry.body.trim().split(/\s+/).filter(Boolean).length+' words':'Storage full · Export now'}
 $('heading').oninput=$('writing').oninput=update
 $('attach').onclick=()=>{const box=$('attachments');box.hidden=!box.hidden;box.replaceChildren();evidence.forEach(([title,sub,desc],i)=>{const b=document.createElement('button');b.className='row';b.textContent=title;b.onclick=()=>{$('writing').value+='\n\n['+title+' · '+sub+']\n'+desc+'\n';box.hidden=true;update()};box.append(b)})}
 if(src)$('origin').onclick=()=>{if(src.startsWith('book:')){const [,i,c]=src.split(':');openVolume(+i,+c)}else if(src.startsWith('map:')){field.site=+src.split(':')[1];go('map')}else if(src.startsWith('abraham:'))location.href='abraham/#'+src.slice(8);else go(src)}
 $('backup').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({study:1,entries},null,2)],{type:'application/json'}));a.download='Study-Notes.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
 $('restore').onclick=()=>$('archiveFile').click()
 $('archiveFile').onchange=async e=>{
 try{
 const file=e.target.files[0];if(!file)return
 if(file.size>5000000)throw Error()
 const data=JSON.parse(await file.text());if(data.study!==1||!Array.isArray(data.entries))throw Error()
 const seen=new Set(entries.map(n=>JSON.stringify([n.title,n.body])))
 const fresh=[]
 for(const n of data.entries){
 if(typeof n.title!=='string'||typeof n.body!=='string')throw Error()
 const key=JSON.stringify([n.title,n.body]);if(seen.has(key))continue;seen.add(key)
 const src=typeof n.source==='string'&&/^(e[0-7]|s[1-6]|p([1-9]|1[012])|map:([0-9]|1[01])|book:[0-5]:[1-9][0-9]?|abraham:(ur|call|egypt|stars|hagar|names|isaac|moriah))$/.test(n.source)?n.source:''
 fresh.push({title:n.title,body:n.body,date:'Imported',source:src})
 }
 if(!fresh.length){$('saved').textContent='No new entries';return}
 const old=field.entry;field.entries=fresh.concat(entries);field.entry=0
 if(!save()){field.entries=entries;field.entry=old;throw Error()}
 journal('notes');$('saved').textContent='Imported '+fresh.length+' entries'
 }catch{$('saved').textContent='Import failed · Check the backup file and storage'}
 }
 $('export').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([entries.map(e=>[e.title,e.date,e.body].join('\n')).join('\n\n––––\n\n')+'\n\nSaved evidence\n'+state.pins.map(label).join('\n')+'\n\nSaved chapters\n'+field.marks.map(x=>{const [i,c]=x.split('-');return volumes[i]+' '+c}).join('\n')],{type:'text/plain'}));a.download='Study-Journal.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
}

// Coordinates from Scripture Atlas. The surface is an illustrative relief, not survey data.
const stops=[['bethlehem',0,2,1],['nazareth',2,1,26],['cana',3,2,1],['capernaum',0,4,13],['sychar',3,4,5],['jericho',2,19,1],['bethany',3,11,1],['jerusalem',0,21,10],['gethsemane',0,26,36],['golgotha',3,19,17],['caesarea',4,10,1],['joppa',4,9,36]]
function relief(){
 const sites=stops.map(([id])=>byId[id])
 content.innerHTML=`<figure class="deskWhole" id="deskMap"><img src="objects/map.webp" alt="Complete map of Galilee, the coast and Judea"><figcaption>AI illustration · schematic desk map, not a survey. The relief below is the working map.</figcaption></figure>
 <details class="historyMap"><summary>Historical map · Palestine in the time of Jesus</summary><img src="exhibits/palestine-time-of-jesus.jpg" alt="Palestine in the time of Jesus, 4 BC to AD 30"><p class="credit">Charles Foster Kent, 1912 · Library of Congress · public domain · <a href="https://commons.wikimedia.org/wiki/File:Palestine_in_the_time_of_Jesus,_4_B.C._-_30_A.D._-_(including_the_period_of_Herod,_40_-_4_B.C.)_LOC_2009579463.jpg" target="_blank" rel="noopener">Wikimedia Commons</a></p></details>
 <div class="split atlas"><section><div id="terrain"><canvas id="land" width="780" height="900" aria-label="Regional relief map of Judea, Samaria and Galilee"></canvas><div id="markers"></div></div>
 <nav><button id="minusMap">−</button><button id="plusMap">+</button><button id="tiltMap">Overhead</button><button id="fitMap">Fit</button><button id="questBtn">Find a place</button></nav><div id="mapQuest" hidden aria-live="polite"></div></section>
 <section><small>Scripture Atlas · Schematic relief</small><nav><button id="west">‹</button><select id="town" aria-label="Place">${sites.map((p,i)=>`<option value="${i}">${p.name}</option>`).join('')}</select><button id="east">›</button></nav><div id="story"></div></section></div>`
 const canvas=$('land'),ctx=canvas.getContext('2d'),box=$('terrain'),town=$('town')
 const quests=[[3,'Matthew 4:13 places Jesus in a town by the Sea of Galilee. Find it.'],[10,'Which coastal city yielded the Pilate Stone?'],[5,'In Luke 19, where did Zacchaeus climb a tree to see Jesus?'],[2,'Find the village where John 2 places a wedding.'],[7,'Which city does Matthew 21 describe as stirred by Jesus’ arrival?']]
 let quest=false
 field.found??=[]
 function challenge(){
 const panel=$('mapQuest');panel.hidden=!quest
 $('questBtn').textContent=quest?'End hunt':'Find a place'
 if(!quest)return
 const next=quests.find(([i])=>!field.found.includes(i))
 panel.textContent=next?(field.found.length+1)+' / 5 · '+next[1]:'All five places found.'
 if(!next){const again=document.createElement('button');again.textContent='Play again';again.onclick=()=>{field.found=[];save();challenge()};panel.append(again);const b=document.createElement('button');b.textContent='Record my route';b.onclick=()=>newEntry('Five places in the case',quests.map(([i])=>sites[i].name+' — '+volumes[stops[i][1]]+' '+stops[i][2]+':'+stops[i][3]).join('\n'));panel.append(b)}
 }
 $('questBtn').onclick=()=>{quest=!quest;challenge()}
 function visit(n){
 choose(n)
 if(!quest)return
 const next=quests.find(([i])=>!field.found.includes(i));if(!next)return
 if(next[0]===field.site){field.found.push(field.site);save();challenge();$('mapQuest').prepend('✓ '+sites[field.site].name+' · ')}
 else{challenge();$('mapQuest').prepend('Try another place. ')}
 }
 let zoomMap=1,tilt=1,dx=0,dy=0
 const bell=(v,r)=>Math.exp(-(v*v)/(r*r))
 function height(x,y){
 const lat=33.12-y*1.72,lon=34.16+x*2.01,coast=34.72+(lat-32)*.28+.04*Math.sin(lat*11)
 if(lon<coast||bell(lon-35.59,.072)*bell(lat-32.815,.106)>.4||bell(lon-35.5,.105)*bell(lat-31.42,.3)>.36||Math.abs(lon-35.55-.028*Math.sin(lat*14))<.006&&lat<32.78&&lat>31.64)return -1
 return (.19+.74*bell(lon-35.21-.085*Math.sin(lat*6),.17)+.75*bell(lon-35.86,.19)-.19*bell(lon-35.54,.09))*(.87+.08*Math.sin(x*72+y*63+3*Math.sin(y*21)+Math.cos(x*42))+.065*Math.sin(y*130-x*56+2*Math.sin(45*x+y*8))+.04*Math.cos(y*221+x*90+Math.cos(x*41-y*39)))
 }
 const proj=(x,y,z)=>[390+dx+(x-.5)*(630+tilt*180*y)*zoomMap,450+dy+((y-.5)*(845-95*tilt)-Math.max(z,0)*52*tilt)*zoomMap]
 const coords=sites.map(p=>[(p.lng-34.16)/2.01,(33.12-p.lat)/1.72])
 let frame
 function paintLand(){
 cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{
 ctx.fillStyle='#102e39';ctx.fillRect(0,0,780,900)
 for(let j=-48;j<=270;j++)for(let i=-34;i<=166;i++){
 const x=i/130,y=j/180,z=height(x,y),[u,v]=proj(x,y,z)
 if(u< -30||v< -60||u>780||v>920)continue
 const left=height(x-.007,y-.003),slope=left<0?0:z-left
 ctx.fillStyle=z<0?'hsl(193 44% '+(21+Math.sin(y*282+x*12)*1.1)+'%)':'hsl('+(33+20*z)+' 30% '+clamp(37+22*z+tilt*slope*85+(Math.sin(71*z)>.9?5:0),16,83)+'%)'
 ctx.fillRect(u,v,8*zoomMap,(tilt?19:6)*zoomMap)
 }
 for(const [x,y,name] of [[.17,.48,'Mediterranean'],[.79,.17,'Galilee'],[.87,.93,'Dead Sea']]){
 const [u,v]=proj(x,y,0);ctx.fillStyle='#f7ebc9';ctx.font='italic 24px Georgia';ctx.textAlign='center';ctx.fillText(name,u,v)}
 ctx.textAlign='left';ctx.fillStyle='#fbe3b4aa';ctx.font='italic 23px Georgia';ctx.fillText('N ↑',32,50)
 const markers=$('markers');if(!markers||!box.isConnected)return
 markers.replaceChildren()
 const used=[]
 for(const i of [field.site,...[7,3,10,1,2,4,5,11,0,6,8,9].filter(n=>n!==field.site)]){
 if([6,7,8,9].includes(i)&&i!==([6,7,8,9].includes(field.site)?field.site:7))continue
 const [x,y]=coords[i],[u,v]=proj(x,y,height(x,y)),active=i===field.site
 const b=document.createElement('button');b.className='pinMap'+(active?' activePin':'');b.style.left=u/7.8+'%';b.style.top=v/9+'%';b.setAttribute('aria-label',sites[i].name)
 if(active||!used.some(([a,b])=>Math.abs(u-a)<220&&Math.abs(v-b)<95)){const span=document.createElement('span');span.textContent=sites[i].name;b.append(span);used.push([u,v]);if(v<76||i===0)span.style.cssText="bottom:auto;top:16px"}
 b.onclick=()=>visit(i);markers.append(b)
 }
 })
 }
 function choose(i){
 field.site=(i+sites.length)%sites.length;town.value=field.site;save()
 const p=sites[field.site],[id,b,c,v]=stops[field.site],ref=volumes[b]+' '+c+':'+v
 const [x,y]=coords[field.site],[u,t]=proj(x,y,height(x,y))
 if(zoomMap>1||u<90||u>680||t<75||t>825){dx+=390-u;dy+=450-t}
 $('story').innerHTML=`<h2>${clean(p.name)}</h2><small>${field.site+1} / 12 · ${p.lat.toFixed(3)}° N · ${p.lng.toFixed(3)}° E</small><p>${clean(p.description)}</p>${[6,7,8,9].includes(field.site)?'<nav id="nearby"></nav>':''}
 <button class="row" onclick="openVolume(${b},${c},${v})">Read ${ref}</button>
 ${id==='caesarea'?button('Inspect the Pilate Stone','e4'):['jerusalem','gethsemane','golgotha'].includes(id)?button('Compare John 18 with P52','e6'):''}
 <nav><button id="logPlace">Add to journal</button><a href="https://atlas.codex-hive.com/#place-${id}" target="_blank" rel="noopener">Atlas ↗</a></nav>`
 if($('nearby'))for(const n of [7,6,8,9]){if(n===field.site)continue;const item=document.createElement('button');item.textContent=sites[n].name;item.onclick=()=>visit(n);$('nearby').append(item)}
 $('logPlace').onclick=()=>newEntry(p.name,ref+'\n'+p.description+'\n\n','map:'+field.site)
 paintLand()
 }
 town.onchange=()=>visit(+town.value);$('west').onclick=()=>visit(field.site-1);$('east').onclick=()=>visit(field.site+1)
 $('fitMap').onclick=()=>{dx=dy=0;zoomMap=1;paintLand()}
 $('tiltMap').onclick=e=>{tilt=1-tilt;e.target.textContent=tilt?'Overhead':'Relief';paintLand()}
 function resize(f){zoomMap=clamp(zoomMap*f,1,4);dx=dy=0;choose(field.site)}
 $('plusMap').onclick=()=>resize(1.5);$('minusMap').onclick=()=>resize(1/1.5)
 drag(canvas,(a,b)=>{dx=clamp(dx+a*780/box.clientWidth,-330*zoomMap,330*zoomMap);dy=clamp(dy+b*900/box.clientHeight,-390*zoomMap,390*zoomMap);paintLand()},()=>{})
 choose(field.site)
}

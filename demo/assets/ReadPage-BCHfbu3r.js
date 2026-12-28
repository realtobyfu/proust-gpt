import{d as t,u as D,r as u,j as e,a as ee,g as me,P as be,h as Z,R as Pe,I as je,e as V,b as ke,f as ve,L as we,c as se}from"./index-D_1RczWF.js";import{u as G,P as ye}from"./useLocalStorage-BdaFDcN2.js";const Se="proust-reading-progress";function ne(){const[n,f]=G(Se,{lastPosition:null,readPassages:[]}),l=(a,p,m,c=0)=>{f(P=>({...P,lastPosition:{volume:a,chapter:p,passageIndex:m,page:c,timestamp:new Date().toISOString()}}))},h=a=>{f(p=>p.readPassages.includes(a)?p:{...p,readPassages:[...p.readPassages,a]})},b=(a,p,m,c,P)=>{f(r=>{const y=P.filter(i=>!r.readPassages.includes(i));return{...r,lastPosition:{volume:a,chapter:p,passageIndex:m,page:c,timestamp:new Date().toISOString()},readPassages:y.length>0?[...r.readPassages,...y]:r.readPassages}})},k=(a,p)=>{if(p<=a)return 0;const m=p-a+1,c=n.readPassages.filter(P=>P>=a&&P<=p).length;return Math.round(c/m*100)};return{lastPosition:n.lastPosition,readPassages:n.readPassages,setLastPosition:l,markPassageRead:h,setPageProgress:b,getChapterProgress:k}}const Ce=t.div`
  max-width: 720px;
  margin: 0 auto;
  padding: 2rem 1.5rem 4rem;
`,Be=t.div`
  margin-bottom: 1.5rem;
`,$e=t.button`
  width: 100%;
  background: none;
  border: none;
  padding: 1rem 0;
  cursor: pointer;
  display: flex;
  align-items: baseline;
  gap: 0.75rem;
  text-align: left;
  border-bottom: 1px solid #e0d8cf;
  transition: border-color 0.2s ease;

  &:hover {
    border-bottom-color: #8b4513;
  }
`,Te=t.span`
  font-family: 'Belgrano', serif;
  font-size: 0.85rem;
  color: #8b4513;
  white-space: nowrap;
`,ze=t.span`
  font-family: 'Belgrano', serif;
  font-size: 1.25rem;
  color: #333;
  flex: 1;
`,Re=t.span`
  font-size: 0.7rem;
  color: #6e6459;
  transition: transform 0.2s ease;
  transform: rotate(${n=>n.$open?"90deg":"0deg"});
`,Ie=t.div`
  padding-top: 0.25rem;
`,_e=t.button`
  width: 100%;
  background: rgba(255, 255, 255, 0.6);
  border: 1px solid #eee;
  border-radius: 6px;
  padding: 0.9rem 1rem;
  margin: 0.35rem 0;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: space-between;
  text-align: left;
  transition: all 0.15s ease;

  &:hover {
    background: rgba(255, 255, 255, 0.9);
    border-color: #d4ccc3;
    transform: translateX(4px);
  }
`,Me=t.span`
  font-family: 'Georgia', serif;
  font-size: 1rem;
  color: #333;
`,Ee=t.span`
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.78rem;
  color: #6e6459;
  display: flex;
  align-items: center;
  gap: 0.75rem;
`,Ne=t.div`
  width: 48px;
  height: 3px;
  background: #e0d8cf;
  border-radius: 2px;
  overflow: hidden;
`,Le=t.div`
  height: 100%;
  width: ${n=>n.$percent}%;
  background: #8b4513;
  transition: width 0.3s ease;
`,Ae=({volumes:n,onSelectChapter:f})=>{const{t:l}=D(),[h,b]=u.useState(()=>new Set([1])),{getChapterProgress:k,readPassages:a}=ne(),p=(c,P)=>a.filter(r=>r>=c&&r<=P).length,m=c=>{b(P=>{const r=new Set(P);return r.has(c)?r.delete(c):r.add(c),r})};return e.jsx(Ce,{children:n.map(c=>{const P=h.has(c.volume);return e.jsxs(Be,{children:[e.jsxs($e,{onClick:()=>m(c.volume),"aria-expanded":P,children:[e.jsx(Re,{$open:P,"aria-hidden":"true",children:"▶"}),e.jsxs(Te,{children:[l("common.vol")," ",c.volume]}),e.jsx(ze,{children:c.volume_name})]}),P&&e.jsx(Ie,{children:c.chapters.map(r=>{const y=k(r.first_index,r.last_index),i=p(r.first_index,r.last_index),S=r.last_index-r.first_index+1;return e.jsxs(_e,{onClick:()=>f(c.volume,r.name),"aria-label":r.display_name||r.name,children:[e.jsx(Me,{children:r.display_name||r.name}),e.jsx(Ee,{children:y>0&&e.jsxs(e.Fragment,{children:[e.jsx(Ne,{children:e.jsx(Le,{$percent:y})}),e.jsxs("span",{children:[i," / ",S]})]})})]},r.name)})})]},c.volume)})})};function Fe(n){const f=/(\u2018[^\u2019]+\u2019|\*[^*]+\*)/g,l=n.split(f);return l.length===1?n:l.map((h,b)=>h.startsWith("‘")&&h.endsWith("’")?e.jsx("em",{children:h.slice(1,-1)},b):h.startsWith("*")&&h.endsWith("*")&&h.length>2?e.jsx("em",{children:h.slice(1,-1)},b):h)}function J(n,f){return n.index!=null&&f.index!=null?n.index===f.index:!!f.text&&n.text===f.text}const oe=t.div`
  max-width: ${n=>n.$wide?"1120px":"780px"};
  margin: 0 auto;
  padding: 1.5rem 1rem 2rem;
  position: relative;
`,X=t.h2`
  font-family: 'Belgrano', serif;
  font-size: 1.6rem;
  color: #333;
  margin: 1rem 0 0.5rem;
  font-weight: 400;
`,Oe=t.div`
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.85rem;
  color: #8b4513;
`,Ve=t.div`
  position: sticky;
  top: 0;
  z-index: 10;
  background: #f7f4f0;
  padding: 0;
`,Ge=t.div`
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.75rem;
  padding: 0.3rem 1rem;
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.78rem;
  color: #6e6459;
`,De=t.div`
  height: 3px;
  background: #e0d8cf;
`,He=t.div`
  height: 100%;
  width: ${n=>n.$percent}%;
  background: #8b4513;
  transition: width 0.15s ease;
`,We=t.div`
  position: relative;
  margin-bottom: 0.6rem;

  &:hover .passage-actions,
  &:focus-within .passage-actions {
    opacity: 1;
  }
`,Ue=t.span`
  background: ${n=>n.$highlighted?"rgba(139, 69, 19, 0.12)":"transparent"};
  transition: background 0.8s ease;
`,ie=t.p`
  font-family: 'Georgia', serif;
  font-size: 1.15rem;
  line-height: 1.95;
  color: #333;
  text-align: justify;
  hyphens: auto;
  margin: 0;
  padding: 0.5rem 0;
`,Ye=t.span`
  position: absolute;
  left: -2.5rem;
  top: 0.55rem;
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.65rem;
  color: #a89888;
  user-select: none;

  @media (max-width: 768px) {
    display: none;
  }
`,qe=t.div`
  position: absolute;
  left: calc(100% + 0.5rem);
  top: 0.3rem;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  opacity: 0;
  transition: opacity 0.15s ease;
  white-space: nowrap;

  @media (max-width: 960px) {
    opacity: 1;
    position: static;
    flex-direction: row;
    justify-content: flex-end;
    margin-top: 0.25rem;
  }
`,Ke=t.button`
  background: none;
  border: none;
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.75rem;
  color: ${n=>n.$active?"#8b4513":"#6e6459"};
  cursor: pointer;
  padding: 0.2rem 0.4rem;
  border-radius: 3px;
  transition: color 0.15s ease;

  &:hover {
    color: #8b4513;
    background: rgba(139, 69, 19, 0.06);
  }
`,Je=t.div`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  position: relative;
`,Xe=t.span`
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.78rem;
  color: #6e6459;
`,Qe=t.nav`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.75rem;
  max-width: 780px;
  margin: 0 auto;
  padding: 0.75rem 1rem 3rem;
`,F=t.button`
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  background: rgba(139, 69, 19, 0.06);
  border: 1px solid #d4ccc3;
  border-radius: 20px;
  padding: 0.55rem 1.1rem;
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.85rem;
  color: #8b4513;
  cursor: pointer;
  transition: background 0.15s ease;

  &:hover:not(:disabled) {
    background: rgba(139, 69, 19, 0.12);
  }

  &:disabled {
    color: #c4b8a8;
    border-color: #e8e2da;
    background: none;
    cursor: default;
  }
`,Ze=t.span`
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.8rem;
  color: #6e6459;
  white-space: nowrap;

  @media (max-width: 600px) {
    display: none; /* the bar at the top says it already */
  }
`,en=t.button`
  position: absolute;
  right: calc(100% + 1rem);
  top: 50%;
  transform: translateY(-50%);
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  background: none;
  border: none;
  padding: 0.2rem 0;
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.82rem;
  color: #6e6459;
  cursor: pointer;
  white-space: nowrap;
  transition: color 0.15s ease;

  &:hover {
    color: #8b4513;
  }

  @media (max-width: 1024px) {
    position: static;
    transform: none;
  }
`,Q=t.div`
  text-align: center;
  padding: 2rem;
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.9rem;
  color: #6e6459;
`,le=t.span`
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.8rem;
  color: #6e6459;
  font-style: italic;
  display: block;
  margin-top: 0.25rem;
`,nn=t.button`
  background: none;
  border: 1px solid ${n=>n.$active?"#8b4513":"#d4ccc3"};
  border-radius: 4px;
  padding: 0.3rem 0.6rem;
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.78rem;
  color: ${n=>n.$active?"#8b4513":"#6e6459"};
  cursor: pointer;
  transition: all 0.15s ease;
  white-space: nowrap;

  &:hover {
    color: #8b4513;
    border-color: #8b4513;
  }
`,ce=t.div`
  display: flex;
  gap: 2rem;

  @media (max-width: 768px) {
    flex-direction: column;
    gap: 0;
  }
`,O=t.div`
  flex: ${n=>n.$secondary?"0 0 43%":"1"};
  min-width: 0;

  ${n=>n.$secondary&&`
    border-left: 1px solid #e8e2da;
    padding-left: 2rem;

    @media (max-width: 768px) {
      border-left: none;
      padding-left: 0;
      border-top: 1px solid #e8e2da;
      padding-top: 0.25rem;
    }
  `}
`,tn=t.p`
  font-family: 'Georgia', serif;
  font-size: 1.08rem;
  line-height: 1.9;
  color: #5f5648;
  text-align: justify;
  hyphens: auto;
  margin: 0;
  padding: 0.5rem 0;
`,de=n=>n.text_unavailable||n.text_fr===null||n.text_fr==="",rn=({volume:n,chapter:f,page:l,onNavigateToToc:h,onNavigate:b,highlightPassageIndex:k})=>{const{t:a}=D(),{textLanguage:p}=ee();me();const{setPageProgress:m}=ne(),[c,P]=G("proust-bookmarks",[]),[r,y]=G("proust-bilingual",!1),[i,S]=u.useState(null),[H,z]=u.useState(!1),[W,M]=u.useState(0),[U,R]=u.useState(!1),$=u.useRef(null),E=u.useRef(null),I=u.useRef(""),_=u.useRef(null),C=(i==null?void 0:i.bilingual)??r,N=(i==null?void 0:i.lang)??p,o=u.useMemo(()=>(i==null?void 0:i.page.passages)??[],[i]),v=(i==null?void 0:i.page.prev_chapter)??null,T=(i==null?void 0:i.page.next_chapter)??null,w=Math.max(1,Math.ceil(((i==null?void 0:i.page.total_in_chapter)??0)/be)),L=l===0,A=l>=w-1,ue=()=>{var d;const s=((d=$.current)==null?void 0:d.querySelectorAll("[data-passage-indices]"))??[];for(const g of s)if(g.getBoundingClientRect().bottom>60)return parseInt(g.dataset.passageIndices,10);return null};u.useEffect(()=>{let s=!1;const d=JSON.stringify([n,f,l]),g=I.current===d,j=r?"both":p==="fr"?"fr":"en";return z(!1),g||(S(null),k==null&&window.scrollTo(0,0)),Z.getChapter(n,f,l,j).then(x=>{s||(_.current=g&&window.scrollY>0?ue():null,I.current=d,S({page:x,bilingual:r,lang:p}))}).catch(x=>{console.error("Failed to load the chapter:",x),!s&&(I.current="",S(null),z(!0))}),()=>{s=!0}},[n,f,l,p,r,W]),u.useLayoutEffect(()=>{var g;const s=_.current;if(_.current=null,s==null)return;const d=[...((g=$.current)==null?void 0:g.querySelectorAll("[data-passage-indices]"))??[]].find(j=>j.dataset.passageIndices.split(",").includes(String(s)));d&&window.scrollBy(0,d.getBoundingClientRect().top-40)},[i]),u.useEffect(()=>{o.length!==0&&m(n,f,o[0].index,l,o.map(s=>s.index))},[o]);const fe=u.useMemo(()=>{if(o.length===0)return[];const s=[];let d=[o[0]];for(let g=1;g<o.length;g++){const j=d[d.length-1],x=o[g],B=j.text.trim();de(j)===de(x)&&j.index+1===x.index&&!B.match(/[.!?]["'\u201D\u2019)]*\s*$/)?d.push(x):(s.push(d),d=[x])}return s.push(d),s},[o]),te=k!=null&&o.some(s=>s.index===k);u.useEffect(()=>{if(!te){R(!1);return}const s=setTimeout(()=>{const g=E.current;g&&window.scrollTo({top:window.scrollY+g.getBoundingClientRect().top-window.innerHeight/4,behavior:"smooth"}),R(!0)},100),d=setTimeout(()=>R(!1),8e3);return()=>{clearTimeout(s),clearTimeout(d)}},[te,k]);const pe=()=>w<=1?100:Math.round((l+1)/w*100),xe=(s,d)=>{const g={index:d.index,text:s};P(j=>j.some(x=>J(x,g))?j.filter(x=>!J(x,g)):[...j,{id:Date.now().toString(),text:s,book:d.book,chapter:d.chapter,index:d.index,savedAt:new Date().toISOString()}])},Y=(s,d)=>c.some(g=>J(g,{index:d,text:s})),re=s=>{b(n,f,s)},ae=s=>{s&&b(s.volume,s.chapter)};if(!i)return e.jsx(oe,{children:H?e.jsxs(Q,{role:"alert",children:[e.jsx("p",{children:a("readPage.loadFailed")}),e.jsx(F,{onClick:()=>M(s=>s+1),children:a("chat.retry")})," ",e.jsx(F,{onClick:h,children:a("readPage.contents")})]}):e.jsx(Q,{role:"status",children:a("readPage.loadingChapter")})});const q=(s,d,g)=>s.map(j=>{const x=j.index===k;return e.jsxs(Ue,{ref:x&&g?E:void 0,$highlighted:x&&U,children:[Fe(d(j).trim())," "]},j.index)}),K=i.page.chapter_name,he=i.page.chapter_name_en;return e.jsxs(e.Fragment,{children:[e.jsxs(Ve,{children:[e.jsx(De,{children:e.jsx(He,{$percent:pe()})}),e.jsxs(Ge,{children:[e.jsx(nn,{$active:r,"aria-pressed":r,onClick:()=>y(!r),title:a(r?"readPage.bilingualHide":"readPage.bilingualShow"),children:"EN + FR"}),w>1&&e.jsxs("span",{children:[l+1," / ",w]})]})]}),e.jsxs(oe,{ref:$,$wide:C,children:[e.jsxs(Je,{children:[e.jsxs(en,{onClick:h,children:["←",!C&&` ${a("readPage.contents")}`]}),e.jsx(Oe,{children:i.page.volume_name}),w>1&&e.jsx(Xe,{children:a("readPage.pageOf",{current:l+1,total:w})})]}),l===0&&(C?e.jsxs(ce,{children:[e.jsx(O,{children:e.jsx(X,{children:K})}),e.jsx(O,{$secondary:!0,children:e.jsx(X,{style:{color:"#666"},children:he||K})})]}):e.jsx(X,{children:K})),fe.map((s,d)=>{const g=s.map(x=>x.text.trim()).join(" "),j=s[0];return e.jsx(Pe.Fragment,{children:e.jsxs(We,{"data-passage-indices":s.map(x=>x.index).join(","),children:[e.jsx(Ye,{"aria-hidden":"true",children:d+1}),C?(()=>{const x=s.map(B=>(B.text_fr||"").trim()).filter(Boolean).join(" ");return e.jsxs(ce,{children:[e.jsx(O,{children:x?e.jsx(ie,{lang:"fr",children:q(s,B=>B.text_fr||"",!0)}):e.jsx(le,{children:a("passage.frenchUnavailable")})}),e.jsx(O,{$secondary:!0,children:e.jsx(tn,{lang:"en",children:q(s,B=>B.text,!x)})})]})})():e.jsxs(e.Fragment,{children:[j.text_unavailable&&e.jsx(le,{children:a("passage.frenchUnavailableShowingEnglish")}),e.jsx(ie,{lang:N==="fr"&&!j.text_unavailable?"fr":"en",children:q(s,x=>x.text,!0)})]}),e.jsxs(qe,{className:"passage-actions",children:[e.jsx(Ke,{$active:Y(g,j.index),onClick:()=>xe(g,j),title:Y(g,j.index)?a("passage.bookmarkRemove"):a("passage.bookmarkAdd"),children:Y(g,j.index)?a("common.saved"):a("common.save")}),!je]})]})},`group-${j.index}`)}),o.length===0&&e.jsx(Q,{children:a("readPage.noPassages")})]}),e.jsxs(Qe,{"aria-label":a("readPage.contents"),children:[e.jsxs(F,{onClick:()=>L?ae(v):re(l-1),disabled:L&&!v,"aria-label":a(L?"readPage.previousChapter":"readPage.previousPage"),children:["‹ ",a(L?"readPage.previousChapter":"readPage.previousPage")]}),w>1&&e.jsx(Ze,{children:a("readPage.pageOf",{current:l+1,total:w})}),e.jsxs(F,{onClick:()=>A?ae(T):re(l+1),disabled:A&&!T,"aria-label":a(A?"readPage.nextChapter":"readPage.nextPage"),children:[a(A?"readPage.nextChapter":"readPage.nextPage")," ›"]})]})]})},an=t.div`
  position: relative;
`,sn=t.button`
  background: none;
  border: none;
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.9rem;
  color: #8b4513;
  cursor: pointer;
  padding: 0.2rem 0.4rem;
  border-radius: 4px;
  transition: background 0.15s ease;
  white-space: nowrap;

  &:hover {
    background: rgba(139, 69, 19, 0.08);
  }
`,on=t.div`
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  width: 320px;
  max-height: 400px;
  overflow-y: auto;
  background: #faf8f5;
  border: 1px solid #d4ccc3;
  border-radius: 8px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
  z-index: 100;
  padding: 0.5rem 0;

  scrollbar-width: thin;
  scrollbar-color: #d4ccc3 transparent;

  @media (max-width: 768px) {
    right: auto;
    left: 0;
    width: min(320px, calc(100vw - 2rem));
  }
  &::-webkit-scrollbar { width: 4px; }
  &::-webkit-scrollbar-track { background: transparent; }
  &::-webkit-scrollbar-thumb { background: #d4ccc3; border-radius: 2px; }
`,ln=t.div`
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.75rem;
  font-weight: 600;
  color: #6e6459;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  padding: 0.4rem 0.75rem 0.3rem;
`,cn=t.button`
  display: block;
  width: 100%;
  background: none;
  border: none;
  text-align: left;
  padding: 0.5rem 0.75rem;
  cursor: ${n=>n.$disabled?"default":"pointer"};
  opacity: ${n=>n.$disabled?.5:1};
  transition: background 0.12s ease;

  &:hover {
    background: ${n=>n.$disabled?"none":"rgba(139, 69, 19, 0.06)"};
  }
`,dn=t.div`
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.7rem;
  font-variant: small-caps;
  color: #8b4513;
  margin-bottom: 0.15rem;
`,gn=t.div`
  font-family: 'Georgia', serif;
  font-size: 0.8rem;
  color: #555;
  line-height: 1.4;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`,mn=t.div`
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.82rem;
  color: #6e6459;
  padding: 1rem 0.75rem;
  text-align: center;
`,un=({bookmarks:n,onNavigate:f})=>{const{t:l}=D(),{language:h}=ee(),[b,k]=u.useState(!1),a=u.useRef(null);u.useEffect(()=>{if(!b)return;const m=P=>{a.current&&!a.current.contains(P.target)&&k(!1)},c=P=>{P.key==="Escape"&&k(!1)};return document.addEventListener("mousedown",m),document.addEventListener("keydown",c),()=>{document.removeEventListener("mousedown",m),document.removeEventListener("keydown",c)}},[b]);const p=[...n].sort((m,c)=>new Date(c.savedAt).getTime()-new Date(m.savedAt).getTime());return e.jsxs(an,{ref:a,children:[e.jsxs(sn,{onClick:()=>k(!b),title:l("bookmarks.savedPassages"),"aria-label":`${l("bookmarks.savedPassages")} (${n.length})`,"aria-expanded":b,children:["★ ",n.length>0&&n.length]}),b&&e.jsxs(on,{children:[e.jsx(ln,{children:l("bookmarks.savedPassages")}),p.length===0?e.jsx(mn,{children:l("bookmarks.noSavedPassages")}):p.map(m=>e.jsxs(cn,{$disabled:m.index==null,onClick:()=>{m.index!=null&&(f(m),k(!1))},title:m.index==null?l("bookmarks.positionUnknown"):m.text.slice(0,200),children:[e.jsxs(dn,{children:[V(m.book,h)," — ",V(m.chapter,h)]}),e.jsx(gn,{children:m.text})]},m.id))]})]})},ge=t.div`
  font-family: 'Georgia', serif;
  background-color: #f7f4f0;
  min-height: 100vh;
  color: #333;
`,fn=t.button`
  background: none;
  border: none;
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 1rem;
  color: #8b4513;
  cursor: pointer;
  padding: 0;
  text-decoration: none;

  &:hover {
    text-decoration: underline;
  }
`,pn=t.div`
  max-width: 720px;
  margin: 0 auto;
  padding: 2.5rem 1.5rem 0;
`,xn=t.h1`
  font-family: 'Belgrano', serif;
  font-size: 2rem;
  font-weight: 400;
  color: #333;
  margin: 0 0 0.5rem;
`,hn=t.p`
  font-family: 'Georgia', serif;
  font-size: 1rem;
  color: #6e6459;
  margin: 0 0 1rem;
  line-height: 1.6;
`,bn=t.button`
  max-width: 360px;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  background: rgba(139, 69, 19, 0.04);
  border: 1px solid #d4ccc3;
  border-radius: 8px;
  padding: 0.7rem 1rem;
  cursor: pointer;
  text-align: left;
  transition: border-color 0.2s ease, background 0.2s ease;

  &:hover {
    background: rgba(139, 69, 19, 0.07);
    border-color: #b8a48e;
  }
`,Pn=t.div`
  width: 28px;
  height: 28px;
  border-radius: 6px;
  background: rgba(139, 69, 19, 0.08);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  color: #8b4513;
  font-size: 0.75rem;
`,jn=t.div`
  flex: 1;
  min-width: 0;
`,kn=t.div`
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.82rem;
  color: #8b4513;
  font-weight: 600;
  margin-bottom: 0.15rem;
`,vn=t.div`
  font-family: 'Georgia', serif;
  font-size: 0.78rem;
  color: #6e6459;
`,wn=t.div`
  text-align: center;
  padding: 4rem 2rem;
  font-family: 'IBM Plex Sans', sans-serif;
  color: #6e6459;
`,yn=t.div`
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.82rem;
  color: #6e6459;
  margin: 0 0 0.5rem;
  line-height: 1.5;
`,Sn=t.span`
  display: inline-flex;
  border: 1px solid #c4a882;
  border-radius: 4px;
  overflow: hidden;
  font-size: 0.6rem;
  font-weight: 600;
  letter-spacing: 0.03em;
  flex-shrink: 0;

  span {
    padding: 0.1rem 0.3rem;
    color: #8b4513;
  }
  span + span {
    border-left: 1px solid #c4a882;
    color: #5f5648;
  }
`,$n=()=>{var N;const{t:n}=D(),{language:f}=ee(),l=me(),[h,b]=ke(),[k,a]=u.useState([]),[p,m]=u.useState(!0),[c,P]=u.useState(!1),{lastPosition:r}=ne(),[y]=G("proust-bookmarks",[]),i=h.get("volume"),S=h.get("chapter"),H=parseInt(h.get("page")||"0",10),z=h.get("passageIndex"),W=z!=null?parseInt(z,10):void 0,M=i&&S;u.useEffect(()=>{let o=!1;return P(!1),Z.getToc(f).then(v=>{o||a(v)}).catch(v=>{console.error("Failed to fetch TOC:",v),o||P(!0)}).finally(()=>{o||m(!1)}),()=>{o=!0}},[f]);const U=u.useCallback((o,v)=>{b({volume:o.toString(),chapter:v})},[b]),R=u.useCallback((o,v,T)=>{const w={volume:o.toString(),chapter:v};T&&T>0&&(w.page=T.toString()),b(w)},[b]),$=u.useCallback(()=>{b({})},[b]),E=()=>{if(r){const o={volume:r.volume.toString(),chapter:r.chapter};r.page&&r.page>0&&(o.page=r.page.toString()),b(o)}},I=u.useCallback(async o=>{if(o.index!=null)try{l(ve(await Z.locate(o.index)))}catch(v){console.error("Failed to locate passage:",v)}},[l]),_=()=>{if(!i)return"";const o=k.find(v=>v.volume===Number(i));return(o==null?void 0:o.volume_name)||""},C=e.jsxs(ye,{trail:M?[e.jsx(fn,{onClick:$,children:n("common.read")}),_(),V(S,f)]:[n("common.read")],children:[e.jsx(un,{bookmarks:y,onNavigate:I}),e.jsx(we,{}),e.jsx(se,{to:"/search",children:n("common.search")}),e.jsx(se,{to:"/about",children:n("common.about")})]});return p||c?e.jsxs(ge,{children:[C,e.jsx(wn,{role:"status",children:n(c?"readPage.loadFailed":"readPage.loadingToc")})]}):e.jsxs(ge,{children:[C,M?e.jsx(rn,{volume:Number(i),chapter:S,page:H,onNavigateToToc:$,onNavigate:R,highlightPassageIndex:W}):e.jsxs(e.Fragment,{children:[e.jsxs(pn,{children:[e.jsx(xn,{children:n("readPage.title")}),e.jsx(hn,{children:n("readPage.subtitle",{count:k.reduce((o,v)=>o+v.total_passages,0)})}),e.jsxs(yn,{children:[e.jsxs(Sn,{"aria-hidden":"true",children:[e.jsx("span",{children:"FR"}),e.jsx("span",{children:"EN"})]}),n("readPage.bilingualTocNote")]})]}),r&&e.jsx("div",{style:{maxWidth:"720px",margin:"0 auto",padding:"0 1.5rem",display:"flex"},children:e.jsxs(bn,{onClick:E,children:[e.jsx(Pn,{children:"▶"}),e.jsxs(jn,{children:[e.jsx(kn,{children:n("readPage.continueReading")}),e.jsxs(vn,{children:[((N=k.find(o=>o.volume===r.volume))==null?void 0:N.volume_name)||`Volume ${r.volume}`," — ",V(r.chapter,f)]})]})]})}),e.jsx(Ae,{volumes:k,onSelectChapter:U})]})]})};export{$n as default};

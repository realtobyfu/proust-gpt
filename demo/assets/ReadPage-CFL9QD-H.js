import{d as t,u as H,r as m,j as e,a as te,g as ue,P as Pe,h as ne,R as je,I as ke,e as G,b as ve,f as ye,L as we,c as ie}from"./index-ChUnUDwU.js";import{u as D,P as Se}from"./useLocalStorage-DENn_JvC.js";const Ce="proust-reading-progress";function re(){const[n,u]=D(Ce,{lastPosition:null,readPassages:[]}),i=(a,f,g,l=0)=>{u(j=>({...j,lastPosition:{volume:a,chapter:f,passageIndex:g,page:l,timestamp:new Date().toISOString()}}))},b=a=>{u(f=>f.readPassages.includes(a)?f:{...f,readPassages:[...f.readPassages,a]})},P=(a,f,g,l,j)=>{u(r=>{const y=j.filter(o=>!r.readPassages.includes(o));return{...r,lastPosition:{volume:a,chapter:f,passageIndex:g,page:l,timestamp:new Date().toISOString()},readPassages:y.length>0?[...r.readPassages,...y]:r.readPassages}})},v=(a,f)=>{if(f<=a)return 0;const g=f-a+1,l=n.readPassages.filter(j=>j>=a&&j<=f).length;return Math.round(l/g*100)};return{lastPosition:n.lastPosition,readPassages:n.readPassages,setLastPosition:i,markPassageRead:b,setPageProgress:P,getChapterProgress:v}}const Be=t.div`
  max-width: 720px;
  margin: 0 auto;
  padding: 2rem 1.5rem 4rem;
`,$e=t.div`
  margin-bottom: 1.5rem;
`,Te=t.button`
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
`,ze=t.span`
  font-family: 'Belgrano', serif;
  font-size: 0.85rem;
  color: #8b4513;
  white-space: nowrap;
`,Re=t.span`
  font-family: 'Belgrano', serif;
  font-size: 1.25rem;
  color: #333;
  flex: 1;
`,_e=t.span`
  font-size: 0.7rem;
  color: #6e6459;
  transition: transform 0.2s ease;
  transform: rotate(${n=>n.$open?"90deg":"0deg"});
`,Ie=t.div`
  padding-top: 0.25rem;
`,Me=t.button`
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
`,Ee=t.span`
  font-family: 'Georgia', serif;
  font-size: 1rem;
  color: #333;
`,Ne=t.span`
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.78rem;
  color: #6e6459;
  display: flex;
  align-items: center;
  gap: 0.75rem;
`,Le=t.div`
  width: 48px;
  height: 3px;
  background: #e0d8cf;
  border-radius: 2px;
  overflow: hidden;
`,Ae=t.div`
  height: 100%;
  width: ${n=>n.$percent}%;
  background: #8b4513;
  transition: width 0.3s ease;
`,Fe=({volumes:n,onSelectChapter:u})=>{const{t:i}=H(),[b,P]=m.useState(()=>new Set([1])),{getChapterProgress:v,readPassages:a}=re(),f=(l,j)=>a.filter(r=>r>=l&&r<=j).length,g=l=>{P(j=>{const r=new Set(j);return r.has(l)?r.delete(l):r.add(l),r})};return e.jsx(Be,{children:n.map(l=>{const j=b.has(l.volume);return e.jsxs($e,{children:[e.jsxs(Te,{onClick:()=>g(l.volume),"aria-expanded":j,children:[e.jsx(_e,{$open:j,"aria-hidden":"true",children:"▶"}),e.jsxs(ze,{children:[i("common.vol")," ",l.volume]}),e.jsx(Re,{children:l.volume_name})]}),j&&e.jsx(Ie,{children:l.chapters.map(r=>{const y=v(r.first_index,r.last_index),o=f(r.first_index,r.last_index),w=r.last_index-r.first_index+1;return e.jsxs(Me,{onClick:()=>u(l.volume,r.name),"aria-label":r.display_name||r.name,children:[e.jsx(Ee,{children:r.display_name||r.name}),e.jsx(Ne,{children:y>0&&e.jsxs(e.Fragment,{children:[e.jsx(Le,{children:e.jsx(Ae,{$percent:y})}),e.jsxs("span",{children:[o," / ",w]})]})})]},r.name)})})]},l.volume)})})};function Oe(n){const u=/(\u2018[^\u2019]+\u2019|\*[^*]+\*)/g,i=n.split(u);return i.length===1?n:i.map((b,P)=>b.startsWith("‘")&&b.endsWith("’")?e.jsx("em",{children:b.slice(1,-1)},P):b.startsWith("*")&&b.endsWith("*")&&b.length>2?e.jsx("em",{children:b.slice(1,-1)},P):b)}function X(n,u){return n.index!=null&&u.index!=null?n.index===u.index:!!u.text&&n.text===u.text}const le=t.div`
  max-width: ${n=>n.$wide?"1120px":"780px"};
  margin: 0 auto;
  padding: 1.5rem 1rem 2rem;
  position: relative;
`,Q=t.h2`
  font-family: 'Belgrano', serif;
  font-size: 1.6rem;
  color: #333;
  margin: 1rem 0 0.5rem;
  font-weight: 400;
`,Ve=t.div`
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.85rem;
  color: #8b4513;
`,Ge=t.div`
  position: sticky;
  top: 0;
  z-index: 10;
  background: #f7f4f0;
  padding: 0;
`,De=t.div`
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.75rem;
  padding: 0.3rem 1rem;
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.78rem;
  color: #6e6459;
`,He=t.div`
  height: 3px;
  background: #e0d8cf;
`,We=t.div`
  height: 100%;
  width: ${n=>n.$percent}%;
  background: #8b4513;
  transition: width 0.15s ease;
`,Ue=t.div`
  position: relative;
  margin-bottom: 0.6rem;

  &:hover .passage-actions,
  &:focus-within .passage-actions {
    opacity: 1;
  }
`,Ye=t.span`
  background: ${n=>n.$highlighted?"rgba(139, 69, 19, 0.12)":"transparent"};
  transition: background 0.8s ease;
`,ce=t.p`
  font-family: 'Georgia', serif;
  font-size: 1.15rem;
  line-height: 1.95;
  color: #333;
  text-align: justify;
  hyphens: auto;
  margin: 0;
  padding: 0.5rem 0;
`,qe=t.span`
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
`,Ke=t.div`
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
`,Je=t.button`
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
`,Xe=t.div`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  position: relative;
`,Qe=t.span`
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.78rem;
  color: #6e6459;
`,Ze=t.nav`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.75rem;
  max-width: 780px;
  margin: 0 auto;
  padding: 0.75rem 1rem 3rem;
`,O=t.button`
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
`,en=t.span`
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.8rem;
  color: #6e6459;
  white-space: nowrap;

  @media (max-width: 600px) {
    display: none; /* the bar at the top says it already */
  }
`,nn=t.button`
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
`,Z=t.div`
  text-align: center;
  padding: 2rem;
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.9rem;
  color: #6e6459;
`,ee=t.span`
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.8rem;
  color: #6e6459;
  font-style: italic;
  display: block;
  margin-top: 0.25rem;
`,tn=t.button`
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
`,de=t.div`
  display: flex;
  gap: 2rem;

  @media (max-width: 768px) {
    flex-direction: column;
    gap: 0;
  }
`,V=t.div`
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
`,rn=t.p`
  font-family: 'Georgia', serif;
  font-size: 1.08rem;
  line-height: 1.9;
  color: #5f5648;
  text-align: justify;
  hyphens: auto;
  margin: 0;
  padding: 0.5rem 0;
`,ge=n=>n.text_unavailable||n.text_fr===null||n.text_fr==="",an=({volume:n,chapter:u,page:i,onNavigateToToc:b,onNavigate:P,highlightPassageIndex:v})=>{const{t:a}=H(),{textLanguage:f}=te();ue();const{setPageProgress:g}=re(),[l,j]=D("proust-bookmarks",[]),[r,y]=D("proust-bilingual",!1),[o,w]=m.useState(null),[W,R]=m.useState(!1),[U,N]=m.useState(0),[Y,_]=m.useState(!1),$=m.useRef(null),L=m.useRef(null),I=m.useRef(""),M=m.useRef(null),T=(o==null?void 0:o.page.french_only)??!1,C=!T&&((o==null?void 0:o.bilingual)??r),x=T?"fr":(o==null?void 0:o.lang)??f,p=m.useMemo(()=>((o==null?void 0:o.page.passages)??[]).filter(s=>s.text.trim()||(o==null?void 0:o.bilingual)&&s.text_fr),[o]),z=(o==null?void 0:o.page.prev_chapter)??null,E=(o==null?void 0:o.page.next_chapter)??null,S=Math.max(1,Math.ceil(((o==null?void 0:o.page.total_in_chapter)??0)/Pe)),A=i===0,F=i>=S-1,fe=()=>{var c;const s=((c=$.current)==null?void 0:c.querySelectorAll("[data-passage-indices]"))??[];for(const d of s)if(d.getBoundingClientRect().bottom>60)return parseInt(d.dataset.passageIndices,10);return null};m.useEffect(()=>{let s=!1;const c=JSON.stringify([n,u,i]),d=I.current===c,k=r?"both":f==="fr"?"fr":"en";return R(!1),d||(w(null),v==null&&window.scrollTo(0,0)),ne.getChapter(n,u,i,k).then(h=>{s||(M.current=d&&window.scrollY>0?fe():null,I.current=c,w({page:h,bilingual:r,lang:f}))}).catch(h=>{console.error("Failed to load the chapter:",h),!s&&(I.current="",w(null),R(!0))}),()=>{s=!0}},[n,u,i,f,r,U]),m.useLayoutEffect(()=>{var d;const s=M.current;if(M.current=null,s==null)return;const c=[...((d=$.current)==null?void 0:d.querySelectorAll("[data-passage-indices]"))??[]].find(k=>k.dataset.passageIndices.split(",").includes(String(s)));c&&window.scrollBy(0,c.getBoundingClientRect().top-40)},[o]),m.useEffect(()=>{p.length!==0&&g(n,u,p[0].index,i,p.map(s=>s.index))},[p]);const pe=m.useMemo(()=>{if(p.length===0)return[];const s=[];let c=[p[0]];for(let d=1;d<p.length;d++){const k=c[c.length-1],h=p[d],B=k.text.trim();ge(k)===ge(h)&&k.index+1===h.index&&!B.match(/[.!?]["'\u201D\u2019)]*\s*$/)?c.push(h):(s.push(c),c=[h])}return s.push(c),s},[p]),ae=v!=null&&p.some(s=>s.index===v);m.useEffect(()=>{if(!ae){_(!1);return}const s=setTimeout(()=>{const d=L.current;d&&window.scrollTo({top:window.scrollY+d.getBoundingClientRect().top-window.innerHeight/4,behavior:"smooth"}),_(!0)},100),c=setTimeout(()=>_(!1),8e3);return()=>{clearTimeout(s),clearTimeout(c)}},[ae,v]);const xe=()=>S<=1?100:Math.round((i+1)/S*100),he=(s,c)=>{const d={index:c.index,text:s};j(k=>k.some(h=>X(h,d))?k.filter(h=>!X(h,d)):[...k,{id:Date.now().toString(),text:s,book:c.book,chapter:c.chapter,index:c.index,savedAt:new Date().toISOString()}])},q=(s,c)=>l.some(d=>X(d,{index:c,text:s})),se=s=>{P(n,u,s)},oe=s=>{s&&P(s.volume,s.chapter)};if(!o)return e.jsx(le,{children:W?e.jsxs(Z,{role:"alert",children:[e.jsx("p",{children:a("readPage.loadFailed")}),e.jsx(O,{onClick:()=>N(s=>s+1),children:a("chat.retry")})," ",e.jsx(O,{onClick:b,children:a("readPage.contents")})]}):e.jsx(Z,{role:"status",children:a("readPage.loadingChapter")})});const K=(s,c,d)=>s.map(k=>{const h=k.index===v;return e.jsxs(Ye,{ref:h&&d?L:void 0,$highlighted:h&&Y,children:[Oe(c(k).trim())," "]},k.index)}),J=o.page.chapter_name,be=o.page.chapter_name_en;return e.jsxs(e.Fragment,{children:[e.jsxs(Ge,{children:[e.jsx(He,{children:e.jsx(We,{$percent:xe()})}),e.jsxs(De,{children:[e.jsx(tn,{$active:r,"aria-pressed":r,onClick:()=>y(!r),title:a(r?"readPage.bilingualHide":"readPage.bilingualShow"),children:"EN + FR"}),S>1&&e.jsxs("span",{children:[i+1," / ",S]})]})]}),e.jsxs(le,{ref:$,$wide:C,children:[e.jsxs(Xe,{children:[e.jsxs(nn,{onClick:b,children:["←",!C&&` ${a("readPage.contents")}`]}),e.jsx(Ve,{children:o.page.volume_name}),S>1&&e.jsx(Qe,{children:a("readPage.pageOf",{current:i+1,total:S})})]}),i===0&&(C?e.jsxs(de,{children:[e.jsx(V,{children:e.jsx(Q,{children:J})}),e.jsx(V,{$secondary:!0,children:e.jsx(Q,{style:{color:"#666"},children:be||J})})]}):e.jsx(Q,{children:J})),T&&(i===0||f!=="fr"||r)&&e.jsx(ee,{children:a("readPage.frenchOnly")}),pe.map((s,c)=>{const d=s.map(h=>h.text.trim()).join(" "),k=s[0];return e.jsx(je.Fragment,{children:e.jsxs(Ue,{"data-passage-indices":s.map(h=>h.index).join(","),children:[e.jsx(qe,{"aria-hidden":"true",children:c+1}),C?(()=>{const h=s.map(B=>(B.text_fr||"").trim()).filter(Boolean).join(" ");return e.jsxs(de,{children:[e.jsx(V,{children:h?e.jsx(ce,{lang:"fr",children:K(s,B=>B.text_fr||"",!0)}):e.jsx(ee,{children:a("passage.frenchUnavailable")})}),e.jsx(V,{$secondary:!0,children:e.jsx(rn,{lang:"en",children:K(s,B=>B.text,!h)})})]})})():e.jsxs(e.Fragment,{children:[k.text_unavailable&&e.jsx(ee,{children:a("passage.frenchUnavailableShowingEnglish")}),e.jsx(ce,{lang:x==="fr"&&!k.text_unavailable?"fr":"en",children:K(s,h=>h.text,!0)})]}),e.jsxs(Ke,{className:"passage-actions",children:[e.jsx(Je,{$active:q(d,k.index),onClick:()=>he(d,k),title:q(d,k.index)?a("passage.bookmarkRemove"):a("passage.bookmarkAdd"),children:q(d,k.index)?a("common.saved"):a("common.save")}),!ke]})]})},`group-${k.index}`)}),p.length===0&&e.jsx(Z,{children:a("readPage.noPassages")})]}),e.jsxs(Ze,{"aria-label":a("readPage.contents"),children:[e.jsxs(O,{onClick:()=>A?oe(z):se(i-1),disabled:A&&!z,"aria-label":a(A?"readPage.previousChapter":"readPage.previousPage"),children:["‹ ",a(A?"readPage.previousChapter":"readPage.previousPage")]}),S>1&&e.jsx(en,{children:a("readPage.pageOf",{current:i+1,total:S})}),e.jsxs(O,{onClick:()=>F?oe(E):se(i+1),disabled:F&&!E,"aria-label":a(F?"readPage.nextChapter":"readPage.nextPage"),children:[a(F?"readPage.nextChapter":"readPage.nextPage")," ›"]})]})]})},sn=t.div`
  position: relative;
`,on=t.button`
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
`,ln=t.div`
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
`,cn=t.div`
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.75rem;
  font-weight: 600;
  color: #6e6459;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  padding: 0.4rem 0.75rem 0.3rem;
`,dn=t.button`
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
`,gn=t.div`
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.7rem;
  font-variant: small-caps;
  color: #8b4513;
  margin-bottom: 0.15rem;
`,mn=t.div`
  font-family: 'Georgia', serif;
  font-size: 0.8rem;
  color: #555;
  line-height: 1.4;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`,un=t.div`
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.82rem;
  color: #6e6459;
  padding: 1rem 0.75rem;
  text-align: center;
`,fn=({bookmarks:n,onNavigate:u})=>{const{t:i}=H(),{language:b}=te(),[P,v]=m.useState(!1),a=m.useRef(null);m.useEffect(()=>{if(!P)return;const g=j=>{a.current&&!a.current.contains(j.target)&&v(!1)},l=j=>{j.key==="Escape"&&v(!1)};return document.addEventListener("mousedown",g),document.addEventListener("keydown",l),()=>{document.removeEventListener("mousedown",g),document.removeEventListener("keydown",l)}},[P]);const f=[...n].sort((g,l)=>new Date(l.savedAt).getTime()-new Date(g.savedAt).getTime());return e.jsxs(sn,{ref:a,children:[e.jsxs(on,{onClick:()=>v(!P),title:i("bookmarks.savedPassages"),"aria-label":`${i("bookmarks.savedPassages")} (${n.length})`,"aria-expanded":P,children:["★ ",n.length>0&&n.length]}),P&&e.jsxs(ln,{children:[e.jsx(cn,{children:i("bookmarks.savedPassages")}),f.length===0?e.jsx(un,{children:i("bookmarks.noSavedPassages")}):f.map(g=>e.jsxs(dn,{$disabled:g.index==null,onClick:()=>{g.index!=null&&(u(g),v(!1))},title:g.index==null?i("bookmarks.positionUnknown"):g.text.slice(0,200),children:[e.jsxs(gn,{children:[G(g.book,b)," — ",G(g.chapter,b)]}),e.jsx(mn,{children:g.text})]},g.id))]})]})},me=t.div`
  font-family: 'Georgia', serif;
  background-color: #f7f4f0;
  min-height: 100vh;
  color: #333;
`,pn=t.button`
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
`,xn=t.div`
  max-width: 720px;
  margin: 0 auto;
  padding: 2.5rem 1.5rem 0;
`,hn=t.h1`
  font-family: 'Belgrano', serif;
  font-size: 2rem;
  font-weight: 400;
  color: #333;
  margin: 0 0 0.5rem;
`,bn=t.p`
  font-family: 'Georgia', serif;
  font-size: 1rem;
  color: #6e6459;
  margin: 0 0 1rem;
  line-height: 1.6;
`,Pn=t.button`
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
`,jn=t.div`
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
`,kn=t.div`
  flex: 1;
  min-width: 0;
`,vn=t.div`
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.82rem;
  color: #8b4513;
  font-weight: 600;
  margin-bottom: 0.15rem;
`,yn=t.div`
  font-family: 'Georgia', serif;
  font-size: 0.78rem;
  color: #6e6459;
`,wn=t.div`
  text-align: center;
  padding: 4rem 2rem;
  font-family: 'IBM Plex Sans', sans-serif;
  color: #6e6459;
`,Sn=t.div`
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.82rem;
  color: #6e6459;
  margin: 0 0 0.5rem;
  line-height: 1.5;
`,Cn=t.span`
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
`,Tn=()=>{var C;const{t:n}=H(),{language:u}=te(),i=ue(),[b,P]=ve(),[v,a]=m.useState([]),[f,g]=m.useState(!0),[l,j]=m.useState(!1),{lastPosition:r}=re(),[y]=D("proust-bookmarks",[]),o=b.get("volume"),w=b.get("chapter"),W=parseInt(b.get("page")||"0",10),R=b.get("passageIndex"),U=R!=null?parseInt(R,10):void 0,N=o&&w;m.useEffect(()=>{let x=!1;return j(!1),ne.getToc(u).then(p=>{x||a(p)}).catch(p=>{console.error("Failed to fetch TOC:",p),x||j(!0)}).finally(()=>{x||g(!1)}),()=>{x=!0}},[u]);const Y=m.useCallback((x,p)=>{P({volume:x.toString(),chapter:p})},[P]),_=m.useCallback((x,p,z)=>{const E={volume:x.toString(),chapter:p};z&&z>0&&(E.page=z.toString()),P(E)},[P]),$=m.useCallback(()=>{P({})},[P]),L=()=>{if(r){const x={volume:r.volume.toString(),chapter:r.chapter};r.page&&r.page>0&&(x.page=r.page.toString()),P(x)}},I=m.useCallback(async x=>{if(x.index!=null)try{i(ye(await ne.locate(x.index)))}catch(p){console.error("Failed to locate passage:",p)}},[i]),M=()=>{if(!o)return"";const x=v.find(p=>p.volume===Number(o));return(x==null?void 0:x.volume_name)||""},T=e.jsxs(Se,{trail:N?[e.jsx(pn,{onClick:$,children:n("common.read")}),M(),G(w,u)]:[n("common.read")],children:[e.jsx(fn,{bookmarks:y,onNavigate:I}),e.jsx(we,{}),e.jsx(ie,{to:"/search",children:n("common.search")}),e.jsx(ie,{to:"/about",children:n("common.about")})]});return f||l?e.jsxs(me,{children:[T,e.jsx(wn,{role:"status",children:n(l?"readPage.loadFailed":"readPage.loadingToc")})]}):e.jsxs(me,{children:[T,N?e.jsx(an,{volume:Number(o),chapter:w,page:W,onNavigateToToc:$,onNavigate:_,highlightPassageIndex:U}):e.jsxs(e.Fragment,{children:[e.jsxs(xn,{children:[e.jsx(hn,{children:n("readPage.title")}),e.jsx(bn,{children:n("readPage.subtitle",{count:v.reduce((x,p)=>x+p.total_passages,0)})}),e.jsxs(Sn,{children:[e.jsxs(Cn,{"aria-hidden":"true",children:[e.jsx("span",{children:"FR"}),e.jsx("span",{children:"EN"})]}),n("readPage.bilingualTocNote")]})]}),r&&e.jsx("div",{style:{maxWidth:"720px",margin:"0 auto",padding:"0 1.5rem",display:"flex"},children:e.jsxs(Pn,{onClick:L,children:[e.jsx(jn,{children:"▶"}),e.jsxs(kn,{children:[e.jsx(vn,{children:n("readPage.continueReading")}),e.jsxs(yn,{children:[((C=v.find(x=>x.volume===r.volume))==null?void 0:C.volume_name)||`Volume ${r.volume}`," — ",G(r.chapter,u)]})]})]})}),e.jsx(Fe,{volumes:v,onSelectChapter:Y})]})]})};export{Tn as default};

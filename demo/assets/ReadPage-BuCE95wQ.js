import{r as u,d as r,u as Y,j as e,a as oe,h as Pe,c as Ce,P as Be,k as W,R as $e,I as Te,f as U,b as Ie,g as Ee,L as _e,e as fe}from"./index-DwK3VdcR.js";import{P as ze}from"./PageHeader-C0vvhWke.js";const ne="proust-local-storage";function J(n,g){const o=u.useCallback(()=>{if(typeof window>"u")return g;try{const c=window.localStorage.getItem(n);return c?JSON.parse(c):g}catch(c){return console.warn(`Error reading localStorage key "${n}":`,c),g}},[n]),[h,f]=u.useState(o),v=u.useCallback(c=>{if(typeof window>"u"){console.warn(`Tried setting localStorage key "${n}" outside of a client`);return}try{let t;try{const d=window.localStorage.getItem(n);t=d?JSON.parse(d):g}catch{t=g}const i=c instanceof Function?c(t):c;window.localStorage.setItem(n,JSON.stringify(i)),f(i),window.dispatchEvent(new CustomEvent(ne,{detail:{key:n}}))}catch(t){console.warn(`Error setting localStorage key "${n}":`,t)}},[n]);return u.useEffect(()=>{f(o());const c=t=>{var i;if(t instanceof StorageEvent){if(t.key!==null&&t.key!==n)return}else if(t instanceof CustomEvent&&((i=t.detail)!=null&&i.key)&&t.detail.key!==n)return;f(o())};return window.addEventListener("storage",c),window.addEventListener(ne,c),()=>{window.removeEventListener("storage",c),window.removeEventListener(ne,c)}},[n,o]),[h,v]}const Me="proust-reading-progress";function ie(){const[n,g]=J(Me,{lastPosition:null,readPassages:[]}),o=(c,t,i,d=0)=>{g(P=>({...P,lastPosition:{volume:c,chapter:t,passageIndex:i,page:d,timestamp:new Date().toISOString()}}))},h=c=>{g(t=>t.readPassages.includes(c)?t:{...t,readPassages:[...t.readPassages,c]})},f=(c,t,i,d,P)=>{g(s=>{const y=P.filter(C=>!s.readPassages.includes(C));return{...s,lastPosition:{volume:c,chapter:t,passageIndex:i,page:d,timestamp:new Date().toISOString()},readPassages:y.length>0?[...s.readPassages,...y]:s.readPassages}})},v=(c,t,i)=>{if(i<=0)return 0;const d=n.readPassages.filter(P=>P>=c&&P<=t).length;return Math.min(100,Math.round(d/i*100))};return{lastPosition:n.lastPosition,readPassages:n.readPassages,setLastPosition:o,markPassageRead:h,setPageProgress:f,getChapterProgress:v}}const Re=r.div`
  max-width: 720px;
  margin: 0 auto;
  padding: 2rem 1.5rem 4rem;
`,Ne=r.div`
  margin-bottom: 1.5rem;
`,Le=r.button`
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
`,Oe=r.span`
  font-family: 'Belgrano', serif;
  font-size: 0.85rem;
  color: #8b4513;
  white-space: nowrap;
`,Fe=r.span`
  font-family: 'Belgrano', serif;
  font-size: 1.25rem;
  color: #333;
  flex: 1;
`,Ae=r.span`
  font-size: 0.7rem;
  color: #6e6459;
  transition: transform 0.2s ease;
  transform: rotate(${n=>n.$open?"90deg":"0deg"});
`,Ve=r.div`
  padding-top: 0.25rem;
`,Ge=r.button`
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
`,De=r.span`
  font-family: 'Georgia', serif;
  font-size: 1rem;
  color: #333;
`,He=r.span`
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.78rem;
  color: #6e6459;
  display: flex;
  align-items: center;
  gap: 0.75rem;
`,We=r.div`
  width: 48px;
  height: 3px;
  background: #e0d8cf;
  border-radius: 2px;
  overflow: hidden;
`,Ue=r.div`
  height: 100%;
  width: ${n=>n.$percent}%;
  background: #8b4513;
  transition: width 0.3s ease;
`,Je=r.span`
  margin-left: 0.6rem;
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.75rem;
  color: #6e6459;
`,Ye=({volumes:n,onSelectChapter:g})=>{const{t:o}=Y(),[h,f]=u.useState(()=>new Set([1])),{getChapterProgress:v,readPassages:c}=ie(),t=(d,P)=>c.filter(s=>s>=d&&s<=P).length,i=d=>{f(P=>{const s=new Set(P);return s.has(d)?s.delete(d):s.add(d),s})};return e.jsx(Re,{children:n.map(d=>{const P=h.has(d.volume);return e.jsxs(Ne,{children:[e.jsxs(Le,{onClick:()=>i(d.volume),"aria-expanded":P,children:[e.jsx(Ae,{$open:P,"aria-hidden":"true",children:"▶"}),e.jsxs(Oe,{children:[o("common.vol")," ",d.volume]}),e.jsxs(Fe,{children:[d.volume_name,d.french_only&&e.jsx(Je,{children:o("readPage.frenchOnlyTag")})]})]}),P&&e.jsx(Ve,{children:d.chapters.map(s=>{const y=v(s.first_index,s.last_index,s.passage_count),C=Math.min(s.passage_count,t(s.first_index,s.last_index));return e.jsxs(Ge,{onClick:()=>g(d.volume,s.name),"aria-label":s.display_name||s.name,children:[e.jsx(De,{children:s.display_name||s.name}),e.jsx(He,{children:y>0&&e.jsxs(e.Fragment,{children:[e.jsx(We,{children:e.jsx(Ue,{$percent:y})}),e.jsxs("span",{children:[C," / ",s.passage_count]})]})})]},s.name)})})]},d.volume)})})};function qe(n){const g=/(\u2018[^\u2019]+\u2019|\*[^*]+\*)/g,o=n.split(g);return o.length===1?n:o.map((h,f)=>h.startsWith("‘")&&h.endsWith("’")?e.jsx("em",{children:h.slice(1,-1)},f):h.startsWith("*")&&h.endsWith("*")&&h.length>2?e.jsx("em",{children:h.slice(1,-1)},f):h)}function te(n,g){return n.index!=null&&g.index!=null?n.index===g.index:!!g.text&&n.text===g.text}const me=r.div`
  max-width: ${n=>n.$wide?"1120px":"780px"};
  margin: 0 auto;
  padding: 1.5rem 1rem 2rem;
  position: relative;
`,re=r.h2`
  font-family: 'Belgrano', serif;
  font-size: 1.6rem;
  color: #333;
  margin: 1rem 0 0.5rem;
  font-weight: 400;
`,Ke=r.div`
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.85rem;
  color: #8b4513;
`,Xe=r.div`
  position: sticky;
  top: 0;
  z-index: 10;
  background: #f7f4f0;
  padding: 0;
`,Qe=r.div`
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.75rem;
  padding: 0.3rem 1rem;
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.78rem;
  color: #6e6459;
`,Ze=r.div`
  height: 3px;
  background: #e0d8cf;
`,en=r.div`
  height: 100%;
  width: ${n=>n.$percent}%;
  background: #8b4513;
  transition: width 0.15s ease;
`,nn=r.div`
  position: relative;
  margin-bottom: 0.6rem;

  &:hover .passage-actions,
  &:focus-within .passage-actions {
    opacity: 1;
  }
`,tn=r.span`
  background: ${n=>n.$highlighted?"rgba(139, 69, 19, 0.12)":"transparent"};
  transition: background 0.8s ease;
`,pe=r.p`
  font-family: 'Georgia', serif;
  font-size: 1.15rem;
  line-height: 1.95;
  color: #333;
  text-align: justify;
  hyphens: auto;
  margin: 0;
  padding: 0.5rem 0;
`,rn=r.span`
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
`,an=r.div`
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
`,sn=r.button`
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
`,on=r.div`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  position: relative;
`,ln=r.span`
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.78rem;
  color: #6e6459;
`,cn=r.nav`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.75rem;
  max-width: 780px;
  margin: 0 auto;
  padding: 0.75rem 1rem 3rem;
`,D=r.button`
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
`,dn=r.span`
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.8rem;
  color: #6e6459;
  white-space: nowrap;

  @media (max-width: 600px) {
    display: none; /* the bar at the top says it already */
  }
`,gn=r.button`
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
`,ae=r.div`
  text-align: center;
  padding: 2rem;
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.9rem;
  color: #6e6459;
`,se=r.span`
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.8rem;
  color: #6e6459;
  font-style: italic;
  display: block;
  margin-top: 0.25rem;
`,un=r.button`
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
`,he=r.div`
  display: flex;
  gap: 2rem;

  @media (max-width: 768px) {
    flex-direction: column;
    gap: 0;
  }
`,H=r.div`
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
`,fn=r.p`
  font-family: 'Georgia', serif;
  font-size: 1.08rem;
  line-height: 1.9;
  color: #5f5648;
  text-align: justify;
  hyphens: auto;
  margin: 0;
  padding: 0.5rem 0;
`,xe=n=>n.text_unavailable||n.text_fr===null||n.text_fr==="",mn=({volume:n,chapter:g,page:o,onNavigateToToc:h,onNavigate:f,highlightPassageIndex:v,showBoth:c})=>{const{t}=Y(),{textLanguage:i}=oe();Pe();const{key:d}=Ce(),{setPageProgress:P}=ie(),[s,y]=J("proust-bookmarks",[]),[C,_]=J("proust-bilingual",!1),[q,R]=u.useState(c??!1),S=q||C,N=a=>{R(!1),_(a)},[l,z]=u.useState(null),[L,O]=u.useState(!1),[K,X]=u.useState(0),[F,E]=u.useState(!1),x=u.useRef(null),j=u.useRef(null),$=u.useRef(""),M=u.useRef(null),T=(l==null?void 0:l.page.french_only)??!1,A=!T&&((l==null?void 0:l.bilingual)??S),we=T?"fr":(l==null?void 0:l.lang)??i,B=u.useMemo(()=>((l==null?void 0:l.page.passages)??[]).filter(a=>a.text.trim()||(l==null?void 0:l.bilingual)&&a.text_fr),[l]),le=(l==null?void 0:l.page.prev_chapter)??null,ce=(l==null?void 0:l.page.next_chapter)??null,k=Math.max(1,Math.ceil(((l==null?void 0:l.page.total_in_chapter)??0)/Be)),V=o===0,G=o>=k-1,ve=()=>{var m;const a=((m=x.current)==null?void 0:m.querySelectorAll("[data-passage-indices]"))??[];for(const p of a)if(p.getBoundingClientRect().bottom>60)return parseInt(p.dataset.passageIndices,10);return null};u.useEffect(()=>{let a=!1;const m=JSON.stringify([n,g,o]),p=$.current===m,w=S?"both":i==="fr"?"fr":"en";return O(!1),p||(z(null),v==null&&window.scrollTo(0,0)),W.getChapter(n,g,o,w).then(b=>{a||(M.current=p&&window.scrollY>0?ve():null,$.current=m,z({page:b,bilingual:S,lang:i}))}).catch(b=>{console.error("Failed to load the chapter:",b),!a&&($.current="",z(null),O(!0))}),()=>{a=!0}},[n,g,o,i,S,K]),u.useLayoutEffect(()=>{var p;const a=M.current;if(M.current=null,a==null)return;const m=[...((p=x.current)==null?void 0:p.querySelectorAll("[data-passage-indices]"))??[]].find(w=>w.dataset.passageIndices.split(",").includes(String(a)));m&&window.scrollBy(0,m.getBoundingClientRect().top-40)},[l]),u.useEffect(()=>{B.length!==0&&P(n,g,B[0].index,o,l.page.passages.map(a=>a.index))},[B]);const je=u.useMemo(()=>{if(B.length===0)return[];const a=[];let m=[B[0]];for(let p=1;p<B.length;p++){const w=m[m.length-1],b=B[p],I=w.text.trim();xe(w)===xe(b)&&w.index+1===b.index&&!I.match(/[.!?…][\s"'\u201D\u2019»)]*$/)?m.push(b):(a.push(m),m=[b])}return a.push(m),a},[B]),de=v!=null&&B.some(a=>a.index===v);u.useEffect(()=>{if(!de){E(!1);return}const a=setTimeout(()=>{const p=j.current;p&&window.scrollTo({top:window.scrollY+p.getBoundingClientRect().top-window.innerHeight/4,behavior:"smooth"}),E(!0)},100),m=setTimeout(()=>E(!1),8e3);return()=>{clearTimeout(a),clearTimeout(m)}},[de,v,d]),u.useEffect(()=>{l&&o>=k&&f(n,g,k-1,!0)},[l,o,k]);const ye=()=>k<=1?100:Math.round((o+1)/k*100),ke=(a,m)=>{const p={index:m.index,text:a};y(w=>w.some(b=>te(b,p))?w.filter(b=>!te(b,p)):[...w,{id:Date.now().toString(),text:a,book:m.book,chapter:m.chapter,index:m.index,savedAt:new Date().toISOString()}])},Q=(a,m)=>s.some(p=>te(p,{index:m,text:a})),ge=a=>{f(n,g,a)},ue=a=>{a&&f(a.volume,a.chapter)};if(!l)return e.jsx(me,{children:L?e.jsxs(ae,{role:"alert",children:[e.jsx("p",{children:t("readPage.loadFailed")}),e.jsx(D,{onClick:()=>X(a=>a+1),children:t("chat.retry")})," ",e.jsx(D,{onClick:h,children:t("readPage.contents")})]}):e.jsx(ae,{role:"status",children:t("readPage.loadingChapter")})});const Z=(a,m,p)=>a.map(w=>{const b=w.index===v;return e.jsxs(tn,{ref:b&&p?j:void 0,$highlighted:b&&F,children:[qe(m(w).trim())," "]},w.index)}),ee=l.page.chapter_name,Se=l.page.chapter_name_en;return e.jsxs(e.Fragment,{children:[e.jsxs(Xe,{children:[e.jsx(Ze,{children:e.jsx(en,{$percent:ye()})}),e.jsxs(Qe,{children:[T?e.jsx("span",{children:t("readPage.frenchOnlyTag")}):e.jsx(un,{$active:S,"aria-pressed":S,onClick:()=>N(!S),title:t(S?"readPage.bilingualHide":"readPage.bilingualShow"),children:"EN + FR"}),k>1&&e.jsxs("span",{children:[o+1," / ",k]})]})]}),e.jsxs(me,{ref:x,$wide:A,children:[e.jsxs(on,{children:[e.jsxs(gn,{onClick:h,"aria-label":t("readPage.contents"),children:["←",!A&&` ${t("readPage.contents")}`]}),e.jsx(Ke,{children:l.page.volume_name}),k>1&&e.jsx(ln,{children:t("readPage.pageOf",{current:o+1,total:k})})]}),o===0&&(A?e.jsxs(he,{children:[e.jsx(H,{children:e.jsx(re,{children:ee})}),e.jsx(H,{$secondary:!0,children:e.jsx(re,{style:{color:"#666"},children:Se||ee})})]}):e.jsx(re,{children:ee})),T&&(o===0||i!=="fr"||S)&&e.jsx(se,{children:t("readPage.frenchOnly")}),je.map((a,m)=>{const p=a.map(b=>b.text.trim()).join(" "),w=a[0];return e.jsx($e.Fragment,{children:e.jsxs(nn,{"data-passage-indices":a.map(b=>b.index).join(","),children:[e.jsx(rn,{"aria-hidden":"true",children:m+1}),A?(()=>{const b=a.map(I=>(I.text_fr||"").trim()).filter(Boolean).join(" ");return e.jsxs(he,{children:[e.jsx(H,{children:b?e.jsx(pe,{lang:"fr",children:Z(a,I=>I.text_fr||"",!0)}):e.jsx(se,{children:t("passage.frenchUnavailable")})}),e.jsx(H,{$secondary:!0,children:e.jsx(fn,{lang:"en",children:Z(a,I=>I.text,!b)})})]})})():e.jsxs(e.Fragment,{children:[w.text_unavailable&&e.jsx(se,{children:t("passage.frenchUnavailableShowingEnglish")}),e.jsx(pe,{lang:we==="fr"&&!w.text_unavailable?"fr":"en",children:Z(a,b=>b.text,!0)})]}),e.jsxs(an,{className:"passage-actions",children:[e.jsx(sn,{$active:Q(p,w.index),onClick:()=>ke(p,w),title:Q(p,w.index)?t("passage.bookmarkRemove"):t("passage.bookmarkAdd"),children:Q(p,w.index)?t("common.saved"):t("common.save")}),!Te]})]})},`group-${w.index}`)}),B.length===0&&e.jsx(ae,{children:t("readPage.noPassages")})]}),e.jsxs(cn,{"aria-label":t("readPage.contents"),children:[e.jsxs(D,{onClick:()=>V?ue(le):ge(o-1),disabled:V&&!le,"aria-label":t(V?"readPage.previousChapter":"readPage.previousPage"),children:["‹ ",t(V?"readPage.previousChapter":"readPage.previousPage")]}),k>1&&e.jsx(dn,{children:t("readPage.pageOf",{current:o+1,total:k})}),e.jsxs(D,{onClick:()=>G?ue(ce):ge(o+1),disabled:G&&!ce,"aria-label":t(G?"readPage.nextChapter":"readPage.nextPage"),children:[t(G?"readPage.nextChapter":"readPage.nextPage")," ›"]})]})]})},pn=r.div`
  position: relative;
`,hn=r.button`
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
`,xn=r.div`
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
`,bn=r.div`
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.75rem;
  font-weight: 600;
  color: #6e6459;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  padding: 0.4rem 0.75rem 0.3rem;
`,Pn=r.button`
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
`,wn=r.div`
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.7rem;
  font-variant: small-caps;
  color: #8b4513;
  margin-bottom: 0.15rem;
`,vn=r.div`
  font-family: 'Georgia', serif;
  font-size: 0.8rem;
  color: #555;
  line-height: 1.4;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`,jn=r.div`
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.82rem;
  color: #6e6459;
  padding: 1rem 0.75rem;
  text-align: center;
`,yn=({bookmarks:n,onNavigate:g})=>{const{t:o}=Y(),{language:h}=oe(),[f,v]=u.useState(!1),c=u.useRef(null);u.useEffect(()=>{if(!f)return;const i=P=>{c.current&&!c.current.contains(P.target)&&v(!1)},d=P=>{var s,y;P.key==="Escape"&&(v(!1),(y=(s=c.current)==null?void 0:s.querySelector("button"))==null||y.focus())};return document.addEventListener("mousedown",i),document.addEventListener("keydown",d),()=>{document.removeEventListener("mousedown",i),document.removeEventListener("keydown",d)}},[f]);const t=[...n].sort((i,d)=>new Date(d.savedAt).getTime()-new Date(i.savedAt).getTime());return e.jsxs(pn,{ref:c,children:[e.jsxs(hn,{onClick:()=>v(!f),title:o("bookmarks.savedPassages"),"aria-label":`${o("bookmarks.savedPassages")} (${n.length})`,"aria-expanded":f,children:["★ ",n.length>0&&n.length]}),f&&e.jsxs(xn,{children:[e.jsx(bn,{children:o("bookmarks.savedPassages")}),t.length===0?e.jsx(jn,{children:o("bookmarks.noSavedPassages")}):t.map(i=>e.jsxs(Pn,{$disabled:i.index==null,onClick:()=>{i.index!=null&&(g(i),v(!1))},title:i.index==null?o("bookmarks.positionUnknown"):i.text.slice(0,200),children:[e.jsxs(wn,{children:[U(i.book,h)," — ",U(i.chapter,h)]}),e.jsx(vn,{children:i.text})]},i.id))]})]})},be=r.div`
  font-family: 'Georgia', serif;
  background-color: #f7f4f0;
  min-height: 100vh;
  color: #333;
`,kn=r.button`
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
`,Sn=r.div`
  max-width: 720px;
  margin: 0 auto;
  padding: 2.5rem 1.5rem 0;
`,Cn=r.h1`
  font-family: 'Belgrano', serif;
  font-size: 2rem;
  font-weight: 400;
  color: #333;
  margin: 0 0 0.5rem;
`,Bn=r.p`
  font-family: 'Georgia', serif;
  font-size: 1rem;
  color: #6e6459;
  margin: 0 0 1rem;
  line-height: 1.6;
`,$n=r.button`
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
`,Tn=r.div`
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
`,In=r.div`
  flex: 1;
  min-width: 0;
`,En=r.div`
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.82rem;
  color: #8b4513;
  font-weight: 600;
  margin-bottom: 0.15rem;
`,_n=r.div`
  font-family: 'Georgia', serif;
  font-size: 0.78rem;
  color: #6e6459;
`,zn=r.div`
  text-align: center;
  padding: 4rem 2rem;
  font-family: 'IBM Plex Sans', sans-serif;
  color: #6e6459;
`,Mn=r.div`
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.82rem;
  color: #6e6459;
  margin: 0 0 0.5rem;
  line-height: 1.5;
`,Rn=r.span`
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
`,On=()=>{var E;const{t:n}=Y(),{language:g}=oe(),o=Pe(),[h,f]=Ie(),[v,c]=u.useState([]),[t,i]=u.useState(!0),[d,P]=u.useState(!1),{lastPosition:s}=ie(),[y]=J("proust-bookmarks",[]),C=h.get("volume"),_=h.get("chapter"),q=Math.max(0,parseInt(h.get("page")||"0",10)||0),R=h.get("passageIndex"),S=R!=null?parseInt(R,10):void 0,N=C&&_;u.useEffect(()=>{let x=!1;return P(!1),W.getToc(g).then(j=>{x||c(j)}).catch(j=>{console.error("Failed to fetch TOC:",j),x||P(!0)}).finally(()=>{x||i(!1)}),()=>{x=!0}},[g]);const l=u.useCallback((x,j)=>{f({volume:x.toString(),chapter:j})},[f]),z=u.useCallback((x,j,$,M=!1)=>{const T={volume:x.toString(),chapter:j};$&&$>0&&(T.page=$.toString()),f(T,{replace:M})},[f]),L=u.useCallback(()=>{f({})},[f]),O=()=>{if(s){const x={volume:s.volume.toString(),chapter:s.chapter};s.page&&s.page>0&&(x.page=s.page.toString()),f(x)}},K=u.useCallback(async x=>{if(x.index!=null)try{o(Ee(await W.locate(x.index)))}catch(j){console.error("Failed to locate passage:",j)}},[o]),X=()=>{if(!C)return"";const x=v.find(j=>j.volume===Number(C));return(x==null?void 0:x.volume_name)||""},F=e.jsxs(ze,{trail:N?[e.jsx(kn,{onClick:L,children:n("common.read")}),X(),U(_,g)]:[n("common.read")],children:[e.jsx(yn,{bookmarks:y,onNavigate:K}),e.jsx(_e,{}),e.jsx(fe,{to:"/search",children:n("common.search")}),e.jsx(fe,{to:"/about",children:n("common.about")})]});return t||d?e.jsxs(be,{children:[F,e.jsx(zn,{role:"status",children:n(d?"readPage.loadFailed":"readPage.loadingToc")})]}):e.jsxs(be,{children:[F,N?e.jsx(mn,{volume:Number(C),chapter:_,page:q,onNavigateToToc:L,onNavigate:z,highlightPassageIndex:S,showBoth:h.get("both")==="1"}):e.jsxs(e.Fragment,{children:[e.jsxs(Sn,{children:[e.jsx(Cn,{children:n("readPage.title")}),e.jsx(Bn,{children:n("readPage.subtitle",{count:v.reduce((x,j)=>x+j.total_passages,0)})}),e.jsxs(Mn,{children:[e.jsxs(Rn,{"aria-hidden":"true",children:[e.jsx("span",{children:"FR"}),e.jsx("span",{children:"EN"})]}),n("readPage.bilingualTocNote"),W.hasFrenchOnly&&` ${n("readPage.frenchOnly")}`]})]}),s&&e.jsx("div",{style:{maxWidth:"720px",margin:"0 auto",padding:"0 1.5rem",display:"flex"},children:e.jsxs($n,{onClick:O,children:[e.jsx(Tn,{children:"▶"}),e.jsxs(In,{children:[e.jsx(En,{children:n("readPage.continueReading")}),e.jsxs(_n,{children:[((E=v.find(x=>x.volume===s.volume))==null?void 0:E.volume_name)||`Volume ${s.volume}`," — ",U(s.chapter,g)]})]})]})}),e.jsx(Ye,{volumes:v,onSelectChapter:l})]})]})};export{On as default};

import{d as s,m as U,u as G,a as H,b as K,r as l,c as $,s as D,j as r,L as Q,e as b,f as E,g as V,i as _,T as J}from"./index-DwK3VdcR.js";import{P as W}from"./PageHeader-C0vvhWke.js";const T=10,X=s.div`
  background-color: #f7f4f0;
  min-height: 100vh;
  color: #333;
  font-family: 'Georgia', serif;
`,Y=s.main`
  max-width: 720px;
  margin: 0 auto;
  padding: 2.5rem 1.5rem 4rem;

  @media (max-width: 768px) {
    padding: 1.5rem 1rem 3rem;
  }
`,Z=s.h1`
  font-family: 'Belgrano', serif;
  font-size: 2rem;
  font-weight: 400;
  margin: 0 0 0.5rem;
`,B=s.p`
  font-size: 1rem;
  line-height: 1.6;
  color: #5f5648;
  margin: 0 0 1.25rem;
`,ee=s.form`
  display: flex;
  gap: 0.5rem;
`,re=s.input`
  flex: 1;
  min-width: 0;
  padding: 0.8rem 1.1rem;
  border: 1px solid #a89888;
  border-radius: 24px;
  background: #fff;
  color: #333;
  font-family: 'Georgia', serif;
  font-size: 1rem;

  &::placeholder {
    color: #6e6459;
    font-style: italic;
  }
`,ne=s.button`
  border: none;
  border-radius: 24px;
  padding: 0 1.3rem;
  background: #8b4513;
  color: #fff;
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.95rem;
  cursor: pointer;

  &:hover {
    background: #6b3410;
  }
`,te=s.fieldset`
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 1rem;
  border: none;
  margin: 0.75rem 0 0;
  padding: 0 0 0 0.3rem;
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.88rem;
  color: #5f5648;

  legend {
    float: left;
    padding: 0.25rem 0;
  }

  label {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.25rem 0;
    cursor: pointer;
  }

  input {
    accent-color: #8b4513;
  }
`,se=s.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
  margin-top: 0.75rem;
`,ae=s(b)`
  border: 1px solid #c4a882;
  border-radius: 10px;
  padding: 0.55rem 0.9rem;
  background: rgba(58, 48, 40, 0.04);
  color: #3a3028;
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.92rem;

  &:hover {
    background: #f1ede9;
    border-color: #8b4513;
  }
`,g=s.p`
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.9rem;
  color: #6e6459;
  margin: 1.75rem 0 0.75rem;
`,I=s.button`
  background: none;
  border: none;
  padding: 0.3rem 0;
  font: inherit;
  color: #8b4513;
  text-decoration: underline;
  cursor: pointer;
`,oe=s.ol`
  list-style: none;
  margin: 0;
  padding: 0;
`,ie=s.li`
  background: rgba(255, 255, 255, 0.85);
  border: 1px solid #e0d8cf;
  border-radius: 10px;
  padding: 1.1rem 1.4rem;
  margin-bottom: 0.75rem;

  @media (max-width: 768px) {
    padding: 1rem;
  }
`,ce=s.div`
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.82rem;
  color: #8b4513;
`,le=s.p`
  font-size: 1.02rem;
  line-height: 1.8;
  margin: 0.4rem 0 0.6rem;

  mark {
    background: rgba(139, 69, 19, 0.14);
    color: inherit;
    border-radius: 2px;
    padding: 0 0.1em;
  }
`,L=s(b)`
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.88rem;
  color: #8b4513;
  text-decoration: underline;
`,de=new Map(U.volumes.map(n=>[n.volume,n.name])),he=()=>{const{t:n}=G(),{language:f,textLanguage:M}=H(),[p,j]=K(),d=p.get("q")??"",y=p.get("in"),i=y==="en"||y==="fr"?y:f==="fr"?"fr":"en",k=i==="fr"?"en":"fr",[S,R]=l.useState(d),m=$().state,c=(m==null?void 0:m.limit)??T,v=l.useRef(m==null?void 0:m.opened),u=l.useRef(null),z=l.useRef(null),[q,F]=l.useState(0),[t,x]=l.useState({status:"idle"});l.useEffect(()=>{R(d)},[d]),l.useEffect(()=>{var a,o,C;if(t.status!=="done")return;const e=(a=z.current)==null?void 0:a.querySelectorAll("a");if(v.current!=null){const h=e==null?void 0:e[t.hits.findIndex(A=>A.index===v.current)];v.current=void 0,h==null||h.focus({preventScroll:!0}),(o=h==null?void 0:h.parentElement)==null||o.scrollIntoView({block:"center"})}else u.current!=null&&t.hits.length>u.current&&c>u.current&&((C=e==null?void 0:e[u.current])==null||C.focus({preventScroll:!0}),u.current=null)},[t,c]),l.useEffect(()=>{if(!d.trim()){x({status:"idle"});return}let e=!1;return D(d,i,c+1,(a,o)=>{e||x({status:"loading",loaded:a,total:o})}).then(({hits:a,total:o})=>{e||x({status:"done",hits:a,total:o})}).catch(a=>{console.error(a),e||x({status:"failed"})}),()=>{e=!0}},[d,i,c,q]);const w=(e,a)=>{const o={};e.trim()&&(o.q=e.trim()),a!==f&&(o.in=a),j(o)},N=n("search.topics",{lng:i,returnObjects:!0}),P=d.replace(/^[\s"“«]+|[\s"”»]+$/g,""),O=e=>n(e==="fr"?"search.french":"search.english");return r.jsxs(X,{children:[r.jsxs(W,{trail:[n("common.search")],children:[r.jsx(Q,{}),r.jsx(b,{to:"/read",children:n("common.read")}),r.jsx(b,{to:"/about",children:n("common.about")})]}),r.jsxs(Y,{children:[r.jsx(Z,{children:n("search.title")}),r.jsx(B,{children:n("search.note")}),r.jsxs(ee,{role:"search",onSubmit:e=>{e.preventDefault(),w(S,i)},children:[r.jsx(re,{type:"text",role:"searchbox",enterKeyHint:"search",value:S,onChange:e=>R(e.target.value),placeholder:n("search.placeholder"),"aria-label":n("search.title")}),r.jsx(ne,{type:"submit",children:n("common.search")})]}),r.jsxs(te,{children:[r.jsx("legend",{children:n("search.searchIn")}),["en","fr"].map(e=>r.jsxs("label",{children:[r.jsx("input",{type:"radio",name:"search-language",checked:i===e,onChange:()=>w(S,e)}),O(e)]},e))]}),t.status==="idle"&&r.jsxs(r.Fragment,{children:[r.jsx(g,{children:n("search.tryOne")}),r.jsx(se,{children:N.map(e=>r.jsx(ae,{lang:i,to:`/search?${new URLSearchParams({q:e,...i!==f&&{in:i}})}`,children:e},e))})]}),r.jsxs("div",{"aria-live":"polite",children:[t.status==="loading"&&r.jsx(g,{children:n("search.loading",{loaded:t.loaded,total:t.total})}),t.status==="failed"&&r.jsxs(g,{children:[n("search.failed")," ",r.jsx(I,{onClick:()=>F(e=>e+1),children:n("chat.retry")})]}),t.status==="done"&&t.hits.length>0&&r.jsx(g,{children:t.total===null?n("search.closest",{count:Math.min(c,t.hits.length),query:P}):n("search.inOrder",{count:t.total,query:P})}),t.status==="done"&&t.hits.length===0&&r.jsxs(g,{children:[n("search.nothing",{query:P})," ",r.jsx(I,{onClick:()=>w(d,k),children:n(k==="fr"?"search.tryFrench":"search.tryEnglish")})]})]}),t.status==="done"&&r.jsx(oe,{ref:z,children:t.hits.slice(0,c).map(e=>r.jsxs(ie,{children:[r.jsxs(ce,{children:[n("common.vol")," ",e.volume,", ",E(de.get(e.volume)??"",f)," — ",E(e.chapter,f)]}),r.jsx(le,{lang:i,children:e.segments.map((a,o)=>a.hit?r.jsx("mark",{children:a.text},o):a.text)}),r.jsx(L,{to:V({...e,passageIndex:e.index})+(i!==M&&!_(e.volume)?"&both=1":""),onClick:()=>j(p,{replace:!0,state:{limit:c,opened:e.index}}),children:n("passage.readInContext")})]},e.index))}),t.status==="done"&&t.hits.length>c&&r.jsx(I,{onClick:()=>{u.current=c,j(p,{replace:!0,state:{limit:c+T}})},children:n("search.more")}),t.status==="done"&&r.jsx(B,{style:{marginTop:"1.5rem"},children:r.jsx(J,{i18nKey:"search.browse",components:[r.jsx(L,{to:"/read"})]})})]})]})};export{he as default};

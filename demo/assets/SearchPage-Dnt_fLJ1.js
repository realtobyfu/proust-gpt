import{d as n,m as O,u as U,a as G,b as H,r as l,s as K,j as e,L as $,c as f,e as I,f as A,T as D}from"./index-ChUnUDwU.js";import{u as J,P as Q}from"./useLocalStorage-DENn_JvC.js";const y=10,_=n.div`
  background-color: #f7f4f0;
  min-height: 100vh;
  color: #333;
  font-family: 'Georgia', serif;
`,V=n.main`
  max-width: 720px;
  margin: 0 auto;
  padding: 2.5rem 1.5rem 4rem;

  @media (max-width: 768px) {
    padding: 1.5rem 1rem 3rem;
  }
`,W=n.h1`
  font-family: 'Belgrano', serif;
  font-size: 2rem;
  font-weight: 400;
  margin: 0 0 0.5rem;
`,L=n.p`
  font-size: 1rem;
  line-height: 1.6;
  color: #5f5648;
  margin: 0 0 1.25rem;
`,X=n.form`
  display: flex;
  gap: 0.5rem;
`,Y=n.input`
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
`,Z=n.button`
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
`,ee=n.fieldset`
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
`,re=n.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
  margin-top: 0.75rem;
`,se=n(f)`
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
`,h=n.p`
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.9rem;
  color: #6e6459;
  margin: 1.75rem 0 0.75rem;
`,S=n.button`
  background: none;
  border: none;
  padding: 0.3rem 0;
  font: inherit;
  color: #8b4513;
  text-decoration: underline;
  cursor: pointer;
`,te=n.ol`
  list-style: none;
  margin: 0;
  padding: 0;
`,ne=n.li`
  background: rgba(255, 255, 255, 0.85);
  border: 1px solid #e0d8cf;
  border-radius: 10px;
  padding: 1.1rem 1.4rem;
  margin-bottom: 0.75rem;

  @media (max-width: 768px) {
    padding: 1rem;
  }
`,ae=n.div`
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.82rem;
  color: #8b4513;
`,oe=n.p`
  font-size: 1.02rem;
  line-height: 1.8;
  margin: 0.4rem 0 0.6rem;

  mark {
    background: rgba(139, 69, 19, 0.14);
    color: inherit;
    border-radius: 2px;
    padding: 0 0.1em;
  }
`,z=n(f)`
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.88rem;
  color: #8b4513;
  text-decoration: underline;
`,ie=new Map(O.volumes.map(s=>[s.volume,s.name])),de=()=>{const{t:s}=U(),{language:d,textLanguage:B}=G(),[,C]=J("proust-bilingual",!1),[k,T]=H(),i=k.get("q")??"",g=k.get("in"),a=g==="en"||g==="fr"?g:d==="fr"?"fr":"en",v=a==="fr"?"en":"fr",[p,w]=l.useState(i),[m,P]=l.useState(y),[E,M]=l.useState(0),[t,u]=l.useState({status:"idle"});l.useEffect(()=>{w(i)},[i]);const x=JSON.stringify([i,a]),[R,q]=l.useState(x);R!==x&&(q(x),P(y)),l.useEffect(()=>{if(!i.trim()){u({status:"idle"});return}let r=!1;return K(i,a,m+1,(o,c)=>{r||u({status:"loading",loaded:o,total:c})}).then(({hits:o,total:c})=>{r||u({status:"done",hits:o,total:c})}).catch(o=>{console.error(o),r||u({status:"failed"})}),()=>{r=!0}},[i,a,m,E]);const b=(r,o)=>{const c={};r.trim()&&(c.q=r.trim()),o!==d&&(c.in=o),T(c)},N=s("search.topics",{lng:a,returnObjects:!0}),j=i.replace(/^[\s"“«]+|[\s"”»]+$/g,""),F=r=>s(r==="fr"?"search.french":"search.english");return e.jsxs(_,{children:[e.jsxs(Q,{trail:[s("common.search")],children:[e.jsx($,{}),e.jsx(f,{to:"/read",children:s("common.read")}),e.jsx(f,{to:"/about",children:s("common.about")})]}),e.jsxs(V,{children:[e.jsx(W,{children:s("search.title")}),e.jsx(L,{children:s("search.note")}),e.jsxs(X,{role:"search",onSubmit:r=>{r.preventDefault(),b(p,a)},children:[e.jsx(Y,{type:"text",role:"searchbox",enterKeyHint:"search",value:p,onChange:r=>w(r.target.value),placeholder:s("search.placeholder"),"aria-label":s("search.title")}),e.jsx(Z,{type:"submit",children:s("common.search")})]}),e.jsxs(ee,{children:[e.jsx("legend",{children:s("search.searchIn")}),["en","fr"].map(r=>e.jsxs("label",{children:[e.jsx("input",{type:"radio",name:"search-language",checked:a===r,onChange:()=>b(p,r)}),F(r)]},r))]}),t.status==="idle"&&e.jsxs(e.Fragment,{children:[e.jsx(h,{children:s("search.tryOne")}),e.jsx(re,{children:N.map(r=>e.jsx(se,{lang:a,to:`/search?${new URLSearchParams({q:r,...a!==d&&{in:a}})}`,children:r},r))})]}),e.jsxs("div",{"aria-live":"polite",children:[t.status==="loading"&&e.jsx(h,{children:s("search.loading",{loaded:t.loaded,total:t.total})}),t.status==="failed"&&e.jsxs(h,{children:[s("search.failed")," ",e.jsx(S,{onClick:()=>M(r=>r+1),children:s("chat.retry")})]}),t.status==="done"&&t.hits.length>0&&e.jsx(h,{children:t.total===null?s("search.closest",{count:Math.min(m,t.hits.length),query:j}):s("search.inOrder",{count:t.total,query:j})}),t.status==="done"&&t.hits.length===0&&e.jsxs(h,{children:[s("search.nothing",{query:j})," ",e.jsx(S,{onClick:()=>b(i,v),children:s(v==="fr"?"search.tryFrench":"search.tryEnglish")})]})]}),t.status==="done"&&e.jsx(te,{children:t.hits.slice(0,m).map(r=>e.jsxs(ne,{children:[e.jsxs(ae,{children:[s("common.vol")," ",r.volume,", ",I(ie.get(r.volume)??"",d)," — ",I(r.chapter,d)]}),e.jsx(oe,{lang:a,children:r.segments.map((o,c)=>o.hit?e.jsx("mark",{children:o.text},c):o.text)}),e.jsx(z,{to:A({...r,passageIndex:r.index}),onClick:()=>{a!==B&&C(!0)},children:s("passage.readInContext")})]},r.index))}),t.status==="done"&&t.hits.length>m&&e.jsx(S,{onClick:()=>P(r=>r+y),children:s("search.more")}),t.status==="done"&&e.jsx(L,{style:{marginTop:"1.5rem"},children:e.jsx(D,{i18nKey:"search.browse",components:[e.jsx(z,{to:"/read"})]})})]})]})};export{de as default};

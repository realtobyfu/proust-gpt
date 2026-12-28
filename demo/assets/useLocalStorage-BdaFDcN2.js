import{d as i,j as a,R as u,c as g,r as c}from"./index-D_1RczWF.js";const p=i.header`
  background-color: #faf8f5;
  border-bottom: 1px solid #e0d8cf;
  padding: 1.1rem 2rem;
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 0.6rem 1.5rem;

  @media (max-width: 768px) {
    padding: 0.75rem 1rem;
  }
`,x=i.nav`
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 1rem;
  color: #5f5648;
  min-width: 0;

  a {
    color: #8b4513;
    text-decoration: none;

    &:hover {
      text-decoration: underline;
    }
  }

  @media (max-width: 768px) {
    font-size: 0.9rem;
  }
`,h=i(g)`
  font-family: 'Belgrano', serif;
  white-space: nowrap;
`,S=i.span`
  margin: 0 0.4rem;
  color: #a89888;
`,E=i.div`
  display: flex;
  align-items: center;
  gap: 1rem;
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.9rem;

  a {
    color: #8b4513;
    text-decoration: underline;
  }
`,v=({trail:e,children:n})=>a.jsxs(p,{children:[a.jsxs(x,{"aria-label":"Breadcrumb",children:[a.jsx(h,{to:"/",children:"Proust GPT"}),e.map((o,d)=>a.jsxs(u.Fragment,{children:[a.jsx(S,{"aria-hidden":"true",children:">"}),o]},d))]}),a.jsx(E,{children:n})]}),m="proust-local-storage";function j(e,n){const o=c.useCallback(()=>{if(typeof window>"u")return n;try{const t=window.localStorage.getItem(e);return t?JSON.parse(t):n}catch(t){return console.warn(`Error reading localStorage key "${e}":`,t),n}},[e]),[d,l]=c.useState(o),w=c.useCallback(t=>{if(typeof window>"u"){console.warn(`Tried setting localStorage key "${e}" outside of a client`);return}try{let r;try{const f=window.localStorage.getItem(e);r=f?JSON.parse(f):n}catch{r=n}const s=t instanceof Function?t(r):t;window.localStorage.setItem(e,JSON.stringify(s)),l(s),window.dispatchEvent(new CustomEvent(m,{detail:{key:e}}))}catch(r){console.warn(`Error setting localStorage key "${e}":`,r)}},[e]);return c.useEffect(()=>{l(o());const t=r=>{var s;if(r instanceof StorageEvent){if(r.key!==null&&r.key!==e)return}else if(r instanceof CustomEvent&&((s=r.detail)!=null&&s.key)&&r.detail.key!==e)return;l(o())};return window.addEventListener("storage",t),window.addEventListener(m,t),()=>{window.removeEventListener("storage",t),window.removeEventListener(m,t)}},[e,o]),[d,w]}export{v as P,j as u};

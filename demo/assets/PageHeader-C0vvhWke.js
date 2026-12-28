import{d as r,j as e,R as i,e as s}from"./index-DwK3VdcR.js";const d=r.header`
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
`,m=r.nav`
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
`,c=r(s)`
  font-family: 'Belgrano', serif;
  white-space: nowrap;
`,l=r.span`
  margin: 0 0.4rem;
  color: #a89888;
`,f=r.div`
  display: flex;
  align-items: center;
  gap: 1rem;
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.9rem;

  a {
    color: #8b4513;
    text-decoration: underline;
  }
`,p=({trail:a,children:n})=>e.jsxs(d,{children:[e.jsxs(m,{"aria-label":"Breadcrumb",children:[e.jsx(c,{to:"/",children:"Proust GPT"}),a.map((o,t)=>e.jsxs(i.Fragment,{children:[e.jsx(l,{"aria-hidden":"true",children:">"}),o]},t))]}),e.jsx(f,{children:n})]});export{p as P};

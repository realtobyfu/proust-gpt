import{d as t,h as c,u as d,a as m,j as e,L as x,T as r,I as b,k as h,e as u}from"./index-DwK3VdcR.js";const f=t.div`
  font-family: 'Georgia', serif;
  color: #333;
  background-color: #f7f4f0;
  min-height: 100vh;
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  position: relative;
`,g=t.div`
  width: 100%;
  padding: 1.25rem 2rem;
  box-sizing: border-box;
  display: flex;
  justify-content: space-between;
  align-items: center;
`,j=t.button`
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  background: rgba(139, 69, 19, 0.05);
  border: 1px solid #d4ccc3;
  border-radius: 20px;
  padding: 0.4rem 1rem;
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.85rem;
  color: #8b4513;
  cursor: pointer;
  transition: all 0.15s ease;

  &:hover {
    background: rgba(139, 69, 19, 0.1);
    border-color: #8b4513;
  }
`,p=t.main`
  max-width: 700px;
  width: 100%;
  box-sizing: border-box;
  padding: 4rem 2rem 6rem;

  @media (max-width: 768px) {
    padding: 1.5rem 1rem 4rem;
  }
`,y=t.h1`
  font-family: 'Belgrano', serif;
  font-weight: 400;
  font-size: 3rem;
  margin-bottom: 2.5rem;
  text-shadow: 0px 4px 4px rgba(0, 0, 0, 0.25);
`,s=t.section`
  background: #fff;
  border-radius: 8px;
  padding: 2rem;
  margin-bottom: 1.5rem;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.06);
`,i=t.h2`
  font-family: 'Belgrano', serif;
  font-weight: 400;
  font-size: 1.5rem;
  color: #8b4513;
  margin-top: 0;
  margin-bottom: 1rem;
`,n=t.p`
  line-height: 1.8;
  margin-bottom: 1rem;
  font-size: 1.05rem;

  a {
    color: inherit;
    text-decoration: underline;
  }

  &:last-child {
    margin-bottom: 0;
  }
`,T=t.div`
  margin-top: 1rem;
  text-align: center;
`,k=t.div`
  margin-top: 2rem;
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.85rem;
  color: #6e6459;

  a {
    color: #6e6459;
    text-decoration: none;
    transition: color 0.2s ease;

    &:hover {
      color: #8b4513;
    }
  }
`,v=t(u)`
  font-family: 'IBM Plex Sans', serif;
  font-size: 1.1rem;
  color: #333;
  text-decoration: none;
  cursor: pointer;
  transition: color 0.2s ease;

  &:hover {
    color: #8b4513;
  }
`,B=t.div`
  text-align: center;
  line-height: 2;
`,S=t.div`
  font-family: 'Belgrano', serif;
  font-size: 1.1rem;
  letter-spacing: 0.05em;
  color: #8b4513;
  margin-bottom: 0.25rem;
`,w=t.div`
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.85rem;
  color: #6e6459;
  letter-spacing: 0.03em;
  margin-bottom: 0.75rem;
`,z=t.div`
  font-family: 'Georgia', serif;
  font-size: 0.95rem;
  color: #555;
  line-height: 1.8;
`,K=()=>{const a=c(),{t:o}=d(),{language:l}=m();return e.jsxs(f,{children:[e.jsxs(g,{children:[e.jsx(j,{onClick:()=>a("/"),"aria-label":o("about.backToHome"),children:"←"}),e.jsx(x,{})]}),e.jsxs(p,{children:[e.jsx(y,{children:o("about.title")}),e.jsxs(s,{children:[e.jsx(i,{children:o("about.theProject")}),e.jsx(n,{children:e.jsx(r,{i18nKey:"about.demoDesc1",components:{em:e.jsx("em",{})}})}),!b,e.jsx(n,{children:e.jsx(r,{i18nKey:"about.madeBy",components:[e.jsx("a",{href:"https://tobiasfu.com",target:"_blank",rel:"noopener noreferrer"})]})})]}),e.jsxs(s,{children:[e.jsx(i,{children:o("about.marcelProust")}),e.jsx(n,{children:e.jsx(r,{i18nKey:"about.proustDesc1",components:{em:e.jsx("em",{})}})}),e.jsx(n,{children:o("about.proustDesc2")})]}),e.jsxs(s,{children:[e.jsx(i,{children:o("about.demoTitle")}),e.jsx(n,{children:e.jsx(r,{i18nKey:"about.demoRead",components:{strong:e.jsx("strong",{})}})}),e.jsx(n,{children:o("about.demoSearch")})]}),e.jsxs(s,{children:[e.jsx(i,{children:o("about.fullTitle")}),e.jsx(n,{children:e.jsx(r,{i18nKey:"about.fullIntro",components:[e.jsx("a",{href:"https://github.com/realtobyfu/proust-gpt"}),e.jsx("a",{href:"https://realtobyfu.github.io/proust-gpt/architecture.html"})]})}),e.jsx(n,{children:e.jsx(r,{i18nKey:"about.exploreLostTime",components:{strong:e.jsx("strong",{})}})}),e.jsx(n,{children:e.jsx(r,{i18nKey:"about.reflectOnMyDay",components:{strong:e.jsx("strong",{})}})})]}),e.jsxs(s,{children:[e.jsx(i,{children:o("about.bilingualTitle")}),e.jsxs(n,{children:[o("about.bilingualDesc"),h.hasFrenchOnly&&` ${o("readPage.frenchOnly")}`]})]}),l==="en"&&e.jsxs(s,{children:[e.jsx(i,{children:o("about.translationTitle")}),e.jsxs(B,{children:[e.jsx(S,{children:o("about.translationWork")}),e.jsx(w,{children:o("about.translationVolumes")}),e.jsxs(z,{children:[o("about.translationOriginal"),e.jsx("br",{}),o("about.translationMoncrieff"),e.jsx("br",{}),o("about.translationSchiff"),e.jsx("br",{}),o("about.translationPublisher"),e.jsx("br",{}),o("about.translationFrenchSource")]})]})]}),e.jsxs(T,{children:[e.jsxs(v,{to:"/",children:["← ",o("about.backToHome")]}),e.jsx(k,{children:e.jsx(r,{i18nKey:"about.madeBy",components:[e.jsx("a",{href:"https://tobiasfu.com",target:"_blank",rel:"noopener noreferrer"})]})})]})]})]})};export{K as default};

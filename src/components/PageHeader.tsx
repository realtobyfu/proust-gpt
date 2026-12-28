import React from 'react';
import { Link } from 'react-router-dom';
import styled from 'styled-components';

const Bar = styled.header`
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
`;

const Breadcrumb = styled.nav`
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
`;

const Home = styled(Link)`
  font-family: 'Belgrano', serif;
  white-space: nowrap;
`;

const Separator = styled.span`
  margin: 0 0.4rem;
  color: #a89888;
`;

const Links = styled.div`
  display: flex;
  align-items: center;
  gap: 1rem;
  font-family: 'IBM Plex Sans', sans-serif;
  font-size: 0.9rem;

  a {
    color: #8b4513;
    text-decoration: underline;
  }
`;

interface PageHeaderProps {
  /** Where the reader is, after "Proust GPT". */
  trail: React.ReactNode[];
  children?: React.ReactNode;
}

/** Breadcrumb on the left, links on the right; wraps onto two lines on a phone. */
const PageHeader: React.FC<PageHeaderProps> = ({ trail, children }) => (
  <Bar>
    <Breadcrumb aria-label="Breadcrumb">
      <Home to="/">Proust GPT</Home>
      {trail.map((item, i) => (
        <React.Fragment key={i}>
          <Separator aria-hidden="true">&gt;</Separator>
          {item}
        </React.Fragment>
      ))}
    </Breadcrumb>
    <Links>{children}</Links>
  </Bar>
);

export default PageHeader;

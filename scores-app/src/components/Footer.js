import React from 'react';
import styled from 'styled-components';

function Footer() {
  return (
    <Container className='subtext'>
      <span>zutony.com/scores · ur mom league</span>
      <span>
        Adapted from{' '}
        <a
          href='https://fantasy.elvinfeng.com/'
          target='_blank'
          rel='noopener noreferrer'
        >
          Elvin Feng&apos;s Fantasy Basketball Visualized
        </a>{' '}
        (Apache-2.0)
      </span>
    </Container>
  );
}

const Container = styled.footer`
  width: 100%;
  max-width: 1280px;
  margin: 0 auto;
  padding: 28px 20px 24px 20px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;

  a {
    color: var(--text);
    text-decoration: underline;
    text-underline-offset: 2px;
  }

  @media (max-width: 640px) {
    padding: 22px 12px 20px 12px;
  }
`;

export default Footer;
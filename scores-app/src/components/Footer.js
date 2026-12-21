import React from 'react';
import styled from 'styled-components';

function Footer() {
  return (
    <Container>
      <Credit>
        Built from{' '}
        <a
          href='https://fantasy.elvinfeng.com/'
          target='_blank'
          rel='noopener noreferrer'
        >
          Fantasy Basketball Visualized
        </a>{' '}
        by{' '}
        <a
          href='https://elvinfeng.com/'
          target='_blank'
          rel='noopener noreferrer'
        >
          Elvin Feng
        </a>{' '}
        (Apache-2.0)
      </Credit>
    </Container>
  );
}

const Container = styled.footer`
  display: flex;
  flex-direction: row;
  justify-content: center;
  align-items: center;
  padding: 0.75rem 1rem;
  margin-top: 1.5rem;
  border-top: 1px solid rgba(255, 255, 255, 0.25);
`;

const Credit = styled.p`
  margin: 0;
  font-size: 0.85rem;
  color: rgba(255, 255, 255, 0.75);
  text-align: center;

  a {
    color: #ffffff;
    text-decoration: underline;
  }
`;

export default Footer;
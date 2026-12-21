import React from 'react';
import styled from 'styled-components';
import NavBar from './NavBar';
import Footer from './Footer';

function Layout(props) {
  return (
    <Container>
      <NavBar isError={props.isError} />
      <Main>{props.children}</Main>
      <Footer />
    </Container>
  );
}

const Container = styled.div`
  display: flex;
  flex-direction: column;
  width: 100%;
  min-height: 100vh;
`;

const Main = styled.main`
  flex-grow: 1;
  width: 100%;
  max-width: 1280px;
  margin: 0 auto;
  padding: 16px 20px 0 20px;

  @media (max-width: 640px) {
    padding: 12px 12px 0 12px;
  }
`;

export default Layout;

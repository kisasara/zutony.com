import React, { useContext } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useQueryClient } from 'react-query';
import styled from 'styled-components';

import LeagueContext from './LeagueContext';

const NAV_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/scoreboard', label: 'Scoreboard' },
  { to: '/matchups', label: 'Matchups' },
  { to: '/teams', label: 'Teams' },
  { to: '/compare', label: 'Compare' },
  { to: '/draft', label: 'Draft' },
  { to: '/players', label: 'Players' },
];

function BulbIcon({ isDark }) {
  return (
    <svg
      width='17'
      height='17'
      viewBox='0 0 24 24'
      fill={isDark ? 'none' : '#facc15'}
      stroke={isDark ? '#f8fafc' : '#854d0e'}
      strokeWidth='2'
      strokeLinecap='round'
      strokeLinejoin='round'
      aria-hidden='true'
    >
      <path d='M9 18h6' />
      <path d='M10 22h4' />
      <path d='M12 2a7 7 0 0 0-4 12.7c.7.5 1 1.3 1 2.1V17h6v-.2c0-.8.3-1.6 1-2.1A7 7 0 0 0 12 2z' />
    </svg>
  );
}

function NavBar() {
  const location = useLocation();
  const { leagueState, themeState } = useContext(LeagueContext);
  const [leagueKey] = leagueState;
  const [isDark, toggleTheme] = themeState;

  const queryClient = useQueryClient();
  const data = queryClient.getQueryData(leagueKey);
  const currentWeek = data?.settings?.[0]?.currentWeek;

  const isActive = (to) => {
    if (to === '/') return location.pathname === '/';
    if (to === '/draft') {
      return (
        location.pathname === '/draft' || location.pathname === '/draftrecap'
      );
    }
    return location.pathname.startsWith(to);
  };

  return (
    <HeaderWrap>
      <NavShell>
        <BrandLink to='/'>
          zutony<Dot>.</Dot>scores
        </BrandLink>

        <NavLinks aria-label='Scores navigation'>
          {NAV_LINKS.map((item) => (
            <NavItem key={item.to} to={item.to} $active={isActive(item.to)}>
              {item.label}
            </NavItem>
          ))}
        </NavLinks>

        <RightMeta>
          {currentWeek ? (
            <WeekLabel className='num subtext'>Week {currentWeek}</WeekLabel>
          ) : null}
          <SiteHomeBtn href='/' title='Back to zutony.com'>
            ← zutony.com
          </SiteHomeBtn>
          <ThemeBtn
            type='button'
            onClick={toggleTheme}
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-label='Toggle light and dark mode'
          >
            <BulbIcon isDark={isDark} />
          </ThemeBtn>
        </RightMeta>
      </NavShell>
    </HeaderWrap>
  );
}

const HeaderWrap = styled.header`
  width: 100%;
  max-width: 1280px;
  margin: 0 auto;
  padding: 16px 20px 0 20px;

  @media (max-width: 640px) {
    padding: 12px 12px 0 12px;
  }
`;

const NavShell = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 14px;
  padding: 8px 16px;
  border-radius: 12px;
  background: var(--nav-bg);
  border: 1px solid var(--border);
`;

const BrandLink = styled(Link)`
  font-weight: 800;
  font-size: 16px;
  letter-spacing: -0.02em;
  color: var(--text);
  text-decoration: none;
  flex-shrink: 0;
`;

const Dot = styled.span`
  color: var(--accent);
`;

const NavLinks = styled.nav`
  display: flex;
  align-items: center;
  gap: 4px;
  overflow-x: auto;
  max-width: 100%;
`;

const NavItem = styled(Link)`
  padding: 6px 12px;
  border-radius: 8px;
  font-size: 13.5px;
  font-weight: ${(props) => (props.$active ? 600 : 500)};
  color: ${(props) => (props.$active ? 'var(--accent-text)' : 'var(--muted)')};
  background: ${(props) =>
    props.$active ? 'var(--accent-soft)' : 'transparent'};
  text-decoration: none;
  white-space: nowrap;
  transition: background 0.12s, color 0.12s;

  &:hover {
    color: ${(props) => (props.$active ? 'var(--accent-text)' : 'var(--text)')};
    background: ${(props) =>
      props.$active ? 'var(--accent-soft)' : 'var(--surface-2)'};
  }
`;

const RightMeta = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
`;

const WeekLabel = styled.span`
  font-size: 12px;
`;

const SiteHomeBtn = styled.a`
  font-size: 12px;
  font-weight: 500;
  color: var(--text-2);
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 5px 10px;
  text-decoration: none;
  white-space: nowrap;
  transition: border-color 0.12s, color 0.12s;

  &:hover {
    border-color: var(--accent);
    color: var(--accent-text);
  }
`;

const ThemeBtn = styled.button`
  padding: 6px;
  border-radius: 8px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--border);
  background: var(--surface);
  transition: border-color 0.12s;

  &:hover {
    border-color: var(--accent);
  }
`;

export default NavBar;

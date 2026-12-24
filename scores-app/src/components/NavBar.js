import React, { useContext, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useQueryClient } from 'react-query';
import styled from 'styled-components';

import LeagueContext from './LeagueContext';
import { CHRISTMAS_THEME_ENABLED } from '../utils/featureFlags';

const PRIMARY_NAV_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/scoreboard', label: 'Scoreboard' },
  { to: '/matchups', label: 'Matchups' },
  { to: '/live', label: 'Live Feed' },
  { to: '/players', label: 'Players' },
];

const LEAGUE_NAV_LINKS = [
  { to: '/teams', label: 'Teams' },
  { to: '/compare', label: 'Compare' },
  { to: '/draft', label: 'Draft' },
  { to: '/fun-stats', label: 'Fun Stats' },
];

const ALL_NAV_LINKS = [...PRIMARY_NAV_LINKS, ...LEAGUE_NAV_LINKS];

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

function formatUpdatedAt(iso) {
  if (!iso) return null;
  const normalized = /[zZ]|[+-]\d{2}:?\d{2}$/.test(iso) ? iso : `${iso}Z`;
  const dt = new Date(normalized);
  if (Number.isNaN(dt.getTime())) return null;
  return dt.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function NavBar() {
  const location = useLocation();
  const mobileNavRef = useRef(null);
  const dropdownRef = useRef(null);
  const [leagueOpen, setLeagueOpen] = useState(false);

  const { leagueState, themeState } = useContext(LeagueContext);
  const [leagueKey] = leagueState;
  const [isDark, toggleTheme] = themeState;

  const queryClient = useQueryClient();
  const data = queryClient.getQueryData(leagueKey);
  const currentWeek = data?.settings?.[0]?.currentWeek;
  const updatedLabel = formatUpdatedAt(data?.updatedAt);

  const isActive = (to) => {
    if (to === '/') return location.pathname === '/';
    if (to === '/draft') {
      return (
        location.pathname === '/draft' || location.pathname === '/draftrecap'
      );
    }
    return location.pathname.startsWith(to);
  };

  const isLeagueActive = LEAGUE_NAV_LINKS.some((item) => isActive(item.to));

  useEffect(() => {
    setLeagueOpen(false);
    const activeEl = mobileNavRef.current?.querySelector('[data-active="true"]');
    if (activeEl && activeEl.scrollIntoView) {
      activeEl.scrollIntoView({ inline: 'nearest', block: 'nearest' });
    }
  }, [location.pathname]);

  useEffect(() => {
    if (!leagueOpen) return undefined;
    const handleOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setLeagueOpen(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') setLeagueOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [leagueOpen]);

  return (
    <HeaderWrap $christmas={CHRISTMAS_THEME_ENABLED}>
      <NavShell $christmas={CHRISTMAS_THEME_ENABLED}>
        <TopRow>
          <BrandLink to='/'>
            zutony<Dot>.</Dot>scores
          </BrandLink>

          <DesktopNav aria-label='Scores navigation'>
            {PRIMARY_NAV_LINKS.map((item) => (
              <NavItem key={item.to} to={item.to} $active={isActive(item.to)}>
                {item.label}
              </NavItem>
            ))}

            <DropdownWrap
              ref={dropdownRef}
              onMouseEnter={() => setLeagueOpen(true)}
              onMouseLeave={() => setLeagueOpen(false)}
            >
              <DropdownTrigger
                type='button'
                $active={isLeagueActive || leagueOpen}
                aria-haspopup='menu'
                aria-expanded={leagueOpen}
                onClick={() => setLeagueOpen((prev) => !prev)}
              >
                League
                <Caret $open={leagueOpen}>▾</Caret>
              </DropdownTrigger>
              {leagueOpen ? (
                <DropdownBridge>
                  <DropdownMenu role='menu'>
                    {LEAGUE_NAV_LINKS.map((item) => (
                      <DropdownItem
                        key={item.to}
                        to={item.to}
                        role='menuitem'
                        $active={isActive(item.to)}
                        onClick={() => setLeagueOpen(false)}
                      >
                        {item.label}
                      </DropdownItem>
                    ))}
                  </DropdownMenu>
                </DropdownBridge>
              ) : null}
            </DropdownWrap>
          </DesktopNav>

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
        </TopRow>

        <MobileNav ref={mobileNavRef} aria-label='Scores mobile navigation'>
          {ALL_NAV_LINKS.map((item) => {
            const active = isActive(item.to);
            return (
              <NavItem
                key={item.to}
                to={item.to}
                $active={active}
                data-active={active ? 'true' : 'false'}
              >
                {item.label}
              </NavItem>
            );
          })}
        </MobileNav>
      </NavShell>

      {updatedLabel ? (
        <UpdatedBar className='num subtext'>
          Last updated {updatedLabel}
        </UpdatedBar>
      ) : null}
    </HeaderWrap>
  );
}

const HeaderWrap = styled.header`
  width: 100%;
  max-width: 1280px;
  margin: 0 auto;
  padding: ${(props) => (props.$christmas ? '34px 20px 0 20px' : '16px 20px 0 20px')};

  @media (max-width: 768px) {
    padding: ${(props) => (props.$christmas ? '30px 10px 0 10px' : '10px 10px 0 10px')};
  }
`;

const NavShell = styled.div`
  position: relative;
  overflow: visible;
  display: flex;
  flex-direction: column;
  padding: 8px 16px;
  border-radius: 12px;
  background: var(--nav-bg);
  border: 1px solid var(--border);

  ${(props) =>
    props.$christmas
      ? `
    &::before {
      content: '';
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      height: 2.5px;
      border-radius: 12px 12px 0 0;
      background: linear-gradient(90deg, #c81e32 0%, #15803d 55%, #d97706 100%);
    }
  `
      : ''}

  @media (max-width: 768px) {
    padding: 8px 12px;
    border-radius: 10px;
    gap: 8px;
  }
`;

const TopRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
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

const DesktopNav = styled.nav`
  display: flex;
  align-items: center;
  gap: 4px;

  @media (max-width: 860px) {
    display: none;
  }
`;

const DropdownWrap = styled.div`
  position: relative;
  display: inline-flex;
  align-items: center;
`;

const DropdownTrigger = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 6px 12px;
  border: 0;
  border-radius: 8px;
  font-family: inherit;
  font-size: 13.5px;
  font-weight: ${(props) => (props.$active ? 600 : 500)};
  color: ${(props) => (props.$active ? 'var(--accent-text)' : 'var(--muted)')};
  background: ${(props) =>
    props.$active ? 'var(--accent-soft)' : 'transparent'};
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.12s, color 0.12s;

  &:hover {
    color: ${(props) => (props.$active ? 'var(--accent-text)' : 'var(--text)')};
    background: ${(props) =>
      props.$active ? 'var(--accent-soft)' : 'var(--surface-2)'};
  }
`;

const Caret = styled.span`
  font-size: 11px;
  line-height: 1;
  transition: transform 0.14s;
  transform: ${(props) => (props.$open ? 'rotate(180deg)' : 'none')};
`;

const DropdownBridge = styled.div`
  position: absolute;
  top: 100%;
  left: 0;
  padding-top: 6px;
  z-index: 50;
`;

const DropdownMenu = styled.div`
  min-width: 150px;
  padding: 5px;
  border-radius: 10px;
  background: var(--nav-bg);
  border: 1px solid var(--border);
  box-shadow: 0 10px 24px rgba(15, 23, 42, 0.16);
  display: flex;
  flex-direction: column;
  gap: 2px;
`;

const DropdownItem = styled(Link)`
  padding: 7px 10px;
  border-radius: 6px;
  font-size: 13px;
  font-weight: ${(props) => (props.$active ? 600 : 500)};
  color: ${(props) => (props.$active ? 'var(--accent-text)' : 'var(--text-2)')};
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

const MobileNav = styled.nav`
  display: none;

  @media (max-width: 860px) {
    display: flex;
    align-items: center;
    gap: 4px;
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: none;
    padding-top: 6px;
    border-top: 1px solid var(--border-soft);

    &::-webkit-scrollbar {
      display: none;
    }
  }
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
  flex-shrink: 0;
  transition: background 0.12s, color 0.12s;

  &:hover {
    color: ${(props) => (props.$active ? 'var(--accent-text)' : 'var(--text)')};
    background: ${(props) =>
      props.$active ? 'var(--accent-soft)' : 'var(--surface-2)'};
  }

  @media (max-width: 860px) {
    padding: 7px 11px;
    font-size: 13px;
  }
`;

const RightMeta = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
`;

const WeekLabel = styled.span`
  font-size: 12px;
  white-space: nowrap;
`;

const SiteHomeBtn = styled.a`
  font-size: 12px;
  font-weight: 500;
  color: var(--text-2);
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 5px 9px;
  text-decoration: none;
  white-space: nowrap;
  transition: border-color 0.12s, color 0.12s;

  &:hover {
    border-color: var(--accent);
    color: var(--accent-text);
  }

  @media (max-width: 420px) {
    font-size: 11.5px;
    padding: 5px 7px;
  }
`;

const ThemeBtn = styled.button`
  padding: 6px;
  min-width: 32px;
  min-height: 32px;
  border-radius: 8px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--muted);
  border: 1px solid ${(props) => (props.$active ? 'var(--accent)' : 'var(--border)')};
  background: ${(props) =>
    props.$active ? 'var(--accent-soft)' : 'var(--surface)'};
  transition: border-color 0.12s, background 0.12s;

  &:hover {
    border-color: var(--accent);
    color: var(--text);
  }
`;

const UpdatedBar = styled.div`
  text-align: right;
  font-size: 11.5px;
  padding: 5px 6px 0 6px;
  opacity: 0.85;
`;

export default NavBar;

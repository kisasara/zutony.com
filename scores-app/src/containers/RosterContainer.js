import React, { useState, useRef, useEffect } from 'react';
import styled from 'styled-components';

import TooltipHeader from '../components/TooltipHeader';
import { categoryDetails } from '../utils/categoryUtils';
import { getStdRange } from '../utils/arrayMath';
import RosterTable from '../tables/RosterTable';

function RosterContainer(props) {
  const teams = props.leagueData.teams;
  const displayList = props.selectedTeamIds || [teams[0].teamId];
  const onToggleTeam = props.onToggleTeam;

  const [period, setPeriod] = useState('Season');
  const [statType, setStatType] = useState('statRatings');
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const onDocClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const players = props.leagueData.players;
  const rosters = props.leagueData.rosters;
  const catIds = props.leagueData.settings[0].categoryIds;
  const scoringType = props.leagueData.settings[0].scoringType;

  const periodArray = ['Last7', 'Last15', 'Last30', 'Season'];
  const ratingsKey = `${statType}${period}`;
  const catsExclude = ['mins', 'fpts'];

  let catsList = categoryDetails.filter(
    (cat) => catIds.includes(cat.espnId) && !catsExclude.includes(cat.name)
  );
  if (statType === 'statRatings') {
    catsList = catsList.filter((cat) => cat.name !== 'mins');
    catsList.push(categoryDetails.find((cat) => cat.name === 'all'));
  }

  const data = rosters.map((r) => {
    const player = players.find((p) => p.playerId === r.playerId);
    const catsData = {};
    catsList.forEach((cat) => {
      catsData[cat.name] = player?.[ratingsKey]?.[cat.espnId];
    });
    const catValues = Object.values(catsData).filter(
      (d) => typeof d === 'number'
    );
    const all =
      catValues.length > 0 ? catValues.reduce((a, b) => a + b, 0) : null;

    return {
      teamId: r.teamId,
      playerName: player?.playerName || '',
      ranking: player?.[`totalRanking${period}`],
      ...catsData,
      all,
    };
  });

  const catColorRange = {};
  catsList.forEach((cat) => {
    catColorRange[cat.name] = getStdRange(
      data.map((d) => d[cat.name]),
      1.5
    );
  });

  const rosterInfo =
    'Stats and z-score ratings for all rostered players. Use the team picker or click rows in Team Power Rankings above to compare multiple teams side-by-side.';

  const isAll = displayList.includes(0);

  return (
    <Section>
      <HeaderPanel className='zs-panel'>
        <TooltipHeader title='Rosters' info={rosterInfo} inline />
        <Controls>
          <DropdownWrap ref={menuRef}>
            <button
              type='button'
              className='zs-btn'
              onClick={() => setMenuOpen((o) => !o)}
            >
              {isAll
                ? 'All Rostered Players ▾'
                : `Teams (${displayList.length} selected) ▾`}
            </button>
            {menuOpen ? (
              <Menu>
                <MenuItem>
                  <input
                    type='checkbox'
                    checked={isAll}
                    onChange={() => onToggleTeam(0)}
                  />
                  <span>All Rostered Players</span>
                </MenuItem>
                <MenuDivider />
                {teams.map((t) => (
                  <MenuItem key={t.teamId}>
                    <input
                      type='checkbox'
                      checked={!isAll && displayList.includes(t.teamId)}
                      onChange={() => onToggleTeam(t.teamId)}
                    />
                    <span>
                      {t.fullTeamName} ({t.firstName})
                    </span>
                  </MenuItem>
                ))}
              </Menu>
            ) : null}
          </DropdownWrap>

          <select
            className='zs-select'
            value={statType}
            onChange={(e) => setStatType(e.target.value)}
          >
            <option value='statRatings'>Ratings (Z-Score)</option>
            <option value='stats'>Stats (Per Game)</option>
          </select>

          <select
            className='zs-select'
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
          >
            {periodArray.map((o) => (
              <option value={o} key={o}>
                {o.replace(/[^0-9](?=[0-9])/g, '$& ')}
              </option>
            ))}
          </select>
        </Controls>
      </HeaderPanel>

      <RostersGrid $multi={displayList.length > 1}>
        {displayList.map((tid) => {
          const team = teams.find((t) => t.teamId === tid);
          return (
            <RosterTable
              key={tid}
              fullTeamName={
                tid === 0 ? 'All Rostered Players' : team?.fullTeamName || ''
              }
              managerName={tid === 0 ? '' : team?.firstName || ''}
              single={displayList.length === 1}
              data={tid !== 0 ? data.filter((p) => p.teamId === tid) : data}
              cats={catsList}
              catColorRange={catColorRange}
              statType={statType}
              scoringType={scoringType}
            />
          );
        })}
      </RostersGrid>
    </Section>
  );
}

const Section = styled.section`
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const HeaderPanel = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 14px;
`;

const Controls = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;

  @media (max-width: 640px) {
    width: 100%;
    > select {
      flex: 1 1 120px;
    }
  }
`;

const DropdownWrap = styled.div`
  position: relative;

  @media (max-width: 640px) {
    width: 100%;
    > button {
      width: 100%;
      text-align: left;
    }
  }
`;

const Menu = styled.div`
  position: absolute;
  right: 0;
  top: calc(100% + 4px);
  z-index: 45;
  width: min(265px, calc(100vw - 32px));
  max-height: 290px;
  overflow-y: auto;
  background: var(--surface);
  border: 1px solid var(--border);
  box-shadow: 0 10px 24px rgba(0, 0, 0, 0.4);
  padding: 6px;

  @media (max-width: 640px) {
    left: 0;
    right: auto;
    width: 100%;
  }
`;

const MenuItem = styled.label`
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 6px;
  font-size: 12px;
  color: var(--text);
  cursor: pointer;

  &:hover {
    background: var(--row-hover);
  }

  input {
    margin: 0;
    accent-color: var(--accent);
  }

  span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;

const MenuDivider = styled.div`
  height: 1px;
  background: var(--border);
  margin: 4px 0;
`;

const RostersGrid = styled.div`
  display: grid;
  grid-template-columns: ${(props) =>
    props.$multi ? 'repeat(2, minmax(0, 1fr))' : '1fr'};
  gap: 14px;

  @media (max-width: 1023px) {
    grid-template-columns: 1fr;
  }
`;

export default RosterContainer;

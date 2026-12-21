import React, { useState } from 'react';
import styled from 'styled-components';

import TooltipHeader from '../components/TooltipHeader';
import { categoryDetails } from '../utils/categoryUtils';
import TeamRankingsTable from '../tables/TeamRankingsTable';
import { LINEUP_SLOT_IDS } from '../utils/consts';

function TeamRankingsContainer(props) {
  const [period, setPeriod] = useState('Last15');

  const players = props.leagueData.players;
  const teams = props.leagueData.teams;
  const catIds = props.leagueData.settings[0].categoryIds;
  const rosters = props.leagueData.rosters;

  const periodArray = ['Last7', 'Last15', 'Last30', 'Season'];
  const ratingsKey = `statRatings${period}`;
  const catsExclude = ['mins', 'fpts'];

  const catsList = categoryDetails.filter(
    (cat) => catIds.includes(cat.espnId) && !catsExclude.includes(cat.name)
  );

  const injuredIds = rosters.flatMap((r) =>
    r.lineupSlotId === LINEUP_SLOT_IDS.IR ? [r.playerId] : []
  );

  const data = teams.map((team) => {
    const teamRoster = rosters.filter(
      (r) => r.teamId === team.teamId && !injuredIds.includes(r.playerId)
    );
    const teamPlayers = teamRoster
      .map((r) => players.find((p) => p.playerId === r.playerId))
      .filter(Boolean);

    const teamCats = {};
    catsList.forEach((cat) => {
      const totalRating = teamPlayers.reduce(
        (a, b) => a + (b?.[ratingsKey]?.[cat.espnId] || 0),
        0
      );
      teamCats[cat.name] =
        teamPlayers.length > 0 ? totalRating / teamPlayers.length : 0;
    });
    const all = Object.values(teamCats).reduce((a, b) => a + b, 0);

    return {
      ...team,
      ...teamCats,
      all,
    };
  });
  catsList.push(categoryDetails.find((cat) => cat.name === 'all'));

  const teamRankingsInfo =
    'Average category z-score ratings for each team (excluding IR slots). Click any team row to pin/unpin its roster below.';

  return (
    <Panel className='zs-panel zs-fit-desktop'>
      <HeaderBar>
        <TitleLeft>
          <TooltipHeader
            title='Team Power Rankings'
            info={teamRankingsInfo}
            inline
          />
          <Hint className='subtext'>Click row to toggle roster</Hint>
        </TitleLeft>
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
      </HeaderBar>
      <TeamRankingsTable
        data={data}
        cats={catsList}
        selectedTeamIds={props.selectedTeamIds}
        onToggleTeam={props.onToggleTeam}
      />
    </Panel>
  );
}

const Panel = styled.section`
  padding: 14px;
`;

const HeaderBar = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
`;

const TitleLeft = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 10px;
`;

const Hint = styled.span`
  font-size: 12px;
`;

export default TeamRankingsContainer;

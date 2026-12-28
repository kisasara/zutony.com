import React, { useState } from 'react';
import styled from 'styled-components';

import MatchupTable from '../tables/MatchupTable';
import TooltipHeader from '../components/TooltipHeader';
import { categoryDetails } from '../utils/categoryUtils';
import {
  getCatWinProbability,
  getMatchupWinProbability,
} from '../utils/probabilityMath';

function pairByMatchup(rows) {
  const byId = new Map(rows.map((r) => [r.teamId, r]));
  const seen = new Set();
  const paired = [];
  rows.forEach((r) => {
    if (seen.has(r.teamId)) return;
    seen.add(r.teamId);
    paired.push(r);
    const opp = byId.get(r.awayId);
    if (opp && !seen.has(opp.teamId)) {
      seen.add(opp.teamId);
      paired.push(opp);
    }
  });
  return paired;
}

function MatchupTablesContainer(props) {
  const data = props.data;
  const teams = props.teams;
  const settings = props.settings[0].categoryIds;
  const currentWeek = parseInt(props.currentWeek, 10);

  const cats = categoryDetails.filter(
    (o) => settings.includes(o.espnId) && o.name !== 'mins'
  );

  const scoreboardData = data.map((row) => {
    const team = teams.find((t) => t.teamId === row.teamId);
    return {
      ...row,
      fullTeamName: team?.fullTeamName || '',
      firstName: team?.firstName || '',
    };
  });

  const getWeekRows = (wk) =>
    pairByMatchup(scoreboardData.filter((row) => row.week === wk));

  const [week, setWeek] = useState(currentWeek);
  const [teamId, setTeamId] = useState('');
  const [displayList, setDisplayList] = useState(() =>
    getWeekRows(currentWeek)
  );

  const statisticData = displayList.map((row) => {
    const wk = row.week;
    const tid = row.teamId;
    const awayTeamId = row.awayId;
    const homeScoreboardData = scoreboardData.filter(
      (d) => d.teamId === tid && d.week < wk
    );
    const awayScoreboardData = scoreboardData.filter(
      (d) => d.teamId === awayTeamId && d.week < wk
    );

    const statistics = {};
    cats.forEach((cat) => {
      const catHomeData = homeScoreboardData.map((d) => d[cat.name]);
      const catAwayData = awayScoreboardData.map((d) => d[cat.name]);
      const winProb = getCatWinProbability(
        catHomeData,
        catAwayData,
        cat.inverse
      );
      statistics[cat.name] = winProb * 100;
    });

    const numCats = cats.length;
    let minCats = Math.ceil(numCats / 2);
    if (numCats % 2 === 0 && statistics.pts < 50) {
      minCats = minCats + 1;
    }

    const catProbs = Object.values(statistics);
    const matchupWinProb = (getMatchupWinProbability(minCats, catProbs) * 100)
      .toFixed(0)
      .toString(10);

    return {
      week: wk,
      teamId: tid,
      awayId: awayTeamId,
      fullTeamName: 'Initial Win %',
      firstName: matchupWinProb,
      type: 'prob',
      ...statistics,
    };
  });

  if (week > currentWeek + 1) {
    setWeek(currentWeek);
    setTeamId('');
    setDisplayList(getWeekRows(currentWeek));
  }

  const availableWeeks = [
    ...new Set(scoreboardData.map((row) => row.week)),
  ].sort((a, b) => a - b);

  const handleWeekChange = (e) => {
    const val = parseInt(e.target.value, 10);
    if (Number.isNaN(val)) return;
    setWeek(val);
    setTeamId('');
    setDisplayList(getWeekRows(val));
  };

  const handleTeamIdChange = (e) => {
    const raw = e.target.value;
    if (!raw) {
      setTeamId('');
      setWeek(currentWeek);
      setDisplayList(getWeekRows(currentWeek));
      return;
    }
    const val = parseInt(raw, 10);
    setTeamId(val);
    setWeek('');
    setDisplayList(scoreboardData.filter((row) => row.teamId === val));
  };

  const weeklyMatchupInfo =
    'Compares each team against all 11 other teams for that week. Scheduled opponent is outlined with a blue dashed border.';

  return (
    <Section>
      <HeaderPanel className='zs-panel'>
        <TooltipHeader
          title='Weekly Matchup Comparisons'
          info={weeklyMatchupInfo}
          inline
        />
        <Controls>
          <select
            className='zs-select'
            value={week}
            onChange={handleWeekChange}
          >
            <option value=''>Select Week</option>
            {availableWeeks.map((o) => (
              <option value={o} key={o}>
                Week {o}
              </option>
            ))}
          </select>
          <select
            className='zs-select'
            value={teamId}
            onChange={handleTeamIdChange}
          >
            <option value=''>All 12 Teams</option>
            {teams.map((o) => (
              <option value={o.teamId} key={o.teamId}>
                {o.fullTeamName} ({o.firstName})
              </option>
            ))}
          </select>
        </Controls>
      </HeaderPanel>

      <CardsGrid>
        {displayList.map((displayRow) => (
          <MatchupTable
            key={`${displayRow.week}-${displayRow.teamId}`}
            cats={cats}
            home={displayRow}
            away={scoreboardData.filter(
              (row) =>
                row.week === displayRow.week &&
                row.teamId !== displayRow.teamId
            )}
            stats={statisticData.filter(
              (row) =>
                row.week === displayRow.week &&
                row.teamId === displayRow.teamId
            )}
          />
        ))}
      </CardsGrid>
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
      flex: 1 1 130px;
      max-width: 100%;
    }
  }
`;

const CardsGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;

  @media (max-width: 1023px) {
    grid-template-columns: 1fr;
  }
`;

export default MatchupTablesContainer;

import React, { useState } from 'react';
import styled from 'styled-components';

import {
  categoryDetails,
  calculatePercentageCats,
} from '../utils/categoryUtils';
import TooltipHeader from '../components/TooltipHeader';
import BoxScoreTable from '../tables/BoxScoreTable';
import { PRO_TEAM_IDS } from '../utils/consts';
import { getStdRange } from '../utils/arrayMath';

function BoxScoresContainer(props) {
  const { teams, players, rosters, platform, scoreboard, settings } =
    props.data;
  const { nbaSchedule, matchupsSchedule } = props.commonData;

  const currentWeek = settings[0].currentWeek;
  const fullScoreboard = scoreboard.map((row) => {
    const team = teams.find((t) => t.teamId === row.teamId);
    return {
      ...row,
      type: 'team',
      name: team?.fullTeamName || '',
      mgr: team?.firstName || '',
    };
  });
  const availableWeeks = [...new Set(fullScoreboard.map((row) => row.week))];
  const weekArray = [currentWeek, currentWeek + 1].filter((w) =>
    availableWeeks.includes(w)
  );
  const initialWeek = weekArray.length > 0 ? weekArray[0] : availableWeeks[0];

  const storageTeamId = parseInt(localStorage.getItem('teamId'), 10);
  const initTeamId = teams.some((t) => t.teamId === storageTeamId)
    ? storageTeamId
    : teams[0].teamId;

  const [week, setWeek] = useState(initialWeek);
  const [teamId, setTeamId] = useState(initTeamId);
  const [projPeriod, setProjPeriod] = useState('Last15');

  const projPeriodOptions = [
    { value: 'Last7', label: 'Proj: Last 7 (Week)' },
    { value: 'Last15', label: 'Proj: Last 15 (2 Wks)' },
    { value: 'Last30', label: 'Proj: Last 30 (Month)' },
    { value: 'Season', label: 'Proj: Season' },
  ];

  const rawUpdatedAt = props.data.updatedAt || '';
  const normalizedUpdatedAt = /[zZ]|[+-]\d{2}:?\d{2}$/.test(rawUpdatedAt)
    ? rawUpdatedAt
    : `${rawUpdatedAt}Z`;
  const updatedDate = new Date(normalizedUpdatedAt)
    .toLocaleString('en-CA', { timeZone: 'America/New_York' })
    .split(',')[0];

  const matchupPeriods = settings[0].matchupPeriods
    ? settings[0].matchupPeriods[week]
    : [week];
  let startDate;
  let endDate;

  matchupPeriods.forEach((period) => {
    const scheduleDates = matchupsSchedule?.[platform]?.[period];
    if (!scheduleDates) return;
    startDate = startDate ? startDate : scheduleDates[0];
    endDate = endDate ? endDate : scheduleDates[1];
    startDate = scheduleDates[0] < startDate ? scheduleDates[0] : startDate;
    endDate = scheduleDates[1] > endDate ? scheduleDates[1] : endDate;
  });

  if (!startDate || !endDate || (week === currentWeek && endDate < updatedDate)) {
    const [y, m, d] = updatedDate.split('-').map((n) => parseInt(n, 10));
    const dt = new Date(Date.UTC(y, m - 1, d));
    const diffToMon = (dt.getUTCDay() + 6) % 7;
    dt.setUTCDate(dt.getUTCDate() - diffToMon);
    startDate = dt.toISOString().slice(0, 10);
    dt.setUTCDate(dt.getUTCDate() + 6);
    endDate = dt.toISOString().slice(0, 10);
  }

  nbaSchedule.forEach((g) => {
    g.teamIds = g.teams.map((t) => PRO_TEAM_IDS[t]);
  });

  const buildPlayerSchedule = () => {
    players.forEach((p) => {
      p.type = 'player';
      const isInjured = p.injuryStatus === 'OUT';
      p.name = isInjured ? `${p.playerName} 🚑` : p.playerName;

      const roster = rosters.find((r) => r.playerId === p.playerId);
      p.teamId = roster ? roster.teamId : 0;

      const datesPlayed = {};
      nbaSchedule
        .filter((g) => g.date >= startDate && g.date <= endDate)
        .forEach((g) => {
          datesPlayed[g.date] =
            datesPlayed[g.date] !== undefined ? datesPlayed[g.date] : null;
          const isPlaying = g.teamIds.includes(p.proTeamId);
          const isCompleted = g.date < updatedDate;
          if (isPlaying && isCompleted) datesPlayed[g.date] = 2;
          else if (isPlaying && isInjured) datesPlayed[g.date] = 0;
          else if (isPlaying) datesPlayed[g.date] = 1;
        });

      p.gameStatus = Object.values(datesPlayed);
    });
  };
  buildPlayerSchedule();

  const getCheckedGames = (tid, wk) => {
    const boxScore = fullScoreboard.find(
      (row) => row.week === wk && row.teamId === tid
    );
    if (!boxScore) return {};
    const map = {};
    players
      .filter((p) => [boxScore.teamId, boxScore.awayId].includes(p.teamId))
      .forEach((p) => {
        map[p.playerId] = [...p.gameStatus];
      });
    return map;
  };

  const [checkedGames, setCheckedGames] = useState(() =>
    getCheckedGames(initTeamId, initialWeek)
  );

  const weekBoxScores = fullScoreboard.filter((row) => row.week === week);
  const homeBoxScore = weekBoxScores.find((row) => row.teamId === teamId);
  const awayBoxScore = weekBoxScores.find(
    (row) => row.teamId === homeBoxScore?.awayId
  );

  const handleWeekChange = (event) => {
    const newWeek = parseInt(event.target.value, 10);
    if (Number.isNaN(newWeek)) return;
    setWeek(newWeek);
    setCheckedGames(getCheckedGames(teamId, newWeek));
  };

  const handleTeamIdChange = (e) => {
    const newTeamId = parseInt(e.target.value, 10);
    if (Number.isNaN(newTeamId)) return;
    setTeamId(newTeamId);
    localStorage.setItem('teamId', String(newTeamId));
    setCheckedGames(getCheckedGames(newTeamId, week));
  };

  const handleGameChange = (playerId, i) => {
    setCheckedGames((prev) => {
      const nextArr = [...(prev[playerId] || [])];
      nextArr[i] = nextArr[i] === 1 ? 0 : 1;
      return { ...prev, [playerId]: nextArr };
    });
  };

  const handleSetAllGames = (targetTeamId, val) => {
    setCheckedGames((prev) => {
      const next = { ...prev };
      players
        .filter((p) => p.teamId === targetTeamId)
        .forEach((p) => {
          const arr = next[p.playerId] || p.gameStatus || [];
          next[p.playerId] = arr.map((v) => (v === 0 || v === 1 ? val : v));
        });
      return next;
    });
  };

  const catIds = [...settings[0].categoryIds];
  if (catIds.includes(categoryDetails.find((o) => o.name === 'fgPer').espnId)) {
    const fgAttCat = categoryDetails.find((o) => o.name === 'fgAtt');
    const fgMadeCat = categoryDetails.find((o) => o.name === 'fgMade');
    fgAttCat.isDisplayOnly = true;
    fgMadeCat.isDisplayOnly = true;
    catIds.push(fgAttCat.espnId, fgMadeCat.espnId);
  }
  if (catIds.includes(categoryDetails.find((o) => o.name === 'ftPer').espnId)) {
    const ftAttCat = categoryDetails.find((o) => o.name === 'ftAtt');
    const ftMadeCat = categoryDetails.find((o) => o.name === 'ftMade');
    ftAttCat.isDisplayOnly = true;
    ftMadeCat.isDisplayOnly = true;
    catIds.push(ftAttCat.espnId, ftMadeCat.espnId);
  }

  const cats = categoryDetails.filter((o) => catIds.includes(o.espnId));

  players.forEach((p) => {
    const arr = checkedGames[p.playerId] || p.gameStatus || [];
    p.gamesLeft = arr.filter((s) => s === 1).length;
    const statsKey = `stats${projPeriod}`;
    cats.forEach((cat) => {
      p[cat.name] =
        p[statsKey] && p.gamesLeft > 0
          ? p[statsKey][cat.espnId] * p.gamesLeft
          : null;
    });
  });
  calculatePercentageCats(players);

  const projScores = weekBoxScores.map((row) => {
    const teamPlayers = players.filter((p) => p.teamId === row.teamId);
    return teamPlayers.reduce(
      (acc, p) => {
        cats.forEach((cat) => {
          acc[cat.name] = (acc[cat.name] || 0) + (p[cat.name] || 0);
        });
        return acc;
      },
      { ...row, name: row.name, type: 'proj' }
    );
  });
  calculatePercentageCats(projScores);

  const diff = [];
  const diffProj = [];
  weekBoxScores.forEach((row) => {
    const scoreCopy = { ...row, name: 'Diff', type: 'diff' };
    const projCopy = {
      ...projScores.find((p) => p.teamId === row.teamId),
      name: 'Diff [PROJ]',
      type: 'diffProj',
    };

    const awayRow = weekBoxScores.find((r) => r.teamId === row.awayId);
    const awayProj = projScores.find((p) => p.teamId === row.awayId);

    cats.forEach((cat) => {
      if (awayRow && typeof row[cat.name] === 'number' && typeof awayRow[cat.name] === 'number') {
        scoreCopy[cat.name] = row[cat.name] - awayRow[cat.name];
      }
      if (awayProj && typeof projCopy[cat.name] === 'number' && typeof awayProj[cat.name] === 'number') {
        projCopy[cat.name] = projCopy[cat.name] - awayProj[cat.name];
      }
    });
    diff.push(scoreCopy);
    diffProj.push(projCopy);
  });

  const colorRanges = {
    player: {},
    team: {},
    proj: {},
    diff: {},
    diffProj: {},
  };
  cats.forEach((cat) => {
    colorRanges.player[cat.name] = getStdRange(
      players.map((p) => p[cat.name]),
      1.5
    );
    colorRanges.team[cat.name] = getStdRange(
      weekBoxScores.map((t) => t[cat.name]),
      1.5
    );
    colorRanges.proj[cat.name] = getStdRange(
      projScores.map((t) => t[cat.name]),
      1.5
    );
    const maxVal = Math.max(
      ...diff.map((t) => Math.abs(t[cat.name] || 0)),
      0.001
    );
    colorRanges.diff[cat.name] = [-maxVal, maxVal];
    const maxValProj = Math.max(
      ...diffProj.map((t) => Math.abs(t[cat.name] || 0)),
      0.001
    );
    colorRanges.diffProj[cat.name] = [-maxValProj, maxValProj];
  });

  const matchUpInfo =
    'Shows current box scores and projections using each player’s selected stat window and remaining games. Toggle any upcoming game checkbox to recalculate projections live.';

  return (
    <Stack>
      <HeaderPanel className='zs-panel'>
        <TooltipHeader
          title='Box Scores & Projections'
          info={matchUpInfo}
          inline
        />
        <Controls>
          <select
            className='zs-select'
            value={week}
            onChange={handleWeekChange}
          >
            {weekArray.map((o) => (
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
            {teams.map((o) => (
              <option value={o.teamId} key={o.teamId}>
                {o.fullTeamName} ({o.firstName})
              </option>
            ))}
          </select>
          <select
            className='zs-select'
            value={projPeriod}
            onChange={(e) => setProjPeriod(e.target.value)}
          >
            {projPeriodOptions.map((o) => (
              <option value={o.value} key={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </Controls>
      </HeaderPanel>

      {homeBoxScore && awayBoxScore ? (
        <BoxScoreTable
          cats={cats}
          colorRanges={colorRanges}
          home={homeBoxScore}
          away={awayBoxScore}
          homeProj={projScores.find((r) => r.teamId === homeBoxScore.teamId)}
          awayProj={projScores.find((r) => r.teamId === homeBoxScore.awayId)}
          diff={diff.find((r) => r.teamId === homeBoxScore.teamId)}
          diffProj={diffProj.find((r) => r.teamId === homeBoxScore.teamId)}
          homePlayers={players.filter((p) => p.teamId === homeBoxScore.teamId)}
          awayPlayers={players.filter((p) => p.teamId === homeBoxScore.awayId)}
          checkedGames={checkedGames}
          handleGameChange={handleGameChange}
          handleSetAllGames={handleSetAllGames}
        />
      ) : null}
    </Stack>
  );
}

const Stack = styled.div`
  display: flex;
  flex-direction: column;
  gap: 14px;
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

export default BoxScoresContainer;

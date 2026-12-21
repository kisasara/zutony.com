import React, { useState } from 'react';
import styled from 'styled-components';

import CompareTable from '../tables/CompareTable';
import CompareH2HTable from '../tables/CompareH2HTable';
import TooltipHeader from '../components/TooltipHeader';
import * as arrayMath from '../utils/arrayMath';
import * as catUtils from '../utils/categoryUtils';
import { calculateMatchup, isHomeTeamWinner } from '../utils/matchupUtils';
import { getCatWinProbability } from '../utils/probabilityMath';

function CompareContainer(props) {
  const teams = props.teams;
  const scoreboardData = props.data;
  const catSettings = props.settings[0].categoryIds;
  const currentWeek = props.currentWeek;
  const startWeek = parseInt(props.settings[0].startWeek, 10) || 1;
  const completedEndWeek = Math.max(startWeek, currentWeek - 1);

  const defaultA = teams[0]?.teamId || 1;
  const defaultB = teams[1]?.teamId || 2;
  const [selectedTeams, setSelectedTeams] = useState([defaultA, defaultB]);

  const teamA = teams.find((t) => t.teamId === selectedTeams[0]);
  const teamB = teams.find((t) => t.teamId === selectedTeams[1]);

  const filteredData = scoreboardData.filter((row) =>
    selectedTeams.includes(row.teamId)
  );

  const cats = catUtils.categoryDetails.filter(
    (o) => catSettings.includes(o.espnId) && o.name !== 'mins'
  );

  const h2hData = [];
  let winsA = 0;
  let winsB = 0;

  if (teamA && teamB) {
    const rowA = {
      rowHeader: `${teamA.fullTeamName} (${teamA.firstName})`,
      total: 0,
    };
    const rowB = {
      rowHeader: `${teamB.fullTeamName} (${teamB.firstName})`,
      total: 0,
    };
    for (let week = startWeek; week <= completedEndWeek; week++) {
      const wA = filteredData.find(
        (o) => o.week === week && o.teamId === selectedTeams[0]
      );
      const wB = filteredData.find(
        (o) => o.week === week && o.teamId === selectedTeams[1]
      );
      const res = calculateMatchup(wA, wB, cats);
      const aWon = isHomeTeamWinner(wA, wB, cats);
      rowA[`week${week}`] = aWon ? `Won (${res.homeWins}-${res.awayWins})` : '';
      rowB[`week${week}`] = !aWon ? `Won (${res.awayWins}-${res.homeWins})` : '';
      if (aWon) {
        winsA++;
        rowA.total++;
      } else {
        winsB++;
        rowB.total++;
      }
    }
    h2hData.push(rowA, rowB);
  }

  const data = [];
  const summaryData = {};

  if (teamA && teamB) {
    for (const cat of cats) {
      const catName = cat.name;
      const display = cat.display;
      const digits = cat.digits === 4 ? 3 : cat.digits || 0;

      const allCatValues = [];
      for (const tid of selectedTeams) {
        const tm = teams.find((t) => t.teamId === tid);
        const dataRow = {
          rowHeader: display,
          catId: catName,
          teamName: tm?.fullTeamName || '',
        };
        const rawVals = [];

        for (let week = startWeek; week <= completedEndWeek; week++) {
          const row = filteredData.find(
            (r) => r.teamId === tid && r.week === week
          );
          if (row && typeof row[catName] === 'number') {
            dataRow[`week${week}`] = row[catName];
            rawVals.push(row[catName]);
            allCatValues.push(row[catName]);
          }
        }

        dataRow.digits = digits;
        dataRow.mean = arrayMath.mean(rawVals);
        dataRow.stdev = arrayMath.stdev(rawVals);
        dataRow.min = rawVals.length ? Math.min(...rawVals) : null;
        dataRow.max = rawVals.length ? Math.max(...rawVals) : null;
        data.push(dataRow);
      }

      summaryData[display] = {
        mean: arrayMath.mean(allCatValues),
        stdev: arrayMath.stdev(allCatValues),
      };
    }

    // Category wins & probabilities
    const homeHist = filteredData.filter(
      (d) => d.teamId === selectedTeams[0] && d.week <= completedEndWeek
    );
    const awayHist = filteredData.filter(
      (d) => d.teamId === selectedTeams[1] && d.week <= completedEndWeek
    );

    for (let i = 0; i < data.length; i += 2) {
      const rA = data[i];
      const rB = data[i + 1];
      const cat = cats.find((c) => c.name === rA.catId);
      let cwA = 0;
      let cwB = 0;
      for (let week = startWeek; week <= completedEndWeek; week++) {
        const va = rA[`week${week}`];
        const vb = rB[`week${week}`];
        if (typeof va !== 'number' || typeof vb !== 'number' || va === vb) {
          continue;
        }
        if (cat?.inverse ? va < vb : va > vb) cwA++;
        else cwB++;
      }
      rA.wins = cwA;
      rB.wins = cwB;

      const winProb = getCatWinProbability(
        homeHist.map((d) => d[rA.catId]),
        awayHist.map((d) => d[rA.catId]),
        cat?.inverse
      );
      const winPer = Math.round(winProb * 100);
      rA.winPer = winPer;
      rB.winPer = 100 - winPer;
    }
  }

  const handleSelect = (idx, rawVal) => {
    const val = parseInt(rawVal, 10);
    if (Number.isNaN(val)) return;
    const next = [...selectedTeams];
    next[idx] = val;
    if (next[0] === next[1]) {
      const alt = teams.find((t) => t.teamId !== val)?.teamId || val;
      next[idx === 0 ? 1 : 0] = alt;
    }
    setSelectedTeams(next);
  };

  const handleSwap = () => setSelectedTeams([selectedTeams[1], selectedTeams[0]]);

  const compareInfo =
    'Select two teams to compare weekly head-to-head categories across completed weeks. Winning values in each pair are highlighted.';

  return (
    <Stack>
      <HeaderPanel className='zs-panel'>
        <TooltipHeader title='Compare Teams' info={compareInfo} inline />
        <Controls>
          <select
            className='zs-select'
            value={selectedTeams[0]}
            onChange={(e) => handleSelect(0, e.target.value)}
          >
            {teams.map((o) => (
              <option value={o.teamId} key={o.teamId}>
                {o.fullTeamName} ({o.firstName})
              </option>
            ))}
          </select>
          <button
            type='button'
            className='zs-btn'
            onClick={handleSwap}
            title='Swap teams'
          >
            ⇄
          </button>
          <select
            className='zs-select'
            value={selectedTeams[1]}
            onChange={(e) => handleSelect(1, e.target.value)}
          >
            {teams.map((o) => (
              <option value={o.teamId} key={o.teamId}>
                {o.fullTeamName} ({o.firstName})
              </option>
            ))}
          </select>
        </Controls>
      </HeaderPanel>

      {teamA && teamB ? (
        <>
          <CompareH2HTable
            data={h2hData}
            startWeek={startWeek}
            endWeek={completedEndWeek}
            teamAName={teamA.fullTeamName}
            teamBName={teamB.fullTeamName}
            winsA={winsA}
            winsB={winsB}
          />
          <CompareTable
            data={data}
            summaryData={summaryData}
            startWeek={startWeek}
            endWeek={completedEndWeek}
            teamAName={teamA.fullTeamName}
            teamBName={teamB.fullTeamName}
          />
        </>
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
  max-width: 900px;
  width: 100%;
  margin: 0 auto;
`;

const Controls = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;

  @media (max-width: 640px) {
    width: 100%;
    > select {
      flex: 1 1 135px;
      min-width: 0;
      max-width: 100%;
    }
  }
`;

export default CompareContainer;

import React, { useState } from 'react';
import styled from 'styled-components';

import SliderRange from '../components/SliderRange';
import TooltipHeader from '../components/TooltipHeader';
import TotalsTable from '../tables/TotalsTable';
import { categoryDetails } from '../utils/categoryUtils';

function TotalsContainer(props) {
  const settings = props.settings[0].categoryIds;
  const cats = categoryDetails.filter(
    (o) => settings.includes(o.espnId) && o.name !== 'mins'
  );

  const calculateTotalCats = (data, weekRange, onlyMatchup) => {
    const teams = props.teams;
    const totals = teams.map((team) => {
      const clone = { ...team, all: [0, 0, 0] };
      for (let cat of cats) {
        clone[cat.name] = [0, 0, 0];
      }
      return clone;
    });

    for (let wk = weekRange[0]; wk <= weekRange[1]; wk++) {
      const weekData = data.filter((row) => row.week === wk);

      for (let stats of weekData) {
        const index = totals.findIndex((o) => o.teamId === stats.teamId);
        if (index === -1) continue;

        const opposing = onlyMatchup
          ? weekData.filter((row) => row.teamId === stats.awayId)
          : weekData.filter((row) => row.teamId !== stats.teamId);

        for (let cat of cats) {
          const val = stats[cat.name];
          const opposingValues = opposing.map((o) => o[cat.name]);

          let wins = opposingValues.reduce((a, b) => (val > b ? 1 : 0) + a, 0);
          let losses = opposingValues.reduce(
            (a, b) => (val < b ? 1 : 0) + a,
            0
          );
          const ties = opposingValues.length - wins - losses;

          if (cat.inverse) {
            [wins, losses] = [losses, wins];
          }

          totals[index][cat.name][0] += wins;
          totals[index][cat.name][1] += losses;
          totals[index][cat.name][2] += ties;

          totals[index].all[0] += wins;
          totals[index].all[1] += losses;
          totals[index].all[2] += ties;
        }
      }
    }

    return totals;
  };

  const [weekRange, setWeekRange] = useState([1, props.currentWeek]);
  const [onlyChecked, setChecked] = useState(false);

  const aggData = calculateTotalCats(props.data, weekRange, onlyChecked);

  const totalCategoryInfo =
    'Calculates total category win % vs. everyone else across the selected week range unless Only Matchups is checked. Click any column header to sort.';

  return (
    <Panel className='zs-panel zs-fit-desktop'>
      <HeaderBar>
        <TooltipHeader
          title='Total Category Record'
          info={totalCategoryInfo}
          inline
        />
        {props.currentWeek !== 1 ? (
          <Controls>
            <SliderRange
              weekRange={weekRange}
              setWeekRange={setWeekRange}
              max={props.currentWeek}
            />
            <Checkbox>
              <input
                type='checkbox'
                checked={onlyChecked}
                onChange={() => setChecked(!onlyChecked)}
              />
              <span>Only Matchups</span>
            </Checkbox>
          </Controls>
        ) : null}
      </HeaderBar>
      <TotalsTable data={aggData} />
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

const Controls = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
`;

const Checkbox = styled.label`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--text);
  padding: 3px 8px;
  border: 1px solid var(--border);
  background: var(--surface-2);
  cursor: pointer;
  user-select: none;

  input {
    margin: 0;
    cursor: pointer;
    accent-color: var(--accent);
  }
`;

export default TotalsContainer;

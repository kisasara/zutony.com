import React from 'react';

import { calculateMatchup, isHomeTeamWinner } from '../utils/matchupUtils';
import {
  getHSLColor,
  WIN_BG,
  LOSS_BG,
  TIE_BG,
  NEUT_BG,
} from '../utils/colorsUtil';

function fmtCatVal(val, cat, isProb) {
  if (typeof val !== 'number' || Number.isNaN(val)) return '';
  if (isProb) return val.toFixed(0);
  const digits = cat.digits === 4 ? 3 : cat.digits || 0;
  let text = val.toFixed(digits);
  if (digits === 3 && text.startsWith('0.')) text = text.slice(1);
  return text;
}

function MatchupTable({ cats, home, away, stats }) {
  const schedOpp = away.find((r) => r.teamId === home.awayId);
  const schedRes = schedOpp ? calculateMatchup(home, schedOpp, cats) : null;
  const beatCount = away.filter((a) => isHomeTeamWinner(home, a, cats)).length;
  const probRow = stats && stats[0] ? stats[0] : null;
  const probOverall = probRow ? Number(probRow.firstName) : null;

  return (
    <div className='zs-card'>
      <div className='zs-card-head'>
        <span className='zs-card-title'>
          {home.fullTeamName} — Week {home.week}
        </span>
        {schedOpp && schedRes ? (
          <span className='num subtext' style={{ fontSize: 12 }}>
            vs{' '}
            <span style={{ color: 'var(--text)' }}>
              {schedOpp.fullTeamName}
            </span>{' '}
            (
            <span style={{ color: 'var(--accent-text)', fontWeight: 600 }}>
              {schedRes.homeWins}–{schedRes.awayWins}
            </span>
            ) · Beats {beatCount}/{away.length}
          </span>
        ) : null}
      </div>

      <div className='zs-tbl-frame-inner'>
        <table className='zs-dt'>
          <thead>
            <tr>
              <th className='l'>Team</th>
              <th className='l'>Name</th>
              {cats.map((c) => (
                <th key={c.name}>{c.display}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {/* Row 0: Focus Team */}
            <tr>
              <td
                className='l'
                style={{
                  background: NEUT_BG,
                  maxWidth: 128,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
                title={home.fullTeamName}
              >
                {(home.fullTeamName || '').substring(0, 22)}
              </td>
              <td className='l' style={{ background: NEUT_BG }}>
                {(home.firstName || '').substring(0, 10)}
              </td>
              {cats.map((c) => (
                <td key={c.name} style={{ background: NEUT_BG }}>
                  {fmtCatVal(home[c.name], c, false)}
                </td>
              ))}
            </tr>

            {/* Opponent Rows */}
            {away.map((opp) => {
              const isMatchup = home.awayId === opp.teamId;
              const res = calculateMatchup(home, opp, cats);
              const teamBg =
                res.homeWins === res.awayWins
                  ? TIE_BG
                  : isHomeTeamWinner(home, opp, cats)
                  ? WIN_BG
                  : LOSS_BG;

              return (
                <tr key={opp.teamId} className={isMatchup ? 'sched' : ''}>
                  <td
                    className='l'
                    style={{
                      background: teamBg,
                      maxWidth: 128,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                    title={opp.fullTeamName}
                  >
                    {(opp.fullTeamName || '').substring(0, 22)}
                  </td>
                  <td className='l' style={{ background: NEUT_BG }}>
                    {(opp.firstName || '').substring(0, 10)}
                  </td>
                  {cats.map((c) => {
                    const hv = home[c.name];
                    const av = opp[c.name];
                    const bg =
                      hv === av
                        ? TIE_BG
                        : (c.inverse ? av > hv : av < hv)
                        ? WIN_BG
                        : LOSS_BG;
                    return (
                      <td key={c.name} style={{ background: bg }}>
                        {fmtCatVal(av, c, false)}
                      </td>
                    );
                  })}
                </tr>
              );
            })}

            {/* Separator + Initial Win % */}
            {probRow ? (
              <>
                <tr>
                  <td
                    colSpan={cats.length + 2}
                    style={{
                      height: 7,
                      padding: 0,
                      background: 'var(--dt-sep-bg)',
                      border: 0,
                    }}
                  />
                </tr>
                <tr>
                  <td
                    className='l'
                    style={{
                      background: probOverall >= 50 ? WIN_BG : LOSS_BG,
                    }}
                  >
                    Initial Win %
                  </td>
                  <td
                    style={{
                      background:
                        getHSLColor(probOverall, 0, 100) || NEUT_BG,
                    }}
                  >
                    {probRow.firstName}
                  </td>
                  {cats.map((c) => (
                    <td
                      key={c.name}
                      style={{
                        background:
                          getHSLColor(probRow[c.name], 0, 100) || NEUT_BG,
                      }}
                    >
                      {fmtCatVal(probRow[c.name], c, true)}
                    </td>
                  ))}
                </tr>
              </>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default MatchupTable;

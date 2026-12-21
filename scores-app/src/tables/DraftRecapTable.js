import React from 'react';
import { getHSLColor, NEUT_BG } from '../utils/colorsUtil';

function DraftRecapTable({
  data,
  range,
  sortMode,
  onSortChange,
  scoringType,
  filterTeamName,
}) {
  const digits = scoringType === 'H2H_POINTS' ? 0 : 2;
  const diffRange = [-100, 100];

  const sorted = [...data].sort((a, b) => a.pickNumber - b.pickNumber);
  const numTeams = sorted.filter((p) => p.round === 1).length || 12;
  const numPicks = numTeams > 0 ? Math.round(sorted.length / numTeams) : 14;
  let borderMod = numTeams;

  if (sortMode === 'team') {
    sorted.sort((a, b) => a.teamId - b.teamId || a.pickNumber - b.pickNumber);
    borderMod = numPicks;
  } else if (sortMode === 'ranking') {
    sorted.sort((a, b) => {
      if (!Number.isInteger(a.ranking)) return 1;
      if (!Number.isInteger(b.ranking)) return -1;
      return a.ranking - b.ranking;
    });
  } else if (sortMode === 'difference') {
    sorted.sort((a, b) => (b.difference ?? -999) - (a.difference ?? -999));
  }

  return (
    <div className='zs-card'>
      <div className='zs-card-head'>
        <span className='zs-card-title'>
          Draft Picks{filterTeamName ? ` — ${filterTeamName}` : ''}
        </span>
        <select
          className='zs-select'
          style={{ padding: '2px 8px' }}
          value={sortMode}
          onChange={(e) => onSortChange && onSortChange(e.target.value)}
        >
          <option value='round'>Sort By Round</option>
          <option value='team'>Sort By Team</option>
          <option value='ranking'>Sort By Ranking</option>
          <option value='difference'>Sort By Difference</option>
        </select>
      </div>
      <div className='zs-tbl-frame-inner'>
        <table className='zs-dt'>
          <thead>
            <tr>
              <th>Pick</th>
              <th>Rd</th>
              <th className='l'>Team</th>
              <th className='l'>Player</th>
              <th>Rk</th>
              <th>Rating</th>
              <th>Diff</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((pk, idx) => {
              const isRoundEnd =
                !filterTeamName &&
                (sortMode === 'round' || sortMode === 'team') &&
                borderMod > 0 &&
                (idx + 1) % borderMod === 0;
              return (
                <tr
                  key={`${pk.pickNumber}-${pk.playerId}`}
                  className={isRoundEnd ? 'round-end' : ''}
                >
                  <td style={{ background: NEUT_BG }}>{pk.pickNumber}</td>
                  <td style={{ background: NEUT_BG }}>{pk.round}</td>
                  <td
                    className='l'
                    style={{
                      background: NEUT_BG,
                      maxWidth: 155,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                    title={pk.fullTeamName}
                  >
                    {pk.fullTeamName}
                  </td>
                  <td className='l' style={{ background: 'var(--dt-neut-alt)' }}>
                    {pk.playerName}
                  </td>
                  <td style={{ background: NEUT_BG }}>{pk.ranking ?? '—'}</td>
                  <td
                    style={{
                      background:
                        typeof pk.rating === 'number'
                          ? getHSLColor(pk.rating, range[0], range[1]) || NEUT_BG
                          : NEUT_BG,
                    }}
                  >
                    {typeof pk.rating === 'number'
                      ? pk.rating.toFixed(digits)
                      : '—'}
                  </td>
                  <td
                    style={{
                      background:
                        typeof pk.difference === 'number'
                          ? getHSLColor(
                              pk.difference,
                              diffRange[0],
                              diffRange[1]
                            ) || NEUT_BG
                          : NEUT_BG,
                    }}
                  >
                    {typeof pk.difference === 'number'
                      ? pk.difference > 0
                        ? `+${pk.difference}`
                        : pk.difference
                      : '—'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default DraftRecapTable;

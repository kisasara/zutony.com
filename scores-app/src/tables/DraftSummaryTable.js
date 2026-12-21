import React from 'react';
import styled from 'styled-components';

import { getHSLColor, NEUT_BG } from '../utils/colorsUtil';

function DraftSummaryTable({
  data,
  range,
  filterTeamId,
  onToggleTeam,
  onClearFilter,
}) {
  const sorted = [...data].sort(
    (a, b) => (b.avgRating ?? -999) - (a.avgRating ?? -999)
  );
  const diffRange = [-60, 60];

  return (
    <div className='zs-card'>
      <div className='zs-card-head'>
        <span className='zs-card-title'>Draft Summary</span>
        {filterTeamId ? (
          <ClearBtn type='button' onClick={onClearFilter}>
            Clear
          </ClearBtn>
        ) : (
          <span className='subtext' style={{ fontSize: 12 }}>
            Click team
          </span>
        )}
      </div>
      <div className='zs-tbl-frame-inner'>
        <table className='zs-dt'>
          <thead>
            <tr>
              <th>Rk</th>
              <th className='l'>Team</th>
              <th>Avg Rk</th>
              <th>Rating</th>
              <th>Diff</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((r) => {
              const bg = filterTeamId === r.teamId ? 'var(--dt-sel-bg)' : NEUT_BG;
              const diffVal =
                typeof r.avgDifference === 'number'
                  ? Math.round(r.avgDifference)
                  : null;
              return (
                <tr
                  key={r.teamId}
                  className='clickable'
                  onClick={() => onToggleTeam && onToggleTeam(r.teamId)}
                >
                  <td style={{ background: bg }}>{r.seed}</td>
                  <td
                    className='l'
                    style={{
                      background: bg,
                      maxWidth: 165,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                    title={r.fullTeamName}
                  >
                    {r.fullTeamName}
                  </td>
                  <td style={{ background: bg }}>
                    {Number.isFinite(r.avgRanking) ? r.avgRanking : '—'}
                  </td>
                  <td
                    style={{
                      background:
                        typeof r.avgRating === 'number'
                          ? getHSLColor(r.avgRating, range[0], range[1]) ||
                            NEUT_BG
                          : NEUT_BG,
                    }}
                  >
                    {typeof r.avgRating === 'number'
                      ? r.avgRating.toFixed(2)
                      : '—'}
                  </td>
                  <td
                    style={{
                      background:
                        diffVal !== null
                          ? getHSLColor(diffVal, diffRange[0], diffRange[1]) ||
                            NEUT_BG
                          : NEUT_BG,
                    }}
                  >
                    {diffVal !== null
                      ? diffVal > 0
                        ? `+${diffVal}`
                        : diffVal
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

const ClearBtn = styled.button`
  font-size: 12px;
  color: var(--accent-text);
  background: transparent;
  border: 0;
  padding: 0;
  text-decoration: underline;
  cursor: pointer;
`;

export default DraftSummaryTable;

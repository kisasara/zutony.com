import React from 'react';
import { WIN_BG, NEUT_BG } from '../utils/colorsUtil';

function CompareH2HTable({
  data,
  startWeek,
  endWeek,
  teamAName,
  teamBName,
  winsA,
  winsB,
}) {
  const weeks = Array.from(
    { length: endWeek - startWeek + 1 },
    (_, i) => startWeek + i
  );

  return (
    <div className='zs-card zs-fit-desktop'>
      <div className='zs-card-head'>
        <span className='zs-card-title'>
          Weekly Head-to-Head (Weeks {startWeek}–{endWeek})
        </span>
        <span className='num subtext' style={{ fontSize: 12 }}>
          {teamAName}{' '}
          <span style={{ color: 'var(--accent-text)', fontWeight: 600 }}>
            {winsA}–{winsB}
          </span>{' '}
          {teamBName}
        </span>
      </div>
      <div className='zs-tbl-frame-inner'>
        <table className='zs-dt'>
          <thead>
            <tr>
              <th className='l' rowSpan={2}>
                Team
              </th>
              <th colSpan={weeks.length}>Week</th>
              <th rowSpan={2}>Total</th>
            </tr>
            <tr>
              {weeks.map((w) => (
                <th key={w}>{w}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((row, idx) => {
              const otherTotal = data[idx === 0 ? 1 : 0]?.total ?? 0;
              return (
                <tr key={row.rowHeader}>
                  <td className='l' style={{ background: NEUT_BG }}>
                    {row.rowHeader}
                  </td>
                  {weeks.map((w) => {
                    const val = row[`week${w}`];
                    return (
                      <td
                        key={w}
                        style={{ background: val ? WIN_BG : NEUT_BG }}
                      >
                        {val}
                      </td>
                    );
                  })}
                  <td
                    style={{
                      background: row.total >= otherTotal ? WIN_BG : NEUT_BG,
                    }}
                  >
                    {row.total}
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

export default CompareH2HTable;

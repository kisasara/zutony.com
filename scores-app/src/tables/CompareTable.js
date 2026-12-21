import React from 'react';
import { getHSLColor, WIN_BG, NEUT_BG } from '../utils/colorsUtil';
import { getCatInverse } from '../utils/categoryUtils';

function fmt(val, digits) {
  if (typeof val !== 'number' || Number.isNaN(val)) return '';
  let out = val.toFixed(digits);
  if (digits === 3 && out.startsWith('0.')) out = out.slice(1);
  return out;
}

function CompareTable({
  data,
  summaryData,
  startWeek,
  endWeek,
  teamAName,
  teamBName,
}) {
  const weeks = Array.from(
    { length: endWeek - startWeek + 1 },
    (_, i) => startWeek + i
  );

  const pairs = [];
  for (let i = 0; i < data.length; i += 2) {
    if (data[i] && data[i + 1]) pairs.push([data[i], data[i + 1]]);
  }

  return (
    <div className='zs-card zs-fit-desktop'>
      <div className='zs-card-head'>
        <span className='zs-card-title'>Category Comparison</span>
        <span className='subtext' style={{ fontSize: 12 }}>
          Top: {teamAName} · Bottom: {teamBName}
        </span>
      </div>
      <div className='zs-tbl-frame-inner'>
        <table className='zs-dt'>
          <thead>
            <tr>
              <th rowSpan={2}>Cat</th>
              <th className='l' rowSpan={2}>
                Team
              </th>
              <th colSpan={weeks.length}>Week</th>
              <th rowSpan={2}>Wins</th>
              <th rowSpan={2}>Mean</th>
              <th rowSpan={2}>Min</th>
              <th rowSpan={2}>Max</th>
              <th rowSpan={2}>StDev</th>
              <th rowSpan={2}>Win %</th>
            </tr>
            <tr>
              {weeks.map((w) => (
                <th key={w}>{w}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pairs.map(([rA, rB], pairIdx) => {
              const isLastCat = pairIdx === pairs.length - 1;
              const inv = !!getCatInverse(rA.catId);
              const s = summaryData[rA.rowHeader] || { mean: 0, stdev: 1 };
              const lo = s.mean - s.stdev * 2;
              const hi = s.mean + s.stdev * 2;
              const isBetter = (v1, v2) => {
                if (typeof v1 !== 'number' || typeof v2 !== 'number') return false;
                return inv ? v1 < v2 : v1 > v2;
              };

              const renderPairRow = (row, opp, isTop) => (
                <tr
                  key={`${row.catId}-${isTop ? 'a' : 'b'}`}
                  className={isTop ? '' : 'pair-end'}
                >
                  {isTop ? (
                    <td
                      rowSpan={2}
                      style={{
                        background: 'var(--dt-th-bg)',
                        fontWeight: 600,
                        borderBottom: isLastCat
                          ? 0
                          : '2px solid var(--dt-pair-border)',
                      }}
                    >
                      {row.rowHeader}
                    </td>
                  ) : null}
                  <td
                    className='l'
                    style={{
                      background: NEUT_BG,
                      maxWidth: 125,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                    title={row.teamName}
                  >
                    {row.teamName}
                  </td>
                  {weeks.map((w) => {
                    const v = row[`week${w}`];
                    const ov = opp[`week${w}`];
                    const bg = isBetter(v, ov)
                      ? getHSLColor(v, lo, hi, inv) || NEUT_BG
                      : NEUT_BG;
                    return (
                      <td key={w} style={{ background: bg }}>
                        {fmt(v, row.digits)}
                      </td>
                    );
                  })}
                  <td
                    style={{
                      background: row.wins >= opp.wins ? WIN_BG : NEUT_BG,
                    }}
                  >
                    {row.wins}
                  </td>
                  <td
                    style={{
                      background: isBetter(row.mean, opp.mean)
                        ? getHSLColor(row.mean, lo, hi, inv) || NEUT_BG
                        : NEUT_BG,
                    }}
                  >
                    {fmt(row.mean, row.digits)}
                  </td>
                  <td
                    style={{
                      background: isBetter(row.min, opp.min) ? WIN_BG : NEUT_BG,
                    }}
                  >
                    {fmt(row.min, row.digits)}
                  </td>
                  <td
                    style={{
                      background: isBetter(row.max, opp.max) ? WIN_BG : NEUT_BG,
                    }}
                  >
                    {fmt(row.max, row.digits)}
                  </td>
                  <td style={{ background: NEUT_BG }}>
                    {fmt(row.stdev, row.digits)}
                  </td>
                  <td
                    style={{
                      background:
                        row.winPer >= opp.winPer
                          ? getHSLColor(row.winPer, 25, 100, false) || NEUT_BG
                          : NEUT_BG,
                    }}
                  >
                    {row.winPer}%
                  </td>
                </tr>
              );

              return (
                <React.Fragment key={rA.catId}>
                  {renderPairRow(rA, rB, true)}
                  {renderPairRow(rB, rA, false)}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default CompareTable;

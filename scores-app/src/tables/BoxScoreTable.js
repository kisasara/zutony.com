import React from 'react';
import styled from 'styled-components';

import { calculateMatchup, isHomeTeamWinner } from '../utils/matchupUtils';
import {
  getHSLColor,
  WIN_BG,
  LOSS_BG,
  TIE_BG,
  NEUT_BG,
} from '../utils/colorsUtil';

function fmtVal(val, cat, isPlayer) {
  if (typeof val !== 'number' || Number.isNaN(val)) return '';
  const digits = isPlayer
    ? Math.max(1, cat.digits === 4 ? 3 : cat.digits)
    : cat.digits === 4
    ? 3
    : cat.digits;
  let out = val.toFixed(digits);
  if (digits === 3 && out.startsWith('0.')) out = out.slice(1);
  return out;
}

function fmtDiff(val, cat) {
  if (typeof val !== 'number' || Number.isNaN(val)) return '';
  const digits = cat.digits === 4 ? 3 : cat.digits;
  const prefix = val > 0 ? '+' : '';
  return prefix + val.toFixed(digits);
}

function BoxScoreTable({
  cats,
  colorRanges,
  home,
  away,
  diff,
  homeProj,
  awayProj,
  diffProj,
  homePlayers,
  awayPlayers,
  checkedGames,
  handleGameChange,
  handleSetAllGames,
}) {
  const curRes = calculateMatchup(home, away, cats);
  const projRes = calculateMatchup(homeProj, awayProj, cats);
  const curHomeWon = isHomeTeamWinner(home, away, cats);
  const projHomeWon = isHomeTeamWinner(homeProj, awayProj, cats);

  const renderTeamRow = (row, opp, tag) => (
    <tr>
      <td className='l' style={{ background: NEUT_BG }}>
        {row.name}
        {tag ? (
          <span style={{ color: '#475569', fontSize: 11, marginLeft: 4 }}>
            {tag}
          </span>
        ) : null}
      </td>
      <td style={{ background: NEUT_BG }}>{row.mgr || ''}</td>
      {cats.map((cat) => {
        const v = row[cat.name];
        const ov = opp[cat.name];
        if (cat.colorless || cat.isDisplayOnly || typeof v !== 'number') {
          return (
            <td key={cat.name} style={{ background: NEUT_BG }}>
              {fmtVal(v, cat, false)}
            </td>
          );
        }
        const bg =
          v === ov
            ? TIE_BG
            : (cat.inverse ? v < ov : v > ov)
            ? WIN_BG
            : LOSS_BG;
        return (
          <td key={cat.name} style={{ background: bg }}>
            {fmtVal(v, cat, false)}
          </td>
        );
      })}
    </tr>
  );

  const renderDiffRow = (row, scoreText, won, rangeMap) => (
    <tr>
      <td className='l' style={{ background: won ? WIN_BG : LOSS_BG }}>
        {row.name}
      </td>
      <td style={{ background: NEUT_BG, fontWeight: 600 }}>{scoreText}</td>
      {cats.map((cat) => {
        const v = row[cat.name];
        if (cat.colorless || cat.isDisplayOnly || typeof v !== 'number') {
          return (
            <td key={cat.name} style={{ background: NEUT_BG }}>
              {fmtDiff(v, cat)}
            </td>
          );
        }
        const r = rangeMap[cat.name];
        const bg = getHSLColor(v, r[0], r[1], cat.inverse) || NEUT_BG;
        return (
          <td key={cat.name} style={{ background: bg }}>
            {fmtDiff(v, cat)}
          </td>
        );
      })}
    </tr>
  );

  const renderRosterCard = (teamRow, plist) => {
    const remGames = plist.reduce((s, p) => s + (p.gamesLeft || 0), 0);
    return (
      <div className='zs-card zs-fit-desktop'>
        <div className='zs-card-head'>
          <span className='zs-card-title'>
            {teamRow.name}{' '}
            {teamRow.mgr ? (
              <span className='subtext' style={{ fontWeight: 400, fontSize: 12 }}>
                ({teamRow.mgr})
              </span>
            ) : null}
          </span>
          <RosterActions className='num'>
            <span className='subtext'>{remGames} rem games</span>
            <button
              type='button'
              className='zs-btn'
              style={{ padding: '2px 7px' }}
              onClick={() => handleSetAllGames(teamRow.teamId, 1)}
            >
              All
            </button>
            <button
              type='button'
              className='zs-btn'
              style={{ padding: '2px 7px' }}
              onClick={() => handleSetAllGames(teamRow.teamId, 0)}
            >
              None
            </button>
          </RosterActions>
        </div>
        <div className='zs-tbl-frame-inner'>
          <table className='zs-dt'>
            <thead>
              <tr>
                <th className='l'>Player</th>
                <th>Games</th>
                {cats.map((c) => (
                  <th key={c.name}>{c.display}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {plist.map((p) => {
                const games = checkedGames[p.playerId] || p.gameStatus || [];
                return (
                  <tr key={p.playerId}>
                    <td className='l' style={{ background: 'var(--dt-neut-alt)' }}>
                      {(p.name || '').substring(0, 22)}
                    </td>
                    <td style={{ background: NEUT_BG }}>
                      <GameWrap>
                        {games.map((v, idx) =>
                          v === null ? (
                            <GameEmpty key={idx} />
                          ) : (
                            <GameCb
                              key={idx}
                              type='checkbox'
                              checked={v > 0}
                              disabled={v === 2}
                              onChange={() => handleGameChange(p.playerId, idx)}
                            />
                          )
                        )}
                      </GameWrap>
                    </td>
                    {cats.map((cat) => {
                      const val = p[cat.name];
                      if (cat.colorless || typeof val !== 'number') {
                        return (
                          <td
                            key={cat.name}
                            style={{
                              background: 'var(--dt-neut-alt)',
                              color: '#64748b',
                            }}
                          >
                            {fmtVal(val, cat, true)}
                          </td>
                        );
                      }
                      const r = colorRanges.player[cat.name];
                      const bg =
                        getHSLColor(val, r[0], r[1], cat.inverse) || NEUT_BG;
                      return (
                        <td key={cat.name} style={{ background: bg }}>
                          {fmtVal(val, cat, true)}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  return (
    <Stack>
      <div className='zs-card zs-fit-desktop'>
        <div className='zs-card-head'>
          <span className='zs-card-title'>
            Matchup Summary — Week {home.week}
          </span>
          <span className='num subtext' style={{ fontSize: 12 }}>
            Live:{' '}
            <span style={{ color: 'var(--text)', fontWeight: 600 }}>
              {curRes.homeWins}–{curRes.awayWins}
            </span>{' '}
            · Proj:{' '}
            <span style={{ color: 'var(--accent-text)', fontWeight: 600 }}>
              {projRes.homeWins}–{projRes.awayWins}
            </span>
          </span>
        </div>
        <div className='zs-tbl-frame-inner'>
          <table className='zs-dt'>
            <thead>
              <tr>
                <th className='l'>Team</th>
                <th>Mgr / Score</th>
                {cats.map((c) => (
                  <th key={c.name}>{c.display}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {renderTeamRow(home, away, '')}
              {renderTeamRow(away, home, '')}
              {renderDiffRow(
                diff,
                `${curRes.homeWins}-${curRes.awayWins}`,
                curHomeWon,
                colorRanges.diff
              )}
              <tr>
                <td
                  colSpan={cats.length + 2}
                  style={{
                    height: 6,
                    padding: 0,
                    background: 'var(--dt-sep-bg)',
                    border: 0,
                  }}
                />
              </tr>
              {renderTeamRow(homeProj, awayProj, '[PROJ]')}
              {renderTeamRow(awayProj, homeProj, '[PROJ]')}
              {renderDiffRow(
                diffProj,
                `${projRes.homeWins}-${projRes.awayWins}`,
                projHomeWon,
                colorRanges.diffProj
              )}
            </tbody>
          </table>
        </div>
      </div>

      {renderRosterCard(home, homePlayers)}
      {renderRosterCard(away, awayPlayers)}
    </Stack>
  );
}

const Stack = styled.div`
  display: flex;
  flex-direction: column;
  gap: 14px;
`;

const RosterActions = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
`;

const GameWrap = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 2px;

  @media (max-width: 768px) {
    gap: 4px;
  }
`;

const GameCb = styled.input`
  width: 13px;
  height: 13px;
  margin: 0;
  cursor: pointer;
  accent-color: #2563eb;

  @media (max-width: 768px) {
    width: 16px;
    height: 16px;
  }

  &:disabled {
    cursor: default;
    opacity: 0.55;
  }
`;

const GameEmpty = styled.span`
  display: inline-block;
  width: 13px;
  height: 13px;

  @media (max-width: 768px) {
    width: 16px;
    height: 16px;
  }
`;

export default BoxScoreTable;

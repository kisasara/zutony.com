import React, { useMemo, useState } from 'react';
import styled from 'styled-components';

import TooltipHeader from '../components/TooltipHeader';
import { getHSLColor, NEUT_BG } from '../utils/colorsUtil';

const STAT_COLS = [
  { key: 'fgPer', label: 'FG%', digits: 3, isPct: true, inverseDiff: true },
  { key: 'ftPer', label: 'FT%', digits: 3, isPct: true, inverseDiff: true },
  { key: 'threes', label: '3PM', digits: 0, avgDigits: 1, inverseDiff: true },
  { key: 'rebs', label: 'REB', digits: 0, avgDigits: 1, inverseDiff: true },
  { key: 'asts', label: 'AST', digits: 0, avgDigits: 1, inverseDiff: true },
  { key: 'stls', label: 'STL', digits: 0, avgDigits: 1, inverseDiff: true },
  { key: 'blks', label: 'BLK', digits: 0, avgDigits: 1, inverseDiff: true },
  { key: 'tos', label: 'TO', digits: 0, avgDigits: 1, inverseDiff: false },
  { key: 'pts', label: 'PTS', digits: 0, avgDigits: 1, inverseDiff: true },
  { key: 'z', label: 'Net Z', digits: 1, avgDigits: 2, inverseDiff: true, bold: true },
];

function fmtShortDate(iso) {
  if (!iso || iso.length < 10) return '';
  const m = parseInt(iso.slice(5, 7), 10);
  const d = parseInt(iso.slice(8, 10), 10);
  return `${m}/${d}`;
}

function fmtPeriod(startIso, endIso, isStillOwned, asOfDate) {
  const startLabel =
    startIso === 'Draft' ? 'Draft' : fmtShortDate(startIso) || '?';
  if (isStillOwned) {
    return `${startLabel} – Now (${fmtShortDate(asOfDate || endIso)})`;
  }
  return `${startLabel} – ${fmtShortDate(endIso) || '?'}`;
}

function fmtSigned(val, digits = 0, isPct = false) {
  if (val == null || Number.isNaN(val)) return '—';
  const rounded = Number(val.toFixed(digits));
  if (rounded === 0) return isPct ? '.000' : '0';
  const prefix = rounded > 0 ? '+' : '';
  return `${prefix}${rounded.toFixed(digits)}`;
}

function fmtPlain(val, digits = 0, isPct = false) {
  if (val == null || Number.isNaN(val)) return '—';
  const s = Number(val).toFixed(digits);
  if (isPct && s.startsWith('0.')) return s.slice(1);
  return s;
}

function FunStatsContainer({ data }) {
  const unluckiest = data?.funStats?.unluckiestDrops;
  const rawManagers = useMemo(() => unluckiest?.managers || [], [unluckiest]);

  const [mode, setMode] = useState('totals'); // 'totals' | 'avg'
  const [sortKey, setSortKey] = useState('z');
  const [sortDesc, setSortDesc] = useState(true);
  const [selectedTeamId, setSelectedTeamId] = useState(
    () => rawManagers[0]?.teamId ?? null
  );

  const diffField = mode === 'totals' ? 'diffTotals' : 'diffAvg';
  const dropField = mode === 'totals' ? 'droppedTotals' : 'droppedAvg';
  const addField = mode === 'totals' ? 'addedTotals' : 'addedAvg';

  const sortedManagers = useMemo(() => {
    const arr = [...rawManagers];
    arr.sort((a, b) => {
      const av =
        sortKey === 'dropsCount'
          ? a.dropsCount
          : sortKey === 'gp'
          ? a[diffField]?.gp ?? 0
          : a[diffField]?.[sortKey] ?? 0;
      const bv =
        sortKey === 'dropsCount'
          ? b.dropsCount
          : sortKey === 'gp'
          ? b[diffField]?.gp ?? 0
          : b[diffField]?.[sortKey] ?? 0;
      return sortDesc ? bv - av : av - bv;
    });
    return arr;
  }, [rawManagers, sortKey, sortDesc, diffField]);

  const managerRanges = useMemo(() => {
    const map = {};
    STAT_COLS.forEach((col) => {
      const maxAbs = Math.max(
        ...rawManagers.map((m) => Math.abs(m[diffField]?.[col.key] || 0)),
        0.001
      );
      map[col.key] = [-maxAbs, maxAbs];
    });
    return map;
  }, [rawManagers, diffField]);

  const selectedManager = useMemo(() => {
    if (!selectedTeamId) return null;
    return rawManagers.find((m) => m.teamId === selectedTeamId) || null;
  }, [rawManagers, selectedTeamId]);

  const moveRanges = useMemo(() => {
    const map = {};
    const moves = selectedManager?.moves || [];
    STAT_COLS.forEach((col) => {
      const maxAbs = Math.max(
        ...moves.map((mv) => Math.abs(mv[diffField]?.[col.key] || 0)),
        0.001
      );
      map[col.key] = [-maxAbs, maxAbs];
    });
    return map;
  }, [selectedManager, diffField]);

  const handleSort = (key) => {
    if (sortKey === key) {
      setSortDesc((prev) => !prev);
    } else {
      setSortKey(key);
      setSortDesc(true);
    }
  };

  const infoText =
    'Ranks managers by the 9-cat Z-score differential (Net Z) between players they dropped (who were later picked up by another manager) and the replacement players they added in those moves (Dropped − Added). All 9 categories (volume-weighted FG%/FT%, 3PM, PTS, REB, AST, STL, BLK, −TO) are weighted equally. Higher positive Net Z (red) = unluckier drops. Click any manager row to inspect their individual player-by-player differentials.';

  if (!unluckiest || rawManagers.length === 0) {
    return (
      <EmptyCard className='zs-card'>
        No transaction history data has been synced yet. Run{' '}
        <code>scripts/sync_scores.py</code> to compute Fun Stats.
      </EmptyCard>
    );
  }

  return (
    <Stack>
      {/* Fun Stats Category Bar (extensible for future fun stats) */}
      <StatPillBar>
        <StatPill type='button' $active>
          Unluckiest Drops
        </StatPill>
      </StatPillBar>

      {/* Controls & Header */}
      <HeaderPanel className='zs-panel'>
        <HeaderLeft>
          <TooltipHeader title='Unluckiest Drops' info={infoText} inline />
          <MetaBadge className='num'>
            {unluckiest.totalMoves} picked-up drops
            {unluckiest.asOfDate ? ` · thru ${fmtShortDate(unluckiest.asOfDate)}` : ''}
          </MetaBadge>
        </HeaderLeft>

        <Controls>
          <ModeSwitch role='group' aria-label='Totals or per-game average'>
            <ModeBtn
              type='button'
              $active={mode === 'totals'}
              onClick={() => setMode('totals')}
            >
              Totals
            </ModeBtn>
            <ModeBtn
              type='button'
              $active={mode === 'avg'}
              onClick={() => setMode('avg')}
            >
              Per-Game Avg
            </ModeBtn>
          </ModeSwitch>
        </Controls>
      </HeaderPanel>

      {/* Manager Ranking Table */}
      <div className='zs-card'>
        <div className='zs-card-head'>
          <span className='zs-card-title'>
            Manager Rankings — Dropped vs. Replacement Differential (
            {mode === 'totals' ? 'Totals' : 'Per-Game Avg'})
          </span>
          <HintText>Click any manager to view individual drops</HintText>
        </div>
        <div className='zs-tbl-frame-inner'>
          <table className='zs-dt'>
            <thead>
              <tr>
                <th>#</th>
                <th className='l'>Manager</th>
                <th
                  className='sortable'
                  onClick={() => handleSort('dropsCount')}
                >
                  Drops{sortKey === 'dropsCount' ? (sortDesc ? ' ▼' : ' ▲') : ''}
                </th>
                <th className='sortable' onClick={() => handleSort('gp')}>
                  GP{sortKey === 'gp' ? (sortDesc ? ' ▼' : ' ▲') : ''}
                </th>
                {STAT_COLS.map((col) => (
                  <th
                    key={col.key}
                    className='sortable'
                    onClick={() => handleSort(col.key)}
                  >
                    {col.label}
                    {sortKey === col.key ? (sortDesc ? ' ▼' : ' ▲') : ''}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sortedManagers.map((mgr, idx) => {
                const isSelected = mgr.teamId === selectedTeamId;
                const diff = mgr[diffField] || {};
                const dropped = mgr[dropField] || {};
                const added = mgr[addField] || {};
                const rowBg = isSelected ? 'var(--dt-sel-bg)' : undefined;

                return (
                  <tr
                    key={mgr.teamId}
                    className='clickable'
                    onClick={() =>
                      setSelectedTeamId((prev) =>
                        prev === mgr.teamId ? null : mgr.teamId
                      )
                    }
                  >
                    <td style={{ background: rowBg || NEUT_BG, fontWeight: 600 }}>
                      {idx + 1}
                    </td>
                    <td className='l' style={{ background: rowBg }}>
                      <MgrCell>
                        <MgrName>{mgr.fullTeamName}</MgrName>
                        <MgrSub>{mgr.firstName}</MgrSub>
                      </MgrCell>
                    </td>
                    <td style={{ background: rowBg || NEUT_BG }}>
                      {mgr.dropsCount}
                    </td>
                    <td style={{ background: rowBg || NEUT_BG }}>
                      <CellStack>
                        <span>{fmtSigned(diff.gp, 0)}</span>
                        <SubCompare className='num'>
                          {dropped.gp ?? 0} vs {added.gp ?? 0}
                        </SubCompare>
                      </CellStack>
                    </td>
                    {STAT_COLS.map((col) => {
                      const v = diff[col.key];
                      const [lo, hi] = managerRanges[col.key] || [-1, 1];
                      const bg =
                        mgr.dropsCount === 0
                          ? NEUT_BG
                          : getHSLColor(v, lo, hi, col.inverseDiff);
                      const d =
                        mode === 'avg' && col.avgDigits != null
                          ? col.avgDigits
                          : col.digits;
                      return (
                        <td
                          key={col.key}
                          style={{
                            background: bg,
                            fontWeight: col.bold ? 700 : undefined,
                          }}
                        >
                          <CellStack>
                            <span>{fmtSigned(v, d, col.isPct)}</span>
                            <SubCompare className='num'>
                              {fmtPlain(dropped[col.key], d, col.isPct)} vs{' '}
                              {fmtPlain(added[col.key], d, col.isPct)}
                            </SubCompare>
                          </CellStack>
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

      {/* Selected Manager's Player-Stats-Differential Table */}
      {selectedManager ? (
        <div className='zs-card'>
          <div className='zs-card-head'>
            <DetailHeadLeft>
              <span className='zs-card-title'>
                {selectedManager.fullTeamName} ({selectedManager.firstName}) —{' '}
                Player Drop Differentials ({selectedManager.dropsCount} moves)
              </span>
              <PeriodLegend>
                Stats calculated over each manager’s ownership period (Pickup →
                Drop/Now)
              </PeriodLegend>
            </DetailHeadLeft>
            <CloseBtn
              type='button'
              className='zs-btn'
              onClick={() => setSelectedTeamId(null)}
            >
              Close
            </CloseBtn>
          </div>

          {selectedManager.moves.length === 0 ? (
            <EmptyNote>
              None of {selectedManager.firstName}’s drops have been picked up by
              another manager this season.
            </EmptyNote>
          ) : (
            <div className='zs-tbl-frame-inner'>
              <table className='zs-dt'>
                <thead>
                  <tr>
                    <th className='l'>Dropped Player</th>
                    <th className='l'>Picked Up By</th>
                    <th className='l'>Replaced With</th>
                    <th>GP</th>
                    {STAT_COLS.map((col) => (
                      <th key={col.key}>{col.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[...selectedManager.moves]
                    .sort(
                      (a, b) =>
                        (b[diffField]?.z ?? 0) - (a[diffField]?.z ?? 0)
                    )
                    .map((mv, i) => {
                      const diff = mv[diffField] || {};
                      const dropped = mv[dropField] || {};
                      const added = mv[addField] || {};
                      return (
                        <tr key={`${mv.dropDate}-${mv.droppedPlayerId}-${i}`}>
                          <td className='l'>
                            <MgrCell>
                              <MgrName>{mv.droppedPlayerName}</MgrName>
                              <MgrSub className='num'>
                                {mv.ownedStartDate
                                  ? `Owned: ${
                                      mv.ownedStartDate === 'Draft'
                                        ? 'Draft'
                                        : fmtShortDate(mv.ownedStartDate)
                                    } – ${fmtShortDate(mv.dropDate)}`
                                  : `Dropped ${fmtShortDate(mv.dropDate)}`}
                              </MgrSub>
                            </MgrCell>
                          </td>
                          <td className='l'>
                            <MgrCell>
                              <MgrName>
                                {mv.pickedUpByTeamName || mv.pickedUpByName}
                              </MgrName>
                              <MgrSub className='num'>
                                {mv.pickedUpByTeamName && mv.pickedUpByName
                                  ? `${mv.pickedUpByName} · `
                                  : ''}
                                Stats:{' '}
                                {fmtPeriod(
                                  mv.pickedUpDate,
                                  mv.pickedUpEndDate,
                                  mv.stillOwned,
                                  unluckiest.asOfDate
                                )}
                              </MgrSub>
                            </MgrCell>
                          </td>
                          <td className='l'>
                            <MgrCell>
                              <MgrName>
                                {mv.addedPlayerName || 'Standalone drop'}
                              </MgrName>
                              <MgrSub className='num'>
                                {mv.addedPlayerName
                                  ? `Stats: ${fmtPeriod(
                                      mv.dropDate,
                                      mv.addedEndDate,
                                      mv.addedStillOwned ??
                                        mv.addedEndDate === unluckiest.asOfDate,
                                      unluckiest.asOfDate
                                    )}`
                                  : 'No add in move'}
                              </MgrSub>
                            </MgrCell>
                          </td>
                          <td style={{ background: NEUT_BG }}>
                            <CellStack>
                              <span>{fmtSigned(diff.gp, 0)}</span>
                              <SubCompare className='num'>
                                {dropped.gp ?? 0} vs {added.gp ?? 0}
                              </SubCompare>
                            </CellStack>
                          </td>
                          {STAT_COLS.map((col) => {
                            const v = diff[col.key];
                            const [lo, hi] = moveRanges[col.key] || [-1, 1];
                            const bg =
                              v == null
                                ? NEUT_BG
                                : getHSLColor(v, lo, hi, col.inverseDiff);
                            const d =
                              mode === 'avg' && col.avgDigits != null
                                ? col.avgDigits
                                : col.digits;
                            return (
                              <td
                                key={col.key}
                                style={{
                                  background: bg,
                                  fontWeight: col.bold ? 700 : undefined,
                                }}
                              >
                                <CellStack>
                                  <span>{fmtSigned(v, d, col.isPct)}</span>
                                  <SubCompare className='num'>
                                    {fmtPlain(dropped[col.key], d, col.isPct)} vs{' '}
                                    {fmtPlain(added[col.key], d, col.isPct)}
                                  </SubCompare>
                                </CellStack>
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}
    </Stack>
  );
}

const Stack = styled.div`
  display: flex;
  flex-direction: column;
  gap: 14px;
  width: 100%;
`;

const StatPillBar = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
`;

const StatPill = styled.button`
  padding: 6px 14px;
  border-radius: 8px;
  border: 1px solid ${(props) => (props.$active ? 'var(--accent)' : 'var(--border)')};
  background: ${(props) =>
    props.$active ? 'var(--accent-soft)' : 'var(--surface)'};
  color: ${(props) => (props.$active ? 'var(--accent-text)' : 'var(--muted)')};
  font-family: inherit;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
`;

const HeaderPanel = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 14px;
`;

const HeaderLeft = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
`;

const MetaBadge = styled.span`
  font-size: 11px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--surface-2);
  color: var(--muted);
  border: 1px solid var(--border);
`;

const Controls = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
`;

const ModeSwitch = styled.div`
  display: inline-flex;
  border: 1px solid var(--border);
  background: var(--surface-2);
`;

const ModeBtn = styled.button`
  padding: 4px 10px;
  border: none;
  font-family: inherit;
  font-size: 12px;
  font-weight: ${(props) => (props.$active ? 600 : 500)};
  background: ${(props) =>
    props.$active ? 'var(--accent-soft)' : 'transparent'};
  color: ${(props) => (props.$active ? 'var(--accent-text)' : 'var(--muted)')};
  cursor: pointer;

  &:hover {
    color: var(--text);
  }
`;

const HintText = styled.span`
  font-size: 11.5px;
  color: var(--muted);
`;

const MgrCell = styled.div`
  display: flex;
  flex-direction: column;
  line-height: 1.2;
  min-width: 0;
  max-width: 100%;
`;

const MgrName = styled.span`
  font-weight: 600;
  color: #0f172a;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const MgrSub = styled.span`
  font-size: 10px;
  color: #475569;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const CellStack = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  line-height: 1.15;
`;

const SubCompare = styled.span`
  font-size: 9px;
  font-weight: 400;
  color: #334155;
  opacity: 0.85;
`;

const CloseBtn = styled.button`
  padding: 2px 8px;
  font-size: 11.5px;
`;

const DetailHeadLeft = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
`;

const PeriodLegend = styled.span`
  font-size: 11px;
  color: var(--muted);
`;

const EmptyCard = styled.div`
  padding: 24px 16px;
  text-align: center;
  color: var(--muted);
`;

const EmptyNote = styled.div`
  padding: 16px 14px;
  font-size: 12.5px;
  color: var(--muted);
`;

export default FunStatsContainer;

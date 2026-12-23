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

const PICKUP_STAT_COLS = [
  { key: 'fgPer', label: 'FG%', digits: 3, isPct: true, inverse: false },
  { key: 'ftPer', label: 'FT%', digits: 3, isPct: true, inverse: false },
  { key: 'threes', label: '3PM', digits: 0, avgDigits: 1, inverse: false },
  { key: 'rebs', label: 'REB', digits: 0, avgDigits: 1, inverse: false },
  { key: 'asts', label: 'AST', digits: 0, avgDigits: 1, inverse: false },
  { key: 'stls', label: 'STL', digits: 0, avgDigits: 1, inverse: false },
  { key: 'blks', label: 'BLK', digits: 0, avgDigits: 1, inverse: false },
  { key: 'tos', label: 'TO', digits: 0, avgDigits: 1, inverse: true },
  { key: 'pts', label: 'PTS', digits: 0, avgDigits: 1, inverse: false },
  { key: 'z', label: 'Pickup Z', digits: 1, avgDigits: 2, inverse: false, bold: true },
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
  const luckiest = data?.funStats?.luckiestPickups;
  const rawDropManagers = useMemo(() => unluckiest?.managers || [], [unluckiest]);
  const rawPickupManagers = useMemo(() => luckiest?.managers || [], [luckiest]);

  const [activeStat, setActiveStat] = useState('unluckiestDrops'); // 'unluckiestDrops' | 'luckiestPickups'
  const [mode, setMode] = useState('totals'); // 'totals' | 'avg'
  const [pickupBasis, setPickupBasis] = useState('raw'); // 'raw' | 'vsPre'
  const [sortKey, setSortKey] = useState('z');
  const [sortDesc, setSortDesc] = useState(true);
  const [selectedDropTeamId, setSelectedDropTeamId] = useState(
    () => rawDropManagers[0]?.teamId ?? null
  );
  const [selectedPickupTeamId, setSelectedPickupTeamId] = useState(
    () => rawPickupManagers[0]?.teamId ?? null
  );

  const isPickups = activeStat === 'luckiestPickups';
  const rawManagers = isPickups ? rawPickupManagers : rawDropManagers;
  const selectedTeamId = isPickups ? selectedPickupTeamId : selectedDropTeamId;
  const setSelectedTeamId = isPickups
    ? setSelectedPickupTeamId
    : setSelectedDropTeamId;

  const diffField = mode === 'totals' ? 'diffTotals' : 'diffAvg';
  const dropField = mode === 'totals' ? 'droppedTotals' : 'droppedAvg';
  const addField = mode === 'totals' ? 'addedTotals' : 'addedAvg';
  const isVsPre = isPickups && pickupBasis === 'vsPre';
  const pickupField = isVsPre
    ? mode === 'totals'
      ? 'vsPreTotals'
      : 'vsPreAvg'
    : mode === 'totals'
    ? 'totals'
    : 'avg';

  const activeCols = isPickups ? PICKUP_STAT_COLS : STAT_COLS;

  const sortedManagers = useMemo(() => {
    const arr = [...rawManagers];
    const statBucket = isPickups ? pickupField : diffField;
    arr.sort((a, b) => {
      const av =
        sortKey === 'count'
          ? isPickups
            ? a.pickupsCount
            : a.dropsCount
          : sortKey === 'gp'
          ? a[statBucket]?.gp ?? 0
          : a[statBucket]?.[sortKey] ?? 0;
      const bv =
        sortKey === 'count'
          ? isPickups
            ? b.pickupsCount
            : b.dropsCount
          : sortKey === 'gp'
          ? b[statBucket]?.gp ?? 0
          : b[statBucket]?.[sortKey] ?? 0;
      return sortDesc ? bv - av : av - bv;
    });
    return arr;
  }, [rawManagers, sortKey, sortDesc, diffField, pickupField, isPickups]);

  const managerRanges = useMemo(() => {
    const map = {};
    const statBucket = isPickups ? pickupField : diffField;
    activeCols.forEach((col) => {
      if (isPickups && !isVsPre) {
        const vals = rawManagers
          .filter((m) => (m.pickupsCount || 0) > 0)
          .map((m) => m[statBucket]?.[col.key] ?? 0);
        const lo = vals.length ? Math.min(...vals) : 0;
        const hi = vals.length ? Math.max(...vals) : 1;
        map[col.key] = lo === hi ? [lo - 1, hi + 1] : [lo, hi];
      } else {
        const maxAbs = Math.max(
          ...rawManagers.map((m) => Math.abs(m[statBucket]?.[col.key] || 0)),
          0.001
        );
        map[col.key] = [-maxAbs, maxAbs];
      }
    });
    return map;
  }, [rawManagers, diffField, pickupField, isPickups, isVsPre, activeCols]);

  const selectedManager = useMemo(() => {
    if (!selectedTeamId) return null;
    return rawManagers.find((m) => m.teamId === selectedTeamId) || null;
  }, [rawManagers, selectedTeamId]);

  const moveRanges = useMemo(() => {
    const map = {};
    const moves = selectedManager?.moves || [];
    const statBucket = isPickups ? pickupField : diffField;
    activeCols.forEach((col) => {
      if (isPickups && !isVsPre) {
        const vals = moves.map((mv) => mv[statBucket]?.[col.key] ?? 0);
        const lo = vals.length ? Math.min(...vals) : 0;
        const hi = vals.length ? Math.max(...vals) : 1;
        map[col.key] = lo === hi ? [lo - 1, hi + 1] : [lo, hi];
      } else {
        const maxAbs = Math.max(
          ...moves.map((mv) => Math.abs(mv[statBucket]?.[col.key] || 0)),
          0.001
        );
        map[col.key] = [-maxAbs, maxAbs];
      }
    });
    return map;
  }, [selectedManager, diffField, pickupField, isPickups, isVsPre, activeCols]);

  const handleSort = (key) => {
    if (sortKey === key) {
      setSortDesc((prev) => !prev);
    } else {
      setSortKey(key);
      setSortDesc(true);
    }
  };

  const handleSelectStatTab = (tab) => {
    setActiveStat(tab);
    setSortKey('z');
    setSortDesc(true);
  };

  const dropInfoText =
    'Ranks managers by the 9-cat Z-score differential (Net Z) between players they dropped (who were later picked up by another manager) and the replacement players they added in those moves (Dropped − Added). All 9 categories (volume-weighted FG%/FT%, 3PM, PTS, REB, AST, STL, BLK, −TO) are weighted equally. Higher positive Net Z (red) = unluckier drops. Click any manager row to inspect their individual player-by-player differentials.';

  const pickupInfoText = isVsPre
    ? 'Measures breakout/buy-low timing: compares each picked-up player’s per-game stats while on your roster against their pre-pickup per-game stats before you added them. Totals mode multiplies the per-game surge by games played on your roster (extra value generated above their pre-pickup pace). Higher positive +Z (green) = picked up right before a breakout.'
    : 'Ranks managers by the total 9-cat Z-score (Pickup Z) produced by all waiver/free-agent players they added while rostered by them. Includes both undrafted free-agent gems and players scooped from other managers’ drops. Higher positive Pickup Z (green) = best waiver pickups. Click any manager row to inspect every pickup.';

  const activeDataset = isPickups ? luckiest : unluckiest;

  if (!activeDataset || rawManagers.length === 0) {
    return (
      <EmptyCard className='zs-card'>
        No transaction history data has been synced yet. Run{' '}
        <code>scripts/sync_scores.py</code> to compute Fun Stats.
      </EmptyCard>
    );
  }

  return (
    <Stack>
      {/* Fun Stats Category Bar */}
      <StatPillBar>
        <StatPill
          type='button'
          $active={!isPickups}
          onClick={() => handleSelectStatTab('unluckiestDrops')}
        >
          Unluckiest Drops
        </StatPill>
        <StatPill
          type='button'
          $active={isPickups}
          onClick={() => handleSelectStatTab('luckiestPickups')}
        >
          Best Pickups
        </StatPill>
      </StatPillBar>

      {/* Controls & Header */}
      <HeaderPanel className='zs-panel'>
        <HeaderLeft>
          <TooltipHeader
            title={isPickups ? 'Best Pickups' : 'Unluckiest Drops'}
            info={isPickups ? pickupInfoText : dropInfoText}
            inline
          />
          <MetaBadge className='num'>
            {activeDataset.totalMoves}{' '}
            {isPickups ? 'waiver/FA pickups' : 'picked-up drops'}
            {activeDataset.asOfDate
              ? ` · thru ${fmtShortDate(activeDataset.asOfDate)}`
              : ''}
          </MetaBadge>
        </HeaderLeft>

        <Controls>
          {isPickups ? (
            <ModeSwitch role='group' aria-label='Raw stats or vs pre-pickup'>
              <ModeBtn
                type='button'
                $active={pickupBasis === 'raw'}
                onClick={() => setPickupBasis('raw')}
              >
                Raw Stats
              </ModeBtn>
              <ModeBtn
                type='button'
                $active={pickupBasis === 'vsPre'}
                onClick={() => setPickupBasis('vsPre')}
              >
                vs Pre-Pickup
              </ModeBtn>
            </ModeSwitch>
          ) : null}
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
            {isPickups
              ? isVsPre
                ? `Manager Rankings — Post-Pickup Surge vs. Pre-Pickup Pace (${
                    mode === 'totals' ? 'Extra Totals' : 'Per-Game Diff'
                  })`
                : `Manager Rankings — Waiver & Free Agent Production (${
                    mode === 'totals' ? 'Totals' : 'Per-Game Avg'
                  })`
              : `Manager Rankings — Dropped vs. Replacement Differential (${
                  mode === 'totals' ? 'Totals' : 'Per-Game Avg'
                })`}
          </span>
          <HintText>
            Click any manager to view individual{' '}
            {isPickups ? 'pickups' : 'drops'}
          </HintText>
        </div>
        <div className='zs-tbl-frame-inner'>
          <table className='zs-dt'>
            <thead>
              <tr>
                <th>#</th>
                <th className='l'>Manager</th>
                <th className='sortable' onClick={() => handleSort('count')}>
                  {isPickups ? 'Adds' : 'Drops'}
                  {sortKey === 'count' ? (sortDesc ? ' ▼' : ' ▲') : ''}
                </th>
                <th className='sortable' onClick={() => handleSort('gp')}>
                  GP{sortKey === 'gp' ? (sortDesc ? ' ▼' : ' ▲') : ''}
                </th>
                {activeCols.map((col) => (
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
                const rowBg = isSelected ? 'var(--dt-sel-bg)' : undefined;

                if (isPickups) {
                  const st = mgr[pickupField] || {};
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
                        {mgr.pickupsCount}
                      </td>
                      <td style={{ background: rowBg || NEUT_BG }}>
                        {st.gp ?? 0}
                      </td>
                      {PICKUP_STAT_COLS.map((col) => {
                        const v = st[col.key];
                        const [lo, hi] = managerRanges[col.key] || [0, 1];
                        const hasData = isVsPre
                          ? Boolean(mgr[pickupField])
                          : mgr.pickupsCount > 0;
                        const bg = !hasData
                          ? NEUT_BG
                          : getHSLColor(v, lo, hi, col.inverse);
                        const d =
                          mode === 'avg' && col.avgDigits != null
                            ? col.avgDigits
                            : col.digits;
                        const subDigits =
                          col.avgDigits != null ? col.avgDigits : col.digits;
                        return (
                          <td
                            key={col.key}
                            style={{
                              background: bg,
                              fontWeight: col.bold ? 700 : undefined,
                            }}
                          >
                            {isVsPre ? (
                              hasData ? (
                                <CellStack>
                                  <span>{fmtSigned(v, d, col.isPct)}</span>
                                  {mgr.postAvgRef && mgr.preAvgRef ? (
                                    <SubCompare className='num'>
                                      {fmtPlain(
                                        mgr.postAvgRef[col.key],
                                        subDigits,
                                        col.isPct
                                      )}{' '}
                                      vs{' '}
                                      {fmtPlain(
                                        mgr.preAvgRef[col.key],
                                        subDigits,
                                        col.isPct
                                      )}
                                    </SubCompare>
                                  ) : null}
                                </CellStack>
                              ) : (
                                '—'
                              )
                            ) : col.key === 'z' ? (
                              fmtSigned(v, d, false)
                            ) : (
                              fmtPlain(v, d, col.isPct)
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                }

                const diff = mgr[diffField] || {};
                const dropped = mgr[dropField] || {};
                const added = mgr[addField] || {};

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

      {/* Selected Manager's Drill-Down Table */}
      {selectedManager ? (
        <div className='zs-card'>
          <div className='zs-card-head'>
            <DetailHeadLeft>
              <span className='zs-card-title'>
                {selectedManager.fullTeamName} ({selectedManager.firstName}) —{' '}
                {isPickups
                  ? `Waiver & FA Pickups (${selectedManager.pickupsCount} adds)`
                  : `Player Drop Differentials (${selectedManager.dropsCount} moves)`}
              </span>
              <PeriodLegend>
                {isPickups
                  ? isVsPre
                    ? 'Compares each player’s per-game stats while on your roster vs. their season pace before you added them (subtext: After/G vs Before/G)'
                    : 'Stats calculated over each picked-up player’s ownership period (Add → Drop/Now)'
                  : 'Stats calculated over each manager’s ownership period (Pickup → Drop/Now)'}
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
              {isPickups
                ? `${selectedManager.firstName} has not made any waiver or free-agent pickups this season.`
                : `None of ${selectedManager.firstName}’s drops have been picked up by another manager this season.`}
            </EmptyNote>
          ) : isPickups ? (
            <div className='zs-tbl-frame-inner'>
              <table className='zs-dt'>
                <thead>
                  <tr>
                    <th className='l'>Picked Up Player</th>
                    <th className='l'>Source</th>
                    <th className='l'>Dropped For</th>
                    <th>GP</th>
                    {PICKUP_STAT_COLS.map((col) => (
                      <th key={col.key}>{col.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[...selectedManager.moves]
                    .sort((a, b) => {
                      const av = a[pickupField]?.z ?? -Infinity;
                      const bv = b[pickupField]?.z ?? -Infinity;
                      return bv - av;
                    })
                    .map((mv, i) => {
                      const st = mv[pickupField];
                      const hasPreData = !isVsPre || Boolean(st);
                      return (
                        <tr key={`${mv.addDate}-${mv.playerId}-${i}`}>
                          <td className='l'>
                            <MgrCell>
                              <MgrName>{mv.playerName}</MgrName>
                              <MgrSub className='num'>
                                Stats:{' '}
                                {fmtPeriod(
                                  mv.addDate,
                                  mv.addEndDate,
                                  mv.stillOwned,
                                  activeDataset.asOfDate
                                )}
                                {isVsPre
                                  ? ` · ${mv.preGp ?? 0} pre GP`
                                  : ''}
                              </MgrSub>
                            </MgrCell>
                          </td>
                          <td className='l'>
                            <MgrCell>
                              <MgrName>
                                {mv.scoopedFromTeamName
                                  ? `Scooped: ${mv.scoopedFromTeamName}`
                                  : 'Free Agent / Waivers'}
                              </MgrName>
                              <MgrSub className='num'>
                                {mv.scoopedFromTeamName
                                  ? `${mv.scoopedFromName} · dropped ${fmtShortDate(
                                      mv.scoopedDropDate
                                    )}`
                                  : 'Undrafted / unrostered'}
                              </MgrSub>
                            </MgrCell>
                          </td>
                          <td className='l'>
                            <MgrCell>
                              <MgrName>{mv.droppedForName || 'Open slot'}</MgrName>
                            </MgrCell>
                          </td>
                          <td style={{ background: NEUT_BG }}>
                            {mv.totals?.gp ?? 0}
                          </td>
                          {hasPreData ? (
                            PICKUP_STAT_COLS.map((col) => {
                              const v = st?.[col.key];
                              const [lo, hi] = moveRanges[col.key] || [0, 1];
                              const bg = getHSLColor(v, lo, hi, col.inverse);
                              const d =
                                mode === 'avg' && col.avgDigits != null
                                  ? col.avgDigits
                                  : col.digits;
                              const subDigits =
                                col.avgDigits != null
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
                                  {isVsPre ? (
                                    <CellStack>
                                      <span>{fmtSigned(v, d, col.isPct)}</span>
                                      {mv.avg && mv.preAvg ? (
                                        <SubCompare className='num'>
                                          {fmtPlain(
                                            mv.avg[col.key],
                                            subDigits,
                                            col.isPct
                                          )}{' '}
                                          vs{' '}
                                          {fmtPlain(
                                            mv.preAvg[col.key],
                                            subDigits,
                                            col.isPct
                                          )}
                                        </SubCompare>
                                      ) : null}
                                    </CellStack>
                                  ) : col.key === 'z' ? (
                                    fmtSigned(v, d, false)
                                  ) : (
                                    fmtPlain(v, d, col.isPct)
                                  )}
                                </td>
                              );
                            })
                          ) : (
                            <td
                              colSpan={PICKUP_STAT_COLS.length}
                              style={{
                                background: NEUT_BG,
                                color: '#64748b',
                                fontSize: '11px',
                              }}
                            >
                              {mv.preGp === 0
                                ? 'No games played before pickup'
                                : 'No games played after pickup'}
                            </td>
                          )}
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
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
                            const bg = getHSLColor(v, lo, hi, col.inverseDiff);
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

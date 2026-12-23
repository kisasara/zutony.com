import React, { useMemo, useState } from 'react';
import styled from 'styled-components';

import TooltipHeader from '../components/TooltipHeader';
import { getHSLColor, NEUT_BG } from '../utils/colorsUtil';

const BREAKOUT_COLS = [
  { key: 'fgPer', label: 'FG%', digits: 3, isPct: true, inverse: true },
  { key: 'ftPer', label: 'FT%', digits: 3, isPct: true, inverse: true },
  { key: 'threes', label: '3PM', digits: 0, avgDigits: 1, inverse: true },
  { key: 'rebs', label: 'REB', digits: 0, avgDigits: 1, inverse: true },
  { key: 'asts', label: 'AST', digits: 0, avgDigits: 1, inverse: true },
  { key: 'stls', label: 'STL', digits: 0, avgDigits: 1, inverse: true },
  { key: 'blks', label: 'BLK', digits: 0, avgDigits: 1, inverse: true },
  { key: 'tos', label: 'TO', digits: 0, avgDigits: 1, inverse: false },
  { key: 'pts', label: 'PTS', digits: 0, avgDigits: 1, inverse: true },
  { key: 'z', label: 'Breakout Z', digits: 1, avgDigits: 2, inverse: true, bold: true },
];

const ROS_COLS = [
  { key: 'fgPer', label: 'FG%', digits: 3, isPct: true, inverse: true },
  { key: 'ftPer', label: 'FT%', digits: 3, isPct: true, inverse: true },
  { key: 'threes', label: '3PM', digits: 0, avgDigits: 1, inverse: true },
  { key: 'rebs', label: 'REB', digits: 0, avgDigits: 1, inverse: true },
  { key: 'asts', label: 'AST', digits: 0, avgDigits: 1, inverse: true },
  { key: 'stls', label: 'STL', digits: 0, avgDigits: 1, inverse: true },
  { key: 'blks', label: 'BLK', digits: 0, avgDigits: 1, inverse: true },
  { key: 'tos', label: 'TO', digits: 0, avgDigits: 1, inverse: false },
  { key: 'pts', label: 'PTS', digits: 0, avgDigits: 1, inverse: true },
  { key: 'vorpZ', label: 'Value Lost', digits: 1, avgDigits: 2, inverse: true, bold: true },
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

function aggregateDropManagers(teams, moves, dropView, mode) {
  const byTeam = new Map();
  teams.forEach((t) => byTeam.set(t.teamId, []));
  moves.forEach((mv) => {
    if (!byTeam.has(mv.teamId)) byTeam.set(mv.teamId, []);
    byTeam.get(mv.teamId).push(mv);
  });

  const isBreakout = dropView === 'breakout';
  const primaryKey = isBreakout ? 'z' : 'vorpZ';

  return teams.map((t) => {
    const mMoves = byTeam.get(t.teamId) || [];
    let agg = {};
    let postRef = null;
    let preRef = null;

    if (isBreakout) {
      const valid = mMoves.filter((m) => m.breakoutTotals && m.breakoutAvg);
      const totalGp = valid.reduce((s, m) => s + (m.postTotals?.gp || 0), 0);
      if (totalGp > 0) {
        const sumKeys = ['threes', 'rebs', 'asts', 'stls', 'blks', 'tos', 'pts', 'z'];
        const totalsObj = { gp: totalGp };
        const avgObj = { gp: totalGp };
        sumKeys.forEach((k) => {
          const sumVal = valid.reduce((s, m) => s + (m.breakoutTotals[k] || 0), 0);
          totalsObj[k] = Number(sumVal.toFixed(k === 'z' ? 2 : 1));
          avgObj[k] = Number((sumVal / totalGp).toFixed(k === 'z' ? 2 : 1));
        });
        const fgDiff =
          valid.reduce((s, m) => s + (m.breakoutAvg.fgPer || 0) * (m.postTotals?.gp || 0), 0) /
          totalGp;
        const ftDiff =
          valid.reduce((s, m) => s + (m.breakoutAvg.ftPer || 0) * (m.postTotals?.gp || 0), 0) /
          totalGp;
        totalsObj.fgPer = Number(fgDiff.toFixed(4));
        totalsObj.ftPer = Number(ftDiff.toFixed(4));
        avgObj.fgPer = totalsObj.fgPer;
        avgObj.ftPer = totalsObj.ftPer;
        agg = mode === 'totals' ? totalsObj : avgObj;

        postRef = {};
        preRef = {};
        ['fgPer', 'ftPer', ...sumKeys].forEach((k) => {
          postRef[k] =
            valid.reduce((s, m) => s + (m.postAvg?.[k] || 0) * (m.postTotals?.gp || 0), 0) /
            totalGp;
          preRef[k] =
            valid.reduce((s, m) => s + (m.preAvg?.[k] || 0) * (m.postTotals?.gp || 0), 0) /
            totalGp;
        });
      } else {
        agg = { gp: 0 };
      }
    } else {
      const totalGp = mMoves.reduce((s, m) => s + (m.postTotals?.gp || 0), 0);
      if (totalGp > 0) {
        const fgMade = mMoves.reduce((s, m) => s + (m.postTotals?.fgMade || 0), 0);
        const fgAtt = mMoves.reduce((s, m) => s + (m.postTotals?.fgAtt || 0), 0);
        const ftMade = mMoves.reduce((s, m) => s + (m.postTotals?.ftMade || 0), 0);
        const ftAtt = mMoves.reduce((s, m) => s + (m.postTotals?.ftAtt || 0), 0);
        const sumKeys = ['threes', 'rebs', 'asts', 'stls', 'blks', 'tos', 'pts'];
        const totalsObj = {
          gp: totalGp,
          fgPer: fgAtt > 0 ? fgMade / fgAtt : 0,
          ftPer: ftAtt > 0 ? ftMade / ftAtt : 0,
          vorpZ: Number(
            mMoves.reduce((s, m) => s + (m.postTotals?.vorpZ || 0), 0).toFixed(1)
          ),
        };
        const avgObj = {
          gp: totalGp,
          fgPer: totalsObj.fgPer,
          ftPer: totalsObj.ftPer,
          vorpZ: Number(
            (
              mMoves.reduce(
                (s, m) => s + (m.postAvg?.vorpZ || 0) * (m.postTotals?.gp || 0),
                0
              ) / totalGp
            ).toFixed(2)
          ),
        };
        sumKeys.forEach((k) => {
          const sumVal = mMoves.reduce((s, m) => s + (m.postTotals?.[k] || 0), 0);
          totalsObj[k] = sumVal;
          avgObj[k] = Number((sumVal / totalGp).toFixed(1));
        });
        agg = mode === 'totals' ? totalsObj : avgObj;
      } else {
        agg = { gp: 0 };
      }
    }

    const sortedMoves = [...mMoves].sort((a, b) => {
      const av = isBreakout
        ? (mode === 'totals' ? a.breakoutTotals?.z : a.breakoutAvg?.z) ?? -Infinity
        : (mode === 'totals' ? a.postTotals?.vorpZ : a.postAvg?.vorpZ) ?? -Infinity;
      const bv = isBreakout
        ? (mode === 'totals' ? b.breakoutTotals?.z : b.breakoutAvg?.z) ?? -Infinity
        : (mode === 'totals' ? b.postTotals?.vorpZ : b.postAvg?.vorpZ) ?? -Infinity;
      return bv - av;
    });

    const worstMove = sortedMoves[0] || null;
    const worstVal = worstMove
      ? isBreakout
        ? mode === 'totals'
          ? worstMove.breakoutTotals?.z
          : worstMove.breakoutAvg?.z
        : mode === 'totals'
        ? worstMove.postTotals?.vorpZ
        : worstMove.postAvg?.vorpZ
      : null;

    return {
      teamId: t.teamId,
      fullTeamName: t.fullTeamName,
      firstName: t.firstName,
      dropsCount: mMoves.length,
      stats: agg,
      postRef,
      preRef,
      worstMove,
      worstVal,
      primaryVal: agg[primaryKey] ?? 0,
      moves: sortedMoves,
    };
  });
}

function FunStatsContainer({ data }) {
  const unluckiest = data?.funStats?.unluckiestDrops;
  const luckiest = data?.funStats?.luckiestPickups;

  const [activeStat, setActiveStat] = useState('unluckiestDrops'); // 'unluckiestDrops' | 'luckiestPickups'
  const [dropView, setDropView] = useState('breakout'); // 'breakout' | 'ros'
  const [realDropsOnly, setRealDropsOnly] = useState(true);
  const [pickupBasis, setPickupBasis] = useState('raw'); // 'raw' | 'vsPre'
  const [mode, setMode] = useState('totals'); // 'totals' | 'avg'
  const [sortKey, setSortKey] = useState('z');
  const [sortDesc, setSortDesc] = useState(true);
  const [selectedDropTeamId, setSelectedDropTeamId] = useState(null);
  const [selectedPickupTeamId, setSelectedPickupTeamId] = useState(
    () => luckiest?.managers?.[0]?.teamId ?? null
  );

  const isPickups = activeStat === 'luckiestPickups';
  const isBreakout = !isPickups && dropView === 'breakout';
  const isRos = !isPickups && dropView === 'ros';
  const isVsPre = isPickups && pickupBasis === 'vsPre';

  const activeCols = isPickups
    ? PICKUP_STAT_COLS
    : isBreakout
    ? BREAKOUT_COLS
    : ROS_COLS;

  // Filtered drop moves (Real Drops vs All Drops)
  const filteredDropMoves = useMemo(() => {
    const all = unluckiest?.moves || [];
    return realDropsOnly ? all.filter((m) => m.isRealDrop) : all;
  }, [unluckiest, realDropsOnly]);

  const dropManagers = useMemo(() => {
    const teams = unluckiest?.teams || data?.teams || [];
    return aggregateDropManagers(teams, filteredDropMoves, dropView, mode);
  }, [unluckiest, data, filteredDropMoves, dropView, mode]);

  const rawPickupManagers = useMemo(() => luckiest?.managers || [], [luckiest]);
  const pickupField = isVsPre
    ? mode === 'totals'
      ? 'vsPreTotals'
      : 'vsPreAvg'
    : mode === 'totals'
    ? 'totals'
    : 'avg';

  const rawManagers = isPickups ? rawPickupManagers : dropManagers;
  const selectedTeamId = isPickups ? selectedPickupTeamId : selectedDropTeamId;
  const setSelectedTeamId = isPickups
    ? setSelectedPickupTeamId
    : setSelectedDropTeamId;

  const effectiveSortKey = useMemo(() => {
    if (sortKey === 'count' || sortKey === 'gp') return sortKey;
    if (activeCols.some((c) => c.key === sortKey)) return sortKey;
    return isRos ? 'vorpZ' : 'z';
  }, [sortKey, activeCols, isRos]);

  const sortedManagers = useMemo(() => {
    const arr = [...rawManagers];
    arr.sort((a, b) => {
      let av = 0;
      let bv = 0;
      if (effectiveSortKey === 'count') {
        av = isPickups ? a.pickupsCount : a.dropsCount;
        bv = isPickups ? b.pickupsCount : b.dropsCount;
      } else if (isPickups) {
        av = a[pickupField]?.[effectiveSortKey] ?? -Infinity;
        bv = b[pickupField]?.[effectiveSortKey] ?? -Infinity;
      } else {
        av = a.stats?.[effectiveSortKey] ?? -Infinity;
        bv = b.stats?.[effectiveSortKey] ?? -Infinity;
      }
      return sortDesc ? bv - av : av - bv;
    });
    return arr;
  }, [rawManagers, effectiveSortKey, sortDesc, isPickups, pickupField]);

  const managerRanges = useMemo(() => {
    const map = {};
    activeCols.forEach((col) => {
      const vals = rawManagers
        .filter((m) => (isPickups ? m.pickupsCount : m.dropsCount) > 0)
        .map((m) =>
          isPickups
            ? m[pickupField]?.[col.key] ?? 0
            : m.stats?.[col.key] ?? 0
        );
      if (isBreakout || isVsPre) {
        const maxAbs = Math.max(...vals.map((v) => Math.abs(v)), 0.001);
        map[col.key] = [-maxAbs, maxAbs];
      } else {
        const lo = vals.length ? Math.min(...vals) : 0;
        const hi = vals.length ? Math.max(...vals) : 1;
        map[col.key] = lo === hi ? [lo - 1, hi + 1] : [lo, hi];
      }
    });
    return map;
  }, [rawManagers, activeCols, isPickups, pickupField, isBreakout, isVsPre]);

  const selectedManager = useMemo(() => {
    if (!selectedTeamId) return null;
    return rawManagers.find((m) => m.teamId === selectedTeamId) || null;
  }, [rawManagers, selectedTeamId]);

  const moveRanges = useMemo(() => {
    const map = {};
    const moves = selectedManager?.moves || [];
    activeCols.forEach((col) => {
      const vals = moves
        .map((mv) => {
          if (isPickups) return mv[pickupField]?.[col.key];
          if (isBreakout) {
            return (mode === 'totals' ? mv.breakoutTotals : mv.breakoutAvg)?.[col.key];
          }
          return (mode === 'totals' ? mv.postTotals : mv.postAvg)?.[col.key];
        })
        .filter((v) => v != null && !Number.isNaN(v));
      if (isBreakout || isVsPre) {
        const maxAbs = Math.max(...vals.map((v) => Math.abs(v)), 0.001);
        map[col.key] = [-maxAbs, maxAbs];
      } else {
        const lo = vals.length ? Math.min(...vals) : 0;
        const hi = vals.length ? Math.max(...vals) : 1;
        map[col.key] = lo === hi ? [lo - 1, hi + 1] : [lo, hi];
      }
    });
    return map;
  }, [selectedManager, activeCols, isPickups, pickupField, isBreakout, isVsPre, mode]);

  // Hall of Shame: Top 15 single worst drops across the whole league
  const hallOfShame = useMemo(() => {
    if (isPickups) return [];
    const list = filteredDropMoves
      .filter((mv) =>
        isBreakout ? Boolean(mv.breakoutTotals && mv.breakoutAvg) : (mv.postTotals?.gp || 0) > 0
      )
      .sort((a, b) => {
        const av = isBreakout
          ? (mode === 'totals' ? a.breakoutTotals?.z : a.breakoutAvg?.z) ?? -Infinity
          : (mode === 'totals' ? a.postTotals?.vorpZ : a.postAvg?.vorpZ) ?? -Infinity;
        const bv = isBreakout
          ? (mode === 'totals' ? b.breakoutTotals?.z : b.breakoutAvg?.z) ?? -Infinity
          : (mode === 'totals' ? b.postTotals?.vorpZ : b.postAvg?.vorpZ) ?? -Infinity;
        return bv - av;
      });
    return list.slice(0, 15);
  }, [filteredDropMoves, isPickups, isBreakout, mode]);

  const hallRanges = useMemo(() => {
    const map = {};
    activeCols.forEach((col) => {
      const vals = hallOfShame
        .map((mv) =>
          isBreakout
            ? (mode === 'totals' ? mv.breakoutTotals : mv.breakoutAvg)?.[col.key]
            : (mode === 'totals' ? mv.postTotals : mv.postAvg)?.[col.key]
        )
        .filter((v) => v != null && !Number.isNaN(v));
      if (isBreakout) {
        const maxAbs = Math.max(...vals.map((v) => Math.abs(v)), 0.001);
        map[col.key] = [-maxAbs, maxAbs];
      } else {
        const lo = vals.length ? Math.min(...vals) : 0;
        const hi = vals.length ? Math.max(...vals) : 1;
        map[col.key] = lo === hi ? [lo - 1, hi + 1] : [lo, hi];
      }
    });
    return map;
  }, [hallOfShame, activeCols, isBreakout, mode]);

  // Hall of Fame: Top 15 single best pickups across the whole league
  const hallOfFame = useMemo(() => {
    if (!isPickups) return [];
    const all = [];
    rawPickupManagers.forEach((mgr) => {
      (mgr.moves || []).forEach((mv) => {
        const st = mv[pickupField];
        if (isVsPre && !st) return;
        if (!isVsPre && (mv.totals?.gp || 0) <= 0) return;
        all.push({
          ...mv,
          teamId: mgr.teamId,
          teamName: mgr.fullTeamName,
          managerName: mgr.firstName,
        });
      });
    });
    all.sort((a, b) => (b[pickupField]?.z ?? -Infinity) - (a[pickupField]?.z ?? -Infinity));
    return all.slice(0, 15);
  }, [rawPickupManagers, isPickups, pickupField, isVsPre]);

  const hallOfFameRanges = useMemo(() => {
    const map = {};
    PICKUP_STAT_COLS.forEach((col) => {
      const vals = hallOfFame
        .map((mv) => mv[pickupField]?.[col.key])
        .filter((v) => v != null && !Number.isNaN(v));
      if (isVsPre) {
        const maxAbs = Math.max(...vals.map((v) => Math.abs(v)), 0.001);
        map[col.key] = [-maxAbs, maxAbs];
      } else {
        const lo = vals.length ? Math.min(...vals) : 0;
        const hi = vals.length ? Math.max(...vals) : 1;
        map[col.key] = lo === hi ? [lo - 1, hi + 1] : [lo, hi];
      }
    });
    return map;
  }, [hallOfFame, pickupField, isVsPre]);

  const handleSort = (key) => {
    if (effectiveSortKey === key) {
      setSortDesc((prev) => !prev);
    } else {
      setSortKey(key);
      setSortDesc(true);
    }
  };

  const handleSelectStatTab = (tab) => {
    setActiveStat(tab);
    setSortKey(tab === 'unluckiestDrops' && dropView === 'ros' ? 'vorpZ' : 'z');
    setSortDesc(true);
  };

  const handleDropViewChange = (nextView) => {
    setDropView(nextView);
    setSortKey(nextView === 'ros' ? 'vorpZ' : 'z');
    setSortDesc(true);
  };

  const dropInfoText = isBreakout
    ? 'Measures true breakout unluckiness: compares each dropped player’s overall rest-of-season per-game stats (Drop → Now) against their pre-drop pace. Completely immune to IL activations and streaming replacement mismatches. Higher positive Breakout Z (red) = exploded right after you dropped them.'
    : `Measures overall rest-of-season performance (Drop → Now) of players you dropped, scored by 9-cat Value Lost above a 12-team waiver-wire baseline (Z ≈ ${
        unluckiest?.waiverZ ?? -1.5
      }). Below-waiver drops count as 0.0 value lost instead of artificially looking "lucky".`;

  const pickupInfoText = isVsPre
    ? 'Measures breakout/buy-low timing: compares each picked-up player’s per-game stats while on your roster against their pre-pickup per-game stats before you added them. Totals mode multiplies the per-game surge by games played on your roster (extra value generated above their pre-pickup pace). Higher positive +Z (green) = picked up right before a breakout.'
    : 'Ranks managers by the total 9-cat Z-score (Pickup Z) produced by all waiver/free-agent players they added while rostered by them. Includes both undrafted free-agent gems and players scooped from other managers’ drops. Higher positive Pickup Z (green) = best waiver pickups. Click any manager row to inspect every pickup.';

  const activeDataset = isPickups ? luckiest : unluckiest;

  if (!activeDataset) {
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
            {isPickups
              ? `${activeDataset.totalMoves} waiver/FA pickups`
              : `${filteredDropMoves.length} ${
                  realDropsOnly ? 'real drops' : 'total drops'
                }`}
            {activeDataset.asOfDate
              ? ` · thru ${fmtShortDate(activeDataset.asOfDate)}`
              : ''}
          </MetaBadge>
        </HeaderLeft>

        <Controls>
          {!isPickups ? (
            <>
              <ModeSwitch role='group' aria-label='Drop comparison view'>
                <ModeBtn
                  type='button'
                  $active={isBreakout}
                  onClick={() => handleDropViewChange('breakout')}
                >
                  After vs. Before
                </ModeBtn>
                <ModeBtn
                  type='button'
                  $active={isRos}
                  onClick={() => handleDropViewChange('ros')}
                >
                  Post-Drop ROS
                </ModeBtn>
              </ModeSwitch>
              <ToggleLabel title='Excludes 1–6 day streamers and players with fewer than 5 post-drop games'>
                <input
                  type='checkbox'
                  checked={realDropsOnly}
                  onChange={(e) => setRealDropsOnly(e.target.checked)}
                />
                Real Drops Only (7d+ / 5+ GP)
              </ToggleLabel>
            </>
          ) : (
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
          )}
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
              : isBreakout
              ? `Manager Rankings — Post-Drop Breakout Jump (${
                  mode === 'totals' ? 'Extra Totals' : 'Per-Game Diff'
                })`
              : `Manager Rankings — Overall Post-Drop ROS Production (${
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
                  {effectiveSortKey === 'count' ? (sortDesc ? ' ▼' : ' ▲') : ''}
                </th>
                {!isPickups ? <th className='l'>Worst Drop</th> : null}
                <th className='sortable' onClick={() => handleSort('gp')}>
                  GP{effectiveSortKey === 'gp' ? (sortDesc ? ' ▼' : ' ▲') : ''}
                </th>
                {activeCols.map((col) => (
                  <th
                    key={col.key}
                    className='sortable'
                    onClick={() => handleSort(col.key)}
                  >
                    {col.label}
                    {effectiveSortKey === col.key ? (sortDesc ? ' ▼' : ' ▲') : ''}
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

                const st = mgr.stats || {};
                const hasDropData = (st.gp || 0) > 0;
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
                    <td className='l' style={{ background: rowBg }}>
                      {mgr.worstMove ? (
                        <MgrCell>
                          <MgrName>{mgr.worstMove.droppedPlayerName}</MgrName>
                          <MgrSub className='num'>
                            {mgr.worstVal != null
                              ? `${fmtSigned(mgr.worstVal, mode === 'avg' ? 2 : 1)} Z`
                              : ''}
                          </MgrSub>
                        </MgrCell>
                      ) : (
                        <MgrSub>—</MgrSub>
                      )}
                    </td>
                    <td style={{ background: rowBg || NEUT_BG }}>
                      {st.gp ?? 0}
                    </td>
                    {activeCols.map((col) => {
                      const v = st[col.key];
                      const [lo, hi] = managerRanges[col.key] || [-1, 1];
                      const bg = !hasDropData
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
                          {!hasDropData ? (
                            '—'
                          ) : isBreakout ? (
                            <CellStack>
                              <span>{fmtSigned(v, d, col.isPct)}</span>
                              {mgr.postRef && mgr.preRef ? (
                                <SubCompare className='num'>
                                  {fmtPlain(mgr.postRef[col.key], subDigits, col.isPct)}{' '}
                                  vs{' '}
                                  {fmtPlain(mgr.preRef[col.key], subDigits, col.isPct)}
                                </SubCompare>
                              ) : null}
                            </CellStack>
                          ) : col.key === 'vorpZ' ? (
                            fmtSigned(v, d, false)
                          ) : (
                            fmtPlain(v, d, col.isPct)
                          )}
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
                  : `Dropped Players (${selectedManager.dropsCount} ${
                      realDropsOnly ? 'real drops' : 'drops'
                    })`}
              </span>
              <PeriodLegend>
                {isPickups
                  ? isVsPre
                    ? 'Compares each player’s per-game stats while on your roster vs. their season pace before you added them (subtext: After/G vs Before/G)'
                    : 'Stats calculated over each picked-up player’s ownership period (Add → Drop/Now)'
                  : isBreakout
                  ? 'Compares each dropped player’s overall rest-of-season pace (Drop → Now) vs. their pre-drop pace (subtext: After/G vs Before/G)'
                  : 'Overall rest-of-season stats (Drop → Now) with Value Lost scored above 12-team waiver replacement'}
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
                : `No matching ${
                    realDropsOnly ? 'real drops (7d+ / 5+ GP)' : 'drops'
                  } for ${selectedManager.firstName}.`}
            </EmptyNote>
          ) : isPickups ? (
            <div className='zs-tbl-frame-inner'>
              <table className='zs-dt'>
                <thead>
                  <tr>
                    <th className='l'>Picked Up Player</th>
                    <th className='l'>Source</th>
                    <th className='l'>Dropped</th>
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
                                {isVsPre ? ` · ${mv.preGp ?? 0} pre GP` : ''}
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
                    <th className='l'>Next Owner</th>
                    <th>GP</th>
                    {activeCols.map((col) => (
                      <th key={col.key}>{col.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {selectedManager.moves.map((mv, i) => {
                    const st = isBreakout
                      ? mode === 'totals'
                        ? mv.breakoutTotals
                        : mv.breakoutAvg
                      : mode === 'totals'
                      ? mv.postTotals
                      : mv.postAvg;
                    const hasRowData = isBreakout
                      ? Boolean(st)
                      : (mv.postTotals?.gp || 0) > 0;
                    return (
                      <tr key={`${mv.dropDate}-${mv.droppedPlayerId}-${i}`}>
                        <td className='l'>
                          <MgrCell>
                            <MgrName>{mv.droppedPlayerName}</MgrName>
                            <MgrSub className='num'>
                              Owned:{' '}
                              {mv.ownedStartDate === 'Draft'
                                ? 'Draft'
                                : fmtShortDate(mv.ownedStartDate)}{' '}
                              – {fmtShortDate(mv.dropDate)} · ROS:{' '}
                              {fmtShortDate(mv.dropDate)} – Now (
                              {fmtShortDate(unluckiest.asOfDate)})
                            </MgrSub>
                          </MgrCell>
                        </td>
                        <td className='l'>
                          <MgrCell>
                            <MgrName>
                              {mv.pickedUpByTeamName || 'Waivers / Unclaimed'}
                            </MgrName>
                            <MgrSub className='num'>
                              {mv.pickedUpByTeamName
                                ? `${mv.pickedUpByName} · added ${fmtShortDate(
                                    mv.pickedUpDate
                                  )}`
                                : 'Not picked up yet'}
                            </MgrSub>
                          </MgrCell>
                        </td>
                        <td style={{ background: NEUT_BG }}>
                          <CellStack>
                            <span>{mv.postTotals?.gp ?? 0}</span>
                            {isBreakout ? (
                              <SubCompare className='num'>
                                {mv.preGp ?? 0} pre
                              </SubCompare>
                            ) : null}
                          </CellStack>
                        </td>
                        {hasRowData ? (
                          activeCols.map((col) => {
                            const v = st?.[col.key];
                            const [lo, hi] = moveRanges[col.key] || [-1, 1];
                            const bg = getHSLColor(v, lo, hi, col.inverse);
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
                                {isBreakout ? (
                                  <CellStack>
                                    <span>{fmtSigned(v, d, col.isPct)}</span>
                                    {mv.postAvg && mv.preAvg ? (
                                      <SubCompare className='num'>
                                        {fmtPlain(
                                          mv.postAvg[col.key],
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
                                ) : col.key === 'vorpZ' ? (
                                  fmtSigned(v, d, false)
                                ) : (
                                  fmtPlain(v, d, col.isPct)
                                )}
                              </td>
                            );
                          })
                        ) : (
                          <td
                            colSpan={activeCols.length}
                            style={{
                              background: NEUT_BG,
                              color: '#64748b',
                              fontSize: '11px',
                            }}
                          >
                            {mv.preGp === 0
                              ? 'No games played before drop'
                              : 'No games played after drop'}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}

      {/* Hall of Fame: Top 15 Single Best Pickups of the Season */}
      {isPickups && hallOfFame.length > 0 ? (
        <div className='zs-card'>
          <div className='zs-card-head'>
            <DetailHeadLeft>
              <span className='zs-card-title'>
                Hall of Fame — Top {hallOfFame.length} Best Individual Pickups (
                {isVsPre ? 'Biggest Post-Pickup Surges' : 'Highest Pickup Value'})
              </span>
              <PeriodLegend>
                League-wide best single waiver &amp; free-agent pickups over each
                manager’s ownership period
              </PeriodLegend>
            </DetailHeadLeft>
          </div>
          <div className='zs-tbl-frame-inner'>
            <table className='zs-dt'>
              <thead>
                <tr>
                  <th>#</th>
                  <th className='l'>Picked Up Player</th>
                  <th className='l'>Picked Up By</th>
                  <th className='l'>Source</th>
                  <th>GP</th>
                  {PICKUP_STAT_COLS.map((col) => (
                    <th key={col.key}>{col.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {hallOfFame.map((mv, idx) => {
                  const st = mv[pickupField] || {};
                  return (
                    <tr key={`hof-${mv.teamId}-${mv.playerId}-${mv.addDate}-${idx}`}>
                      <td style={{ background: NEUT_BG, fontWeight: 600 }}>
                        {idx + 1}
                      </td>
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
                            {isVsPre ? ` · ${mv.preGp ?? 0} pre GP` : ''}
                          </MgrSub>
                        </MgrCell>
                      </td>
                      <td className='l'>
                        <MgrCell>
                          <MgrName>{mv.teamName}</MgrName>
                          <MgrSub>{mv.managerName}</MgrSub>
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
                      <td style={{ background: NEUT_BG }}>
                        {mv.totals?.gp ?? 0}
                      </td>
                      {PICKUP_STAT_COLS.map((col) => {
                        const v = st[col.key];
                        const [lo, hi] = hallOfFameRanges[col.key] || [0, 1];
                        const bg = getHSLColor(v, lo, hi, col.inverse);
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
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {/* Hall of Shame: Top 15 Single Worst Drops of the Season */}
      {!isPickups && hallOfShame.length > 0 ? (
        <div className='zs-card'>
          <div className='zs-card-head'>
            <DetailHeadLeft>
              <span className='zs-card-title'>
                Hall of Shame — Top {hallOfShame.length} Worst Individual Drops (
                {isBreakout ? 'Biggest Breakouts' : 'Most ROS Value Lost'})
              </span>
              <PeriodLegend>
                League-wide worst single drops ({realDropsOnly ? '7d+ owned / Drafted & 5+ post-drop GP' : 'all drops'})
              </PeriodLegend>
            </DetailHeadLeft>
          </div>
          <div className='zs-tbl-frame-inner'>
            <table className='zs-dt'>
              <thead>
                <tr>
                  <th>#</th>
                  <th className='l'>Dropped Player</th>
                  <th className='l'>Dropped By</th>
                  <th className='l'>Next Owner</th>
                  <th>GP</th>
                  {activeCols.map((col) => (
                    <th key={col.key}>{col.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {hallOfShame.map((mv, idx) => {
                  const st = isBreakout
                    ? mode === 'totals'
                      ? mv.breakoutTotals
                      : mv.breakoutAvg
                    : mode === 'totals'
                    ? mv.postTotals
                    : mv.postAvg;
                  return (
                    <tr key={`hos-${mv.teamId}-${mv.droppedPlayerId}-${idx}`}>
                      <td style={{ background: NEUT_BG, fontWeight: 600 }}>
                        {idx + 1}
                      </td>
                      <td className='l'>
                        <MgrCell>
                          <MgrName>{mv.droppedPlayerName}</MgrName>
                          <MgrSub className='num'>
                            Owned:{' '}
                            {mv.ownedStartDate === 'Draft'
                              ? 'Draft'
                              : fmtShortDate(mv.ownedStartDate)}{' '}
                            – {fmtShortDate(mv.dropDate)}
                          </MgrSub>
                        </MgrCell>
                      </td>
                      <td className='l'>
                        <MgrCell>
                          <MgrName>{mv.teamName}</MgrName>
                          <MgrSub>{mv.managerName}</MgrSub>
                        </MgrCell>
                      </td>
                      <td className='l'>
                        <MgrCell>
                          <MgrName>
                            {mv.pickedUpByTeamName || 'Waivers / Unclaimed'}
                          </MgrName>
                          <MgrSub className='num'>
                            {mv.pickedUpByTeamName
                              ? `${mv.pickedUpByName} · ${fmtShortDate(
                                  mv.pickedUpDate
                                )}`
                              : '—'}
                          </MgrSub>
                        </MgrCell>
                      </td>
                      <td style={{ background: NEUT_BG }}>
                        {mv.postTotals?.gp ?? 0}
                      </td>
                      {activeCols.map((col) => {
                        const v = st?.[col.key];
                        const [lo, hi] = hallRanges[col.key] || [-1, 1];
                        const bg = getHSLColor(v, lo, hi, col.inverse);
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
                            {isBreakout ? (
                              <CellStack>
                                <span>{fmtSigned(v, d, col.isPct)}</span>
                                {mv.postAvg && mv.preAvg ? (
                                  <SubCompare className='num'>
                                    {fmtPlain(
                                      mv.postAvg[col.key],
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
                            ) : col.key === 'vorpZ' ? (
                              fmtSigned(v, d, false)
                            ) : (
                              fmtPlain(v, d, col.isPct)
                            )}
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
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
`;

const ToggleLabel = styled.label`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  font-weight: 500;
  color: var(--text-2);
  cursor: pointer;
  user-select: none;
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

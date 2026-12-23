import React, { useMemo, useState } from 'react';
import styled from 'styled-components';

import TooltipHeader from '../components/TooltipHeader';
import { getHSLColor, NEUT_BG } from '../utils/colorsUtil';

const BREAKOUT_COLS = [
  { key: 'fgPer', label: 'FG%', digits: 3, isPct: true, inverse: false },
  { key: 'ftPer', label: 'FT%', digits: 3, isPct: true, inverse: false },
  { key: 'threes', label: '3PM', digits: 0, avgDigits: 1, inverse: false },
  { key: 'rebs', label: 'REB', digits: 0, avgDigits: 1, inverse: false },
  { key: 'asts', label: 'AST', digits: 0, avgDigits: 1, inverse: false },
  { key: 'stls', label: 'STL', digits: 0, avgDigits: 1, inverse: false },
  { key: 'blks', label: 'BLK', digits: 0, avgDigits: 1, inverse: false },
  { key: 'tos', label: 'TO', digits: 0, avgDigits: 1, inverse: true },
  { key: 'pts', label: 'PTS', digits: 0, avgDigits: 1, inverse: false },
  { key: 'z', label: 'Breakout Z', digits: 1, avgDigits: 2, inverse: false, bold: true },
];

const ROS_COLS = [
  { key: 'fgPer', label: 'FG%', digits: 3, isPct: true, inverse: false },
  { key: 'ftPer', label: 'FT%', digits: 3, isPct: true, inverse: false },
  { key: 'threes', label: '3PM', digits: 0, avgDigits: 1, inverse: false },
  { key: 'rebs', label: 'REB', digits: 0, avgDigits: 1, inverse: false },
  { key: 'asts', label: 'AST', digits: 0, avgDigits: 1, inverse: false },
  { key: 'stls', label: 'STL', digits: 0, avgDigits: 1, inverse: false },
  { key: 'blks', label: 'BLK', digits: 0, avgDigits: 1, inverse: false },
  { key: 'tos', label: 'TO', digits: 0, avgDigits: 1, inverse: true },
  { key: 'pts', label: 'PTS', digits: 0, avgDigits: 1, inverse: false },
  { key: 'vorpZ', label: 'Value Lost', digits: 1, avgDigits: 2, inverse: false, bold: true },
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

function aggregateDropManagers(teams, moves, dropBasis, mode) {
  const byTeam = new Map();
  teams.forEach((t) => byTeam.set(t.teamId, []));
  moves.forEach((mv) => {
    if (!byTeam.has(mv.teamId)) byTeam.set(mv.teamId, []);
    byTeam.get(mv.teamId).push(mv);
  });

  const isVsPre = dropBasis === 'vsPre';
  const primaryKey = isVsPre ? 'z' : 'vorpZ';

  return teams.map((t) => {
    const mMoves = byTeam.get(t.teamId) || [];
    let agg = {};
    let postRef = null;
    let preRef = null;
    let totalPreGp = 0;

    if (isVsPre) {
      const valid = mMoves.filter((m) => m.breakoutTotals && m.breakoutAvg);
      const totalGp = valid.reduce((s, m) => s + (m.postTotals?.gp || 0), 0);
      totalPreGp = valid.reduce((s, m) => s + (m.preGp || 0), 0);
      if (totalGp > 0) {
        const sumKeys = ['threes', 'rebs', 'asts', 'stls', 'blks', 'tos', 'pts', 'z'];
        const totalsObj = { gp: totalGp, preGp: totalPreGp };
        const avgObj = { gp: totalGp, preGp: totalPreGp };
        sumKeys.forEach((k) => {
          const sumVal = valid.reduce((s, m) => s + (m.breakoutTotals[k] || 0), 0);
          totalsObj[k] = Number(sumVal.toFixed(k === 'z' ? 2 : 1));
          avgObj[k] = Number((sumVal / totalGp).toFixed(k === 'z' ? 2 : 1));
        });
        const fgValid = valid.filter((m) => m.breakoutAvg.fgPer != null);
        const fgGp = fgValid.reduce((s, m) => s + (m.postTotals?.gp || 0), 0);
        const ftValid = valid.filter((m) => m.breakoutAvg.ftPer != null);
        const ftGp = ftValid.reduce((s, m) => s + (m.postTotals?.gp || 0), 0);
        totalsObj.fgPer =
          fgGp > 0
            ? Number(
                (
                  fgValid.reduce(
                    (s, m) => s + m.breakoutAvg.fgPer * (m.postTotals?.gp || 0),
                    0
                  ) / fgGp
                ).toFixed(4)
              )
            : null;
        totalsObj.ftPer =
          ftGp > 0
            ? Number(
                (
                  ftValid.reduce(
                    (s, m) => s + m.breakoutAvg.ftPer * (m.postTotals?.gp || 0),
                    0
                  ) / ftGp
                ).toFixed(4)
              )
            : null;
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
        agg = { gp: 0, preGp: 0 };
      }
    } else {
      const totalGp = mMoves.reduce((s, m) => s + (m.postTotals?.gp || 0), 0);
      totalPreGp = mMoves.reduce((s, m) => s + (m.preGp || 0), 0);
      if (totalGp > 0) {
        const fgMade = mMoves.reduce((s, m) => s + (m.postTotals?.fgMade || 0), 0);
        const fgAtt = mMoves.reduce((s, m) => s + (m.postTotals?.fgAtt || 0), 0);
        const ftMade = mMoves.reduce((s, m) => s + (m.postTotals?.ftMade || 0), 0);
        const ftAtt = mMoves.reduce((s, m) => s + (m.postTotals?.ftAtt || 0), 0);
        const sumKeys = ['threes', 'rebs', 'asts', 'stls', 'blks', 'tos', 'pts'];
        const totalsObj = {
          gp: totalGp,
          preGp: totalPreGp,
          fgPer: fgAtt > 0 ? fgMade / fgAtt : 0,
          ftPer: ftAtt > 0 ? ftMade / ftAtt : 0,
          vorpZ: Number(
            mMoves.reduce((s, m) => s + (m.postTotals?.vorpZ || 0), 0).toFixed(1)
          ),
        };
        const avgObj = {
          gp: totalGp,
          preGp: totalPreGp,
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
        agg = { gp: 0, preGp: 0 };
      }
    }

    const sortedMoves = [...mMoves].sort((a, b) => {
      const av = isVsPre
        ? (mode === 'totals' ? a.breakoutTotals?.z : a.breakoutAvg?.z) ?? -Infinity
        : (mode === 'totals' ? a.postTotals?.vorpZ : a.postAvg?.vorpZ) ?? -Infinity;
      const bv = isVsPre
        ? (mode === 'totals' ? b.breakoutTotals?.z : b.breakoutAvg?.z) ?? -Infinity
        : (mode === 'totals' ? b.postTotals?.vorpZ : b.postAvg?.vorpZ) ?? -Infinity;
      return bv - av;
    });

    const worstMove = sortedMoves[0] || null;
    const worstVal = worstMove
      ? isVsPre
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
      count: mMoves.length,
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

function aggregatePickupManagers(rawPickupManagers, realPickupsOnly, pickupBasis, mode) {
  const isVsPre = pickupBasis === 'vsPre';
  const pickupField = isVsPre
    ? mode === 'totals'
      ? 'vsPreTotals'
      : 'vsPreAvg'
    : mode === 'totals'
    ? 'totals'
    : 'avg';

  return rawPickupManagers.map((mgr) => {
    const mMoves = realPickupsOnly
      ? (mgr.moves || []).filter((m) => m.isRealPickup)
      : mgr.moves || [];

    let agg = {};
    let postRef = null;
    let preRef = null;

    if (isVsPre) {
      const valid = mMoves.filter((m) => m.vsPreTotals && m.vsPreAvg);
      const totalGp = valid.reduce((s, m) => s + (m.totals?.gp || 0), 0);
      const totalPreGp = valid.reduce((s, m) => s + (m.preGp || 0), 0);
      if (totalGp > 0) {
        const sumKeys = ['threes', 'rebs', 'asts', 'stls', 'blks', 'tos', 'pts', 'z'];
        const totalsObj = { gp: totalGp, preGp: totalPreGp };
        const avgObj = { gp: totalGp, preGp: totalPreGp };
        sumKeys.forEach((k) => {
          const sumVal = valid.reduce((s, m) => s + (m.vsPreTotals[k] || 0), 0);
          totalsObj[k] = Number(sumVal.toFixed(k === 'z' ? 2 : 1));
          avgObj[k] = Number((sumVal / totalGp).toFixed(k === 'z' ? 2 : 1));
        });
        const fgValid = valid.filter((m) => m.vsPreAvg.fgPer != null);
        const fgGp = fgValid.reduce((s, m) => s + (m.totals?.gp || 0), 0);
        const ftValid = valid.filter((m) => m.vsPreAvg.ftPer != null);
        const ftGp = ftValid.reduce((s, m) => s + (m.totals?.gp || 0), 0);
        totalsObj.fgPer =
          fgGp > 0
            ? Number(
                (
                  fgValid.reduce(
                    (s, m) => s + m.vsPreAvg.fgPer * (m.totals?.gp || 0),
                    0
                  ) / fgGp
                ).toFixed(4)
              )
            : null;
        totalsObj.ftPer =
          ftGp > 0
            ? Number(
                (
                  ftValid.reduce(
                    (s, m) => s + m.vsPreAvg.ftPer * (m.totals?.gp || 0),
                    0
                  ) / ftGp
                ).toFixed(4)
              )
            : null;
        avgObj.fgPer = totalsObj.fgPer;
        avgObj.ftPer = totalsObj.ftPer;
        agg = mode === 'totals' ? totalsObj : avgObj;

        postRef = {};
        preRef = {};
        ['fgPer', 'ftPer', ...sumKeys].forEach((k) => {
          postRef[k] =
            valid.reduce((s, m) => s + (m.avg?.[k] || 0) * (m.totals?.gp || 0), 0) /
            totalGp;
          preRef[k] =
            valid.reduce((s, m) => s + (m.preAvg?.[k] || 0) * (m.totals?.gp || 0), 0) /
            totalGp;
        });
      } else {
        agg = { gp: 0, preGp: 0 };
      }
    } else {
      const totalGp = mMoves.reduce((s, m) => s + (m.totals?.gp || 0), 0);
      const totalPreGp = mMoves.reduce((s, m) => s + (m.preGp || 0), 0);
      if (totalGp > 0) {
        const fgMade = mMoves.reduce((s, m) => s + (m.totals?.fgMade || 0), 0);
        const fgAtt = mMoves.reduce((s, m) => s + (m.totals?.fgAtt || 0), 0);
        const ftMade = mMoves.reduce((s, m) => s + (m.totals?.ftMade || 0), 0);
        const ftAtt = mMoves.reduce((s, m) => s + (m.totals?.ftAtt || 0), 0);
        const sumKeys = ['threes', 'rebs', 'asts', 'stls', 'blks', 'tos', 'pts', 'z'];
        const totalsObj = {
          gp: totalGp,
          preGp: totalPreGp,
          fgPer: fgAtt > 0 ? fgMade / fgAtt : 0,
          ftPer: ftAtt > 0 ? ftMade / ftAtt : 0,
        };
        const avgObj = {
          gp: totalGp,
          preGp: totalPreGp,
          fgPer: totalsObj.fgPer,
          ftPer: totalsObj.ftPer,
        };
        sumKeys.forEach((k) => {
          const sumVal = mMoves.reduce((s, m) => s + (m.totals?.[k] || 0), 0);
          totalsObj[k] = Number(sumVal.toFixed(k === 'z' ? 2 : 0));
          avgObj[k] = Number((sumVal / totalGp).toFixed(k === 'z' ? 2 : 1));
        });
        agg = mode === 'totals' ? totalsObj : avgObj;
      } else {
        agg = { gp: 0, preGp: 0 };
      }
    }

    const sortedMoves = [...mMoves].sort(
      (a, b) => (b[pickupField]?.z ?? -Infinity) - (a[pickupField]?.z ?? -Infinity)
    );
    const bestMove = sortedMoves[0] || null;
    const bestVal = bestMove ? bestMove[pickupField]?.z ?? null : null;

    return {
      teamId: mgr.teamId,
      fullTeamName: mgr.fullTeamName,
      firstName: mgr.firstName,
      count: mMoves.length,
      stats: agg,
      postRef,
      preRef,
      bestMove,
      bestVal,
      moves: sortedMoves,
    };
  });
}

function FunStatsContainer({ data }) {
  const unluckiest = data?.funStats?.unluckiestDrops;
  const luckiest = data?.funStats?.luckiestPickups;

  const [activeStat, setActiveStat] = useState('unluckiestDrops'); // 'unluckiestDrops' | 'luckiestPickups'
  const [dropBasis, setDropBasis] = useState('vsPre'); // 'vsPre' | 'raw'
  const [pickupBasis, setPickupBasis] = useState('vsPre'); // 'vsPre' | 'raw'
  const [realDropsOnly, setRealDropsOnly] = useState(true);
  const [realPickupsOnly, setRealPickupsOnly] = useState(true);
  const [mode, setMode] = useState('avg'); // default Per-Game Avg
  const [sortKey, setSortKey] = useState('z');
  const [sortDesc, setSortDesc] = useState(true);
  const [selectedDropTeamId, setSelectedDropTeamId] = useState(null);
  const [selectedPickupTeamId, setSelectedPickupTeamId] = useState(null);

  const isPickups = activeStat === 'luckiestPickups';
  const isDropVsPre = !isPickups && dropBasis === 'vsPre';
  const isDropRaw = !isPickups && dropBasis === 'raw';
  const isPickupVsPre = isPickups && pickupBasis === 'vsPre';
  const isVsPreMode = isPickups ? isPickupVsPre : isDropVsPre;

  const activeCols = isPickups
    ? PICKUP_STAT_COLS
    : isDropVsPre
    ? BREAKOUT_COLS
    : ROS_COLS;

  const filteredDropMoves = useMemo(() => {
    const all = unluckiest?.moves || [];
    return realDropsOnly ? all.filter((m) => m.isRealDrop) : all;
  }, [unluckiest, realDropsOnly]);

  const dropManagers = useMemo(() => {
    const teams = unluckiest?.teams || data?.teams || [];
    return aggregateDropManagers(teams, filteredDropMoves, dropBasis, mode);
  }, [unluckiest, data, filteredDropMoves, dropBasis, mode]);

  const rawPickupManagers = useMemo(() => luckiest?.managers || [], [luckiest]);
  const pickupManagers = useMemo(
    () =>
      aggregatePickupManagers(
        rawPickupManagers,
        realPickupsOnly,
        pickupBasis,
        mode
      ),
    [rawPickupManagers, realPickupsOnly, pickupBasis, mode]
  );

  const filteredPickupCount = useMemo(
    () => pickupManagers.reduce((s, m) => s + m.count, 0),
    [pickupManagers]
  );

  const pickupField = isPickupVsPre
    ? mode === 'totals'
      ? 'vsPreTotals'
      : 'vsPreAvg'
    : mode === 'totals'
    ? 'totals'
    : 'avg';

  const rawManagers = isPickups ? pickupManagers : dropManagers;
  const selectedTeamId = isPickups ? selectedPickupTeamId : selectedDropTeamId;
  const setSelectedTeamId = isPickups
    ? setSelectedPickupTeamId
    : setSelectedDropTeamId;

  const effectiveSortKey = useMemo(() => {
    if (sortKey === 'count' || sortKey === 'gp' || sortKey === 'preGp') {
      return sortKey;
    }
    if (activeCols.some((c) => c.key === sortKey)) return sortKey;
    return isDropRaw ? 'vorpZ' : 'z';
  }, [sortKey, activeCols, isDropRaw]);

  const sortedManagers = useMemo(() => {
    const arr = [...rawManagers];
    arr.sort((a, b) => {
      let av = 0;
      let bv = 0;
      if (effectiveSortKey === 'count') {
        av = a.count;
        bv = b.count;
      } else {
        av = a.stats?.[effectiveSortKey] ?? -Infinity;
        bv = b.stats?.[effectiveSortKey] ?? -Infinity;
      }
      return sortDesc ? bv - av : av - bv;
    });
    return arr;
  }, [rawManagers, effectiveSortKey, sortDesc]);

  const managerRanges = useMemo(() => {
    const map = {};
    activeCols.forEach((col) => {
      const vals = rawManagers
        .filter((m) => (m.stats?.gp || 0) > 0)
        .map((m) => m.stats?.[col.key] ?? 0);
      if (isVsPreMode) {
        const maxAbs = Math.max(...vals.map((v) => Math.abs(v)), 0.001);
        map[col.key] = [-maxAbs, maxAbs];
      } else {
        const lo = vals.length ? Math.min(...vals) : 0;
        const hi = vals.length ? Math.max(...vals) : 1;
        map[col.key] = lo === hi ? [lo - 1, hi + 1] : [lo, hi];
      }
    });
    return map;
  }, [rawManagers, activeCols, isVsPreMode]);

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
          if (isDropVsPre) {
            return (mode === 'totals' ? mv.breakoutTotals : mv.breakoutAvg)?.[col.key];
          }
          return (mode === 'totals' ? mv.postTotals : mv.postAvg)?.[col.key];
        })
        .filter((v) => v != null && !Number.isNaN(v));
      if (isVsPreMode) {
        const maxAbs = Math.max(...vals.map((v) => Math.abs(v)), 0.001);
        map[col.key] = [-maxAbs, maxAbs];
      } else {
        const lo = vals.length ? Math.min(...vals) : 0;
        const hi = vals.length ? Math.max(...vals) : 1;
        map[col.key] = lo === hi ? [lo - 1, hi + 1] : [lo, hi];
      }
    });
    return map;
  }, [selectedManager, activeCols, isPickups, pickupField, isDropVsPre, isVsPreMode, mode]);

  // Hall of Shame: Top 15 single worst drops across the whole league
  const hallOfShame = useMemo(() => {
    if (isPickups) return [];
    const list = filteredDropMoves
      .filter((mv) =>
        isDropVsPre
          ? Boolean(mv.breakoutTotals && mv.breakoutAvg)
          : (mv.postTotals?.gp || 0) > 0
      )
      .sort((a, b) => {
        const av = isDropVsPre
          ? (mode === 'totals' ? a.breakoutTotals?.z : a.breakoutAvg?.z) ?? -Infinity
          : (mode === 'totals' ? a.postTotals?.vorpZ : a.postAvg?.vorpZ) ?? -Infinity;
        const bv = isDropVsPre
          ? (mode === 'totals' ? b.breakoutTotals?.z : b.breakoutAvg?.z) ?? -Infinity
          : (mode === 'totals' ? b.postTotals?.vorpZ : b.postAvg?.vorpZ) ?? -Infinity;
        return bv - av;
      });
    return list.slice(0, 15);
  }, [filteredDropMoves, isPickups, isDropVsPre, mode]);

  const hallShameRanges = useMemo(() => {
    const map = {};
    activeCols.forEach((col) => {
      const vals = hallOfShame
        .map((mv) =>
          isDropVsPre
            ? (mode === 'totals' ? mv.breakoutTotals : mv.breakoutAvg)?.[col.key]
            : (mode === 'totals' ? mv.postTotals : mv.postAvg)?.[col.key]
        )
        .filter((v) => v != null && !Number.isNaN(v));
      if (isDropVsPre) {
        const maxAbs = Math.max(...vals.map((v) => Math.abs(v)), 0.001);
        map[col.key] = [-maxAbs, maxAbs];
      } else {
        const lo = vals.length ? Math.min(...vals) : 0;
        const hi = vals.length ? Math.max(...vals) : 1;
        map[col.key] = lo === hi ? [lo - 1, hi + 1] : [lo, hi];
      }
    });
    return map;
  }, [hallOfShame, activeCols, isDropVsPre, mode]);

  // Hall of Fame: Top 15 single best pickups across the whole league
  const hallOfFame = useMemo(() => {
    if (!isPickups) return [];
    const all = [];
    pickupManagers.forEach((mgr) => {
      (mgr.moves || []).forEach((mv) => {
        const st = mv[pickupField];
        if (isPickupVsPre && !st) return;
        if (!isPickupVsPre && (mv.totals?.gp || 0) <= 0) return;
        all.push({
          ...mv,
          teamId: mgr.teamId,
          teamName: mgr.fullTeamName,
          managerName: mgr.firstName,
        });
      });
    });
    all.sort(
      (a, b) => (b[pickupField]?.z ?? -Infinity) - (a[pickupField]?.z ?? -Infinity)
    );
    return all.slice(0, 15);
  }, [pickupManagers, isPickups, pickupField, isPickupVsPre]);

  const hallFameRanges = useMemo(() => {
    const map = {};
    PICKUP_STAT_COLS.forEach((col) => {
      const vals = hallOfFame
        .map((mv) => mv[pickupField]?.[col.key])
        .filter((v) => v != null && !Number.isNaN(v));
      if (isPickupVsPre) {
        const maxAbs = Math.max(...vals.map((v) => Math.abs(v)), 0.001);
        map[col.key] = [-maxAbs, maxAbs];
      } else {
        const lo = vals.length ? Math.min(...vals) : 0;
        const hi = vals.length ? Math.max(...vals) : 1;
        map[col.key] = lo === hi ? [lo - 1, hi + 1] : [lo, hi];
      }
    });
    return map;
  }, [hallOfFame, pickupField, isPickupVsPre]);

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
    setSortKey(tab === 'unluckiestDrops' && dropBasis === 'raw' ? 'vorpZ' : 'z');
    setSortDesc(true);
  };

  const handleDropBasisChange = (nextBasis) => {
    setDropBasis(nextBasis);
    setSortKey(nextBasis === 'raw' ? 'vorpZ' : 'z');
    setSortDesc(true);
  };

  const dropInfoText = isDropVsPre
    ? 'Measures true breakout unluckiness: compares each dropped player’s overall rest-of-season per-game stats (Drop → Now) against their pre-drop pace. Completely immune to IL activations and streaming replacement mismatches. Higher positive Breakout Z (green) = exploded right after you dropped them.'
    : `Measures overall rest-of-season performance (Drop → Now) of players you dropped, scored by 9-cat Value Lost above a 12-team waiver-wire baseline (Z ≈ ${
        unluckiest?.waiverZ ?? -1.5
      }). Below-waiver drops count as 0.0 value lost instead of artificially looking "lucky".`;

  const pickupInfoText = isPickupVsPre
    ? 'Measures breakout/buy-low timing: compares each picked-up player’s per-game stats while on your roster against their pre-pickup per-game stats before you added them. Totals mode multiplies the per-game surge by games played on your roster. Higher positive +Z (green) = picked up right before a breakout.'
    : 'Ranks managers by the 9-cat Z-score (Pickup Z) produced by all waiver/free-agent players they added while rostered by them. Includes both undrafted free-agent gems and players scooped from other managers’ drops. Higher positive Pickup Z (green) = best waiver pickups.';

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
              ? `${filteredPickupCount} ${
                  realPickupsOnly ? 'real pickups' : 'total pickups'
                }`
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
              <ModeSwitch role='group' aria-label='Drop comparison basis'>
                <TipWrap>
                  <ModeBtn
                    type='button'
                    $active={isDropVsPre}
                    onClick={() => handleDropBasisChange('vsPre')}
                  >
                    vs Pre-Drop
                  </ModeBtn>
                  <TipBubble role='tooltip'>
                    Post-drop pace minus pre-drop pace — measures how much a
                    player broke out after you dropped them.
                  </TipBubble>
                </TipWrap>
                <TipWrap>
                  <ModeBtn
                    type='button'
                    $active={isDropRaw}
                    onClick={() => handleDropBasisChange('raw')}
                  >
                    Raw Stats
                  </ModeBtn>
                  <TipBubble role='tooltip'>
                    Actual rest-of-season stats produced after you dropped them
                    (without subtracting pre-drop pace).
                  </TipBubble>
                </TipWrap>
              </ModeSwitch>
              <TipWrap>
                <ToggleLabel>
                  <input
                    type='checkbox'
                    checked={realDropsOnly}
                    onChange={(e) => setRealDropsOnly(e.target.checked)}
                  />
                  Real Drops Only (7d+ / 5+ GP)
                </ToggleLabel>
                <TipBubble role='tooltip'>
                  Only counts players you drafted or held 7+ days with 5+ games
                  played after the drop. Uncheck to include short-term
                  streamers.
                </TipBubble>
              </TipWrap>
            </>
          ) : (
            <>
              <ModeSwitch role='group' aria-label='Pickup comparison basis'>
                <TipWrap>
                  <ModeBtn
                    type='button'
                    $active={isPickupVsPre}
                    onClick={() => setPickupBasis('vsPre')}
                  >
                    vs Pre-Pickup
                  </ModeBtn>
                  <TipBubble role='tooltip'>
                    Pace on your roster minus pre-pickup season pace — measures
                    how much a pickup surged after you added them.
                  </TipBubble>
                </TipWrap>
                <TipWrap>
                  <ModeBtn
                    type='button'
                    $active={!isPickupVsPre}
                    onClick={() => setPickupBasis('raw')}
                  >
                    Raw Stats
                  </ModeBtn>
                  <TipBubble role='tooltip'>
                    Actual stats produced while on your roster after you picked
                    them up.
                  </TipBubble>
                </TipWrap>
              </ModeSwitch>
              <TipWrap>
                <ToggleLabel>
                  <input
                    type='checkbox'
                    checked={realPickupsOnly}
                    onChange={(e) => setRealPickupsOnly(e.target.checked)}
                  />
                  Real Pickups Only (7d+ / 5+ GP)
                </ToggleLabel>
                <TipBubble role='tooltip'>
                  Only counts pickups held 7+ days with 5+ games played on your
                  roster. Uncheck to include short-term streamers.
                </TipBubble>
              </TipWrap>
            </>
          )}
          <ModeSwitch role='group' aria-label='Per-game average or totals'>
            <TipWrap>
              <ModeBtn
                type='button'
                $active={mode === 'avg'}
                onClick={() => setMode('avg')}
              >
                Per-Game Avg
              </ModeBtn>
              <TipBubble role='tooltip' $align='right'>
                Per-game averages (or per-game diff) so players with different
                game counts compare fairly.
              </TipBubble>
            </TipWrap>
            <TipWrap>
              <ModeBtn
                type='button'
                $active={mode === 'totals'}
                onClick={() => setMode('totals')}
              >
                Totals
              </ModeBtn>
              <TipBubble role='tooltip' $align='right'>
                Cumulative total stats (or total extra production) across all
                games in the window.
              </TipBubble>
            </TipWrap>
          </ModeSwitch>
        </Controls>
      </HeaderPanel>

      {/* Hall of Fame: Top 15 Single Best Pickups of the Season */}
      {isPickups && hallOfFame.length > 0 ? (
        <div className='zs-card'>
          <div className='zs-card-head'>
            <DetailHeadLeft>
              <span className='zs-card-title'>
                Hall of Fame — Top {hallOfFame.length} Best Individual Pickups (
                {isPickupVsPre ? 'Biggest Post-Pickup Surges' : 'Highest Pickup Value'})
              </span>
              <PeriodLegend>
                League-wide best single pickups (
                {realPickupsOnly ? '7d+ owned & 5+ post-pickup GP' : 'all pickups'})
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
                  {isPickupVsPre ? (
                    <>
                      <th>Pre GP</th>
                      <th>Post GP</th>
                    </>
                  ) : (
                    <th>GP</th>
                  )}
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
                      {isPickupVsPre ? (
                        <>
                          <td style={{ background: NEUT_BG }}>
                            {mv.preGp ?? 0}
                          </td>
                          <td style={{ background: NEUT_BG }}>
                            {mv.totals?.gp ?? 0}
                          </td>
                        </>
                      ) : (
                        <td style={{ background: NEUT_BG }}>
                          {mv.totals?.gp ?? 0}
                        </td>
                      )}
                      {PICKUP_STAT_COLS.map((col) => {
                        const v = st[col.key];
                        const [lo, hi] = hallFameRanges[col.key] || [0, 1];
                        const bg = v == null ? NEUT_BG : getHSLColor(v, lo, hi, col.inverse);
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
                            {isPickupVsPre ? (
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
                {isDropVsPre ? 'Biggest Post-Drop Breakouts' : 'Most ROS Value Lost'})
              </span>
              <PeriodLegend>
                League-wide worst single drops (
                {realDropsOnly ? '7d+ owned / Drafted & 5+ post-drop GP' : 'all drops'})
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
                  {isDropVsPre ? (
                    <>
                      <th>Pre GP</th>
                      <th>Post GP</th>
                    </>
                  ) : (
                    <th>GP</th>
                  )}
                  {activeCols.map((col) => (
                    <th key={col.key}>{col.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {hallOfShame.map((mv, idx) => {
                  const st = isDropVsPre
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
                      {isDropVsPre ? (
                        <>
                          <td style={{ background: NEUT_BG }}>
                            {mv.preGp ?? 0}
                          </td>
                          <td style={{ background: NEUT_BG }}>
                            {mv.postTotals?.gp ?? 0}
                          </td>
                        </>
                      ) : (
                        <td style={{ background: NEUT_BG }}>
                          {mv.postTotals?.gp ?? 0}
                        </td>
                      )}
                      {activeCols.map((col) => {
                        const v = st?.[col.key];
                        const [lo, hi] = hallShameRanges[col.key] || [-1, 1];
                        const bg = v == null ? NEUT_BG : getHSLColor(v, lo, hi, col.inverse);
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
                            {isDropVsPre ? (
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

      {/* Manager Ranking Table */}
      <div className='zs-card'>
        <div className='zs-card-head'>
          <span className='zs-card-title'>
            {isPickups
              ? isPickupVsPre
                ? `Manager Rankings — Post-Pickup Surge vs. Pre-Pickup Pace (${
                    mode === 'totals' ? 'Extra Totals' : 'Per-Game Diff'
                  })`
                : `Manager Rankings — Waiver & Free Agent Production (${
                    mode === 'totals' ? 'Totals' : 'Per-Game Avg'
                  })`
              : isDropVsPre
              ? `Manager Rankings — Post-Drop Breakout vs. Pre-Drop Pace (${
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
                <th className='l'>{isPickups ? 'Best Pickup' : 'Worst Drop'}</th>
                {isVsPreMode ? (
                  <>
                    <th className='sortable' onClick={() => handleSort('preGp')}>
                      Pre GP
                      {effectiveSortKey === 'preGp' ? (sortDesc ? ' ▼' : ' ▲') : ''}
                    </th>
                    <th className='sortable' onClick={() => handleSort('gp')}>
                      Post GP
                      {effectiveSortKey === 'gp' ? (sortDesc ? ' ▼' : ' ▲') : ''}
                    </th>
                  </>
                ) : (
                  <th className='sortable' onClick={() => handleSort('gp')}>
                    GP{effectiveSortKey === 'gp' ? (sortDesc ? ' ▼' : ' ▲') : ''}
                  </th>
                )}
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
                const st = mgr.stats || {};
                const hasRowData = (st.gp || 0) > 0;
                const highlightMove = isPickups ? mgr.bestMove : mgr.worstMove;
                const highlightVal = isPickups ? mgr.bestVal : mgr.worstVal;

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
                      {mgr.count}
                    </td>
                    <td className='l' style={{ background: rowBg }}>
                      {highlightMove ? (
                        <MgrCell>
                          <MgrName>
                            {isPickups
                              ? highlightMove.playerName
                              : highlightMove.droppedPlayerName}
                          </MgrName>
                          <MgrSub className='num'>
                            {highlightVal != null
                              ? `${fmtSigned(
                                  highlightVal,
                                  mode === 'avg' ? 2 : 1
                                )} Z`
                              : ''}
                          </MgrSub>
                        </MgrCell>
                      ) : (
                        <MgrSub>—</MgrSub>
                      )}
                    </td>
                    {isVsPreMode ? (
                      <>
                        <td style={{ background: rowBg || NEUT_BG }}>
                          {st.preGp ?? 0}
                        </td>
                        <td style={{ background: rowBg || NEUT_BG }}>
                          {st.gp ?? 0}
                        </td>
                      </>
                    ) : (
                      <td style={{ background: rowBg || NEUT_BG }}>
                        {st.gp ?? 0}
                      </td>
                    )}
                    {activeCols.map((col) => {
                      const v = st[col.key];
                      const [lo, hi] = managerRanges[col.key] || [-1, 1];
                      const bg =
                        !hasRowData || v == null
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
                          {!hasRowData ? (
                            '—'
                          ) : isVsPreMode ? (
                            <CellStack>
                              <span>{fmtSigned(v, d, col.isPct)}</span>
                              {mgr.postRef && mgr.preRef ? (
                                <SubCompare className='num'>
                                  {fmtPlain(
                                    mgr.postRef[col.key],
                                    subDigits,
                                    col.isPct
                                  )}{' '}
                                  vs{' '}
                                  {fmtPlain(
                                    mgr.preRef[col.key],
                                    subDigits,
                                    col.isPct
                                  )}
                                </SubCompare>
                              ) : null}
                            </CellStack>
                          ) : col.key === 'z' || col.key === 'vorpZ' ? (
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
                  ? `Waiver & FA Pickups (${selectedManager.count} ${
                      realPickupsOnly ? 'real pickups' : 'adds'
                    })`
                  : `Dropped Players (${selectedManager.count} ${
                      realDropsOnly ? 'real drops' : 'drops'
                    })`}
              </span>
              <PeriodLegend>
                {isPickups
                  ? isPickupVsPre
                    ? 'Compares each player’s per-game stats while on your roster vs. their season pace before you added them (subtext: Post/G vs Pre/G)'
                    : 'Stats calculated over each picked-up player’s ownership period (Add → Drop/Now)'
                  : isDropVsPre
                  ? 'Compares each dropped player’s overall rest-of-season pace (Drop → Now) vs. their pre-drop pace (subtext: Post/G vs Pre/G)'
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
                ? `No matching ${
                    realPickupsOnly ? 'real pickups (7d+ / 5+ GP)' : 'pickups'
                  } for ${selectedManager.firstName}.`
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
                    {isPickupVsPre ? (
                      <>
                        <th>Pre GP</th>
                        <th>Post GP</th>
                      </>
                    ) : (
                      <th>GP</th>
                    )}
                    {PICKUP_STAT_COLS.map((col) => (
                      <th key={col.key}>{col.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {selectedManager.moves.map((mv, i) => {
                    const st = mv[pickupField];
                    const hasPreData = !isPickupVsPre || Boolean(st);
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
                        {isPickupVsPre ? (
                          <>
                            <td style={{ background: NEUT_BG }}>
                              {mv.preGp ?? 0}
                            </td>
                            <td style={{ background: NEUT_BG }}>
                              {mv.totals?.gp ?? 0}
                            </td>
                          </>
                        ) : (
                          <td style={{ background: NEUT_BG }}>
                            {mv.totals?.gp ?? 0}
                          </td>
                        )}
                        {hasPreData ? (
                          PICKUP_STAT_COLS.map((col) => {
                            const v = st?.[col.key];
                            const [lo, hi] = moveRanges[col.key] || [0, 1];
                            const bg = v == null ? NEUT_BG : getHSLColor(v, lo, hi, col.inverse);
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
                                {isPickupVsPre ? (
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
                    {isDropVsPre ? (
                      <>
                        <th>Pre GP</th>
                        <th>Post GP</th>
                      </>
                    ) : (
                      <th>GP</th>
                    )}
                    {activeCols.map((col) => (
                      <th key={col.key}>{col.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {selectedManager.moves.map((mv, i) => {
                    const st = isDropVsPre
                      ? mode === 'totals'
                        ? mv.breakoutTotals
                        : mv.breakoutAvg
                      : mode === 'totals'
                      ? mv.postTotals
                      : mv.postAvg;
                    const hasRowData = isDropVsPre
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
                        {isDropVsPre ? (
                          <>
                            <td style={{ background: NEUT_BG }}>
                              {mv.preGp ?? 0}
                            </td>
                            <td style={{ background: NEUT_BG }}>
                              {mv.postTotals?.gp ?? 0}
                            </td>
                          </>
                        ) : (
                          <td style={{ background: NEUT_BG }}>
                            {mv.postTotals?.gp ?? 0}
                          </td>
                        )}
                        {hasRowData ? (
                          activeCols.map((col) => {
                            const v = st?.[col.key];
                            const [lo, hi] = moveRanges[col.key] || [-1, 1];
                            const bg = v == null ? NEUT_BG : getHSLColor(v, lo, hi, col.inverse);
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
                                {isDropVsPre ? (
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

const TipBubble = styled.span`
  position: absolute;
  top: calc(100% + 7px);
  ${(props) =>
    props.$align === 'right'
      ? 'right: 0;'
      : 'left: 50%; transform: translateX(-50%);'}
  width: max-content;
  max-width: 240px;
  padding: 6px 9px;
  border-radius: 6px;
  background: var(--nav-bg);
  color: var(--text);
  border: 1px solid var(--border);
  box-shadow: 0 8px 20px rgba(15, 23, 42, 0.22);
  font-size: 11.5px;
  font-weight: 400;
  line-height: 1.35;
  text-align: left;
  white-space: normal;
  pointer-events: none;
  opacity: 0;
  visibility: hidden;
  transition: opacity 0.12s ease;
  z-index: 60;
`;

const TipWrap = styled.span`
  position: relative;
  display: inline-flex;
  align-items: center;

  &:hover > ${TipBubble}, &:focus-within > ${TipBubble} {
    opacity: 1;
    visibility: visible;
  }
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

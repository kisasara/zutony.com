import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueries } from 'react-query';
import Select from 'react-select';
import styled, { keyframes } from 'styled-components';

import TooltipHeader from '../components/TooltipHeader';
import {
  getHSLColor,
  WIN_BG,
  LOSS_BG,
  TIE_BG,
  NEUT_BG,
} from '../utils/colorsUtil';
import {
  buildTeamLiveData,
  fetchEspnGameSummary,
  fetchEspnScoreboard,
  formatEasternDateParam,
  getTeamRosterPlayers,
  normalizePlayerName,
} from '../utils/liveFeedUtils';

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function renderHighlightedPlayText(text, matchedPlayers) {
  if (!text || !matchedPlayers?.length) return text;
  const names = matchedPlayers
    .map((p) => p.playerName)
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);
  if (!names.length) return text;

  const regex = new RegExp(`(${names.map(escapeRegExp).join('|')})`, 'gi');
  const parts = text.split(regex);
  return parts.map((part, idx) =>
    idx % 2 === 1 ? <strong key={idx}>{part}</strong> : part
  );
}

function formatTime(ms) {
  if (!ms) return '';
  const dt = new Date(ms);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

const selectStyles = {
  container: (base) => ({
    ...base,
    minWidth: '260px',
    flex: '1 1 280px',
    maxWidth: '520px',
  }),
  control: (base, state) => ({
    ...base,
    backgroundColor: 'var(--surface-2)',
    borderColor: state.isFocused ? 'var(--accent)' : 'var(--border)',
    borderRadius: 0,
    minHeight: '32px',
    boxShadow: 'none',
    fontSize: '12px',
    '&:hover': {
      borderColor: 'var(--accent)',
    },
  }),
  menu: (base) => ({
    ...base,
    backgroundColor: 'var(--surface)',
    border: '1px solid var(--border)',
    borderRadius: 0,
    zIndex: 30,
  }),
  option: (base, state) => ({
    ...base,
    backgroundColor: state.isSelected
      ? 'var(--accent-soft)'
      : state.isFocused
      ? 'var(--row-hover)'
      : 'var(--surface)',
    color: state.isSelected ? 'var(--accent-text)' : 'var(--text)',
    fontSize: '12.5px',
    cursor: 'pointer',
  }),
  multiValue: (base) => ({
    ...base,
    backgroundColor: 'var(--accent-soft)',
    borderRadius: '2px',
  }),
  multiValueLabel: (base) => ({
    ...base,
    color: 'var(--accent-text)',
    fontWeight: 600,
    fontSize: '11.5px',
  }),
  multiValueRemove: (base) => ({
    ...base,
    color: 'var(--accent-text)',
    ':hover': {
      backgroundColor: 'var(--accent)',
      color: '#ffffff',
    },
  }),
  input: (base) => ({
    ...base,
    color: 'var(--text)',
  }),
  placeholder: (base) => ({
    ...base,
    color: 'var(--muted)',
  }),
  dropdownIndicator: (base) => ({
    ...base,
    color: 'var(--muted)',
    padding: '4px 6px',
  }),
  clearIndicator: (base) => ({
    ...base,
    color: 'var(--muted)',
    padding: '4px 6px',
  }),
};

function fmtShotPct(made, att) {
  if (!att || att <= 0) return '—';
  const pct = made / att;
  return pct >= 1 ? '1.000' : pct.toFixed(3).replace(/^0/, '');
}

function parseMadeAtt(val) {
  if (!val || typeof val !== 'string' || !val.includes('-')) return [0, 0];
  const [m, a] = val.split('-').map((n) => parseInt(n, 10) || 0);
  return [m, a];
}

function extractNumericStats(s) {
  if (!s) return null;
  const [fgm, fga] = parseMadeAtt(s.FG);
  const [ftm, fta] = parseMadeAtt(s.FT);
  const [tpm] = parseMadeAtt(s['3PT']);
  return {
    fgm,
    fga,
    ftm,
    fta,
    tpm,
    reb: parseInt(s.REB, 10) || 0,
    ast: parseInt(s.AST, 10) || 0,
    stl: parseInt(s.STL, 10) || 0,
    blk: parseInt(s.BLK, 10) || 0,
    to: parseInt(s.TO, 10) || 0,
    pts: parseInt(s.PTS, 10) || 0,
  };
}

function computeStatDeltas(prev, curr) {
  if (!prev || !curr) return null;
  const deltas = {};
  let hasAny = false;

  const checkNum = (key, inverse = false) => {
    const diff = curr[key] - prev[key];
    if (diff !== 0) {
      hasAny = true;
      const isGood = inverse ? diff < 0 : diff > 0;
      deltas[key] = {
        label: diff > 0 ? `+${diff}` : `${diff}`,
        tone: isGood ? 'good' : 'bad',
      };
    }
  };

  const checkShot = (key, madeKey, attKey) => {
    const dM = curr[madeKey] - prev[madeKey];
    const dA = curr[attKey] - prev[attKey];
    if (dM !== 0 || dA !== 0) {
      hasAny = true;
      const madeStr = dM > 0 ? `+${dM}` : `${dM}`;
      const attStr = dA > 0 ? `+${dA}` : `${dA}`;
      // Made at least half of newly added attempts => good, missed => bad
      const isGood = dM > 0 && (dA <= 0 || dM / dA >= 0.5);

      const prevPct = prev[attKey] > 0 ? prev[madeKey] / prev[attKey] : null;
      const currPct = curr[attKey] > 0 ? curr[madeKey] / curr[attKey] : null;
      let pctLabel = null;
      let pctTone = isGood ? 'good' : 'bad';
      if (currPct != null) {
        const pctDiff = prevPct != null ? currPct - prevPct : currPct;
        if (Math.abs(pctDiff) >= 0.0005) {
          const absStr = Math.abs(pctDiff).toFixed(3).replace(/^0/, '');
          pctLabel = pctDiff > 0 ? `+${absStr}` : `-${absStr}`;
          pctTone = pctDiff > 0 ? 'good' : 'bad';
        }
      }

      deltas[key] = {
        label: `${madeStr}/${attStr}`,
        tone: isGood ? 'good' : 'bad',
        pctLabel,
        pctTone,
      };
    }
  };

  checkShot('fg', 'fgm', 'fga');
  checkShot('ft', 'ftm', 'fta');
  checkNum('tpm', false);
  checkNum('reb', false);
  checkNum('ast', false);
  checkNum('stl', false);
  checkNum('blk', false);
  checkNum('to', true);
  checkNum('pts', false);

  return hasAny ? deltas : null;
}

function summarizeLiveTotals(livePlayerStats) {
  let min = 0;
  let fgm = 0;
  let fga = 0;
  let ftm = 0;
  let fta = 0;
  let tpm = 0;
  let reb = 0;
  let ast = 0;
  let stl = 0;
  let blk = 0;
  let to = 0;
  let pts = 0;
  let activeCount = 0;

  livePlayerStats.forEach((ps) => {
    const s = ps.stats;
    if (!s) return;
    activeCount += 1;
    min += parseInt(s.MIN, 10) || 0;
    const [fm, fa] = parseMadeAtt(s.FG);
    fgm += fm;
    fga += fa;
    const [ftMade, ftAtt] = parseMadeAtt(s.FT);
    ftm += ftMade;
    fta += ftAtt;
    const [threeM] = parseMadeAtt(s['3PT']);
    tpm += threeM;
    reb += parseInt(s.REB, 10) || 0;
    ast += parseInt(s.AST, 10) || 0;
    stl += parseInt(s.STL, 10) || 0;
    blk += parseInt(s.BLK, 10) || 0;
    to += parseInt(s.TO, 10) || 0;
    pts += parseInt(s.PTS, 10) || 0;
  });

  const fgPct = fga > 0 ? (fgm / fga).toFixed(3).replace(/^0/, '') : '—';
  const ftPct = fta > 0 ? (ftm / fta).toFixed(3).replace(/^0/, '') : '—';

  return {
    activeCount,
    min,
    fgm,
    fga,
    ftm,
    fta,
    fg: `${fgm}-${fga}`,
    fgPct,
    ft: `${ftm}-${fta}`,
    ftPct,
    tpm,
    reb,
    ast,
    stl,
    blk,
    to,
    pts,
  };
}

function formatIsoDateFromParam(yyyymmdd) {
  if (!yyyymmdd || yyyymmdd.length !== 8) return '';
  return `${yyyymmdd.slice(0, 4)}-${yyyymmdd.slice(4, 6)}-${yyyymmdd.slice(6, 8)}`;
}

function findWeekRangeForDate(selectedDateIso, matchupsSchedule, platform) {
  if (!selectedDateIso) return null;
  const platSched = matchupsSchedule?.[platform] || matchupsSchedule?.yahoo || {};
  for (const [wk, range] of Object.entries(platSched)) {
    if (Array.isArray(range) && range.length >= 2) {
      if (selectedDateIso >= range[0] && selectedDateIso <= range[1]) {
        return { weekNum: wk, startIso: range[0], endIso: range[1] };
      }
    }
  }
  // Fallback: Monday of selectedDateIso's calendar week
  const [y, m, d] = selectedDateIso.split('-').map((n) => parseInt(n, 10));
  const dt = new Date(Date.UTC(y, m - 1, d));
  const day = dt.getUTCDay(); // 0=Sun..6=Sat
  const diffToMon = (day + 6) % 7;
  dt.setUTCDate(dt.getUTCDate() - diffToMon);
  const startIso = dt.toISOString().slice(0, 10);
  dt.setUTCDate(dt.getUTCDate() + 6);
  const endIso = dt.toISOString().slice(0, 10);
  return { weekNum: null, startIso, endIso };
}

function summarizePriorWeekTotals(
  teamPlayers,
  dailyBoxScores,
  selectedDateIso,
  weekRange
) {
  if (!selectedDateIso || !weekRange) return null;

  const priorDates = Object.keys(dailyBoxScores || {})
    .filter(
      (d) =>
        d >= weekRange.startIso &&
        d < selectedDateIso &&
        (dailyBoxScores[d]?.length || 0) > 0
    )
    .sort();

  const espnIds = new Set();
  const normNames = new Set();
  teamPlayers.forEach((p) => {
    if (p.espnId) espnIds.add(String(p.espnId));
    if (p.normName) normNames.add(p.normName);
  });

  let min = 0;
  let fgm = 0;
  let fga = 0;
  let ftm = 0;
  let fta = 0;
  let tpm = 0;
  let reb = 0;
  let ast = 0;
  let stl = 0;
  let blk = 0;
  let to = 0;
  let pts = 0;

  priorDates.forEach((dt) => {
    (dailyBoxScores[dt] || []).forEach((r) => {
      const rid = r.playerId ? String(r.playerId) : '';
      const rNorm = normalizePlayerName(r.fullName || '');
      if (!espnIds.has(rid) && !normNames.has(rNorm)) return;
      min += Number(r.mins) || 0;
      fgm += Number(r.fgMade) || 0;
      fga += Number(r.fgAtt) || 0;
      ftm += Number(r.ftMade) || 0;
      fta += Number(r.ftAtt) || 0;
      tpm += Number(r.threes) || 0;
      reb += Number(r.rebs) || 0;
      ast += Number(r.asts) || 0;
      stl += Number(r.stls) || 0;
      blk += Number(r.blks) || 0;
      to += Number(r.tos) || 0;
      pts += Number(r.pts) || 0;
    });
  });

  return {
    weekNum: weekRange.weekNum,
    priorDaysCount: priorDates.length,
    min,
    fgm,
    fga,
    fgPer: fga > 0 ? fgm / fga : null,
    ftm,
    fta,
    ftPer: fta > 0 ? ftm / fta : null,
    tpm,
    reb,
    ast,
    stl,
    blk,
    to,
    pts,
  };
}

function fmtSignedInt(val) {
  if (val === 0) return '0';
  return val > 0 ? `+${val}` : `${val}`;
}

function fmtSignedPct(val) {
  if (val == null || Number.isNaN(val)) return '—';
  if (Math.abs(val) < 0.0005) return '0.000';
  const prefix = val > 0 ? '+' : '';
  return `${prefix}${val.toFixed(3)}`;
}

function LiveFeedContainer({ data, commonData }) {
  const {
    teams = [],
    players = [],
    rosters = [],
    scoreboard = [],
    settings = [],
    platform = 'yahoo',
  } = data;
  const currentWeek = settings?.[0]?.currentWeek;

  // Default to the user's saved team + their current-week opponent
  const defaultTeamIds = useMemo(() => {
    const saved = parseInt(localStorage.getItem('teamId'), 10);
    const homeId = teams.some((t) => t.teamId === saved)
      ? saved
      : teams[0]?.teamId;
    const matchRow = scoreboard.find(
      (r) => r.week === currentWeek && r.teamId === homeId
    );
    const awayId = matchRow?.awayId;
    const ids = [homeId, awayId].filter(
      (id, idx, arr) => id && arr.indexOf(id) === idx
    );
    if (ids.length < 2 && teams.length >= 2) {
      const other = teams.find((t) => t.teamId !== ids[0])?.teamId;
      if (other) ids.push(other);
    }
    return ids;
  }, [teams, scoreboard, currentWeek]);

  const [selectedTeamIds, setSelectedTeamIds] = useState(defaultTeamIds);
  const [dateOffset, setDateOffset] = useState(0); // 0 = Today, -1 = Yesterday, -2 = 2 days ago
  const [includeBench, setIncludeBench] = useState(false);
  const [hideSubs, setHideSubs] = useState(true);
  const [eventFilter, setEventFilter] = useState('all'); // 'all' | 'scoring' | 'stocks' | 'miss'
  const [focusedPlayersByTeam, setFocusedPlayersByTeam] = useState({});
  const [statDeltas, setStatDeltas] = useState({}); // key -> { [statKey]: { label, tone, id } }
  const prevStatsRef = useRef({});
  const deltaTimersRef = useRef({});
  const deltaSeqRef = useRef(0);

  const dateParam = useMemo(
    () => formatEasternDateParam(dateOffset),
    [dateOffset]
  );
  const selectedDateIso = useMemo(
    () => formatIsoDateFromParam(dateParam),
    [dateParam]
  );
  const dailyBoxScores = commonData?.dailyBoxScores;
  const matchupsSchedule = commonData?.matchupsSchedule;
  const selectedWeekRange = useMemo(
    () => findWeekRangeForDate(selectedDateIso, matchupsSchedule, platform),
    [selectedDateIso, matchupsSchedule, platform]
  );

  // Deduplicated list of current-week H2H matchups
  const currentWeekMatchups = useMemo(() => {
    const seen = new Set();
    const pairs = [];
    const teamById = new Map(teams.map((t) => [t.teamId, t]));

    scoreboard
      .filter((r) => r.week === currentWeek && r.teamId && r.awayId)
      .forEach((r) => {
        const a = Math.min(r.teamId, r.awayId);
        const b = Math.max(r.teamId, r.awayId);
        const key = `${a}-${b}`;
        if (seen.has(key)) return;
        seen.add(key);
        const tA = teamById.get(a);
        const tB = teamById.get(b);
        if (!tA || !tB) return;
        pairs.push({
          key,
          teamA: a,
          teamB: b,
          label: `${tA.firstName || tA.fullTeamName} vs ${tB.firstName || tB.fullTeamName}`,
        });
      });

    return pairs;
  }, [scoreboard, currentWeek, teams]);

  const activeMatchupKey = useMemo(() => {
    if (selectedTeamIds.length !== 2) return '';
    const a = Math.min(selectedTeamIds[0], selectedTeamIds[1]);
    const b = Math.max(selectedTeamIds[0], selectedTeamIds[1]);
    const key = `${a}-${b}`;
    return currentWeekMatchups.some((m) => m.key === key) ? key : '';
  }, [selectedTeamIds, currentWeekMatchups]);

  const handleMatchupPresetChange = (e) => {
    const val = e.target.value;
    if (!val) return;
    const match = currentWeekMatchups.find((m) => m.key === val);
    if (!match) return;
    setSelectedTeamIds([match.teamA, match.teamB]);
  };

  const teamOptions = useMemo(
    () =>
      teams.map((t) => ({
        value: t.teamId,
        label: `${t.fullTeamName} (${t.firstName})`,
      })),
    [teams]
  );

  const selectedOptions = useMemo(
    () => teamOptions.filter((opt) => selectedTeamIds.includes(opt.value)),
    [teamOptions, selectedTeamIds]
  );

  // Roster players per selected fantasy team
  const rosterByTeamId = useMemo(() => {
    const map = {};
    selectedTeamIds.forEach((tid) => {
      map[tid] = getTeamRosterPlayers(tid, rosters, players, includeBench);
    });
    return map;
  }, [selectedTeamIds, rosters, players, includeBench]);

  // All NBA proTeamIds represented across selected fantasy teams
  const trackedProTeamIds = useMemo(() => {
    const set = new Set();
    Object.values(rosterByTeamId).forEach((plist) => {
      plist.forEach((p) => {
        if (p.proTeamId) set.add(p.proTeamId);
      });
    });
    return set;
  }, [rosterByTeamId]);

  // 1. Poll ESPN NBA Scoreboard for the selected date
  const scoreboardQuery = useQuery(
    ['espn-scoreboard', dateParam],
    () => fetchEspnScoreboard(dateParam),
    {
      refetchInterval: dateOffset === 0 ? 30000 : false,
      staleTime: 10000,
    }
  );

  const games = useMemo(() => scoreboardQuery.data || [], [scoreboardQuery.data]);

  const gamesById = useMemo(() => {
    const map = {};
    games.forEach((g) => {
      map[g.gameId] = g;
    });
    return map;
  }, [games]);

  // Only poll summaries for games involving selected teams that have started (in or post)
  const gamesToFetch = useMemo(
    () =>
      games.filter(
        (g) =>
          g.state !== 'pre' &&
          g.teamIds.some((tid) => trackedProTeamIds.has(tid))
      ),
    [games, trackedProTeamIds]
  );

  // 2. Poll ESPN Game Summary (play-by-play + live box score) for relevant games
  const summaryQueries = useQueries(
    gamesToFetch.map((game) => ({
      queryKey: ['espn-summary', game.gameId],
      queryFn: () => fetchEspnGameSummary(game.gameId),
      refetchInterval: game.state === 'in' ? 12000 : false,
      staleTime: game.state === 'in' ? 8000 : 300000,
    }))
  );

  const summariesByGameId = useMemo(() => {
    const map = {};
    gamesToFetch.forEach((game, idx) => {
      const q = summaryQueries[idx];
      if (q?.data) {
        map[game.gameId] = q.data;
      }
    });
    return map;
  }, [gamesToFetch, summaryQueries]);

  // Pre-compute per-team live data so both render and delta detection share it
  const liveDataByTeamId = useMemo(() => {
    const map = {};
    selectedTeamIds.forEach((tid) => {
      map[tid] = buildTeamLiveData(
        rosterByTeamId[tid] || [],
        gamesById,
        summariesByGameId
      );
    });
    return map;
  }, [selectedTeamIds, rosterByTeamId, gamesById, summariesByGameId]);

  // Reset tracked previous stats when switching dates
  useEffect(() => {
    prevStatsRef.current = {};
    Object.values(deltaTimersRef.current).forEach((t) => clearTimeout(t));
    deltaTimersRef.current = {};
    setStatDeltas({});
  }, [dateParam]);

  // Detect stat changes on each poll and flash +X (green/red) for 5 seconds
  useEffect(() => {
    const newFlashes = {};
    const prevMap = prevStatsRef.current;

    selectedTeamIds.forEach((tid) => {
      const liveData = liveDataByTeamId[tid];
      if (!liveData) return;

      liveData.livePlayerStats.forEach((ps) => {
        const curr = extractNumericStats(ps.stats);
        if (!curr) return;
        const pKey = `${dateParam}:${tid}:p:${ps.playerId}`;
        const prev = prevMap[pKey];
        if (prev) {
          const diff = computeStatDeltas(prev, curr);
          if (diff) newFlashes[pKey] = diff;
        }
        prevMap[pKey] = curr;
      });

      const totals = summarizeLiveTotals(liveData.livePlayerStats);
      if (totals.activeCount > 0) {
        const tKey = `${dateParam}:${tid}:total`;
        const prevT = prevMap[tKey];
        if (prevT) {
          const diffT = computeStatDeltas(prevT, totals);
          if (diffT) newFlashes[tKey] = diffT;
        }
        prevMap[tKey] = totals;
      }
    });

    const flashKeys = Object.keys(newFlashes);
    if (flashKeys.length === 0) return;

    const seq = ++deltaSeqRef.current;
    setStatDeltas((prev) => {
      const next = { ...prev };
      flashKeys.forEach((k) => {
        const merged = { ...(next[k] || {}) };
        Object.entries(newFlashes[k]).forEach(([statKey, info]) => {
          merged[statKey] = { ...info, seq };
        });
        next[k] = merged;
      });
      return next;
    });

    flashKeys.forEach((k) => {
      if (deltaTimersRef.current[k]) {
        clearTimeout(deltaTimersRef.current[k]);
      }
      deltaTimersRef.current[k] = setTimeout(() => {
        setStatDeltas((prev) => {
          if (!prev[k]) return prev;
          const next = { ...prev };
          delete next[k];
          return next;
        });
        delete deltaTimersRef.current[k];
      }, 5000);
    });
  }, [liveDataByTeamId, selectedTeamIds, dateParam]);

  // Cleanup timers on unmount
  useEffect(
    () => () => {
      Object.values(deltaTimersRef.current).forEach((t) => clearTimeout(t));
    },
    []
  );

  const anyLiveGame = gamesToFetch.some((g) => g.state === 'in');
  const isAnyFetching =
    scoreboardQuery.isFetching || summaryQueries.some((q) => q.isFetching);

  const lastUpdatedMs = Math.max(
    scoreboardQuery.dataUpdatedAt || 0,
    ...summaryQueries.map((q) => q.dataUpdatedAt || 0)
  );

  const handleManualRefresh = () => {
    scoreboardQuery.refetch();
    summaryQueries.forEach((q) => q.refetch());
  };

  const handleTeamSelect = (opts) => {
    const nextIds = (opts || []).map((o) => o.value);
    setSelectedTeamIds(nextIds);
  };

  const handleRemoveTeam = (tid) => {
    setSelectedTeamIds((prev) => prev.filter((id) => id !== tid));
  };

  const toggleFocusPlayer = (tid, playerId) => {
    setFocusedPlayersByTeam((prev) => {
      if (!playerId) {
        return { ...prev, [tid]: [] };
      }
      const current = prev[tid] || [];
      const exists = current.includes(playerId);
      return {
        ...prev,
        [tid]: exists
          ? current.filter((id) => id !== playerId)
          : [...current, playerId],
      };
    });
  };

  const liveInfo =
    'Polls live NBA play-by-play and box scores directly from ESPN every 12 seconds for in-progress games. Select multiple fantasy teams to compare their players side-by-side. Click one or more players in a team’s box score table to filter that feed to those players.';

  return (
    <Stack>
      <HeaderPanel className='zs-panel'>
        <HeaderTop>
          <TitleGroup>
            <TooltipHeader title='Live Play-by-Play Feed' info={liveInfo} inline />
            {anyLiveGame ? (
              <LiveBadge>
                <PulseDot /> LIVE
              </LiveBadge>
            ) : games.length > 0 ? (
              <StatusBadge>
                {games.every((g) => g.state === 'post')
                  ? 'FINAL'
                  : games.every((g) => g.state === 'pre')
                  ? 'PRE-GAME'
                  : `${games.length} GAMES`}
              </StatusBadge>
            ) : null}
          </TitleGroup>

          <StatusRight>
            {lastUpdatedMs > 0 ? (
              <UpdatedText className='num subtext'>
                {isAnyFetching
                  ? 'Updating…'
                  : `Refreshed ${formatTime(lastUpdatedMs)}`}
              </UpdatedText>
            ) : null}
            <button
              type='button'
              className='zs-btn'
              onClick={handleManualRefresh}
              disabled={isAnyFetching}
            >
              ↻ Refresh
            </button>
          </StatusRight>
        </HeaderTop>

        <ControlsRow>
          {currentWeekMatchups.length > 0 ? (
            <select
              className='zs-select'
              value={activeMatchupKey}
              onChange={handleMatchupPresetChange}
              aria-label='Select a Week matchup'
            >
              <option value=''>Week {currentWeek} Matchup…</option>
              {currentWeekMatchups.map((m) => (
                <option key={m.key} value={m.key}>
                  {m.label}
                </option>
              ))}
            </select>
          ) : null}

          <Select
            isMulti
            options={teamOptions}
            value={selectedOptions}
            onChange={handleTeamSelect}
            closeMenuOnSelect={false}
            placeholder='Select teams to compare live…'
            styles={selectStyles}
          />

          <select
            className='zs-select'
            value={dateOffset}
            onChange={(e) => setDateOffset(parseInt(e.target.value, 10))}
            aria-label='Game date'
          >
            <option value={0}>Today’s Games</option>
            <option value={-1}>Yesterday</option>
            <option value={-2}>2 Days Ago</option>
          </select>

          <select
            className='zs-select'
            value={eventFilter}
            onChange={(e) => setEventFilter(e.target.value)}
            aria-label='Filter play types'
          >
            <option value='all'>All Plays</option>
            <option value='scoring'>Scoring (+2/+3/FT)</option>
            <option value='stocks'>Blocks / Steals / TOs</option>
            <option value='miss'>Missed Shots</option>
          </select>

          <ToggleLabel>
            <input
              type='checkbox'
              checked={includeBench}
              onChange={(e) => setIncludeBench(e.target.checked)}
            />
            Include BN/IL
          </ToggleLabel>

          <ToggleLabel>
            <input
              type='checkbox'
              checked={hideSubs}
              onChange={(e) => setHideSubs(e.target.checked)}
            />
            Hide Subs
          </ToggleLabel>
        </ControlsRow>
      </HeaderPanel>

      {scoreboardQuery.isError ? (
        <EmptyPanel className='zs-card'>
          Could not load live NBA scoreboard from ESPN:{' '}
          {scoreboardQuery.error?.message || 'Unknown error'}
        </EmptyPanel>
      ) : selectedTeamIds.length === 0 ? (
        <EmptyPanel className='zs-card'>
          Select one or more teams from the dropdown above to view their live
          play-by-play feeds side-by-side.
        </EmptyPanel>
      ) : (
        <FeedsGrid $count={selectedTeamIds.length}>
          {selectedTeamIds.map((tid) => {
            const team = teams.find((t) => t.teamId === tid);
            const liveData = liveDataByTeamId[tid] || {
              livePlayerStats: [],
              plays: [],
              counts: { liveCount: 0, finalCount: 0, preCount: 0 },
            };
            const focusedPlayerIds = focusedPlayersByTeam[tid] || [];

            const filteredPlays = liveData.plays.filter((play) => {
              if (hideSubs && play.isSub) return false;
              if (eventFilter !== 'all' && play.category !== eventFilter) {
                return false;
              }
              if (
                focusedPlayerIds.length > 0 &&
                !play.matchedPlayers.some((p) =>
                  focusedPlayerIds.includes(String(p.playerId))
                )
              ) {
                return false;
              }
              return true;
            });

            const focusedPlayerObjs = focusedPlayerIds.length
              ? liveData.livePlayerStats.filter((p) =>
                  focusedPlayerIds.includes(String(p.playerId))
                )
              : [];

            return (
              <TeamColumn className='zs-card' key={tid}>
                <div className='zs-card-head'>
                  <TeamHeadLeft>
                    <span className='zs-card-title'>
                      {team?.fullTeamName || `Team ${tid}`}{' '}
                      <span className='subtext'>({team?.firstName || ''})</span>
                    </span>
                    <CountPills className='num'>
                      {liveData.counts.liveCount > 0 ? (
                        <MiniPill $tone='good'>
                          {liveData.counts.liveCount} Live
                        </MiniPill>
                      ) : null}
                      {liveData.counts.finalCount > 0 ? (
                        <MiniPill $tone='neutral'>
                          {liveData.counts.finalCount} Final
                        </MiniPill>
                      ) : null}
                      {liveData.counts.preCount > 0 ? (
                        <MiniPill $tone='accent'>
                          {liveData.counts.preCount} Upcoming
                        </MiniPill>
                      ) : null}
                    </CountPills>
                  </TeamHeadLeft>
                  <RemoveBtn
                    type='button'
                    onClick={() => handleRemoveTeam(tid)}
                    title='Remove team column'
                    aria-label={`Remove ${team?.fullTeamName || 'team'}`}
                  >
                    ×
                  </RemoveBtn>
                </div>

                {/* Live Player Stats Table (matches BoxScoreTable zs-dt style) */}
                <StatsTableWrap className='zs-tbl-frame-inner'>
                  {scoreboardQuery.isLoading ? (
                    <MutedNote>Loading today’s NBA slate…</MutedNote>
                  ) : liveData.livePlayerStats.length === 0 ? (
                    <MutedNote>
                      No rostered players with games on this date
                      {!includeBench ? ' (try checking Include BN/IL)' : ''}.
                    </MutedNote>
                  ) : (
                    (() => {
                      const totals = summarizeLiveTotals(
                        liveData.livePlayerStats
                      );
                      const priorWeek = summarizePriorWeekTotals(
                        rosterByTeamId[tid] || [],
                        dailyBoxScores,
                        selectedDateIso,
                        selectedWeekRange
                      );
                      const totalKey = `${dateParam}:${tid}:total`;
                      const totalDeltas = statDeltas[totalKey] || {};

                      let weekImpact = null;
                      if (totals.activeCount > 0 && priorWeek) {
                        const isFirstDay = priorWeek.priorDaysCount === 0;
                        const newFgm = priorWeek.fgm + totals.fgm;
                        const newFga = priorWeek.fga + totals.fga;
                        const newFtm = priorWeek.ftm + totals.ftm;
                        const newFta = priorWeek.fta + totals.fta;
                        const newFgPer = newFga > 0 ? newFgm / newFga : null;
                        const newFtPer = newFta > 0 ? newFtm / newFta : null;

                        const fgPerDiff =
                          newFgPer == null
                            ? null
                            : priorWeek.fgPer == null
                            ? newFgPer
                            : newFgPer - priorWeek.fgPer;
                        const ftPerDiff =
                          newFtPer == null
                            ? null
                            : priorWeek.ftPer == null
                            ? newFtPer
                            : newFtPer - priorWeek.ftPer;

                        const fgScale = isFirstDay ? 0.5 : 0.04;
                        const ftScale = isFirstDay ? 0.8 : 0.06;

                        const catDiffs = [
                          { key: 'fgPer', val: fgPerDiff, scale: fgScale, inverse: false },
                          { key: 'ftPer', val: ftPerDiff, scale: ftScale, inverse: false },
                          { key: 'tpm', val: totals.tpm, scale: 8, inverse: false },
                          { key: 'reb', val: totals.reb, scale: 25, inverse: false },
                          { key: 'ast', val: totals.ast, scale: 15, inverse: false },
                          { key: 'stl', val: totals.stl, scale: 5, inverse: false },
                          { key: 'blk', val: totals.blk, scale: 5, inverse: false },
                          { key: 'to', val: totals.to, scale: 12, inverse: true },
                          { key: 'pts', val: totals.pts, scale: 60, inverse: false },
                        ];

                        const bgMap = {};
                        catDiffs.forEach((c) => {
                          if (c.val == null) {
                            bgMap[c.key] = NEUT_BG;
                          } else if (isFirstDay) {
                            bgMap[c.key] =
                              c.val === 0
                                ? TIE_BG
                                : c.inverse
                                ? getHSLColor(c.val, -c.scale, c.scale, true)
                                : WIN_BG;
                          } else {
                            bgMap[c.key] = getHSLColor(
                              c.val,
                              -c.scale,
                              c.scale,
                              c.inverse
                            );
                          }
                        });

                        const newFgPctStr =
                          newFgPer != null
                            ? newFgPer.toFixed(3).replace(/^0/, '')
                            : '—';
                        const newFtPctStr =
                          newFtPer != null
                            ? newFtPer.toFixed(3).replace(/^0/, '')
                            : '—';

                        weekImpact = {
                          label: priorWeek.weekNum
                            ? `Wk ${priorWeek.weekNum} +/-`
                            : 'Week +/-',
                          subLabel: isFirstDay
                            ? 'Day 1 of week'
                            : `Wk FG ${newFgPctStr} · FT ${newFtPctStr}`,
                          labelBg:
                            isFirstDay ||
                            ((fgPerDiff ?? 0) >= 0 && (ftPerDiff ?? 0) >= 0)
                              ? WIN_BG
                              : (fgPerDiff ?? 0) < 0 && (ftPerDiff ?? 0) < 0
                              ? LOSS_BG
                              : TIE_BG,
                          min: totals.min,
                          fgPer: fgPerDiff,
                          ftPer: ftPerDiff,
                          tpm: totals.tpm,
                          reb: totals.reb,
                          ast: totals.ast,
                          stl: totals.stl,
                          blk: totals.blk,
                          to: totals.to,
                          pts: totals.pts,
                          bgMap,
                        };
                      }

                      const renderStatTd = (
                        val,
                        delta,
                        baseBg,
                        isBold = false
                      ) => {
                        const cellBg = delta
                          ? delta.tone === 'good'
                            ? '#dcfce7'
                            : '#fee2e2'
                          : baseBg;
                        return (
                          <StatTd
                            style={{
                              background: cellBg,
                              fontWeight: isBold ? 600 : undefined,
                            }}
                          >
                            <span>{val}</span>
                            {delta ? (
                              <DeltaBadge
                                key={delta.seq}
                                $tone={delta.tone}
                                className='num'
                              >
                                {delta.label}
                              </DeltaBadge>
                            ) : null}
                          </StatTd>
                        );
                      };

                      const renderShotTd = (made, att, delta, baseBg) => {
                        const cellBg = delta
                          ? delta.tone === 'good'
                            ? '#dcfce7'
                            : '#fee2e2'
                          : baseBg;
                        return (
                          <StatTd style={{ background: cellBg }}>
                            <ShotCell>
                              <ShotMain>
                                <span>{fmtShotPct(made, att)}</span>
                                {delta?.pctLabel ? (
                                  <DeltaBadge
                                    key={`pct-${delta.seq}`}
                                    $tone={delta.pctTone}
                                    className='num'
                                  >
                                    {delta.pctLabel}
                                  </DeltaBadge>
                                ) : null}
                              </ShotMain>
                              <ShotFrac className='num'>
                                <span>
                                  {made}/{att}
                                </span>
                                {delta?.label ? (
                                  <SubDeltaBadge
                                    key={`frac-${delta.seq}`}
                                    $tone={delta.tone}
                                    className='num'
                                  >
                                    {delta.label}
                                  </SubDeltaBadge>
                                ) : null}
                              </ShotFrac>
                            </ShotCell>
                          </StatTd>
                        );
                      };

                      return (
                        <table className='zs-dt'>
                          <thead>
                            <tr>
                              <th className='l'>Player</th>
                              <th>MIN</th>
                              <th>FG%</th>
                              <th>FT%</th>
                              <th>3PM</th>
                              <th>REB</th>
                              <th>AST</th>
                              <th>STL</th>
                              <th>BLK</th>
                              <th>TO</th>
                              <th>PTS</th>
                            </tr>
                          </thead>
                          <tbody>
                            {totals.activeCount > 0 ? (
                              <TotalRow $hasDiff={Boolean(weekImpact)}>
                                <td className='l'>Today Total</td>
                                <td>{totals.min}</td>
                                {renderShotTd(
                                  totals.fgm,
                                  totals.fga,
                                  totalDeltas.fg
                                )}
                                {renderShotTd(
                                  totals.ftm,
                                  totals.fta,
                                  totalDeltas.ft
                                )}
                                {renderStatTd(totals.tpm, totalDeltas.tpm)}
                                {renderStatTd(totals.reb, totalDeltas.reb)}
                                {renderStatTd(totals.ast, totalDeltas.ast)}
                                {renderStatTd(totals.stl, totalDeltas.stl)}
                                {renderStatTd(totals.blk, totalDeltas.blk)}
                                {renderStatTd(totals.to, totalDeltas.to)}
                                {renderStatTd(totals.pts, totalDeltas.pts, undefined, true)}
                              </TotalRow>
                            ) : null}
                            {weekImpact ? (
                              <PrevDiffRow>
                                <td
                                  className='l'
                                  style={{ background: weekImpact.labelBg }}
                                  title='Today’s impact relative to prior cumulative weekly stats'
                                >
                                  {weekImpact.label}
                                  <TotalPct className='num'>
                                    {weekImpact.subLabel}
                                  </TotalPct>
                                </td>
                                <td style={{ background: NEUT_BG }}>
                                  {fmtSignedInt(weekImpact.min)}
                                </td>
                                <td style={{ background: weekImpact.bgMap.fgPer }}>
                                  {fmtSignedPct(weekImpact.fgPer)}
                                </td>
                                <td style={{ background: weekImpact.bgMap.ftPer }}>
                                  {fmtSignedPct(weekImpact.ftPer)}
                                </td>
                                <td style={{ background: weekImpact.bgMap.tpm }}>
                                  {fmtSignedInt(weekImpact.tpm)}
                                </td>
                                <td style={{ background: weekImpact.bgMap.reb }}>
                                  {fmtSignedInt(weekImpact.reb)}
                                </td>
                                <td style={{ background: weekImpact.bgMap.ast }}>
                                  {fmtSignedInt(weekImpact.ast)}
                                </td>
                                <td style={{ background: weekImpact.bgMap.stl }}>
                                  {fmtSignedInt(weekImpact.stl)}
                                </td>
                                <td style={{ background: weekImpact.bgMap.blk }}>
                                  {fmtSignedInt(weekImpact.blk)}
                                </td>
                                <td style={{ background: weekImpact.bgMap.to }}>
                                  {fmtSignedInt(weekImpact.to)}
                                </td>
                                <td style={{ background: weekImpact.bgMap.pts }}>
                                  {fmtSignedInt(weekImpact.pts)}
                                </td>
                              </PrevDiffRow>
                            ) : null}
                            {liveData.livePlayerStats.map((ps) => {
                              const isSelected = focusedPlayerIds.includes(
                                String(ps.playerId)
                              );
                              const s = ps.stats;
                              const [fgMade, fgAtt] = parseMadeAtt(s?.FG);
                              const [ftMade, ftAtt] = parseMadeAtt(s?.FT);
                              const [threeMade] = parseMadeAtt(s?.['3PT']);
                              const rowBg = isSelected
                                ? 'var(--dt-sel-bg)'
                                : undefined;
                              const pKey = `${dateParam}:${tid}:p:${ps.playerId}`;
                              const pDeltas = statDeltas[pKey] || {};

                              return (
                                <tr
                                  key={ps.playerId}
                                  className='clickable'
                                  onClick={() =>
                                    toggleFocusPlayer(tid, String(ps.playerId))
                                  }
                                  title='Click to filter play-by-play to this player'
                                >
                                  <td
                                    className='l'
                                    style={{ background: rowBg }}
                                  >
                                    <PlayerCell>
                                      <PlayerNameLine>
                                        <span>{ps.playerName}</span>
                                        {ps.isBenchOrIr ? (
                                          <SlotTag>BN/IL</SlotTag>
                                        ) : null}
                                      </PlayerNameLine>
                                      <GameSubLine
                                        $state={ps.gameState}
                                        className='num'
                                      >
                                        {ps.matchupLabel} · {ps.gameDetail}
                                      </GameSubLine>
                                    </PlayerCell>
                                  </td>
                                  {s ? (
                                    <>
                                      <td style={{ background: rowBg }}>
                                        {s.MIN || 0}
                                      </td>
                                      {renderShotTd(
                                        fgMade,
                                        fgAtt,
                                        pDeltas.fg,
                                        rowBg
                                      )}
                                      {renderShotTd(
                                        ftMade,
                                        ftAtt,
                                        pDeltas.ft,
                                        rowBg
                                      )}
                                      {renderStatTd(
                                        threeMade,
                                        pDeltas.tpm,
                                        rowBg
                                      )}
                                      {renderStatTd(
                                        s.REB || 0,
                                        pDeltas.reb,
                                        rowBg
                                      )}
                                      {renderStatTd(
                                        s.AST || 0,
                                        pDeltas.ast,
                                        rowBg
                                      )}
                                      {renderStatTd(
                                        s.STL || 0,
                                        pDeltas.stl,
                                        rowBg
                                      )}
                                      {renderStatTd(
                                        s.BLK || 0,
                                        pDeltas.blk,
                                        rowBg
                                      )}
                                      {renderStatTd(
                                        s.TO || 0,
                                        pDeltas.to,
                                        rowBg
                                      )}
                                      {renderStatTd(
                                        s.PTS || 0,
                                        pDeltas.pts,
                                        rowBg,
                                        true
                                      )}
                                    </>
                                  ) : (
                                    <td
                                      colSpan={10}
                                      style={{
                                        background: rowBg || 'var(--dt-neut-bg)',
                                        color: '#64748b',
                                        fontSize: '11px',
                                      }}
                                    >
                                      {ps.didNotPlay
                                        ? ps.reason || 'DNP / Inactive'
                                        : 'Tip-off upcoming'}
                                    </td>
                                  )}
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      );
                    })()
                  )}
                </StatsTableWrap>

                {/* Active player filter banner */}
                {focusedPlayerObjs.length > 0 ? (
                  <FilterBanner>
                    <FilterChips>
                      <span>Filtering:</span>
                      {focusedPlayerObjs.map((fp) => (
                        <FilterChip
                          key={fp.playerId}
                          type='button'
                          onClick={() =>
                            toggleFocusPlayer(tid, String(fp.playerId))
                          }
                          title={`Remove ${fp.playerName} from filter`}
                        >
                          {fp.playerName} ×
                        </FilterChip>
                      ))}
                    </FilterChips>
                    <ClearLink
                      type='button'
                      onClick={() => toggleFocusPlayer(tid, null)}
                    >
                      Show all
                    </ClearLink>
                  </FilterBanner>
                ) : null}

                {/* Play-by-Play Feed */}
                <FeedList>
                  {filteredPlays.length === 0 ? (
                    <EmptyFeed>
                      {gamesToFetch.length === 0 && !scoreboardQuery.isLoading
                        ? 'No started games yet for this team today.'
                        : isAnyFetching && liveData.plays.length === 0
                        ? 'Loading play-by-play…'
                        : 'No matching plays yet.'}
                    </EmptyFeed>
                  ) : (
                    filteredPlays.slice(0, 150).map((play) => (
                      <PlayItem key={play.id} $live={play.gameState === 'in'}>
                        <PlayMeta className='num'>
                          <ClockTag>
                            {play.periodLabel} {play.clock}
                          </ClockTag>
                          <ScoreTag>{play.scoreLine}</ScoreTag>
                          <TagGroup>
                            {play.tags.map((tg, i) => (
                              <EventTag key={i} $tone={tg.tone}>
                                {tg.label}
                              </EventTag>
                            ))}
                          </TagGroup>
                        </PlayMeta>
                        <PlayText>
                          {renderHighlightedPlayText(
                            play.text,
                            play.matchedPlayers
                          )}
                        </PlayText>
                      </PlayItem>
                    ))
                  )}
                </FeedList>
              </TeamColumn>
            );
          })}
        </FeedsGrid>
      )}
    </Stack>
  );
}

const pulse = keyframes`
  0% { opacity: 1; }
  50% { opacity: 0.35; }
  100% { opacity: 1; }
`;

const Stack = styled.div`
  display: flex;
  flex-direction: column;
  gap: 14px;
`;

const HeaderPanel = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 10px 14px;
`;

const HeaderTop = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
`;

const TitleGroup = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
`;

const LiveBadge = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 7px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.04em;
  background: var(--good-bg);
  color: var(--good-text);
  border-radius: 999px;
`;

const PulseDot = styled.span`
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: currentColor;
  animation: ${pulse} 1.4s ease-in-out infinite;
`;

const StatusBadge = styled.span`
  padding: 2px 7px;
  font-size: 11px;
  font-weight: 600;
  background: var(--surface-2);
  color: var(--muted);
  border: 1px solid var(--border);
  border-radius: 999px;
`;

const StatusRight = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
`;

const UpdatedText = styled.span`
  font-size: 11.5px;
`;

const ControlsRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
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

const EmptyPanel = styled.div`
  padding: 24px 16px;
  text-align: center;
  color: var(--muted);
  font-size: 13px;
`;

const FeedsGrid = styled.div`
  display: grid;
  grid-template-columns: ${(props) =>
    props.$count === 1
      ? 'minmax(0, 1fr)'
      : props.$count === 2
      ? 'repeat(2, minmax(0, 1fr))'
      : 'repeat(auto-fit, minmax(340px, 1fr))'};
  gap: 14px;
  align-items: start;

  @media (max-width: 820px) {
    grid-template-columns: 1fr;
  }
`;

const TeamColumn = styled.div`
  display: flex;
  flex-direction: column;
  min-width: 0;
`;

const TeamHeadLeft = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-width: 0;
`;

const CountPills = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 4px;
`;

const MiniPill = styled.span`
  font-size: 10.5px;
  font-weight: 600;
  padding: 1px 6px;
  border-radius: 999px;
  background: ${(props) =>
    props.$tone === 'good'
      ? 'var(--good-bg)'
      : props.$tone === 'accent'
      ? 'var(--accent-soft)'
      : 'var(--surface)'};
  color: ${(props) =>
    props.$tone === 'good'
      ? 'var(--good-text)'
      : props.$tone === 'accent'
      ? 'var(--accent-text)'
      : 'var(--muted)'};
  border: 1px solid var(--border-soft);
`;

const RemoveBtn = styled.button`
  background: transparent;
  border: none;
  color: var(--muted);
  font-size: 17px;
  line-height: 1;
  padding: 2px 6px;
  cursor: pointer;
  border-radius: 4px;

  &:hover {
    color: var(--text);
    background: var(--border-soft);
  }
`;

const StatsTableWrap = styled.div`
  border-bottom: 1.5px solid var(--border);
  max-height: 290px;
  overflow: auto;
  overscroll-behavior-y: auto;
  -webkit-overflow-scrolling: touch;

  @media (max-width: 768px) {
    max-height: none;
    overflow-x: auto;
    overflow-y: visible;
  }
`;

const PlayerCell = styled.div`
  display: flex;
  flex-direction: column;
  gap: 1px;
  padding: 1px 0;
  min-width: 0;
  max-width: 100%;
`;

const PlayerNameLine = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-weight: 500;
  color: #0f172a;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;

  > span:first-child {
    overflow: hidden;
    text-overflow: ellipsis;
  }
`;

const SlotTag = styled.span`
  font-size: 9.5px;
  font-weight: 600;
  padding: 0 3px;
  background: #e2e8f0;
  color: #475569;
  border: 1px solid #cbd5e1;
  flex-shrink: 0;
`;

const GameSubLine = styled.span`
  font-size: 10.5px;
  font-weight: ${(props) => (props.$state === 'in' ? 600 : 400)};
  color: ${(props) => (props.$state === 'in' ? '#15803d' : '#64748b')};
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
`;

const deltaPop = keyframes`
  0% {
    opacity: 0;
    transform: translateY(3px) scale(0.92);
  }
  12% {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
  80% {
    opacity: 1;
  }
  100% {
    opacity: 0;
  }
`;

const StatTd = styled.td`
  transition: background-color 0.35s ease;
`;

const ShotCell = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  line-height: 1.15;
`;

const ShotMain = styled.div`
  display: inline-flex;
  align-items: center;
`;

const ShotFrac = styled.span`
  display: inline-flex;
  align-items: center;
  font-size: 9.5px;
  font-weight: 400;
  color: #64748b;
`;

const SubDeltaBadge = styled.span`
  display: inline-block;
  margin-left: 3px;
  font-size: 9px;
  font-weight: 700;
  line-height: 1;
  color: ${(props) => (props.$tone === 'good' ? '#15803d' : '#dc2626')};
  animation: ${deltaPop} 5s ease forwards;
`;

const DeltaBadge = styled.span`
  display: inline-block;
  margin-left: 3px;
  font-size: 10px;
  font-weight: 700;
  line-height: 1;
  color: ${(props) => (props.$tone === 'good' ? '#15803d' : '#dc2626')};
  animation: ${deltaPop} 5s ease forwards;
`;

const TotalRow = styled.tr`
  td {
    background: var(--dt-neut-bg);
    border-bottom: ${(props) =>
      props.$hasDiff
        ? '1px solid var(--dt-pair-border)'
        : '2px solid var(--dt-pair-border)'};
    font-weight: 600;
    color: #0f172a;
  }
`;

const TotalPct = styled.div`
  font-size: 10px;
  font-weight: 500;
  color: #475569;
`;

const PrevDiffRow = styled.tr`
  td {
    border-bottom: 2px solid var(--dt-pair-border);
    font-weight: 500;
    color: #0f172a;
  }
`;

const FilterBanner = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 5px 10px;
  background: var(--accent-soft);
  color: var(--accent-text);
  font-size: 11.5px;
  border-bottom: 1px solid var(--border);
`;

const FilterChips = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
`;

const FilterChip = styled.button`
  background: var(--surface);
  color: var(--accent-text);
  border: 1px solid var(--accent);
  border-radius: 3px;
  font-family: inherit;
  font-size: 11px;
  font-weight: 600;
  padding: 1px 6px;
  cursor: pointer;

  &:hover {
    background: var(--accent);
    color: #ffffff;
  }
`;

const ClearLink = styled.button`
  background: transparent;
  border: none;
  color: var(--accent-text);
  font-weight: 600;
  font-size: 11.5px;
  text-decoration: underline;
  cursor: pointer;
  padding: 0;
`;

const FeedList = styled.div`
  display: flex;
  flex-direction: column;
  max-height: 520px;
  overflow-y: auto;
  overscroll-behavior-y: auto;
  -webkit-overflow-scrolling: touch;
  touch-action: pan-y;
  background: var(--surface);
`;

const PlayItem = styled.div`
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 7px 10px;
  border-bottom: 1px solid var(--border-soft);

  &:nth-child(even) {
    background: var(--zebra);
  }

  &:last-child {
    border-bottom: none;
  }
`;

const PlayMeta = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 11px;
`;

const ClockTag = styled.span`
  font-weight: 700;
  color: var(--text);
`;

const ScoreTag = styled.span`
  color: var(--muted);
`;

const TagGroup = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-left: auto;
`;

const EventTag = styled.span`
  font-size: 10px;
  font-weight: 700;
  padding: 1px 5px;
  border-radius: 3px;
  background: ${(props) =>
    props.$tone === 'good'
      ? 'var(--good-bg)'
      : props.$tone === 'bad'
      ? 'var(--bad-bg)'
      : props.$tone === 'accent'
      ? 'var(--accent-soft)'
      : 'var(--surface-2)'};
  color: ${(props) =>
    props.$tone === 'good'
      ? 'var(--good-text)'
      : props.$tone === 'bad'
      ? 'var(--bad-text)'
      : props.$tone === 'accent'
      ? 'var(--accent-text)'
      : 'var(--muted)'};
`;

const PlayText = styled.div`
  font-size: 12.5px;
  line-height: 1.35;
  color: var(--text-2);

  strong {
    color: var(--text);
    font-weight: 600;
  }
`;

const MutedNote = styled.div`
  padding: 12px 10px;
  font-size: 12px;
  color: var(--muted);
`;

const EmptyFeed = styled.div`
  padding: 24px 12px;
  text-align: center;
  font-size: 12.5px;
  color: var(--muted);
`;

export default LiveFeedContainer;

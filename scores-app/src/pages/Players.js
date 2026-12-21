import React, { useContext, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useQueryClient, useIsFetching } from 'react-query';
import styled from 'styled-components';

import Layout from '../components/Layout';
import LeagueContext from '../components/LeagueContext';
import LoadingIcon from '../components/LoadingIcon';
import {
  buildOwnershipLookups,
  extractNightlyByDate,
  formatShortDate,
  normName,
} from '../utils/playerDataUtils';

const Z_CATS = [
  { espnId: '19', label: 'FG%', digits: 3 },
  { espnId: '20', label: 'FT%', digits: 3 },
  { espnId: '17', label: '3PM', digits: 1 },
  { espnId: '6', label: 'REB', digits: 1 },
  { espnId: '3', label: 'AST', digits: 1 },
  { espnId: '2', label: 'STL', digits: 1 },
  { espnId: '1', label: 'BLK', digits: 1 },
  { espnId: '11', label: 'TO', digits: 1 },
  { espnId: '0', label: 'PTS', digits: 1 },
];

const SPLIT_CATS = [
  { espnId: '19', label: 'FG%', pct: true },
  { espnId: '20', label: 'FT%', pct: true },
  { espnId: '17', label: '3PM' },
  { espnId: '0', label: 'PTS' },
  { espnId: '6', label: 'REB' },
  { espnId: '3', label: 'AST' },
  { espnId: '2', label: 'STL' },
  { espnId: '1', label: 'BLK' },
  { espnId: '11', label: 'TO' },
];

function zClass(v) {
  if (typeof v !== 'number' || Number.isNaN(v)) return 'z-zero';
  if (v >= 1.2) return 'z-pos-hi';
  if (v > 0) return 'z-pos-lo';
  if (v <= -1.2) return 'z-neg-hi';
  if (v < 0) return 'z-neg-lo';
  return 'z-zero';
}

function fmtSplitVal(stats, cat) {
  const v = stats?.[cat.espnId];
  if (typeof v !== 'number' || Number.isNaN(v)) return '—';
  if (cat.pct) return v.toFixed(3).replace(/^0/, '');
  return v.toFixed(1);
}

function Players(props) {
  const location = useLocation();
  const { leagueState } = useContext(LeagueContext);
  const leagueKey = leagueState[0];
  const leagueYear = leagueKey[1];

  const queryClient = useQueryClient();
  const data = queryClient.getQueryData(leagueKey);
  const commonData = queryClient.getQueryData([leagueYear, 'common']);

  const isFetching = useIsFetching() > 0;
  const isLoading =
    data === undefined || commonData === undefined || isFetching;

  const [viewTab, setViewTab] = useState('nightly');
  const [teamFilter, setTeamFilter] = useState('all');
  const [posFilter, setPosFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [dateIdx, setDateIdx] = useState(-1);
  const [nightSort, setNightSort] = useState({ key: 'gs', asc: false });
  const [poolSort, setPoolSort] = useState({ key: 'rk', asc: true });
  const [projSort, setProjSort] = useState({ key: 'rk', asc: true });
  const [projMode, setProjMode] = useState('espn');
  const [selectedNorm, setSelectedNorm] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const { lookups, dates, byDate, poolList, fantasyTeams, nbaTeams } = useMemo(() => {
    if (!data || !commonData) {
      return {
        lookups: null,
        dates: [],
        byDate: {},
        poolList: [],
        fantasyTeams: [],
        nbaTeams: [],
      };
    }
    const lkp = buildOwnershipLookups(data);
    const nightly = extractNightlyByDate(commonData, data, lkp);
    const nbaSet = new Set();
    const pool = Object.values(lkp.playerById).map((p) => {
      if (p.nbaTeam) nbaSet.add(p.nbaTeam);
      const sr = p.statRatingsSeason || {};
      const zVals = Z_CATS.map((c) =>
        typeof sr[c.espnId] === 'number' ? sr[c.espnId] : 0
      );
      const all =
        typeof p.totalRatingSeason === 'number'
          ? p.totalRatingSeason
          : zVals.reduce((a, b) => a + b, 0);
      return {
        id: String(p.playerId),
        norm: normName(p.playerName),
        name: p.playerName,
        nbaTeam: p.nbaTeam,
        posList: p.posList || [],
        positions: p.positions,
        teamId: p.teamId || 0,
        owner: p.owner,
        teamName: p.teamName,
        isFA: p.isFA,
        rk: p.totalRankingSeason ? Math.round(p.totalRankingSeason) : 999,
        zVals,
        all,
        proj: p.statsProjected || null,
        player: p,
      };
    });
    const teamsSorted = [...(data.teams || [])].sort(
      (a, b) => (a.seed || a.teamId) - (b.seed || b.teamId)
    );
    return {
      lookups: lkp,
      dates: nightly.dates,
      byDate: nightly.byDate,
      poolList: pool,
      fantasyTeams: teamsSorted,
      nbaTeams: Array.from(nbaSet).sort(),
    };
  }, [data, commonData]);

  // Compute upcoming NBA game counts per team for Rest of Week & Next 7 Days projections
  const teamGamesMap = useMemo(() => {
    const restWeek = {};
    const next7 = {};
    const sched = commonData?.nbaSchedule;
    if (!Array.isArray(sched) || !sched.length) return { restWeek, next7 };

    const now = new Date();
    const toISO = (d) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
    const todayIso = toISO(now);
    const next7EndDate = new Date(now);
    next7EndDate.setDate(next7EndDate.getDate() + 6);
    const next7EndIso = toISO(next7EndDate);

    const curWeek = String(data?.settings?.[0]?.currentWeek || '');
    const weekRange = commonData?.matchupsSchedule?.yahoo?.[curWeek];
    const weekEndIso = Array.isArray(weekRange) ? weekRange[1] : next7EndIso;

    sched.forEach((g) => {
      const dt = g?.date;
      if (!dt || dt < todayIso) return;
      const teams = g.teams || [];
      if (dt <= weekEndIso) {
        teams.forEach((t) => {
          restWeek[t] = (restWeek[t] || 0) + 1;
        });
      }
      if (dt <= next7EndIso) {
        teams.forEach((t) => {
          next7[t] = (next7[t] || 0) + 1;
        });
      }
    });

    return { restWeek, next7 };
  }, [commonData, data]);

  // Sync query string params (e.g. from Home's View all -> or player click)
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const viewParam = params.get('view');
    const faParam = params.get('fa');
    const sortParam = params.get('sort');
    const dirParam = params.get('dir');
    const playerParam = params.get('player');

    if (viewParam === 'pool' || viewParam === 'nightly' || viewParam === 'proj') {
      setViewTab(viewParam);
    }
    if (faParam === '1') setTeamFilter('fa');
    else if (faParam === '0') setTeamFilter('all');

    if (sortParam) {
      setNightSort({ key: sortParam, asc: dirParam === 'asc' });
    }
    if (playerParam) {
      setSelectedNorm(normName(playerParam));
      if (window.innerWidth < 1024) setDrawerOpen(true);
    }
  }, [location.search]);

  const effectiveDateIdx =
    dates.length === 0
      ? -1
      : dateIdx < 0 || dateIdx >= dates.length
      ? dates.length - 1
      : dateIdx;
  const activeDate = effectiveDateIdx >= 0 ? dates[effectiveDateIdx] : null;
  const nightlyStats = useMemo(
    () => (activeDate ? byDate[activeDate]?.stats || [] : []),
    [activeDate, byDate]
  );

  const matchesFilters = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (p) => {
      if (teamFilter === 'fa' && !p.isFA) return false;
      if (teamFilter === 'rostered' && p.isFA) return false;
      if (teamFilter.startsWith('team:')) {
        const targetId = Number(teamFilter.slice(5));
        if (p.teamId !== targetId) return false;
      } else if (teamFilter.startsWith('nba:')) {
        const targetNba = teamFilter.slice(4);
        if (p.nbaTeam !== targetNba) return false;
      }
      if (posFilter !== 'all') {
        const list = p.posList || [];
        if (!list.includes(posFilter)) return false;
      }
      if (q) {
        const hit =
          (p.name || '').toLowerCase().includes(q) ||
          (p.owner || '').toLowerCase().includes(q) ||
          (p.teamName || '').toLowerCase().includes(q) ||
          (p.nbaTeam || '').toLowerCase().includes(q) ||
          (p.positions || '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    };
  }, [teamFilter, posFilter, search]);

  const filteredNightly = useMemo(() => {
    const list = nightlyStats.filter(matchesFilters);
    const { key, asc } = nightSort;
    list.sort((a, b) => {
      const va = a[key];
      const vb = b[key];
      if (typeof va === 'string') {
        return asc ? va.localeCompare(vb) : vb.localeCompare(va);
      }
      return asc ? va - vb : vb - va;
    });
    return list;
  }, [nightlyStats, matchesFilters, nightSort]);

  const filteredPool = useMemo(() => {
    const list = poolList.filter(matchesFilters);
    const { key, asc } = poolSort;
    list.sort((a, b) => {
      const va = typeof key === 'number' ? a.zVals[key] : a[key];
      const vb = typeof key === 'number' ? b.zVals[key] : b[key];
      if (typeof va === 'string') {
        return asc ? va.localeCompare(vb) : vb.localeCompare(va);
      }
      return asc ? va - vb : vb - va;
    });
    return list;
  }, [poolList, matchesFilters, poolSort]);

  const isScheduleProj = projMode === 'restWeek' || projMode === 'next7';

  const filteredProj = useMemo(() => {
    const sourceKeyMap = {
      espn: 'statsProjected',
      season: 'statsSeason',
      last30: 'statsLast30',
      last15: 'statsLast15',
      last7: 'statsLast7',
    };

    const list = poolList
      .filter(matchesFilters)
      .map((p) => {
        const base =
          projMode === 'restWeek' || projMode === 'next7'
            ? p.player?.statsProjected || p.player?.statsSeason
            : p.player?.[sourceKeyMap[projMode]];
        if (!base) return null;

        let gp = null;
        let stats = base;
        if (projMode === 'restWeek' || projMode === 'next7') {
          gp =
            (projMode === 'restWeek'
              ? teamGamesMap.restWeek[p.nbaTeam]
              : teamGamesMap.next7[p.nbaTeam]) || 0;
          stats = {};
          Object.entries(base).forEach(([k, v]) => {
            if (k === '19' || k === '20' || k === '40') {
              stats[k] = v;
            } else {
              stats[k] = typeof v === 'number' ? v * gp : v;
            }
          });
        }

        return { ...p, gp, projStats: stats };
      })
      .filter(Boolean);

    const { key, asc } = projSort;
    list.sort((a, b) => {
      const va =
        key === 'rk' || key === 'name' || key === 'gp'
          ? a[key] ?? -999
          : Number(a.projStats?.[key] ?? -999);
      const vb =
        key === 'rk' || key === 'name' || key === 'gp'
          ? b[key] ?? -999
          : Number(b.projStats?.[key] ?? -999);
      if (typeof va === 'string') {
        return asc ? va.localeCompare(vb) : vb.localeCompare(va);
      }
      return asc ? va - vb : vb - va;
    });
    return list;
  }, [poolList, matchesFilters, projSort, projMode, teamGamesMap]);

  // Resolve currently selected player for Profile Card
  const activeProfile = useMemo(() => {
    const fallbackNorm =
      selectedNorm ||
      filteredNightly[0]?.norm ||
      filteredPool[0]?.norm ||
      null;
    if (!fallbackNorm || !lookups) return null;

    const pObj = lookups.playerByNormName[fallbackNorm] || null;
    const nightEntry =
      nightlyStats.find((n) => n.norm === fallbackNorm) || null;

    // Recent Game Scores across available dates in common.messageboard
    const recentGS = [];
    dates.forEach((dt) => {
      const found = (byDate[dt]?.stats || []).find(
        (s) => s.norm === fallbackNorm
      );
      if (found) recentGS.push({ date: formatShortDate(dt), gs: found.gs });
    });

    const sr = pObj?.statRatingsSeason || {};
    const zVals = Z_CATS.map((c) =>
      typeof sr[c.espnId] === 'number' ? sr[c.espnId] : 0
    );
    const totalZ =
      typeof pObj?.totalRatingSeason === 'number'
        ? pObj.totalRatingSeason
        : zVals.reduce((a, b) => a + b, 0);

    return {
      norm: fallbackNorm,
      name: pObj?.playerName || nightEntry?.name || 'Player',
      nbaTeam: pObj?.nbaTeam || nightEntry?.nbaTeam || '',
      positions: pObj?.positions || '',
      rk: pObj?.totalRankingSeason ? Math.round(pObj.totalRankingSeason) : null,
      owner: pObj?.owner || nightEntry?.owner || 'FA',
      teamName: pObj?.teamName || nightEntry?.teamName || 'Free Agent',
      isFA: pObj ? pObj.isFA : nightEntry?.isFA ?? true,
      injuryStatus: pObj?.injuryStatus,
      night: nightEntry,
      splits: [
        { label: 'Season', stats: pObj?.statsSeason },
        { label: 'Last 15', stats: pObj?.statsLast15 },
        { label: 'Last 7', stats: pObj?.statsLast7 },
        { label: 'ESPN Proj', stats: pObj?.statsProjected },
      ],
      zVals,
      totalZ,
      recentGS: recentGS.slice(-4).reverse(),
    };
  }, [selectedNorm, filteredNightly, filteredPool, lookups, nightlyStats, dates, byDate]);

  const handleSelectRow = (norm) => {
    setSelectedNorm(norm);
    if (window.innerWidth < 1024) setDrawerOpen(true);
  };

  const toggleNightSort = (key) => {
    setNightSort((prev) =>
      prev.key === key ? { key, asc: !prev.asc } : { key, asc: key === 'name' }
    );
  };

  const togglePoolSort = (key) => {
    setPoolSort((prev) =>
      prev.key === key
        ? { key, asc: !prev.asc }
        : { key, asc: key === 'rk' || key === 'name' }
    );
  };

  const toggleProjSort = (key) => {
    setProjSort((prev) =>
      prev.key === key
        ? { key, asc: !prev.asc }
        : { key, asc: key === 'rk' || key === 'name' || key === '11' }
    );
  };

  const nArrow = (k) =>
    nightSort.key === k ? (
      <SortArrow>{nightSort.asc ? '▲' : '▼'}</SortArrow>
    ) : null;
  const pArrow = (k) =>
    poolSort.key === k ? (
      <SortArrow>{poolSort.asc ? '▲' : '▼'}</SortArrow>
    ) : null;
  const prArrow = (k) =>
    projSort.key === k ? (
      <SortArrow>{projSort.asc ? '▲' : '▼'}</SortArrow>
    ) : null;

  const renderProfileCard = (showClose) => {
    if (!activeProfile) return null;
    const p = activeProfile;
    const n = p.night;

    return (
      <div className='zs-card'>
        <ProfileHead>
          <div>
            <ProfileName>
              {p.name}
              {p.injuryStatus === 'OUT' ? <OutBadge>OUT</OutBadge> : null}
            </ProfileName>
            <ProfileMeta className='subtext'>
              {[p.nbaTeam, p.positions, p.rk ? `Rank #${p.rk}` : null]
                .filter(Boolean)
                .join(' · ')}
              {' · '}
              <OwnerAccent>
                {p.isFA ? 'Free Agent' : `${p.teamName} (${p.owner})`}
              </OwnerAccent>
            </ProfileMeta>
          </div>
          {showClose ? (
            <button
              type='button'
              className='zs-btn'
              onClick={() => setDrawerOpen(false)}
              aria-label='Close profile'
            >
              ✕
            </button>
          ) : null}
        </ProfileHead>

        <ProfileBody>
          {n ? (
            <div>
              <ProfileSectionHead>
                <SmallCap className='subtext'>
                  Last Night{activeDate ? ` (${formatShortDate(activeDate)})` : ''}
                </SmallCap>
                <span
                  className={`zs-pill num ${
                    n.gs >= 12 ? 'zs-pill-g' : 'zs-pill-r'
                  }`}
                >
                  GS {n.gs.toFixed(1)}
                </span>
              </ProfileSectionHead>
              <NightBox className='num'>
                {n.pts} PTS · {n.rebs} REB · {n.asts} AST · {n.stls} STL ·{' '}
                {n.blks} BLK · {n.threes} 3PM · {n.tos} TO · FG {n.fg} · FT{' '}
                {n.ft} ({n.mins}m)
              </NightBox>
            </div>
          ) : null}

          <div>
            <SmallCap className='subtext' style={{ marginBottom: 5 }}>
              Per-Game Averages
            </SmallCap>
            <ProfileTableWrap>
              <table className='zs-pl num'>
                <thead>
                  <tr>
                    <th className='l'>Span</th>
                    {SPLIT_CATS.map((c) => (
                      <th key={c.espnId}>{c.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {p.splits.map((sp) => (
                    <tr key={sp.label}>
                      <td className='l subtext'>{sp.label}</td>
                      {SPLIT_CATS.map((c) => (
                        <td key={c.espnId}>{fmtSplitVal(sp.stats, c)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </ProfileTableWrap>
          </div>

          <div>
            <ProfileSectionHead>
              <SmallCap className='subtext'>Season 9-Cat Z-Scores</SmallCap>
              <span className='num' style={{ fontSize: 12, fontWeight: 600 }}>
                Total: {p.totalZ.toFixed(2)}
              </span>
            </ProfileSectionHead>
            <ProfileTableWrap>
              <table className='zs-pl num'>
                <thead>
                  <tr>
                    {Z_CATS.map((c) => (
                      <th key={c.espnId}>{c.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    {p.zVals.map((v, i) => (
                      <td key={Z_CATS[i].espnId} className={zClass(v)}>
                        {v > 0 ? `+${v.toFixed(1)}` : v.toFixed(1)}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </ProfileTableWrap>
          </div>

          {p.recentGS.length > 0 ? (
            <div>
              <SmallCap className='subtext' style={{ marginBottom: 5 }}>
                Recent Nightly Game Scores
              </SmallCap>
              <RecentGrid className='num'>
                {p.recentGS.map((item) => (
                  <RecentTile key={item.date}>
                    <div className='subtext' style={{ fontSize: 11 }}>
                      {item.date}
                    </div>
                    <RecentVal $gs={item.gs}>{item.gs.toFixed(1)}</RecentVal>
                  </RecentTile>
                ))}
              </RecentGrid>
            </div>
          ) : null}
        </ProfileBody>
      </div>
    );
  };

  return (
    <Layout maxWidth={props.maxWidth}>
      {isLoading ? (
        <LoadingIcon />
      ) : (
        <>
          <MasterDetail>
            <LeftCol>
              <div className='zs-panel'>
                <Toolbar>
                  <TabGroup>
                    <ViewTab
                      type='button'
                      $active={viewTab === 'nightly'}
                      onClick={() => setViewTab('nightly')}
                    >
                      Nightly Box Scores
                    </ViewTab>
                    <ViewTab
                      type='button'
                      $active={viewTab === 'pool'}
                      onClick={() => setViewTab('pool')}
                    >
                      Season Z-Scores
                    </ViewTab>
                    <ViewTab
                      type='button'
                      $active={viewTab === 'proj'}
                      onClick={() => setViewTab('proj')}
                    >
                      Stats &amp; Proj
                    </ViewTab>
                  </TabGroup>

                  <ControlsGroup>
                    <select
                      className='zs-select'
                      aria-label='Filter by team or status'
                      value={teamFilter}
                      onChange={(e) => setTeamFilter(e.target.value)}
                    >
                      <option value='all'>All Players</option>
                      <option value='fa'>Free Agents</option>
                      <option value='rostered'>All Rostered</option>
                      {fantasyTeams.length > 0 ? (
                        <optgroup label='Fantasy Teams'>
                          {fantasyTeams.map((t) => (
                            <option key={t.teamId} value={`team:${t.teamId}`}>
                              {t.firstName} — {t.fullTeamName}
                            </option>
                          ))}
                        </optgroup>
                      ) : null}
                      {nbaTeams.length > 0 ? (
                        <optgroup label='NBA Teams'>
                          {nbaTeams.map((abbr) => (
                            <option key={abbr} value={`nba:${abbr}`}>
                              {abbr}
                            </option>
                          ))}
                        </optgroup>
                      ) : null}
                    </select>

                    <select
                      className='zs-select'
                      aria-label='Filter by position'
                      value={posFilter}
                      onChange={(e) => setPosFilter(e.target.value)}
                    >
                      <option value='all'>All Pos</option>
                      <option value='PG'>PG</option>
                      <option value='SG'>SG</option>
                      <option value='SF'>SF</option>
                      <option value='PF'>PF</option>
                      <option value='C'>C</option>
                    </select>

                    {viewTab === 'nightly' && dates.length > 0 ? (
                      <DateStepper className='num'>
                        <StepBtn
                          type='button'
                          disabled={effectiveDateIdx <= 0}
                          onClick={() =>
                            setDateIdx(Math.max(0, effectiveDateIdx - 1))
                          }
                          aria-label='Previous date'
                        >
                          ◀
                        </StepBtn>
                        <DateSelect
                          aria-label='Select date'
                          value={activeDate || ''}
                          onChange={(e) => {
                            const idx = dates.indexOf(e.target.value);
                            if (idx >= 0) setDateIdx(idx);
                          }}
                        >
                          {[...dates].reverse().map((dt) => (
                            <option key={dt} value={dt}>
                              {formatShortDate(dt)}
                            </option>
                          ))}
                        </DateSelect>
                        <StepBtn
                          type='button'
                          disabled={effectiveDateIdx >= dates.length - 1}
                          onClick={() =>
                            setDateIdx(
                              Math.min(dates.length - 1, effectiveDateIdx + 1)
                            )
                          }
                          aria-label='Next date'
                        >
                          ▶
                        </StepBtn>
                      </DateStepper>
                    ) : null}

                    {viewTab === 'proj' ? (
                      <select
                        className='zs-select'
                        aria-label='Stat or projection mode'
                        value={projMode}
                        onChange={(e) => setProjMode(e.target.value)}
                      >
                        <optgroup label='Projections (ESPN)'>
                          <option value='espn'>ESPN Projected (Per Game)</option>
                          <option value='restWeek'>Rest of Week Projected (Total)</option>
                          <option value='next7'>Next 7 Days Projected (Total)</option>
                        </optgroup>
                        <optgroup label='Actual Averages (Per Game)'>
                          <option value='season'>Season Actual (Per Game)</option>
                          <option value='last30'>Last 30 Days (Per Game)</option>
                          <option value='last15'>Last 15 Days (Per Game)</option>
                          <option value='last7'>Last 7 Days (Per Game)</option>
                        </optgroup>
                      </select>
                    ) : null}

                    <input
                      type='text'
                      className='zs-input'
                      style={{ width: 165 }}
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder='Search player...'
                    />
                  </ControlsGroup>
                </Toolbar>

                <TableScroll>
                  {viewTab === 'nightly' ? (
                    <table className='zs-pl num'>
                      <thead>
                        <tr>
                          <th
                            className='l sortable'
                            onClick={() => toggleNightSort('name')}
                          >
                            Player{nArrow('name')}
                          </th>
                          <th
                            className='sortable'
                            onClick={() => toggleNightSort('threes')}
                          >
                            3PM{nArrow('threes')}
                          </th>
                          <th
                            className='sortable'
                            onClick={() => toggleNightSort('pts')}
                          >
                            PTS{nArrow('pts')}
                          </th>
                          <th
                            className='sortable'
                            onClick={() => toggleNightSort('rebs')}
                          >
                            REB{nArrow('rebs')}
                          </th>
                          <th
                            className='sortable'
                            onClick={() => toggleNightSort('asts')}
                          >
                            AST{nArrow('asts')}
                          </th>
                          <th
                            className='sortable'
                            onClick={() => toggleNightSort('stls')}
                          >
                            STL{nArrow('stls')}
                          </th>
                          <th
                            className='sortable'
                            onClick={() => toggleNightSort('blks')}
                          >
                            BLK{nArrow('blks')}
                          </th>
                          <th
                            className='sortable'
                            onClick={() => toggleNightSort('tos')}
                          >
                            TO{nArrow('tos')}
                          </th>
                          <th
                            className='sortable'
                            onClick={() => toggleNightSort('gs')}
                          >
                            GS{nArrow('gs')}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredNightly.length === 0 ? (
                          <tr>
                            <td colSpan={9} className='l subtext'>
                              No matching players for this date.
                            </td>
                          </tr>
                        ) : (
                          filteredNightly.map((p) => {
                            const pillCls =
                              p.isFA && p.gs >= 12
                                ? 'zs-pill-b'
                                : p.gs >= 12
                                ? 'zs-pill-g'
                                : 'zs-pill-r';
                            const isSel = activeProfile?.norm === p.norm;
                            return (
                              <tr
                                key={p.id}
                                className={`clickable ${isSel ? 'sel' : ''}`}
                                onClick={() => handleSelectRow(p.norm)}
                              >
                                <td className='l'>
                                  <div>
                                    <span className='zs-plink'>{p.name}</span>
                                    <SubInline className='subtext'>
                                      {' '}
                                      {p.nbaTeam ? `${p.nbaTeam} · ` : ''}
                                      {p.owner}
                                    </SubInline>
                                  </div>
                                  <SubLine className='subtext'>
                                    FG {p.fg} · FT {p.ft} · {p.mins}m
                                  </SubLine>
                                </td>
                                <td>{p.threes}</td>
                                <td>{p.pts}</td>
                                <td>{p.rebs}</td>
                                <td>{p.asts}</td>
                                <td>{p.stls}</td>
                                <td>{p.blks}</td>
                                <td>{p.tos}</td>
                                <td>
                                  <span className={`zs-pill ${pillCls}`}>
                                    {p.gs.toFixed(1)}
                                  </span>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  ) : viewTab === 'pool' ? (
                    <table className='zs-pl num'>
                      <thead>
                        <tr>
                          <th
                            className='sortable'
                            style={{ textAlign: 'center' }}
                            onClick={() => togglePoolSort('rk')}
                          >
                            Rk{pArrow('rk')}
                          </th>
                          <th
                            className='l sortable'
                            onClick={() => togglePoolSort('name')}
                          >
                            Player{pArrow('name')}
                          </th>
                          {Z_CATS.map((c, idx) => (
                            <th
                              key={c.espnId}
                              className='sortable'
                              onClick={() => togglePoolSort(idx)}
                            >
                              {c.label}
                              {pArrow(idx)}
                            </th>
                          ))}
                          <th
                            className='sortable'
                            onClick={() => togglePoolSort('all')}
                          >
                            ALL{pArrow('all')}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredPool.map((p) => {
                          const isSel = activeProfile?.norm === p.norm;
                          const allCls =
                            p.all >= 6
                              ? 'zs-pill-g'
                              : p.all < 0
                              ? 'zs-pill-r'
                              : 'zs-pill-b';
                          return (
                            <tr
                              key={p.id}
                              className={`clickable ${isSel ? 'sel' : ''}`}
                              onClick={() => handleSelectRow(p.norm)}
                            >
                              <td
                                style={{ textAlign: 'center' }}
                                className='subtext'
                              >
                                {p.rk < 999 ? p.rk : '—'}
                              </td>
                              <td className='l'>
                                <span className='zs-plink'>{p.name}</span>
                                <SubInline className='subtext'>
                                  {' '}
                                  {p.nbaTeam ? `${p.nbaTeam} · ` : ''}
                                  {p.owner}
                                </SubInline>
                              </td>
                              {p.zVals.map((v, i) => (
                                <td key={Z_CATS[i].espnId} className={zClass(v)}>
                                  {v > 0 ? `+${v.toFixed(1)}` : v.toFixed(1)}
                                </td>
                              ))}
                              <td>
                                <span className={`zs-pill ${allCls}`}>
                                  {p.all.toFixed(1)}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  ) : (
                    <table className='zs-pl num'>
                      <thead>
                        <tr>
                          <th
                            className='sortable'
                            style={{ textAlign: 'center' }}
                            onClick={() => toggleProjSort('rk')}
                          >
                            Rk{prArrow('rk')}
                          </th>
                          <th
                            className='l sortable'
                            onClick={() => toggleProjSort('name')}
                          >
                            Player{prArrow('name')}
                          </th>
                          {isScheduleProj ? (
                            <th
                              className='sortable'
                              onClick={() => toggleProjSort('gp')}
                            >
                              GP{prArrow('gp')}
                            </th>
                          ) : null}
                          <th
                            className='sortable'
                            onClick={() => toggleProjSort('40')}
                          >
                            MIN{prArrow('40')}
                          </th>
                          {SPLIT_CATS.map((c) => (
                            <th
                              key={c.espnId}
                              className='sortable'
                              onClick={() => toggleProjSort(c.espnId)}
                            >
                              {c.label}
                              {prArrow(c.espnId)}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {filteredProj.length === 0 ? (
                          <tr>
                            <td colSpan={isScheduleProj ? 13 : 12} className='l subtext'>
                              No projected stats available yet.
                            </td>
                          </tr>
                        ) : (
                          filteredProj.map((p) => {
                            const isSel = activeProfile?.norm === p.norm;
                            return (
                              <tr
                                key={p.id}
                                className={`clickable ${isSel ? 'sel' : ''}`}
                                onClick={() => handleSelectRow(p.norm)}
                              >
                                <td
                                  style={{ textAlign: 'center' }}
                                  className='subtext'
                                >
                                  {p.rk < 999 ? p.rk : '—'}
                                </td>
                                <td className='l'>
                                  <span className='zs-plink'>{p.name}</span>
                                  <SubInline className='subtext'>
                                    {' '}
                                    {p.nbaTeam ? `${p.nbaTeam} · ` : ''}
                                    {p.owner}
                                  </SubInline>
                                </td>
                                {isScheduleProj ? <td>{p.gp}</td> : null}
                                <td>
                                  {fmtSplitVal(p.projStats, { espnId: '40' })}
                                </td>
                                {SPLIT_CATS.map((c) => (
                                  <td key={c.espnId}>
                                    {fmtSplitVal(p.projStats, c)}
                                  </td>
                                ))}
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  )}
                </TableScroll>
              </div>
            </LeftCol>

            {/* Side-by-side profile on wide viewports (>= 1024px) */}
            <RightCol>{renderProfileCard(false)}</RightCol>
          </MasterDetail>

          {/* Slide-over drawer on narrower viewports (< 1024px) */}
          {drawerOpen ? (
            <DrawerOverlay onClick={() => setDrawerOpen(false)}>
              <DrawerPanel onClick={(e) => e.stopPropagation()}>
                {renderProfileCard(true)}
              </DrawerPanel>
            </DrawerOverlay>
          ) : null}
        </>
      )}
    </Layout>
  );
}

const MasterDetail = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 7.6fr) minmax(0, 4.4fr);
  gap: 14px;
  align-items: start;

  @media (max-width: 1023px) {
    grid-template-columns: 1fr;
  }
`;

const LeftCol = styled.div`
  min-width: 0;

  table.zs-pl th,
  table.zs-pl td {
    padding-left: 4.5px;
    padding-right: 4.5px;
  }
  table.zs-pl th.l,
  table.zs-pl td.l {
    padding-left: 7px;
  }
`;

const RightCol = styled.div`
  min-width: 0;
  position: sticky;
  top: 16px;

  @media (max-width: 1023px) {
    display: none;
  }
`;

const Toolbar = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 14px 0 14px;
  border-bottom: 1px solid var(--border);
`;

const TabGroup = styled.div`
  display: flex;
  align-items: center;
  gap: 16px;
`;

const ViewTab = styled.button`
  padding: 6px 2px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-bottom: 2.5px solid
    ${(props) => (props.$active ? 'var(--accent)' : 'transparent')};
  color: ${(props) => (props.$active ? 'var(--text)' : 'var(--muted)')};
`;

const ControlsGroup = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding-bottom: 8px;

  @media (max-width: 640px) {
    width: 100%;
    > input {
      flex: 1 1 100%;
      width: 100% !important;
    }
  }
`;

const DateStepper = styled.div`
  display: inline-flex;
  align-items: center;
  border: 1px solid var(--border);
  background: var(--surface-2);
  font-size: 12px;
`;

const StepBtn = styled.button`
  padding: 4px 7px;
  border: 0;
  background: transparent;
  color: var(--text);
  cursor: pointer;

  &:disabled {
    opacity: 0.35;
    cursor: default;
  }
`;

const DateSelect = styled.select`
  padding: 4px 6px;
  border: 0;
  background: transparent;
  font-size: 12px;
  font-weight: 500;
  color: var(--text);
  cursor: pointer;
  outline: none;

  option {
    background: var(--surface);
    color: var(--text);
  }
`;

const TableScroll = styled.div`
  overflow-x: auto;
`;

const SortArrow = styled.span`
  color: var(--accent-text);
  margin-left: 2px;
`;

const SubInline = styled.span`
  font-size: 11px;
`;

const SubLine = styled.div`
  font-size: 11px;
  margin-top: 2px;
`;

const ProfileHead = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 14px;
  background: var(--surface-2);
  border-bottom: 1px solid var(--border);
`;

const ProfileName = styled.div`
  font-size: 15px;
  font-weight: 600;
  color: var(--text);
`;

const OutBadge = styled.span`
  display: inline-block;
  margin-left: 6px;
  font-size: 10px;
  font-weight: 700;
  padding: 1px 5px;
  background: var(--bad-bg);
  color: var(--bad-text);
  vertical-align: middle;
`;

const ProfileMeta = styled.div`
  font-size: 12px;
  margin-top: 2px;
`;

const OwnerAccent = styled.span`
  color: var(--accent-text);
`;

const ProfileBody = styled.div`
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 14px;
`;

const ProfileSectionHead = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 5px;
`;

const SmallCap = styled.div`
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.04em;
`;

const NightBox = styled.div`
  font-size: 12px;
  padding: 7px 10px;
  background: var(--surface-2);
  border: 1px solid var(--border);
  color: var(--text);
`;

const ProfileTableWrap = styled.div`
  overflow-x: auto;
  border: 1px solid var(--border);
`;

const RecentGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
  text-align: center;
`;

const RecentTile = styled.div`
  padding: 6px;
  background: var(--surface-2);
  border: 1px solid var(--border);
`;

const RecentVal = styled.div`
  font-size: 12.5px;
  font-weight: 600;
  margin-top: 2px;
  color: ${(props) =>
    props.$gs >= 15
      ? 'var(--good-text)'
      : props.$gs < 8
      ? 'var(--bad-text)'
      : 'var(--text)'};
`;

const DrawerOverlay = styled.div`
  display: none;

  @media (max-width: 1023px) {
    display: block;
    position: fixed;
    inset: 0;
    z-index: 50;
    background: rgba(0, 0, 0, 0.6);
  }
`;

const DrawerPanel = styled.div`
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  width: 100%;
  max-width: 440px;
  overflow-y: auto;
  padding: 14px;
  background: var(--bg);
  border-left: 1px solid var(--border);
`;

export default Players;

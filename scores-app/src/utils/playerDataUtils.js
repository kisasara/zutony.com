import { PRO_TEAM_IDS } from './consts';
import { calculateMatchup } from './matchupUtils';
import { categoryDetails } from './categoryUtils';

export const PRO_TEAM_ABBREV = Object.fromEntries(
  Object.entries(PRO_TEAM_IDS).map(([abbr, id]) => [id, abbr === 'NONE' ? '' : abbr])
);

export const SLOT_ABBREV = {
  0: 'PG',
  1: 'SG',
  2: 'SF',
  3: 'PF',
  4: 'C',
};

export function normName(name) {
  return (name || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9 ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function formatShortDate(isoDate) {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  return d.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function buildOwnershipLookups(leagueData) {
  const teams = leagueData?.teams || [];
  const rosters = leagueData?.rosters || [];
  const players = leagueData?.players || [];

  const teamById = Object.fromEntries(teams.map((t) => [t.teamId, t]));
  const rosterByPlayerId = Object.fromEntries(
    rosters.map((r) => [String(r.playerId), r])
  );

  const playerById = {};
  const playerByNormName = {};
  const ownerByNormName = {};

  players.forEach((p) => {
    const pid = String(p.playerId);
    const rosterEntry = rosterByPlayerId[pid];
    const tid = rosterEntry?.teamId || 0;
    const team = tid ? teamById[tid] : null;
    const norm = normName(p.playerName);
    const ownerInfo = {
      teamId: tid,
      owner: team ? team.firstName || team.fullTeamName : 'FA',
      teamName: team ? team.fullTeamName : 'Free Agent',
      isFA: !team,
    };
    // Prefer Yahoo roster eligibleSlots when available; fallback to ESPN eligibleSlots for FAs
    const rawSlots =
      Array.isArray(rosterEntry?.eligibleSlots) && rosterEntry.eligibleSlots.length > 0
        ? rosterEntry.eligibleSlots
        : p.eligibleSlots || [];
    const posList = Array.from(
      new Set(rawSlots.map((s) => SLOT_ABBREV[s]).filter(Boolean))
    );
    const enriched = {
      ...p,
      ...ownerInfo,
      nbaTeam: PRO_TEAM_ABBREV[p.proTeamId] || '',
      posList,
      positions: posList.join(','),
    };
    playerById[pid] = enriched;
    if (norm) {
      playerByNormName[norm] = enriched;
      ownerByNormName[norm] = ownerInfo;
    }
  });

  return { teamById, playerById, playerByNormName, ownerByNormName };
}

export function extractNightlyByDate(commonData, leagueData, lookups) {
  const mb = commonData?.messageboard || {};
  const boxes = commonData?.dailyBoxScores || {};
  const dates = Array.from(
    new Set([...Object.keys(mb), ...Object.keys(boxes)])
  ).sort();
  const byDate = {};

  const pushStatRow = (stats, seenNames, entry, prefix) => {
    if (!entry?.fullName) return;
    const norm = normName(entry.fullName);
    if (!norm || seenNames.has(norm)) return;
    seenNames.add(norm);

    const matched = lookups.playerByNormName[norm];
    const fallbackTeam = entry.teamId ? lookups.teamById[entry.teamId] : null;
    const teamId = matched
      ? matched.teamId
      : fallbackTeam
      ? fallbackTeam.teamId
      : 0;
    const owner = matched
      ? matched.owner
      : fallbackTeam
      ? fallbackTeam.firstName || fallbackTeam.fullTeamName
      : 'FA';
    const teamName = matched
      ? matched.teamName
      : fallbackTeam
      ? fallbackTeam.fullTeamName
      : 'Free Agent';
    const isFA = matched ? matched.isFA : !fallbackTeam;
    const nbaTeam =
      matched?.nbaTeam ||
      (entry.proTeamId ? PRO_TEAM_ABBREV[entry.proTeamId] || '' : '');

    stats.push({
      id: matched ? String(matched.playerId) : `${prefix}-${entry.playerId || norm}`,
      norm,
      name: entry.fullName,
      nbaTeam,
      teamId,
      owner,
      teamName,
      isFA,
      posList: matched?.posList || [],
      positions: matched?.positions || '',
      fg: `${Math.round(entry.fgMade || 0)}/${Math.round(entry.fgAtt || 0)}`,
      ft: `${Math.round(entry.ftMade || 0)}/${Math.round(entry.ftAtt || 0)}`,
      mins: Math.round(entry.mins || 0),
      threes: Math.round(entry.threes || 0),
      pts: Math.round(entry.pts || 0),
      rebs: Math.round(entry.rebs || 0),
      asts: Math.round(entry.asts || 0),
      stls: Math.round(entry.stls || 0),
      blks: Math.round(entry.blks || 0),
      tos: Math.round(entry.tos || 0),
      gs: Number(entry.gs || 0),
      player: matched || null,
    });
  };

  dates.forEach((date) => {
    const stats = [];
    const ejections = [];
    const seenEjections = new Set();
    const seenNames = new Set();

    // 1. Primary source: full dailyBoxScores slate (every NBA player who played)
    const dayBoxes = boxes[date];
    if (Array.isArray(dayBoxes)) {
      dayBoxes.forEach((entry) => {
        if (!entry) return;
        if (entry.ejs > 0 && entry.fullName && !seenEjections.has(entry.fullName)) {
          seenEjections.add(entry.fullName);
          ejections.push(entry.fullName);
        }
        pushStatRow(stats, seenNames, entry, 'box');
      });
    }

    // 2. Merge messageboard entries (ejections + fallback dates before dailyBoxScores existed)
    const entries = Object.values(mb[date] || {});
    entries.forEach((entry) => {
      if (!entry) return;
      if (entry.type === 'ejection') {
        if (entry.fullName && !seenEjections.has(entry.fullName)) {
          seenEjections.add(entry.fullName);
          ejections.push(entry.fullName);
        }
        return;
      }
      if (entry.type === 'stat') {
        pushStatRow(stats, seenNames, entry, 'mb');
      }
    });

    // 3. Also include league.daily unrostered performers on the latest date if not already present
    if (date === dates[dates.length - 1] && Array.isArray(leagueData?.daily)) {
      leagueData.daily.forEach((entry) => {
        pushStatRow(stats, seenNames, entry, 'daily');
      });
    }

    byDate[date] = { stats, ejections };
  });

  return { dates, byDate };
}

export function buildLiveMatchups(leagueData) {
  const scoreboard = leagueData?.scoreboard || [];
  const teams = leagueData?.teams || [];
  const settings = leagueData?.settings?.[0];
  if (!settings || !scoreboard.length) return [];

  const currentWeek = settings.currentWeek;
  const catIds = settings.categoryIds || [];
  const cats = categoryDetails.filter(
    (c) => catIds.includes(c.espnId) && c.name !== 'mins'
  );
  const teamById = Object.fromEntries(teams.map((t) => [t.teamId, t]));
  const weekRows = scoreboard.filter((r) => r.week === currentWeek);
  const rowByTeamId = Object.fromEntries(weekRows.map((r) => [r.teamId, r]));

  const seen = new Set();
  const matchups = [];

  // Preserve original Yahoo order (do NOT reorder winning team on top)
  weekRows.forEach((row) => {
    if (seen.has(row.teamId) || seen.has(row.awayId)) return;
    const opp = rowByTeamId[row.awayId];
    if (!opp) return;
    seen.add(row.teamId);
    seen.add(row.awayId);

    const res = calculateMatchup(row, opp, cats);
    matchups.push({
      aTeam: teamById[row.teamId],
      bTeam: teamById[opp.teamId],
      aScore: res.homeWins,
      bScore: res.awayWins,
    });
  });

  return matchups;
}

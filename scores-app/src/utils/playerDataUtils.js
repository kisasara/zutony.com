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
  const teamIdByPlayerId = Object.fromEntries(
    rosters.map((r) => [String(r.playerId), r.teamId])
  );

  const playerById = {};
  const playerByNormName = {};
  const ownerByNormName = {};

  players.forEach((p) => {
    const pid = String(p.playerId);
    const tid = teamIdByPlayerId[pid] || 0;
    const team = tid ? teamById[tid] : null;
    const norm = normName(p.playerName);
    const ownerInfo = {
      teamId: tid,
      owner: team ? team.firstName || team.fullTeamName : 'FA',
      teamName: team ? team.fullTeamName : 'Free Agent',
      isFA: !team,
    };
    const enriched = {
      ...p,
      ...ownerInfo,
      nbaTeam: PRO_TEAM_ABBREV[p.proTeamId] || '',
      positions: (p.eligibleSlots || [])
        .map((s) => SLOT_ABBREV[s])
        .filter(Boolean)
        .join(','),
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
  const dates = Object.keys(mb).sort();
  const byDate = {};

  dates.forEach((date) => {
    const entries = Object.values(mb[date] || {});
    const stats = [];
    const ejections = [];
    const seenNames = new Set();

    entries.forEach((entry) => {
      if (!entry) return;
      if (entry.type === 'ejection') {
        if (entry.fullName) ejections.push(entry.fullName);
        return;
      }
      if (entry.type === 'stat' && entry.fullName) {
        const norm = normName(entry.fullName);
        if (seenNames.has(norm)) return;
        seenNames.add(norm);

        const matched = lookups.playerByNormName[norm];
        const fallbackTeam = entry.teamId ? lookups.teamById[entry.teamId] : null;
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

        stats.push({
          id: matched ? String(matched.playerId) : `mb-${norm}`,
          norm,
          name: entry.fullName,
          nbaTeam: matched?.nbaTeam || '',
          owner,
          teamName,
          isFA,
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
      }
    });

    // Also include league.daily unrostered performers on the latest date if not already present
    if (date === dates[dates.length - 1] && Array.isArray(leagueData?.daily)) {
      leagueData.daily.forEach((entry) => {
        if (!entry?.fullName) return;
        const norm = normName(entry.fullName);
        if (seenNames.has(norm)) return;
        seenNames.add(norm);
        const matched = lookups.playerByNormName[norm];
        stats.push({
          id: matched ? String(matched.playerId) : `daily-${norm}`,
          norm,
          name: entry.fullName,
          nbaTeam: matched?.nbaTeam || '',
          owner: matched ? matched.owner : 'FA',
          teamName: matched ? matched.teamName : 'Free Agent',
          isFA: matched ? matched.isFA : true,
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

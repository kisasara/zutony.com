import { LINEUP_SLOT_IDS } from './consts';

const ESPN_SCOREBOARD_URL =
  'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard';
const ESPN_SUMMARY_URL =
  'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/summary';

// Keep in sync with scripts/sync_scores.py NAME_ALIASES
const NAME_ALIASES = {
  'alex sarr': 'alexandre sarr',
  'nic claxton': 'nicolas claxton',
  'cam thomas': 'cameron thomas',
  'herb jones': 'herbert jones',
  'trey murphy': 'trey murphy iii',
  'gary trent': 'gary trent jr',
  'jabari smith': 'jabari smith jr',
  'jaime jaquez': 'jaime jaquez jr',
  'jaren jackson': 'jaren jackson jr',
  'kelly oubre': 'kelly oubre jr',
  'kenyon martin': 'kj martin',
  'michael porter': 'michael porter jr',
  'wendell carter': 'wendell carter jr',
  'tim hardaway': 'tim hardaway jr',
  'derrick jones': 'derrick jones jr',
  'dereck lively': 'dereck lively ii',
  'gary payton': 'gary payton ii',
  'robert williams': 'robert williams iii',
  'ron holland': 'ronald holland ii',
  'gg jackson': 'gg jackson ii',
  'jimmy butler iii': 'jimmy butler',
};

export function normalizePlayerName(name) {
  if (!name) return '';
  const stripped = name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\./g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
  return NAME_ALIASES[stripped] || stripped;
}

export function formatPacificDateParam(offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * 86400 * 1000);
  const parts = d
    .toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' })
    .split('-');
  return parts.join('');
}

export const formatEasternDateParam = formatPacificDateParam;

export async function fetchEspnScoreboard(dateParam) {
  const url = dateParam
    ? `${ESPN_SCOREBOARD_URL}?dates=${encodeURIComponent(dateParam)}`
    : ESPN_SCOREBOARD_URL;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`ESPN scoreboard request failed (${res.status})`);
  }
  const json = await res.json();
  const events = json.events || [];

  return events.map((ev) => {
    const comp = ev.competitions?.[0] || {};
    const competitors = comp.competitors || [];
    const home = competitors.find((c) => c.homeAway === 'home') || competitors[0];
    const away = competitors.find((c) => c.homeAway === 'away') || competitors[1];
    const statusType = ev.status?.type || {};

    return {
      gameId: String(ev.id),
      name: ev.shortName || ev.name || '',
      state: statusType.state || 'pre', // 'pre' | 'in' | 'post'
      statusName: statusType.name || '',
      shortDetail: statusType.shortDetail || statusType.detail || '',
      completed: Boolean(statusType.completed),
      homeTeamId: home ? parseInt(home.team?.id, 10) : 0,
      awayTeamId: away ? parseInt(away.team?.id, 10) : 0,
      homeAbbrev: home?.team?.abbreviation || '',
      awayAbbrev: away?.team?.abbreviation || '',
      homeScore: home?.score ?? '0',
      awayScore: away?.score ?? '0',
      teamIds: [
        home ? parseInt(home.team?.id, 10) : 0,
        away ? parseInt(away.team?.id, 10) : 0,
      ].filter(Boolean),
    };
  });
}

export async function fetchEspnGameSummary(gameId) {
  const res = await fetch(`${ESPN_SUMMARY_URL}?event=${encodeURIComponent(gameId)}`);
  if (!res.ok) {
    throw new Error(`ESPN summary request failed for ${gameId} (${res.status})`);
  }
  return res.json();
}

export function getTeamRosterPlayers(teamId, rosters, players, includeBench) {
  const playerMap = new Map();
  (players || []).forEach((p) => {
    playerMap.set(String(p.playerId), p);
  });

  const out = [];
  (rosters || []).forEach((r) => {
    if (r.teamId !== teamId) return;
    const isBenchOrIr =
      r.lineupSlotId === LINEUP_SLOT_IDS.BENCH ||
      r.lineupSlotId === LINEUP_SLOT_IDS.IR;
    if (!includeBench && isBenchOrIr) return;

    const p = playerMap.get(String(r.playerId));
    if (!p) return;

    out.push({
      ...p,
      lineupSlotId: r.lineupSlotId,
      isBenchOrIr,
      espnId: p.espnId ? String(p.espnId) : null,
      normName: normalizePlayerName(p.playerName),
    });
  });

  return out;
}

export function parseBoxScoreAthletes(summary, gameInfo) {
  const athletesById = new Map();
  const teamBlocks = summary?.boxscore?.players || [];

  teamBlocks.forEach((teamBlock) => {
    const teamAbbrev = teamBlock.team?.abbreviation || '';
    const teamId = parseInt(teamBlock.team?.id, 10) || 0;
    const statBlock = teamBlock.statistics?.[0];
    if (!statBlock) return;

    const names = statBlock.names || [];
    const athletes = statBlock.athletes || [];

    athletes.forEach((entry) => {
      const ath = entry.athlete;
      if (!ath?.id) return;
      const espnId = String(ath.id);
      const statValues = entry.stats || [];
      const statsObj = {};
      names.forEach((colName, idx) => {
        statsObj[colName] = statValues[idx] ?? '';
      });

      athletesById.set(espnId, {
        espnId,
        displayName: ath.displayName || ath.shortName || '',
        shortName: ath.shortName || ath.displayName || '',
        normName: normalizePlayerName(ath.displayName || ath.shortName || ''),
        jersey: ath.jersey || '',
        teamAbbrev,
        proTeamId: teamId,
        starter: Boolean(entry.starter),
        didNotPlay: Boolean(entry.didNotPlay),
        reason: entry.reason || '',
        stats: statsObj,
        gameId: gameInfo.gameId,
        gameState: gameInfo.state,
        gameDetail: gameInfo.shortDetail,
        matchupLabel: `${gameInfo.awayAbbrev} ${gameInfo.awayScore}-${gameInfo.homeScore} ${gameInfo.homeAbbrev}`,
      });
    });
  });

  return athletesById;
}

export function classifyPlay(play, matchedPlayers = []) {
  const typeText = (play.type?.text || '').toLowerCase();
  const rawText = play.text || '';
  const text = rawText.toLowerCase();
  const tags = [];

  if (typeText.includes('substitution') || text.includes('enters the game for')) {
    return { tags: [{ label: 'SUB', tone: 'neutral' }], isSub: true, category: 'sub' };
  }

  const teamHasPlayerIn = (segment) => {
    if (!segment || !matchedPlayers.length) return false;
    const normSeg = normalizePlayerName(segment);
    return matchedPlayers.some((p) => p.normName && normSeg.includes(p.normName));
  };

  const hasBlock = text.includes(' blocks ') || typeText.includes('block');
  const hasSteal = text.includes('steals') || typeText.includes('steal');
  const hasTurnover =
    typeText.includes('turnover') ||
    text.includes('turnover') ||
    text.includes('bad pass') ||
    text.includes('lost ball') ||
    text.includes('traveling');
  const hasRebound = typeText.includes('rebound') || text.includes('rebound');
  const hasFoul = typeText.includes('foul') || text.includes('foul');
  const assistMatch = rawText.match(/\(([^)]+)\s+assists\)/i);
  const stealMatch = rawText.match(/\(([^)]+)\s+steals\)/i);

  let category = 'other';

  if (play.scoringPlay) {
    const mainSeg = assistMatch ? rawText.slice(0, assistMatch.index) : rawText;
    const teamScored = !assistMatch || teamHasPlayerIn(mainSeg);
    const teamAssisted = assistMatch ? teamHasPlayerIn(assistMatch[1]) : false;

    if (teamScored) {
      category = 'scoring';
      if (play.scoreValue === 3) {
        tags.push({ label: '+3PT', tone: 'good' });
      } else if (play.scoreValue === 2) {
        tags.push({ label: '+2PT', tone: 'good' });
      } else if (play.scoreValue === 1) {
        tags.push({ label: '+1FT', tone: 'good' });
      }
    }
    if (teamAssisted) {
      tags.push({ label: 'AST', tone: 'accent' });
      if (category === 'other') category = 'scoring';
    }
  } else if (play.shootingPlay) {
    if (hasBlock) {
      const blkIdx = text.indexOf(' blocks ');
      if (blkIdx !== -1) {
        const blockerSeg = rawText.slice(0, blkIdx);
        const shooterSeg = rawText.slice(blkIdx + ' blocks '.length);
        const teamBlocked = teamHasPlayerIn(blockerSeg);
        const teamMissed = teamHasPlayerIn(shooterSeg);

        if (teamBlocked) {
          tags.push({ label: 'BLK', tone: 'accent' });
          category = 'stocks';
        }
        if (teamMissed) {
          tags.push({ label: 'MISS', tone: 'bad' });
          if (category === 'other') category = 'miss';
        }
      } else {
        tags.push({ label: 'BLK', tone: 'accent' });
        category = 'stocks';
      }
    } else {
      tags.push({ label: 'MISS', tone: 'bad' });
      category = 'miss';
    }
  } else {
    if (hasSteal || hasTurnover) {
      const toSeg = stealMatch ? rawText.slice(0, stealMatch.index) : rawText;
      const teamStole = stealMatch
        ? teamHasPlayerIn(stealMatch[1])
        : hasSteal && !hasTurnover;
      const teamTurnedOver = hasTurnover && (!stealMatch || teamHasPlayerIn(toSeg));

      if (teamStole) {
        tags.push({ label: 'STL', tone: 'good' });
        category = 'stocks';
      }
      if (teamTurnedOver) {
        tags.push({ label: 'TO', tone: 'bad' });
        category = 'stocks';
      }
    }
    if (hasBlock) {
      tags.push({ label: 'BLK', tone: 'accent' });
      category = 'stocks';
    }
    if (hasRebound) {
      tags.push({ label: 'REB', tone: 'neutral' });
    }
    if (hasFoul) {
      tags.push({ label: 'PF', tone: 'neutral' });
    }
  }

  return { tags, isSub: false, category };
}

export function buildTeamLiveData(teamPlayers, gamesById, summariesByGameId) {
  const byEspnId = new Map();
  const byNormName = new Map();
  const proTeamIds = new Set();

  teamPlayers.forEach((p) => {
    if (p.espnId) byEspnId.set(p.espnId, p);
    if (p.normName) byNormName.set(p.normName, p);
    if (p.proTeamId) proTeamIds.add(p.proTeamId);
  });

  // 1. Collect relevant games & live box scores for this fantasy team's players
  const livePlayerStats = [];
  const discoveredEspnIdToPlayer = new Map(byEspnId);
  const relevantGames = [];

  Object.values(gamesById).forEach((game) => {
    if (!game.teamIds.some((tid) => proTeamIds.has(tid))) return;
    relevantGames.push(game);

    const summary = summariesByGameId[game.gameId];
    if (!summary) {
      // Pre-game or not yet loaded: still list rostered players scheduled in this game
      teamPlayers
        .filter((p) => game.teamIds.includes(p.proTeamId))
        .forEach((p) => {
          livePlayerStats.push({
            playerId: p.playerId,
            espnId: p.espnId,
            playerName: p.playerName,
            isBenchOrIr: p.isBenchOrIr,
            injuryStatus: p.injuryStatus,
            gameId: game.gameId,
            gameState: game.state,
            gameDetail: game.shortDetail,
            matchupLabel: `${game.awayAbbrev} @ ${game.homeAbbrev}`,
            stats: null,
            didNotPlay: false,
          });
        });
      return;
    }

    const boxAthletes = parseBoxScoreAthletes(summary, game);
    const matchedPlayerIds = new Set();

    boxAthletes.forEach((ath) => {
      const matched =
        byEspnId.get(ath.espnId) || byNormName.get(ath.normName);
      if (!matched) return;
      discoveredEspnIdToPlayer.set(ath.espnId, matched);
      matchedPlayerIds.add(String(matched.playerId));

      livePlayerStats.push({
        playerId: matched.playerId,
        espnId: ath.espnId,
        playerName: matched.playerName,
        isBenchOrIr: matched.isBenchOrIr,
        injuryStatus: matched.injuryStatus,
        gameId: game.gameId,
        gameState: game.state,
        gameDetail: game.shortDetail,
        matchupLabel: ath.matchupLabel,
        stats: ath.stats,
        didNotPlay: ath.didNotPlay,
        reason: ath.reason,
      });
    });

    // Any rostered player on these NBA teams not yet in boxscore (e.g. pregame/inactive)
    teamPlayers
      .filter(
        (p) =>
          game.teamIds.includes(p.proTeamId) &&
          !matchedPlayerIds.has(String(p.playerId))
      )
      .forEach((p) => {
        livePlayerStats.push({
          playerId: p.playerId,
          espnId: p.espnId,
          playerName: p.playerName,
          isBenchOrIr: p.isBenchOrIr,
          injuryStatus: p.injuryStatus,
          gameId: game.gameId,
          gameState: game.state,
          gameDetail: game.shortDetail,
          matchupLabel:
            game.state === 'pre'
              ? `${game.awayAbbrev} @ ${game.homeAbbrev}`
              : `${game.awayAbbrev} ${game.awayScore}-${game.homeScore} ${game.homeAbbrev}`,
          stats: null,
          didNotPlay: game.state !== 'pre',
        });
      });
  });

  // Sort live players: LIVE first, then FINAL, then PRE, then by PTS desc
  const stateRank = { in: 0, post: 1, pre: 2 };
  livePlayerStats.sort((a, b) => {
    const rDiff = (stateRank[a.gameState] ?? 3) - (stateRank[b.gameState] ?? 3);
    if (rDiff !== 0) return rDiff;
    const ptsA = parseInt(a.stats?.PTS, 10) || 0;
    const ptsB = parseInt(b.stats?.PTS, 10) || 0;
    if (ptsB !== ptsA) return ptsB - ptsA;
    return a.playerName.localeCompare(b.playerName);
  });

  // 2. Collect filtered plays for this fantasy team across all relevant games
  const plays = [];
  relevantGames.forEach((game) => {
    const summary = summariesByGameId[game.gameId];
    if (!summary?.plays) return;

    summary.plays.forEach((play) => {
      const participants = play.participants || [];
      const matchedPlayers = [];
      const seenIds = new Set();

      participants.forEach((part) => {
        const athId = part?.athlete?.id ? String(part.athlete.id) : null;
        if (!athId) return;
        const matched = discoveredEspnIdToPlayer.get(athId);
        if (matched && !seenIds.has(String(matched.playerId))) {
          seenIds.add(String(matched.playerId));
          matchedPlayers.push(matched);
        }
      });

      if (matchedPlayers.length === 0) return;

      const meta = classifyPlay(play, matchedPlayers);
      const wallMs = play.wallclock ? Date.parse(play.wallclock) : 0;
      const periodNum = play.period?.number || 0;
      const periodLabel =
        periodNum <= 4 ? `Q${periodNum}` : `OT${periodNum - 4}`;

      plays.push({
        id: `${game.gameId}-${play.id || play.sequenceNumber}`,
        gameId: game.gameId,
        gameState: game.state,
        matchup: `${game.awayAbbrev} @ ${game.homeAbbrev}`,
        scoreLine: `${game.awayAbbrev} ${play.awayScore ?? game.awayScore} - ${play.homeScore ?? game.homeScore} ${game.homeAbbrev}`,
        periodLabel,
        clock: play.clock?.displayValue || '',
        text: play.text || play.type?.text || '',
        wallMs: Number.isNaN(wallMs) ? 0 : wallMs,
        seq: parseInt(play.sequenceNumber, 10) || 0,
        matchedPlayers,
        ...meta,
      });
    });
  });

  // Sort newest first across games by wallclock, breaking ties by sequenceNumber
  plays.sort((a, b) => {
    if (b.wallMs !== a.wallMs) return b.wallMs - a.wallMs;
    return b.seq - a.seq;
  });

  const liveCount = relevantGames.filter((g) => g.state === 'in').length;
  const finalCount = relevantGames.filter((g) => g.state === 'post').length;
  const preCount = relevantGames.filter((g) => g.state === 'pre').length;

  return {
    livePlayerStats,
    plays,
    counts: { liveCount, finalCount, preCount },
  };
}

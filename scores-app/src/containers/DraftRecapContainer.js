import React, { useState } from 'react';
import styled from 'styled-components';

import TooltipHeader from '../components/TooltipHeader';
import DraftRecapTable from '../tables/DraftRecapTable';
import DraftSummaryTable from '../tables/DraftSummaryTable';
import { getPercentageRange, mean } from '../utils/arrayMath';

const RATING_MODES = [
  { value: 'Season', label: 'Mode: Season (9-Cat)' },
  { value: 'SeasonNoTO', label: 'Mode: Season (No TO / 8-Cat)' },
  { value: 'Last30', label: 'Mode: Last 30 (Month)' },
  { value: 'Last15', label: 'Mode: Last 15 (2 Wks)' },
  { value: 'Last7', label: 'Mode: Last 7 (Week)' },
];

function computePlayerRating(player, mode) {
  if (!player) return null;

  if (mode === 'SeasonNoTO') {
    const ratings = player.statRatingsSeason;
    if (!ratings) return null;
    const sum = Object.entries(ratings)
      .filter(([catId]) => catId !== '11' && catId !== '40')
      .reduce((acc, [, v]) => acc + (typeof v === 'number' ? v : 0), 0);
    return Math.round(sum * 100) / 100;
  }

  const totalKey = `totalRating${mode}`;
  if (typeof player[totalKey] === 'number') {
    return player[totalKey];
  }
  const ratings = player[`statRatings${mode}`];
  if (!ratings) return null;
  const sum = Object.entries(ratings)
    .filter(([catId]) => catId !== '40')
    .reduce((acc, [, v]) => acc + (typeof v === 'number' ? v : 0), 0);
  return Math.round(sum * 100) / 100;
}

function DraftRecapContainer(props) {
  const [sortMode, setSortMode] = useState('round');
  const [ratingMode, setRatingMode] = useState('Season');
  const [filterTeamId, setFilterTeamId] = useState(null);

  const { draft, teams, players, settings } = props;
  const scoringType = settings[0].scoringType;

  const ratedPlayers = players
    .map((p) => ({
      playerId: p.playerId,
      rating: computePlayerRating(p, ratingMode),
    }))
    .filter((p) => typeof p.rating === 'number')
    .sort((a, b) => b.rating - a.rating);

  const ratingById = {};
  const rankingById = {};
  ratedPlayers.forEach((p, idx) => {
    ratingById[p.playerId] = p.rating;
    rankingById[p.playerId] =
      idx > 0 && p.rating === ratedPlayers[idx - 1].rating
        ? rankingById[ratedPlayers[idx - 1].playerId]
        : idx + 1;
  });

  const data = draft.map((pick) => {
    const team = teams.find((t) => t.teamId === pick.teamId);
    const player = players.find((p) => p.playerId === pick.playerId);

    const rating =
      ratingById[pick.playerId] !== undefined
        ? ratingById[pick.playerId]
        : null;
    const ranking =
      rankingById[pick.playerId] !== undefined
        ? rankingById[pick.playerId]
        : null;
    const difference = ranking ? pick.pickNumber - ranking : null;

    return {
      ...pick,
      fullTeamName: team?.fullTeamName || '',
      playerName: player?.playerName || '',
      ranking,
      rating,
      difference,
    };
  });

  const summaryData = teams.map((team) => {
    const teamDraft = data.filter((o) => o.teamId === team.teamId);
    return {
      ...team,
      avgRanking: Math.round(mean(teamDraft.map((o) => o.ranking))),
      avgRating: mean(teamDraft.map((o) => o.rating)),
      avgDifference: mean(teamDraft.map((o) => o.difference)),
    };
  });

  const ratingsRange = getPercentageRange(
    data.map((o) => o.rating),
    0.05
  );

  const filteredPicks = filterTeamId
    ? data.filter((p) => p.teamId === filterTeamId)
    : data;

  const filteredTeamName = filterTeamId
    ? teams.find((t) => t.teamId === filterTeamId)?.fullTeamName
    : null;

  const draftRecapInfo =
    'Evaluates every draft pick under 9-Cat, 8-Cat (No TO), or recent form. Click any team in Draft Summary to filter its picks.';

  return (
    <Stack>
      <HeaderPanel className='zs-panel'>
        <TooltipHeader title='Draft Recap' info={draftRecapInfo} inline />
        <select
          className='zs-select'
          value={ratingMode}
          onChange={(e) => setRatingMode(e.target.value)}
        >
          {RATING_MODES.map((m) => (
            <option value={m.value} key={m.value}>
              {m.label}
            </option>
          ))}
        </select>
      </HeaderPanel>

      <SideBySide>
        <SummaryCol>
          <DraftSummaryTable
            data={summaryData}
            range={ratingsRange}
            filterTeamId={filterTeamId}
            onToggleTeam={(tid) =>
              setFilterTeamId((prev) => (prev === tid ? null : tid))
            }
            onClearFilter={() => setFilterTeamId(null)}
          />
        </SummaryCol>
        <PicksCol>
          <DraftRecapTable
            data={filteredPicks}
            range={ratingsRange}
            sortMode={sortMode}
            onSortChange={setSortMode}
            scoringType={scoringType}
            filterTeamName={filteredTeamName}
          />
        </PicksCol>
      </SideBySide>
    </Stack>
  );
}

const Stack = styled.div`
  display: flex;
  flex-direction: column;
  gap: 16px;
`;

const HeaderPanel = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 14px;
  max-width: 1024px;
  width: 100%;
  margin: 0 auto;
`;

const SideBySide = styled.div`
  display: flex;
  flex-direction: row;
  align-items: flex-start;
  justify-content: center;
  gap: 16px;

  @media (max-width: 1023px) {
    flex-direction: column;
    align-items: stretch;
  }
`;

const SummaryCol = styled.div`
  flex-shrink: 0;
  position: sticky;
  top: 16px;

  @media (max-width: 1023px) {
    position: static;
    width: 100%;
  }
`;

const PicksCol = styled.div`
  min-width: 0;

  @media (max-width: 1023px) {
    width: 100%;
  }
`;

export default DraftRecapContainer;

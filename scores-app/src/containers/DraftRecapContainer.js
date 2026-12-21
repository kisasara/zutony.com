import React, { useState } from 'react';

import DraftRecapTable from '../tables/DraftRecapTable';
import DraftSummaryTable from '../tables/DraftSummaryTable';
import { getPercentageRange, mean } from '../utils/arrayMath';

import styled from 'styled-components';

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

  const draft = props.draft;
  const teams = props.teams;
  const players = props.players;
  const scoringType = props.settings[0].scoringType;

  const sortList = ['round', 'team', 'ranking', 'difference'];

  // Compute dynamic ratings & rankings across all players for the selected mode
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

  // Adjusting raw data, calculating difference
  const data = draft.map((pick) => {
    const team = teams.filter((team) => team.teamId === pick.teamId);
    const player = players.filter(
      (player) => player.playerId === pick.playerId
    )[0];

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
      fullTeamName: team[0]?.fullTeamName,
      playerName: player?.playerName,
      ranking: ranking,
      rating: rating,
      difference: difference,
    };
  });

  const summaryData = teams.map((team) => {
    const teamDraft = data.filter((o) => o.teamId === team.teamId);

    const avgRanking = Math.round(mean(teamDraft.map((o) => o.ranking)));
    const avgRating = mean(teamDraft.map((o) => o.rating));
    const avgDifference = mean(teamDraft.map((o) => o.difference));

    return {
      ...team,
      avgRanking: avgRanking,
      avgRating: avgRating,
      avgDifference: avgDifference,
    };
  });

  const dataRatings = data.map((o) => o.rating);
  const ratingsRange = getPercentageRange(dataRatings, 0.05);

  const handleSortChange = (e) => {
    setSortMode(e.target.value);
  };

  return (
    <Container>
      <DraftSummaryTable data={summaryData} range={ratingsRange} />
      <Forms>
        <DropDown value={sortMode} onChange={handleSortChange}>
          {sortList.map((mode) => {
            const capital = mode[0].toUpperCase() + mode.slice(1);
            return (
              <option value={mode} key={mode}>
                Sort By {capital}
              </option>
            );
          })}
        </DropDown>
        <DropDown
          value={ratingMode}
          onChange={(e) => setRatingMode(e.target.value)}
        >
          {RATING_MODES.map((m) => (
            <option value={m.value} key={m.value}>
              {m.label}
            </option>
          ))}
        </DropDown>
      </Forms>
      <DraftRecapTable
        data={data}
        range={ratingsRange}
        sortMode={sortMode}
        scoringType={scoringType}
      />
    </Container>
  );
}

const Container = styled.div`
  display: flex;
  flex-direction: column;
`;

const Forms = styled.div`
  display: flex;
  flex-direction: row;
  justify-content: center;
  flex-wrap: wrap;
  gap: 0.25rem;

  margin-top: 1.5rem;
  margin-bottom: 0.25rem;
`;

const DropDown = styled.select`
  margin: 0 0.1rem;
`;

export default DraftRecapContainer;

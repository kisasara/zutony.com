import React, { useContext, useState } from 'react';
import { useQueryClient, useIsFetching } from 'react-query';
import styled from 'styled-components';

import Layout from '../components/Layout';
import LeagueContext from '../components/LeagueContext';
import LoadingIcon from '../components/LoadingIcon';
import TeamRankingsContainer from '../containers/TeamRankingsContainer';
import RosterContainer from '../containers/RosterContainer';

function Teams(props) {
  const { leagueState } = useContext(LeagueContext);
  const leagueKey = leagueState[0];

  const queryClient = useQueryClient();
  const data = queryClient.getQueryData(leagueKey);

  const isDataLoaded = data !== undefined && data !== null;
  const isFetching = useIsFetching() > 0;
  const isLoading = !isDataLoaded || isFetching;

  const isMissingRosterData = isLoading ? null : data.rosters.length === 0;
  const isMissingPlayerData = isLoading ? null : data.players.length === 0;

  const initTeamId =
    parseInt(localStorage.getItem('teamId'), 10) ||
    data?.teams?.[0]?.teamId ||
    1;
  const [selectedTeamIds, setSelectedTeamIds] = useState([initTeamId]);

  const toggleTeamId = (tid) => {
    setSelectedTeamIds((prev) => {
      if (tid === 0) return [0];
      const cleaned = prev.filter((id) => id !== 0);
      if (cleaned.includes(tid)) {
        return cleaned.length > 1 ? cleaned.filter((id) => id !== tid) : cleaned;
      }
      return [...cleaned, tid];
    });
  };

  const errorMsg = isMissingRosterData
    ? 'No roster data available for this league'
    : isMissingPlayerData
    ? 'Player Data not available for previous Yahoo leagues'
    : '';

  return (
    <Layout maxWidth={props.maxWidth}>
      {isLoading ? (
        <LoadingIcon />
      ) : isMissingRosterData || isMissingPlayerData ? (
        <Missing>{errorMsg}</Missing>
      ) : (
        <Stack>
          <TeamRankingsContainer
            leagueData={data}
            selectedTeamIds={selectedTeamIds}
            onToggleTeam={toggleTeamId}
          />
          <RosterContainer
            leagueData={data}
            selectedTeamIds={selectedTeamIds}
            onToggleTeam={toggleTeamId}
          />
        </Stack>
      )}
    </Layout>
  );
}

const Stack = styled.div`
  display: flex;
  flex-direction: column;
  gap: 16px;
  width: 100%;
`;

const Missing = styled.div`
  padding: 48px 16px;
  text-align: center;
  font-size: 18px;
  color: var(--muted);
`;

export default Teams;

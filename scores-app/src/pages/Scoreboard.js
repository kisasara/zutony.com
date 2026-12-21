import React, { useContext } from 'react';
import { useQueryClient, useIsFetching } from 'react-query';
import styled from 'styled-components';

import Layout from '../components/Layout';
import LeagueContext from '../components/LeagueContext';
import MatchupTablesContainer from '../containers/MatchupTablesContainer';
import TotalsContainer from '../containers/TotalsContainer';
import LoadingIcon from '../components/LoadingIcon';
import RotoError from '../components/RotoError';

function Scoreboard(props) {
  const { leagueState } = useContext(LeagueContext);
  const leagueKey = leagueState[0];

  const queryClient = useQueryClient();
  const data = queryClient.getQueryData(leagueKey);

  const isDataLoaded = data !== undefined && data !== null;
  const isFetching = useIsFetching() > 0;

  const isLoading = !isDataLoaded || isFetching;

  const scoreboardData = isLoading ? null : data.scoreboard;
  const teamData = isLoading ? null : data.teams;
  const settingsData = isLoading ? null : data.settings;

  let currentWeek = 1;
  let isRotoLeague = false;
  if (!isLoading && scoreboardData.length) {
    currentWeek = settingsData[0].currentWeek;
    isRotoLeague =
      settingsData[0].scoringType === 'ROTO' ||
      typeof scoreboardData === 'string';
  }

  return (
    <Layout maxWidth={props.maxWidth}>
      {isLoading ? (
        <LoadingIcon />
      ) : isRotoLeague ? (
        <RotoError />
      ) : (
        <Stack>
          <TotalsContainer
            data={scoreboardData}
            teams={teamData}
            settings={settingsData}
            currentWeek={currentWeek}
          />
          <MatchupTablesContainer
            data={scoreboardData}
            teams={teamData}
            settings={settingsData}
            currentWeek={currentWeek}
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

export default Scoreboard;

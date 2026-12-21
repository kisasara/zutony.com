import React, { useContext } from 'react';
import { useQueryClient, useIsFetching } from 'react-query';
import styled from 'styled-components';

import Layout from '../components/Layout';
import LeagueContext from '../components/LeagueContext';
import CompareContainer from '../containers/CompareContainer';
import LoadingIcon from '../components/LoadingIcon';

function Compare(props) {
  const { leagueState } = useContext(LeagueContext);
  const leagueKey = leagueState[0];

  const queryClient = useQueryClient();
  const data = queryClient.getQueryData(leagueKey);

  const isDataLoaded = data !== undefined;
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
        <RotoMsg>Compare not available for Roto leagues</RotoMsg>
      ) : (
        <CompareContainer
          teams={teamData}
          data={scoreboardData}
          settings={settingsData}
          currentWeek={currentWeek}
        />
      )}
    </Layout>
  );
}

const RotoMsg = styled.div`
  padding: 48px 16px;
  text-align: center;
  font-size: 18px;
  color: var(--muted);
`;

export default Compare;

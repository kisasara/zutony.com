import React, { useContext } from 'react';
import { useQueryClient, useIsFetching } from 'react-query';
import styled from 'styled-components';

import Layout from '../components/Layout';
import LeagueContext from '../components/LeagueContext';
import DraftRecapContainer from '../containers/DraftRecapContainer';
import LoadingIcon from '../components/LoadingIcon';

function DraftRecap(props) {
  const { leagueState } = useContext(LeagueContext);
  const leagueKey = leagueState[0];

  const queryClient = useQueryClient();
  const data = queryClient.getQueryData(leagueKey);

  const isDataLoaded = data !== undefined;
  const isFetching = useIsFetching() > 0;
  const isLoading = !isDataLoaded || isFetching;

  const draftData = isLoading ? null : data.draft;
  const teamData = isLoading ? null : data.teams;
  const settingsData = isLoading ? null : data.settings;
  const playersData = isLoading ? null : data.players;

  const isMissingDraftData = isLoading
    ? null
    : draftData.length === 0 || draftData[0].playerId === '-1';
  const isMissingPlayerData = isLoading ? null : playersData.length === 0;

  const errorMsg = isMissingDraftData
    ? 'No draft data available for this league'
    : isMissingPlayerData
    ? 'Player Data not available for previous Yahoo leagues'
    : '';

  return (
    <Layout maxWidth={props.maxWidth}>
      {isLoading ? (
        <LoadingIcon />
      ) : isMissingDraftData || isMissingPlayerData ? (
        <Missing>{errorMsg}</Missing>
      ) : (
        <DraftRecapContainer
          draft={draftData}
          teams={teamData}
          settings={settingsData}
          players={playersData}
        />
      )}
    </Layout>
  );
}

const Missing = styled.div`
  padding: 48px 16px;
  text-align: center;
  font-size: 18px;
  color: var(--muted);
`;

export default DraftRecap;

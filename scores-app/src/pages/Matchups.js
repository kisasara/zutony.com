import React, { useContext } from 'react';
import { useQueryClient, useIsFetching } from 'react-query';

import Layout from '../components/Layout';
import LeagueContext from '../components/LeagueContext';
import BoxScoresContainer from '../containers/BoxScoresContainer';
import LoadingIcon from '../components/LoadingIcon';
import RotoError from '../components/RotoError';

function Matchups(props) {
  const { leagueState } = useContext(LeagueContext);
  const leagueKey = leagueState[0];
  const leagueYear = leagueKey[1];

  const queryClient = useQueryClient();
  const data = queryClient.getQueryData(leagueKey);
  const commonData = queryClient.getQueryData([leagueYear, 'common']);

  const isDataLoaded = data !== undefined && data !== null;
  const isCommonDataLoaded = commonData !== undefined && commonData !== null;
  const isFetchingLeague = useIsFetching(leagueKey) > 0;
  const isFetchingCommon = useIsFetching([leagueYear, 'common']) > 0;
  const isFetching = isFetchingLeague || isFetchingCommon;

  const isLoading = !isDataLoaded || !isCommonDataLoaded || isFetching;
  const settingsData = isLoading ? null : data.settings;

  const isRotoLeague =
    isLoading ||
    settingsData[0].scoringType === 'ROTO' ||
    typeof data.scoreboard === 'string';

  return (
    <Layout maxWidth={props.maxWidth}>
      {isLoading ? (
        <LoadingIcon />
      ) : isRotoLeague ? (
        <RotoError />
      ) : (
        <BoxScoresContainer data={data} commonData={commonData} />
      )}
    </Layout>
  );
}

export default Matchups;

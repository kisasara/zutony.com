import React, { useContext } from 'react';
import { useQueryClient, useIsFetching } from 'react-query';

import Layout from '../components/Layout';
import LeagueContext from '../components/LeagueContext';
import LiveFeedContainer from '../containers/LiveFeedContainer';
import LoadingIcon from '../components/LoadingIcon';

function LiveFeed(props) {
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

  return (
    <Layout maxWidth={props.maxWidth}>
      {isLoading ? (
        <LoadingIcon />
      ) : (
        <LiveFeedContainer data={data} commonData={commonData} />
      )}
    </Layout>
  );
}

export default LiveFeed;

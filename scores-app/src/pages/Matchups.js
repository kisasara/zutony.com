import React, { useContext, useState } from 'react';
import { useQueryClient, useIsFetching } from 'react-query';
import styled from 'styled-components';

import Layout from '../components/Layout';
import LeagueContext from '../components/LeagueContext';
import BoxScoresContainer from '../containers/BoxScoresContainer';
import LiveFeedContainer from '../containers/LiveFeedContainer';
import LoadingIcon from '../components/LoadingIcon';
import RotoError from '../components/RotoError';

function Matchups(props) {
  const { leagueState } = useContext(LeagueContext);
  const leagueKey = leagueState[0];
  const leagueYear = leagueKey[1];

  const [activeTab, setActiveTab] = useState('boxscores');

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
        <PageStack>
          <TabBar role='tablist' aria-label='Matchups views'>
            <TabBtn
              type='button'
              role='tab'
              aria-selected={activeTab === 'boxscores'}
              $active={activeTab === 'boxscores'}
              onClick={() => setActiveTab('boxscores')}
            >
              Box Scores &amp; Projections
            </TabBtn>
            <TabBtn
              type='button'
              role='tab'
              aria-selected={activeTab === 'live'}
              $active={activeTab === 'live'}
              onClick={() => setActiveTab('live')}
            >
              Live Feed
            </TabBtn>
          </TabBar>

          {activeTab === 'live' ? (
            <LiveFeedContainer data={data} commonData={commonData} />
          ) : (
            <BoxScoresContainer data={data} commonData={commonData} />
          )}
        </PageStack>
      )}
    </Layout>
  );
}

const PageStack = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
`;

const TabBar = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 8px;
  width: fit-content;
`;

const TabBtn = styled.button`
  padding: 6px 14px;
  border-radius: 6px;
  border: none;
  font-family: inherit;
  font-size: 13px;
  font-weight: ${(props) => (props.$active ? 600 : 500)};
  color: ${(props) => (props.$active ? 'var(--accent-text)' : 'var(--muted)')};
  background: ${(props) =>
    props.$active ? 'var(--accent-soft)' : 'transparent'};
  cursor: pointer;
  transition: background 0.12s, color 0.12s;

  &:hover {
    color: ${(props) => (props.$active ? 'var(--accent-text)' : 'var(--text)')};
    background: ${(props) =>
      props.$active ? 'var(--accent-soft)' : 'var(--surface-2)'};
  }
`;

export default Matchups;

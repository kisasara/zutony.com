import React, { useContext, useMemo } from 'react';
import { useHistory } from 'react-router-dom';
import { useQueryClient, useIsFetching } from 'react-query';
import styled from 'styled-components';

import Layout from '../components/Layout';
import LeagueContext from '../components/LeagueContext';
import LoadingIcon from '../components/LoadingIcon';
import {
  buildOwnershipLookups,
  extractNightlyByDate,
  buildLiveMatchups,
  formatShortDate,
} from '../utils/playerDataUtils';

function Home(props) {
  const history = useHistory();
  const { leagueState } = useContext(LeagueContext);
  const leagueKey = leagueState[0];
  const leagueYear = leagueKey[1];

  const queryClient = useQueryClient();
  const data = queryClient.getQueryData(leagueKey);
  const commonData = queryClient.getQueryData([leagueYear, 'common']);

  const isFetching = useIsFetching() > 0;
  const isLoading =
    data === undefined || commonData === undefined || isFetching;

  const {
    currentWeek,
    liveMatchups,
    latestDateLabel,
    ejections,
    topPerformances,
    coldNights,
    bestFAs,
    trendingFAs,
  } = useMemo(() => {
    if (!data || !commonData) {
      return {
        currentWeek: null,
        liveMatchups: [],
        latestDateLabel: '',
        ejections: [],
        topPerformances: [],
        coldNights: [],
        bestFAs: [],
        trendingFAs: [],
      };
    }

    const lookups = buildOwnershipLookups(data);
    const { dates, byDate } = extractNightlyByDate(commonData, data, lookups);
    const latestDate = dates[dates.length - 1];
    const latest = latestDate ? byDate[latestDate] : { stats: [], ejections: [] };

    const sortedDesc = [...latest.stats].sort((a, b) => b.gs - a.gs);
    const coldPool = latest.stats.filter((p) => (p.mins || 0) >= 20);
    const sortedAsc = [...(coldPool.length >= 4 ? coldPool : latest.stats)].sort(
      (a, b) => a.gs - b.gs
    );

    const faPerf = sortedDesc.filter((p) => p.isFA).slice(0, 4);
    const faTrending = Object.values(lookups.playerById)
      .filter((p) => p.isFA && typeof p.percentChange === 'number')
      .sort((a, b) => (b.percentChange || 0) - (a.percentChange || 0))
      .slice(0, 4);

    return {
      currentWeek: data?.settings?.[0]?.currentWeek || 1,
      liveMatchups: buildLiveMatchups(data),
      latestDateLabel: formatShortDate(latestDate),
      ejections: latest.ejections,
      topPerformances: sortedDesc.slice(0, 4),
      coldNights: sortedAsc.slice(0, 4),
      bestFAs: faPerf,
      trendingFAs: faTrending,
    };
  }, [data, commonData]);

  const openMatchup = (teamId) => {
    if (teamId) localStorage.setItem('teamId', String(teamId));
    history.push('/matchups');
  };

  const openPlayer = (playerName) => {
    history.push(`/players?player=${encodeURIComponent(playerName)}`);
  };

  const openPlayersView = (params) => {
    history.push(`/players?${params}`);
  };

  const renderPerfPanel = (title, list, mode, viewAllQuery) => (
    <div className='zs-panel'>
      <PanelHeader>
        <PanelTitle>{title}</PanelTitle>
        <ActionLink type='button' onClick={() => openPlayersView(viewAllQuery)}>
          View all →
        </ActionLink>
      </PanelHeader>
      <TableScroll>
        <table className='zs-pl num'>
          <thead>
            <tr>
              <th className='l'>Player</th>
              <th>3PM</th>
              <th>PTS</th>
              <th>REB</th>
              <th>AST</th>
              <th>STL</th>
              <th>BLK</th>
              <th>TO</th>
              <th>GS</th>
            </tr>
          </thead>
          <tbody>
            {list.length === 0 ? (
              <tr>
                <td colSpan={9} className='l subtext'>
                  No nightly box scores recorded yet.
                </td>
              </tr>
            ) : (
              list.map((p) => {
                const pillCls =
                  mode === 'fa'
                    ? 'zs-pill-b'
                    : mode === 'cold'
                    ? 'zs-pill-r'
                    : 'zs-pill-g';
                return (
                  <tr
                    key={`${mode}-${p.id}`}
                    className='clickable'
                    onClick={() => openPlayer(p.name)}
                  >
                    <td className='l'>
                      <div>
                        <span className='zs-plink'>{p.name}</span>
                        {p.nbaTeam ? (
                          <SubInline className='subtext'> {p.nbaTeam}</SubInline>
                        ) : null}
                      </div>
                      <SubLine className='subtext'>
                        {p.owner} · FG {p.fg} · FT {p.ft} · {p.mins}m
                      </SubLine>
                    </td>
                    <td>{p.threes}</td>
                    <td>{p.pts}</td>
                    <td>{p.rebs}</td>
                    <td>{p.asts}</td>
                    <td>{p.stls}</td>
                    <td>{p.blks}</td>
                    <td>{p.tos}</td>
                    <td>
                      <span className={`zs-pill ${pillCls}`}>
                        {p.gs.toFixed(1)}
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </TableScroll>
    </div>
  );

  return (
    <Layout maxWidth={props.maxWidth}>
      {isLoading ? (
        <LoadingIcon />
      ) : (
        <Stack>
          {/* Live Matchups — Option 4 Rounded Flush Grid, Original Yahoo Order, No Team Highlight */}
          <SectionBlock>
            <SectionTop>
              <SectionHeading className='subtext'>
                Week {currentWeek} Live Matchups
              </SectionHeading>
              <ActionLink
                type='button'
                onClick={() => history.push('/scoreboard')}
              >
                Full Scoreboard →
              </ActionLink>
            </SectionTop>

            <div className='zs-card'>
              <MatchupGrid>
                {liveMatchups.map((m, idx) => {
                  const aWin = m.aScore > m.bScore;
                  const bWin = m.bScore > m.aScore;
                  return (
                    <MatchupCell
                      key={idx}
                      onClick={() => openMatchup(m.aTeam?.teamId)}
                    >
                      <MatchupRow>
                        <TeamText>
                          <TeamName $lead={aWin}>
                            {m.aTeam?.fullTeamName}
                          </TeamName>
                          {m.aTeam?.firstName &&
                          m.aTeam.firstName !== m.aTeam.fullTeamName ? (
                            <MgrTag className='subtext'>
                              {m.aTeam.firstName}
                            </MgrTag>
                          ) : null}
                        </TeamText>
                        <ScoreNum className='num' $lead={aWin}>
                          {m.aScore}
                        </ScoreNum>
                      </MatchupRow>
                      <MatchupRow $second>
                        <TeamText>
                          <TeamName $lead={bWin}>
                            {m.bTeam?.fullTeamName}
                          </TeamName>
                          {m.bTeam?.firstName &&
                          m.bTeam.firstName !== m.bTeam.fullTeamName ? (
                            <MgrTag className='subtext'>
                              {m.bTeam.firstName}
                            </MgrTag>
                          ) : null}
                        </TeamText>
                        <ScoreNum className='num' $lead={bWin}>
                          {m.bScore}
                        </ScoreNum>
                      </MatchupRow>
                    </MatchupCell>
                  );
                })}
              </MatchupGrid>
            </div>

            {ejections.length > 0 ? (
              <EjectionBar className='subtext'>
                <EjectionLabel>Ejections ({ejections.length}):</EjectionLabel>
                <span>{ejections.join(' · ')}</span>
              </EjectionBar>
            ) : null}
          </SectionBlock>

          {/* Equal-weight Top Performances & Cold Nights */}
          <TwoColGrid>
            {renderPerfPanel(
              `Top Performances${latestDateLabel ? ` · ${latestDateLabel}` : ''}`,
              topPerformances,
              'top',
              'view=nightly&sort=gs&dir=desc'
            )}
            {renderPerfPanel(
              `Cold Nights${latestDateLabel ? ` · ${latestDateLabel}` : ''}`,
              coldNights,
              'cold',
              'view=nightly&sort=gs&dir=asc'
            )}
          </TwoColGrid>

          {/* Free Agents: Best Performers + Trending Movers */}
          <FreeAgentGrid>
            <div style={{ minWidth: 0 }}>
              {renderPerfPanel(
                'Best Free Agent Performers',
                bestFAs,
                'fa',
                'view=nightly&fa=1&sort=gs&dir=desc'
              )}
            </div>

            <div className='zs-panel' style={{ minWidth: 0 }}>
              <PanelHeader>
                <PanelTitle>Trending Free Agents</PanelTitle>
                <ActionLink
                  type='button'
                  onClick={() => openPlayersView('view=pool&fa=1')}
                >
                  All FAs →
                </ActionLink>
              </PanelHeader>
              <div>
                {trendingFAs.length === 0 ? (
                  <EmptyTrend className='subtext'>
                    No trending free agent data available.
                  </EmptyTrend>
                ) : (
                  trendingFAs.map((p) => (
                    <TrendRow
                      key={p.playerId}
                      onClick={() => openPlayer(p.playerName)}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div>
                          <span className='zs-plink'>{p.playerName}</span>
                          {p.nbaTeam ? (
                            <SubInline className='subtext'>
                              {' '}
                              {p.nbaTeam}
                            </SubInline>
                          ) : null}
                        </div>
                        <SubLine className='subtext'>
                          {Number(p.percentOwned || 0).toFixed(0)}% rostered
                          {p.totalRankingSeason
                            ? ` · Rk #${Math.round(p.totalRankingSeason)}`
                            : ''}
                        </SubLine>
                      </div>
                      <span
                        className={`zs-pill num ${
                          (p.percentChange || 0) >= 0 ? 'zs-pill-g' : 'zs-pill-r'
                        }`}
                      >
                        {(p.percentChange || 0) >= 0 ? '+' : ''}
                        {Number(p.percentChange || 0).toFixed(1)}%
                      </span>
                    </TrendRow>
                  ))
                )}
              </div>
            </div>
          </FreeAgentGrid>
        </Stack>
      )}
    </Layout>
  );
}

const Stack = styled.div`
  display: flex;
  flex-direction: column;
  gap: 16px;
`;

const SectionBlock = styled.section`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const SectionTop = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
`;

const SectionHeading = styled.h2`
  font-size: 12px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  margin: 0;
`;

const ActionLink = styled.button`
  font-size: 12px;
  font-weight: 500;
  color: var(--accent-text);
  background: transparent;
  border: 0;
  padding: 0;
  cursor: pointer;

  &:hover {
    text-decoration: underline;
    text-underline-offset: 2px;
  }
`;

const MatchupGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  margin: -1px 0 0 -1px;

  @media (max-width: 1024px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  @media (max-width: 640px) {
    grid-template-columns: 1fr;
  }
`;

const MatchupCell = styled.div`
  background: var(--surface);
  border-top: 1px solid var(--border);
  border-left: 1px solid var(--border);
  padding: 11px 14px;
  cursor: pointer;
  transition: background 0.12s;

  &:hover {
    background: var(--row-hover);
  }
`;

const MatchupRow = styled.div`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin-top: ${(props) => (props.$second ? '4px' : '0')};
`;

const TeamText = styled.div`
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const TeamName = styled.span`
  font-size: 13.5px;
  color: var(--text);
  font-weight: ${(props) => (props.$lead ? 600 : 400)};
`;

const MgrTag = styled.span`
  font-size: 11.5px;
  margin-left: 5px;
`;

const ScoreNum = styled.span`
  font-size: 15.5px;
  flex-shrink: 0;
  color: ${(props) => (props.$lead ? 'var(--accent-text)' : 'var(--muted)')};
  font-weight: ${(props) => (props.$lead ? 700 : 500)};
`;

const EjectionBar = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  font-size: 12px;
`;

const EjectionLabel = styled.span`
  font-weight: 600;
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--accent-text);
`;

const TwoColGrid = styled.section`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;

  @media (max-width: 1024px) {
    grid-template-columns: 1fr;
  }
`;

const FreeAgentGrid = styled.section`
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
  gap: 16px;

  @media (max-width: 1024px) {
    grid-template-columns: 1fr;
  }
`;

const PanelHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 14px;
  border-bottom: 1px solid var(--border);
`;

const PanelTitle = styled.h2`
  font-size: 13.5px;
  font-weight: 600;
  color: var(--text);
  margin: 0;
`;

const TableScroll = styled.div`
  overflow-x: auto;
`;

const SubInline = styled.span`
  font-size: 11px;
`;

const SubLine = styled.div`
  font-size: 11px;
  margin-top: 2px;
`;

const TrendRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 9px 14px;
  border-bottom: 1px solid var(--border-soft);
  cursor: pointer;

  &:last-child {
    border-bottom: 0;
  }

  &:hover {
    background: var(--row-hover);
  }
`;

const EmptyTrend = styled.div`
  padding: 14px;
  font-size: 12px;
`;

export default Home;

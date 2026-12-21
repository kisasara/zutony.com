import { useContext } from 'react';
import { useQueryClient } from 'react-query';
import styled from 'styled-components';

import LeagueContext from './LeagueContext';
import StatusIndicator from './StatusIndicator';

function LeagueSettings() {
  const { leagueState } = useContext(LeagueContext);
  const [leagueKey] = leagueState;

  const [leagueId, leagueYear] = leagueKey;

  const queryClient = useQueryClient();
  const data = queryClient.getQueryData(leagueKey);

  const leagueName = data?.leagueName || 'ur mom';
  const rawId = leagueId?.includes('.l.') ? leagueId.split('.l.')[1] : leagueId;

  return (
    <Container>
      <Label>League</Label>
      <Badge
        href={`https://basketball.fantasysports.yahoo.com/nba/${rawId}`}
        target='_blank'
        rel='noopener noreferrer'
        title={`Yahoo League ${rawId}`}
      >
        {leagueName}
      </Badge>
      <StatusIndicator updatedAt={data?.updatedAt} />
      <Label>Season</Label>
      <SeasonText>{leagueYear}</SeasonText>
    </Container>
  );
}

const Container = styled.div`
  display: flex;
  flex-direction: row;
  align-items: center;
`;

const Label = styled.p`
  text-transform: uppercase;
  text-decoration: none;

  margin-left: 0.35rem;
`;

const Badge = styled.a`
  margin-left: 0.35rem;
  margin-right: 0.25rem;
  color: #ffffff;
  font-weight: 600;
  text-decoration: underline;
`;

const SeasonText = styled.span`
  margin-left: 0.35rem;
  font-weight: 600;
`;

export default LeagueSettings;

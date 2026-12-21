import React, { useContext } from 'react';
import { useQueryClient, useIsFetching } from 'react-query';
import styled from 'styled-components';

import LeagueContext from '../components/LeagueContext';
import LoadingIcon from './LoadingIcon';

function MessageBoard() {
  const { leagueState } = useContext(LeagueContext);
  const leagueKey = leagueState[0];
  const leagueYear = leagueKey[1];

  const queryClient = useQueryClient();
  const commonData = queryClient.getQueryData([leagueYear, 'common']);
  const data = queryClient.getQueryData(leagueKey);

  const isDataLoaded = commonData !== undefined && data !== undefined;
  const isFetching = useIsFetching() > 0;

  const isLoading = !isDataLoaded || isFetching;

  const messageData = isLoading ? null : commonData?.messageboard;
  const unrosteredData = isLoading ? null : data?.daily;
  const rostersData = isLoading ? null : data?.rosters;
  const playersData = isLoading ? null : data?.players;

  const messageArray = [];

  const formatMessage = (msg, idx) => {
    let content;
    switch (msg.type) {
      case 'stat': {
        const mainStats = `${msg.pts}/${msg.rebs}/${msg.asts}/${msg.stls}/${msg.blks}/${msg.tos}`;
        const shootingStats = `(${msg.fgMade}/${msg.fgAtt}, ${msg.threes}/${msg.threesAtt}, ${msg.ftMade}/${msg.ftAtt})`;
        content = `[${Number(msg.gs).toFixed(1)}] ${
          msg.fullName
        } with ${mainStats} on ${shootingStats} shooting in ${
          msg.mins
        } minutes`;
        break;
      }
      case 'date': {
        const options = {
          weekday: 'long',
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        };
        const split = msg.date.split('-');
        const date = new Date(split[0], split[1] - 1, split[2]);

        const formattedDate = date.toLocaleDateString('en-US', options);

        return (
          <li key={`date-${msg.date}`}>
            <DateHeader>{formattedDate}</DateHeader>
          </li>
        );
      }
      case 'ejection':
        content = `${msg.fullName} has been ejected!`;
        break;
      case 'dailyHeader': {
        const style = {
          margin: 'auto auto',
          fontWeight: 'bold',
          textAlign: 'center',
        };
        return (
          <li key={`header-${msg.msg}`}>
            <p style={style}>{msg.msg}</p>
          </li>
        );
      }
      default:
        content = msg.msg;
    }
    return (
      <li key={`${msg.time || 'msg'}-${idx}`}>
        <b>{msg.user}: </b>
        {content}
      </li>
    );
  };

  if (!isLoading && messageData) {
    Object.keys(messageData)
      .sort()
      .forEach((date) => {
        messageArray.push({ type: 'date', date: date });

        const unsortedMessages = [];
        Object.keys(messageData[date]).forEach((key) => {
          unsortedMessages.push(messageData[date][key]);
        });

        unsortedMessages.sort((a, b) => (b.time > a.time ? -1 : 1));
        unsortedMessages.forEach((o) => messageArray.push(o));
      });

    const trendingNumShow = 3;
    const trendingPlayers = (playersData || [])
      .filter(
        (p) => !(rostersData || []).some((roster) => roster.playerId === p.playerId)
      )
      .sort((a, b) => (b.percentChange || 0) - (a.percentChange || 0))
      .slice(0, trendingNumShow);

    if (unrosteredData?.length > 0 || trendingPlayers?.length > 0) {
      messageArray.push({
        type: 'dailyHeader',
        user: 'BOT',
        msg: 'Available FREE AGENTS in this league',
      });

      (unrosteredData || []).forEach((d) => {
        messageArray.push({
          ...d,
          type: 'stat',
          user: 'BOT',
        });
      });

      trendingPlayers.forEach((p) => {
        messageArray.push({
          msg: `[+${Number(p.percentChange || 0).toFixed(1)}%] ${p.playerName}`,
          type: 'msg',
          user: 'BOT',
        });
      });
    }
  }

  return (
    <Container>
      {isLoading ? (
        <LoadingIcon />
      ) : (
        <MessageBoardContainer>
          <ScrollWrapper>
            <Messages>
              {messageArray.map((msg, idx) => formatMessage(msg, idx))}
            </Messages>
          </ScrollWrapper>
        </MessageBoardContainer>
      )}
    </Container>
  );
}

const Container = styled.div`
  display: flex;
  flex-direction: column;

  width: calc(100% - 2px);
  max-width: 800px;
  margin: 0.75rem 0.5rem;
`;

const MessageBoardContainer = styled.div``;

const ScrollWrapper = styled.div`
  display: flex;
  flex-direction: column-reverse;

  min-height: 500px;
  max-height: 600px;
  overflow: auto;

  border: 1px solid white;
`;

const Messages = styled.ul`
  display: flex;
  flex-direction: column;

  color: black;
  background-color: gainsboro;
  padding: 0;

  list-style-type: none;

  li {
    padding: 0.1rem 0.25rem;
  }

  li:nth-child(odd) {
    background-color: silver;
  }
`;

const DateHeader = styled.p`
  text-align: center;
  font-size: 14px;
  text-transform: uppercase;

  background-color: gray;
`;

export default MessageBoard;

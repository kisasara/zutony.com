import React, { useState, useEffect } from 'react';
import { Switch, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from 'react-query';

import Home from './pages/Home';
import Teams from './pages/Teams';
import Matchups from './pages/Matchups';
import LiveFeed from './pages/LiveFeed';
import FunStats from './pages/FunStats';
import Scoreboard from './pages/Scoreboard';
import Compare from './pages/Compare';
import DraftRecap from './pages/DraftRecap';
import Players from './pages/Players';
import Error from './pages/Error';
import LeagueContext from './components/LeagueContext';
import ChristmasDecor from './components/ChristmasDecor';
import { fetchDynamo, fetchFirebase } from './utils/webAPI';
import { CHRISTMAS_THEME_ENABLED } from './utils/featureFlags';

const maxWidth = 1280;

const defaultLeagueId = '478.l.106209';
const defaultLeagueYear = 2027;

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      refetchOnMount: false,
      refetchOnReconnect: false,
      cacheTime: Infinity,
    },
  },
});

function App() {
  const fetchAllData = async (leagueKey) => {
    const leagueYear = leagueKey[1];

    const statusLeagueKey = queryClient.getQueryState(leagueKey);
    const statusCommon = queryClient.getQueryState([leagueYear, 'common']);

    if (statusLeagueKey === undefined || statusCommon === undefined) {
      await Promise.all([
        queryClient.fetchQuery(leagueKey, fetchDynamo),
        queryClient.fetchQuery([leagueYear, 'common'], fetchFirebase),
      ]);
    }
  };

  const [leagueKey, setLeagueKey] = useState([
    defaultLeagueId,
    defaultLeagueYear,
  ]);
  const [showLeagueModal, setShowLeagueModal] = useState(false);
  const [isDark, setIsDark] = useState(() => {
    const saved = localStorage.getItem('zutony_scores_theme');
    return saved ? saved === 'dark' : false;
  });

  useEffect(() => {
    document.body.classList.remove('mode-dark', 'mode-light');
    document.body.classList.add(isDark ? 'mode-dark' : 'mode-light');
    localStorage.setItem('zutony_scores_theme', isDark ? 'dark' : 'light');
  }, [isDark]);

  useEffect(() => {
    document.body.classList.toggle('theme-christmas', CHRISTMAS_THEME_ENABLED);
  }, []);

  const toggleTheme = () => setIsDark((prev) => !prev);

  const contextValue = {
    defaultLeagueYear: defaultLeagueYear,
    leagueState: [leagueKey, setLeagueKey],
    modalState: [showLeagueModal, setShowLeagueModal],
    themeState: [isDark, toggleTheme],
  };

  const status = queryClient.getQueryState(leagueKey);
  if (status === undefined) {
    fetchAllData(leagueKey);
  }

  return (
    <LeagueContext.Provider value={contextValue}>
      {CHRISTMAS_THEME_ENABLED ? <ChristmasDecor isDark={isDark} /> : null}
      <QueryClientProvider client={queryClient}>
        <Switch>
          <Route
            exact
            path='/'
            render={(props) => <Home {...props} maxWidth={maxWidth} />}
          />
          <Route
            path='/teams'
            render={(props) => <Teams {...props} maxWidth={maxWidth} />}
          />
          <Route
            path='/scoreboard'
            render={(props) => <Scoreboard {...props} maxWidth={maxWidth} />}
          />
          <Route
            path='/matchups'
            render={(props) => <Matchups {...props} maxWidth={maxWidth} />}
          />
          <Route
            path='/live'
            render={(props) => <LiveFeed {...props} maxWidth={maxWidth} />}
          />
          <Route
            path='/fun-stats'
            render={(props) => <FunStats {...props} maxWidth={maxWidth} />}
          />
          <Route
            path='/compare'
            render={(props) => <Compare {...props} maxWidth={maxWidth} />}
          />
          <Route
            path='/draft'
            render={(props) => <DraftRecap {...props} maxWidth={maxWidth} />}
          />
          <Route
            path='/draftrecap'
            render={(props) => <DraftRecap {...props} maxWidth={maxWidth} />}
          />
          <Route
            path='/players'
            render={(props) => <Players {...props} maxWidth={maxWidth} />}
          />
          <Route render={(props) => <Error {...props} maxWidth={maxWidth} />} />
        </Switch>
      </QueryClientProvider>
    </LeagueContext.Provider>
  );
}

export default App;

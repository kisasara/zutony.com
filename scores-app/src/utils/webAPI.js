const DATA_BASE = `${process.env.PUBLIC_URL || '/scores'}/data`;

export const fetchFirebase = async () => {
  const res = await fetch(`${DATA_BASE}/common.json`, { cache: 'no-cache' });
  if (!res.ok) {
    throw new Error(`Failed to load common.json (${res.status})`);
  }
  return res.json();
};

export const fetchDynamo = async () => {
  const res = await fetch(`${DATA_BASE}/league.json`, { cache: 'no-cache' });
  if (!res.ok) {
    throw new Error(`Failed to load league.json (${res.status})`);
  }
  return res.json();
};

export const requestLeagueId = async () => ['SINGLE_LEAGUE'];

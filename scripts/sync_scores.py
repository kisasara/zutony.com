#!/usr/bin/env python3
"""Sync Yahoo Fantasy Basketball league data ('ur mom') + ESPN public NBA stats
into static JSON files for zutony.com/scores.

Adapted from E-Feng/FantasyBBallAnalytics (Apache-2.0) for single-league static hosting.

Environment variables:
  YAHOO_CLIENT_ID       Yahoo Developer App Client ID (required)
  YAHOO_CLIENT_SECRET   Yahoo Developer App Client Secret (required)
  YAHOO_REFRESH_TOKEN   Yahoo OAuth2 refresh token (required)
  YAHOO_LEAGUE_ID       Numeric Yahoo league ID or full key (default: 106209)
  OUTPUT_DIR            Output directory for JSON files (default: scores/data)
"""

from __future__ import annotations

import json
import os
import sys
import unicodedata
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any

import pandas as pd
import requests

# ---------------------------------------------------------------------------
# Constants (aligned with E-Feng/FantasyBBallAnalytics frontend expectations)
# ---------------------------------------------------------------------------

PTS = "0"
BLKS = "1"
STLS = "2"
ASTS = "3"
OREBS = "4"
DREBS = "5"
REBS = "6"
EJS = "7"
FLAGS = "8"
PFS = "9"
TECHS = "10"
TOS = "11"
DQS = "12"
FG_MADE = "13"
FG_ATT = "14"
FT_MADE = "15"
FT_ATT = "16"
THREES = "17"
THREE_ATT = "18"
FG_PER = "19"
FT_PER = "20"
THREE_PER = "21"
AST_TO_R = "35"
DDS = "37"
TDS = "38"
MINS = "40"

SEASON = "0"
LAST7 = "1"
LAST15 = "2"
LAST30 = "3"

# Yahoo API stat IDs
MINS_Y = "2"
FG_ATT_Y = "3"
FG_MADE_Y = "4"
FG_PER_Y = "5"
FG_DISP_Y = "9004003"
FT_ATT_Y = "6"
FT_MADE_Y = "7"
FT_PER_Y = "8"
FT_DISP_Y = "9007006"
THREE_ATT_Y = "9"
THREES_Y = "10"
THREE_PER_Y = "11"
PTS_Y = "12"
OREBS_Y = "13"
DREBS_Y = "14"
REBS_Y = "15"
ASTS_Y = "16"
STLS_Y = "17"
BLKS_Y = "18"
TOS_Y = "19"
AST_TO_R_Y = "20"
PFS_Y = "21"
DQS_Y = "22"
TECHS_Y = "23"
EJS_Y = "24"
FLAGS_Y = "25"
DDS_Y = "27"
TDS_Y = "28"

STAT_IDS_MAP_TO_ESPN = {
    MINS_Y: MINS,
    FG_DISP_Y: -1,
    FG_ATT_Y: FG_ATT,
    FG_PER_Y: FG_PER,
    FT_DISP_Y: -1,
    FT_ATT_Y: FT_ATT,
    FT_PER_Y: FT_PER,
    THREES_Y: THREES,
    THREE_ATT_Y: THREE_ATT,
    THREE_PER_Y: THREE_PER,
    PTS_Y: PTS,
    OREBS_Y: OREBS,
    DREBS_Y: DREBS,
    REBS_Y: REBS,
    ASTS_Y: ASTS,
    STLS_Y: STLS,
    BLKS_Y: BLKS,
    TOS_Y: TOS,
    AST_TO_R_Y: AST_TO_R,
    DDS_Y: DDS,
    TDS_Y: TDS,
}

SLOT_IDS_MAP_TO_ESPN = {
    "PG": 0,
    "SG": 1,
    "SF": 2,
    "PF": 3,
    "C": 4,
    "G": 5,
    "F": 6,
    "Util": 11,
    "BN": 12,
    "IL": 13,
    "IL+": 13,
}

ESPN_PRO_TEAM_TO_NBA = {
    1: "ATL", 2: "BOS", 3: "NOP", 4: "CHI", 5: "CLE", 6: "DAL", 7: "DEN", 8: "DET",
    9: "GSW", 10: "HOU", 11: "IND", 12: "LAC", 13: "LAL", 14: "MIA", 15: "MIL",
    16: "MIN", 17: "BKN", 18: "NYK", 19: "ORL", 20: "PHI", 21: "PHX", 22: "POR",
    23: "SAC", 24: "SAS", 25: "OKC", 26: "UTA", 27: "WAS", 28: "TOR", 29: "MEM",
    30: "CHA",
}

YAHOO_BASE_URL = "https://fantasysports.yahooapis.com/fantasy/v2/{}?format=json_f"
ESPN_BASE_URL = (
    "https://lm-api-reads.fantasy.espn.com/apis/v3/games/fba/seasons/{}/segments/0/leagues/{}"
)
ESPN_DATA_FETCH_LEAGUE_ID = "1978554631"


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def strip_character_accents(value: str) -> str:
    nfkd_form = unicodedata.normalize("NFKD", value)
    return "".join(c for c in nfkd_form if not unicodedata.combining(c))


def normalize_name(name: str) -> str:
    return strip_character_accents(name).replace(".", "").strip()


def calculate_gamescore(player: dict[str, Any]) -> float | None:
    try:
        score = (
            player["pts"]
            + 0.4 * player["fgMade"]
            - 0.7 * player["fgAtt"]
            - 0.4 * (player["ftAtt"] - player["ftMade"])
            + 0.5 * player["rebs"]
            + player["stls"]
            + 0.7 * player["asts"]
            + 0.7 * player["blks"]
            - player["tos"]
        )
        return round(score, 1)
    except Exception:
        return None


def format_stat_ratings(data: list[dict[str, Any]]) -> dict[str, float]:
    return {str(stat["forStat"]): round(float(stat["rating"]), 2) for stat in data}


def format_stats(data: dict[str, Any]) -> dict[str, float]:
    formatted: dict[str, float] = {}
    for stat_id, val in data.items():
        if val == "Infinity" or val is None:
            formatted[stat_id] = 0.0
        else:
            formatted[stat_id] = round(float(val), 2)
    return formatted


def map_yahoo_positions_to_espn(positions: Any) -> list[int]:
    if isinstance(positions, (dict, str)):
        positions = [positions]
    slot_ids: list[int] = []
    for pos in positions or []:
        if isinstance(pos, dict):
            pos = pos.get("position")
        slot_id = SLOT_IDS_MAP_TO_ESPN.get(pos, -1)
        if 0 <= slot_id <= 4 and slot_id not in slot_ids:
            slot_ids.append(slot_id)
    return slot_ids


def make_team_abbrev(name: str, team_id: int) -> str:
    letters = "".join(ch for ch in name.upper() if ch.isalnum())
    return (letters[:4] if letters else f"T{team_id:02d}")


def clean_records(df: pd.DataFrame) -> list[dict[str, Any]]:
    if df.empty:
        return []
    raw = df.to_dict(orient="records")
    return [{k: v for k, v in row.items() if v == v} for row in raw]


# ---------------------------------------------------------------------------
# Yahoo API
# ---------------------------------------------------------------------------

def refresh_yahoo_access_token(
    client_id: str, client_secret: str, refresh_token: str
) -> str:
    res = requests.post(
        "https://api.login.yahoo.com/oauth2/get_token",
        headers={"Content-Type": "application/x-www-form-urlencoded"},
        data={
            "client_id": client_id,
            "client_secret": client_secret,
            "grant_type": "refresh_token",
            "redirect_uri": "oob",
            "refresh_token": refresh_token,
        },
        timeout=30,
    )
    if res.status_code != 200:
        raise RuntimeError(f"Yahoo OAuth token refresh failed ({res.status_code}): {res.text}")
    return res.json()["access_token"]


def yahoo_get(access_token: str, path: str) -> dict[str, Any]:
    url = YAHOO_BASE_URL.format(path.rstrip("/"))
    res = requests.get(url, headers={"Authorization": f"Bearer {access_token}"}, timeout=30)
    if res.status_code != 200:
        raise RuntimeError(f"Yahoo API request failed for {path} ({res.status_code}): {res.text}")
    return res.json()


def resolve_yahoo_league_key(access_token: str, raw_league_id: str) -> tuple[str, int]:
    """Return (league_key, espn_season_year), e.g. ('478.l.106209', 2027)."""
    if ".l." in raw_league_id:
        data = yahoo_get(access_token, f"league/{raw_league_id}")
        season = int(data["fantasy_content"]["league"]["season"])
        return raw_league_id, season + 1

    game_data = yahoo_get(access_token, "game/nba")
    game = game_data["fantasy_content"]["game"]
    game_key = str(game["game_key"])
    season = int(game["season"])
    return f"{game_key}.l.{raw_league_id}", season + 1


def fetch_yahoo_player_map(access_token: str, league_key: str) -> pd.DataFrame:
    players_data: list[dict[str, str]] = []
    start = 0
    step = 25
    while True:
        try:
            data = yahoo_get(access_token, f"league/{league_key}/players;start={start}")
        except RuntimeError:
            break
        players = data.get("fantasy_content", {}).get("league", {}).get("players") or []
        if not players:
            break
        for entry in players:
            player = entry["player"]
            players_data.append(
                {
                    "playerId": str(player["player_id"]),
                    "playerName": strip_character_accents(player["name"]["full"]),
                }
            )
        if len(players) < step:
            break
        start += step
    return pd.DataFrame.from_records(players_data)


# ---------------------------------------------------------------------------
# Yahoo Transformers
# ---------------------------------------------------------------------------

def transform_yahoo_settings(data: dict[str, Any]) -> pd.DataFrame:
    league = data["fantasy_content"]["league"]
    row: dict[str, Any] = {
        "isActive": not bool(league.get("is_finished", 0)),
        "startWeek": int(league.get("start_week", 1)),
        "currentWeek": int(league.get("current_week", 1)),
        "scoringType": league.get("scoring_type", "head"),
        "categoryIds": [int(MINS)],
    }

    for stat_entry in league["settings"]["stat_categories"]["stats"]:
        stat = stat_entry["stat"]
        stat_id = str(stat["stat_id"])
        espn_id = int(STAT_IDS_MAP_TO_ESPN.get(stat_id, -1))
        if espn_id >= 0:
            row["categoryIds"].append(espn_id)

    roster_positions = league.get("settings", {}).get("roster_positions") or []
    lineup_slot_counts: dict[str, int] = {}
    for pos_entry in roster_positions:
        rp = pos_entry.get("roster_position", pos_entry)
        slot_id = SLOT_IDS_MAP_TO_ESPN.get(rp.get("position"))
        if slot_id is not None:
            key = str(slot_id)
            lineup_slot_counts[key] = lineup_slot_counts.get(key, 0) + int(rp.get("count", 0))
    if lineup_slot_counts:
        row["lineupSlotCounts"] = lineup_slot_counts

    return pd.DataFrame.from_records([row])


def transform_yahoo_teams(data: dict[str, Any]) -> pd.DataFrame:
    rows: list[dict[str, Any]] = []
    for entry in data["fantasy_content"]["league"]["teams"]:
        team = entry["team"]
        team_id = int(team["team_id"])
        standings = team.get("team_standings", {})
        outcomes = standings.get("outcome_totals", {})
        managers = team.get("managers") or []
        nickname = managers[0]["manager"].get("nickname", "") if managers else ""
        rows.append(
            {
                "teamId": team_id,
                "fullTeamName": team["name"],
                "abbrev": make_team_abbrev(team["name"], team_id),
                "seed": int(standings.get("rank") or 0),
                "wins": int(outcomes.get("wins", 0) or 0),
                "losses": int(outcomes.get("losses", 0) or 0),
                "firstName": nickname,
                "lastName": "",
            }
        )
    return pd.DataFrame.from_records(rows)


def transform_yahoo_rosters(data: dict[str, Any]) -> pd.DataFrame:
    rows: list[dict[str, Any]] = []
    for entry in data["fantasy_content"]["league"]["teams"]:
        team = entry["team"]
        team_id = int(team["team_id"])
        for player_entry in team.get("roster", {}).get("players") or []:
            player = player_entry["player"]
            selected_pos = player.get("selected_position", {}).get("position", "BN")
            rows.append(
                {
                    "teamId": team_id,
                    "playerId": str(player["player_id"]),
                    "lineupSlotId": SLOT_IDS_MAP_TO_ESPN.get(selected_pos, 12),
                    "eligibleSlots": map_yahoo_positions_to_espn(
                        player.get("eligible_positions")
                    ),
                    "acquisitionType": "",
                }
            )
    return pd.DataFrame.from_records(rows)


def _safe_int(val: Any) -> int:
    if val in (None, "", "-"):
        return 0
    return int(float(val))


def _safe_float(val: Any) -> float:
    if val in (None, "", "-"):
        return 0.0
    return float(val)


def transform_yahoo_scoreboard(data: dict[str, Any]) -> pd.DataFrame:
    rows: list[dict[str, Any]] = []
    league = data["fantasy_content"]["league"]
    for match_entry in league.get("scoreboard", {}).get("matchups") or []:
        matchup = match_entry["matchup"]
        week = int(matchup["week"])
        teams = matchup.get("teams") or []
        if len(teams) < 2:
            continue
        team_id_1 = int(teams[0]["team"]["team_id"])
        team_id_2 = int(teams[1]["team"]["team_id"])
        winner_team_key = matchup.get("winner_team_key")

        for team_entry in teams:
            team = team_entry["team"]
            team_id = int(team["team_id"])
            stats = team.get("team_stats", {}).get("stats") or []
            stats_dict = {str(s["stat"]["stat_id"]): s["stat"]["value"] for s in stats}

            if winner_team_key:
                won = team.get("team_key") == winner_team_key
            else:
                won = float(team.get("win_probability", 0) or 0) > 0.5

            row: dict[str, Any] = {
                "week": week,
                "teamId": team_id,
                "awayId": team_id_1 if team_id == team_id_2 else team_id_2,
                "won": won,
                "fgMade": _safe_int(stats_dict.get(FG_MADE_Y)),
                "fgAtt": _safe_int(stats_dict.get(FG_ATT_Y)),
                "fgPer": _safe_float(stats_dict.get(FG_PER_Y)),
                "ftMade": _safe_int(stats_dict.get(FT_MADE_Y)),
                "ftAtt": _safe_int(stats_dict.get(FT_ATT_Y)),
                "ftPer": _safe_float(stats_dict.get(FT_PER_Y)),
                "threes": _safe_int(stats_dict.get(THREES_Y)),
                "orebs": _safe_int(stats_dict.get(OREBS_Y)),
                "drebs": _safe_int(stats_dict.get(DREBS_Y)),
                "rebs": _safe_int(stats_dict.get(REBS_Y)),
                "asts": _safe_int(stats_dict.get(ASTS_Y)),
                "stls": _safe_int(stats_dict.get(STLS_Y)),
                "blks": _safe_int(stats_dict.get(BLKS_Y)),
                "tos": _safe_int(stats_dict.get(TOS_Y)),
                "dqs": _safe_int(stats_dict.get(DQS_Y)),
                "ejs": _safe_int(stats_dict.get(EJS_Y)),
                "flags": _safe_int(stats_dict.get(FLAGS_Y)),
                "pfs": _safe_int(stats_dict.get(PFS_Y)),
                "techs": _safe_int(stats_dict.get(TECHS_Y)),
                "pts": _safe_int(stats_dict.get(PTS_Y)),
            }
            rows.append(row)
    return pd.DataFrame.from_records(rows)


def transform_yahoo_draft(data: dict[str, Any]) -> pd.DataFrame:
    rows: list[dict[str, Any]] = []
    for entry in data["fantasy_content"]["league"].get("draft_results") or []:
        pick = entry.get("draft_result") or {}
        if pick.get("player_key"):
            rows.append(
                {
                    "pickNumber": int(pick["pick"]),
                    "round": int(pick["round"]),
                    "teamId": int(pick["team_key"].split(".")[-1]),
                    "playerId": str(pick["player_key"].split(".")[-1]),
                }
            )
    return pd.DataFrame.from_records(rows)


# ---------------------------------------------------------------------------
# ESPN Public NBA Stats & Schedule
# ---------------------------------------------------------------------------

def espn_get_season_info(season_year: int) -> dict[str, Any]:
    url = f"https://lm-api-reads.fantasy.espn.com/apis/v3/games/fba/seasons/{season_year}"
    res = requests.get(url, timeout=30)
    res.raise_for_status()
    return res.json()


def espn_fetch_players_and_daily(season_year: int) -> tuple[pd.DataFrame, pd.DataFrame]:
    season_info = espn_get_season_info(season_year)
    scoring_period = max(1, int(season_info["currentScoringPeriod"]["id"]) - 1)

    league_url = ESPN_BASE_URL.format(season_year, ESPN_DATA_FETCH_LEAGUE_ID)

    # 1. Players + stat ratings
    players_filter = json.dumps(
        {
            "players": {
                "limit": 1000,
                "sortPercOwned": {"sortAsc": False, "sortPriority": 1},
                "sortDraftRanks": {"sortPriority": 100, "sortAsc": True, "value": "STANDARD"},
            }
        }
    )
    r_players = requests.get(
        league_url,
        params={"view": ["kona_player_info", "mStatRatings"]},
        headers={"x-fantasy-filter": players_filter},
        timeout=45,
    )
    r_players.raise_for_status()
    players_df = transform_espn_players(r_players.json())

    # 2. Yesterday's daily boxscores
    daily_filter = json.dumps(
        {
            "players": {
                "filterStatsForCurrentSeasonScoringPeriodId": {"value": [scoring_period]},
                "sortStatIdForScoringPeriodId": {
                    "additionalValue": scoring_period,
                    "sortAsc": False,
                    "sortPriority": 2,
                    "value": 0,
                },
                "limit": 250,
            }
        }
    )
    r_daily = requests.get(
        league_url,
        params={"view": ["kona_playercard"]},
        headers={"x-fantasy-filter": daily_filter},
        timeout=45,
    )
    r_daily.raise_for_status()
    daily_df = transform_espn_daily(r_daily.json())

    return players_df, daily_df


def transform_espn_players(raw: dict[str, Any]) -> pd.DataFrame:
    period_mapping = {
        "Season": SEASON,
        "Last7": LAST7,
        "Last15": LAST15,
        "Last30": LAST30,
    }
    rows: list[dict[str, Any]] = []
    category_ids: list[str] = []

    for player in raw.get("players") or []:
        p = player["player"]
        row: dict[str, Any] = {
            "playerId": str(player["id"]),
            "playerName": p["fullName"],
            "injuryStatus": p.get("injuryStatus", "ACTIVE"),
            "proTeamId": p.get("proTeamId", 0),
            "eligibleSlots": [s for s in p.get("eligibleSlots", []) if s <= 4],
            "percentOwned": round(float(p.get("ownership", {}).get("percentOwned", 0.0)), 2),
            "percentChange": round(float(p.get("ownership", {}).get("percentChange", 0.0)), 2),
        }

        for period, key in period_mapping.items():
            rating_entry = player.get("ratings", {}).get(key, {})
            if rating_entry.get("statRankings"):
                row["totalRating" + period] = round(float(rating_entry["totalRating"]), 2)
                row["totalRanking" + period] = rating_entry["totalRanking"]
                row["statRatings" + period] = format_stat_ratings(rating_entry["statRankings"])
                if not category_ids:
                    category_ids = list(row["statRatings" + period].keys()) + [MINS]
                    if FG_PER in category_ids:
                        category_ids.extend([FG_MADE, FG_ATT])
                    if FT_PER in category_ids:
                        category_ids.extend([FT_MADE, FT_ATT])

            if p.get("stats"):
                year = max(d["seasonId"] for d in p["stats"])
                stats_period = [d for d in p["stats"] if d.get("id") == f"0{key}{year}"]
                if stats_period and stats_period[0].get("averageStats"):
                    avg = stats_period[0]["averageStats"]
                    if category_ids:
                        avg = {k: avg.get(k, 0) for k in category_ids}
                    row["stats" + period] = format_stats(avg)

        rows.append(row)

    return pd.DataFrame.from_records(rows)


def transform_espn_daily(raw: dict[str, Any]) -> pd.DataFrame:
    rows: list[dict[str, Any]] = []
    for player in raw.get("players") or []:
        stats_list = player["player"].get("stats") or []
        if not stats_list or not stats_list[0].get("stats"):
            continue
        stats = stats_list[0]["stats"]
        row: dict[str, Any] = {
            "playerId": str(player["id"]),
            "teamId": player.get("onTeamId", 0),
            "fullName": player["player"]["fullName"],
            "fgPer": stats.get(FG_PER, 0),
            "ftPer": stats.get(FT_PER, 0),
            "fgAtt": stats.get(FG_ATT, 0),
            "fgMade": stats.get(FG_MADE, 0),
            "ftAtt": stats.get(FT_ATT, 0),
            "ftMade": stats.get(FT_MADE, 0),
            "threes": stats.get(THREES, 0),
            "threesAtt": stats.get(THREE_ATT, 0),
            "rebs": stats.get(REBS, 0),
            "asts": stats.get(ASTS, 0),
            "stls": stats.get(STLS, 0),
            "blks": stats.get(BLKS, 0),
            "tos": stats.get(TOS, 0),
            "ejs": stats.get(EJS, 0),
            "pts": stats.get(PTS, 0),
            "mins": stats.get(MINS, 0),
        }
        row["gs"] = calculate_gamescore(row)
        rows.append(row)

    df = pd.DataFrame.from_records(rows)
    if not df.empty:
        df = df.sort_values(by=["gs", "pts"], ascending=False)
    return df


def fetch_nba_schedule(season_year: int) -> list[dict[str, Any]]:
    url = f"https://lm-api-reads.fantasy.espn.com/apis/v3/games/fba/seasons/{season_year}"
    res = requests.get(url, params={"view": "proTeamSchedules_wl"}, timeout=30)
    if res.status_code != 200:
        return []
    data = res.json()
    games: dict[int, dict[str, Any]] = {}
    for pro_team in data.get("settings", {}).get("proTeams") or []:
        for period_games in (pro_team.get("proGamesByScoringPeriod") or {}).values():
            for game in period_games:
                games[game["id"]] = game

    eastern = timezone(timedelta(hours=-5))
    schedule: list[dict[str, Any]] = []
    for game in sorted(games.values(), key=lambda g: g["date"]):
        away = ESPN_PRO_TEAM_TO_NBA.get(game["awayProTeamId"])
        home = ESPN_PRO_TEAM_TO_NBA.get(game["homeProTeamId"])
        if not away or not home:
            continue
        game_date = datetime.fromtimestamp(game["date"] / 1000, eastern).strftime("%Y-%m-%d")
        schedule.append(
            {
                "date": game_date,
                "teams": [away, home],
                "scoringPeriod": game["scoringPeriodId"],
            }
        )
    return schedule


# ---------------------------------------------------------------------------
# Combined Yahoo + ESPN Transforms
# ---------------------------------------------------------------------------

def adjust_player_ratings(players: pd.DataFrame, settings: pd.DataFrame) -> pd.DataFrame:
    if players.empty:
        return players
    cols = [
        "statsSeason", "statsLast7", "statsLast15", "statsLast30",
        "statRatingsSeason", "statRatingsLast7", "statRatingsLast15", "statRatingsLast30",
    ]
    category_ids = [cid for cid in settings.iloc[0]["categoryIds"] if cid >= 0]
    if int(FG_PER) in category_ids:
        category_ids.extend([int(FG_MADE), int(FG_ATT)])
    if int(FT_PER) in category_ids:
        category_ids.extend([int(FT_MADE), int(FT_ATT)])

    for col in cols:
        if col in players.columns:
            mask = players[col].notnull()
            players.loc[mask, col] = players.loc[mask, col].apply(
                lambda d: {str(k): float(d.get(str(k), 0)) for k in category_ids}
            )

    if "statRatingsSeason" in players.columns:
        mask = players["statRatingsSeason"].notnull()
        players.loc[mask, "totalRatingSeason"] = players.loc[mask, "statRatingsSeason"].apply(
            lambda d: round(sum(d.values()), 2)
        )
        players.loc[mask, "totalRankingSeason"] = players.loc[mask, "totalRatingSeason"].rank(
            method="min", ascending=False
        )
    return players


def map_and_truncate_players(
    players: pd.DataFrame,
    players_id_map: pd.DataFrame,
    rosters: pd.DataFrame,
    draft: pd.DataFrame,
) -> pd.DataFrame:
    if players.empty or players_id_map.empty:
        return pd.DataFrame()

    p_map = players_id_map.copy()
    p_map.loc[p_map["playerName"] == "Alex Sarr", "playerName"] = "Alexandre Sarr"
    p_map["normName"] = p_map["playerName"].map(normalize_name)

    p = players.copy()
    p["normName"] = p["playerName"].map(normalize_name)
    p = p.drop(columns=["playerId"]).merge(
        p_map[["playerId", "normName"]].drop_duplicates("normName"),
        on="normName",
        how="inner",
    )
    p = p.drop(columns=["normName"])

    is_owned = p["playerId"].isin(rosters["playerId"]) if not rosters.empty else pd.Series(False, index=p.index)
    is_drafted = p["playerId"].isin(draft["playerId"]) if not draft.empty else pd.Series(False, index=p.index)
    trending = p[~is_owned].sort_values("percentChange", ascending=False).head(5)
    is_trending = p["playerId"].isin(trending["playerId"])

    return p[is_owned | is_drafted | is_trending]


def build_unrostered_daily(
    daily: pd.DataFrame, players_id_map: pd.DataFrame, rosters: pd.DataFrame
) -> pd.DataFrame:
    if daily.empty or rosters.empty or players_id_map.empty:
        return pd.DataFrame()

    p_map = players_id_map.copy()
    p_map["normName"] = p_map["playerName"].map(normalize_name)

    d = daily.copy()
    d["normName"] = d["fullName"].map(normalize_name)
    d = d.drop(columns=["playerId"]).merge(
        p_map[["playerId", "normName"]].drop_duplicates("normName"),
        on="normName",
        how="inner",
    )
    d = d.drop(columns=["normName"])
    return d[~d["playerId"].isin(rosters["playerId"])].head(4)


def build_daily_alerts(daily: pd.DataFrame, existing_board: dict[str, Any]) -> dict[str, Any]:
    board = dict(existing_board or {})
    if daily.empty:
        return board

    today_str = date.today().strftime("%Y-%m-%d")
    minutes_cutoff = 20
    minimum_display = 4

    top_studs = daily[(daily["mins"] > minutes_cutoff) & (daily["gs"] >= 30)]
    top_scrubs = daily[(daily["mins"] > minutes_cutoff) & (daily["gs"] <= 0)]
    if len(top_studs) < minimum_display:
        top_studs = daily[daily["mins"] > minutes_cutoff].head(minimum_display)
    if len(top_scrubs) < minimum_display:
        top_scrubs = daily[daily["mins"] > minutes_cutoff].tail(minimum_display)
    ejections = daily[daily["ejs"] > 0]

    today_entries: dict[str, Any] = {}
    now_time = datetime.now(timezone.utc).strftime("%H:%M:%S")
    for alert_type, frame in [
        ("studs", top_studs),
        ("scrubs", top_scrubs),
        ("ejections", ejections),
    ]:
        for idx, rec in enumerate(clean_records(frame)):
            rec["user"] = "BOT"
            rec["time"] = now_time
            rec["type"] = "ejection" if alert_type == "ejections" else "stat"
            today_entries[f"!{alert_type}_stat{idx}"] = rec

    board[today_str] = today_entries

    # Keep the most recent 14 days so common.json stays compact
    sorted_dates = sorted(board.keys())[-14:]
    return {d: board[d] for d in sorted_dates}


def build_yahoo_matchups_schedule(scoreboard_raw: dict[str, Any]) -> dict[str, list[str]]:
    schedule: dict[str, list[str]] = {}
    league = scoreboard_raw.get("fantasy_content", {}).get("league", {})
    for match_entry in league.get("scoreboard", {}).get("matchups") or []:
        matchup = match_entry.get("matchup", {})
        week = str(matchup.get("week", ""))
        week_start = matchup.get("week_start")
        week_end = matchup.get("week_end")
        if week and week_start and week_end:
            schedule[week] = [week_start, week_end]
    return schedule


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

def main() -> int:
    client_id = os.environ.get("YAHOO_CLIENT_ID", "").strip()
    client_secret = os.environ.get("YAHOO_CLIENT_SECRET", "").strip()
    refresh_token = os.environ.get("YAHOO_REFRESH_TOKEN", "").strip()
    raw_league_id = os.environ.get("YAHOO_LEAGUE_ID", "106209").strip()
    output_dir = Path(os.environ.get("OUTPUT_DIR", "scores/data"))

    missing = [
        name
        for name, val in [
            ("YAHOO_CLIENT_ID", client_id),
            ("YAHOO_CLIENT_SECRET", client_secret),
            ("YAHOO_REFRESH_TOKEN", refresh_token),
        ]
        if not val
    ]
    if missing:
        print(f"Missing required environment variables: {', '.join(missing)}", file=sys.stderr)
        return 1

    print("Refreshing Yahoo OAuth access token...")
    access_token = refresh_yahoo_access_token(client_id, client_secret, refresh_token)

    league_key, season_year = resolve_yahoo_league_key(access_token, raw_league_id)
    print(f"Syncing Yahoo league {league_key} (season {season_year})...")

    settings_df = transform_yahoo_settings(yahoo_get(access_token, f"league/{league_key}/settings"))
    teams_df = transform_yahoo_teams(yahoo_get(access_token, f"league/{league_key}/teams/standings"))
    rosters_df = transform_yahoo_rosters(yahoo_get(access_token, f"league/{league_key}/teams/roster"))

    start_week = int(settings_df.iloc[0]["startWeek"])
    week_params = ";week=" + ",".join(str(w) for w in range(start_week, 25))
    scoreboard_raw = yahoo_get(access_token, f"league/{league_key}/scoreboard{week_params}")
    scoreboard_df = transform_yahoo_scoreboard(scoreboard_raw)
    yahoo_matchups_schedule = build_yahoo_matchups_schedule(scoreboard_raw)

    draft_df = transform_yahoo_draft(yahoo_get(access_token, f"league/{league_key}/draftresults"))
    players_id_map = fetch_yahoo_player_map(access_token, league_key)

    print(f"Fetching ESPN public NBA stats & schedule for season {season_year}...")
    espn_players_df, espn_daily_df = espn_fetch_players_and_daily(season_year)
    nba_schedule = fetch_nba_schedule(season_year)

    adjusted_players = adjust_player_ratings(espn_players_df, settings_df)
    mapped_players = map_and_truncate_players(adjusted_players, players_id_map, rosters_df, draft_df)
    unrostered_daily = build_unrostered_daily(espn_daily_df, players_id_map, rosters_df)

    updated_at = datetime.now(timezone.utc).replace(tzinfo=None).isoformat()

    league_payload = {
        "leagueId": league_key,
        "leagueName": "ur mom",
        "leagueYear": season_year,
        "allLeagueKeys": [[league_key, season_year]],
        "platform": "yahoo",
        "updatedAt": updated_at,
        "settings": clean_records(settings_df),
        "teams": clean_records(teams_df),
        "rosters": clean_records(rosters_df),
        "scoreboard": clean_records(scoreboard_df),
        "draft": clean_records(draft_df),
        "players": clean_records(mapped_players),
        "daily": clean_records(unrostered_daily),
    }

    output_dir.mkdir(parents=True, exist_ok=True)
    common_path = output_dir / "common.json"
    existing_common: dict[str, Any] = {}
    if common_path.exists():
        try:
            existing_common = json.loads(common_path.read_text(encoding="utf-8"))
        except Exception:
            existing_common = {}

    common_payload = {
        "messageboard": build_daily_alerts(espn_daily_df, existing_common.get("messageboard", {})),
        "nbaSchedule": nba_schedule,
        "matchupsSchedule": {
            "yahoo": yahoo_matchups_schedule,
        },
    }

    (output_dir / "league.json").write_text(
        json.dumps(league_payload, separators=(",", ":")), encoding="utf-8"
    )
    common_path.write_text(
        json.dumps(common_payload, separators=(",", ":")), encoding="utf-8"
    )

    print(
        f"Wrote {output_dir / 'league.json'} "
        f"({len(league_payload['teams'])} teams, {len(league_payload['players'])} players, "
        f"{len(league_payload['scoreboard'])} matchup rows) and {common_path}."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

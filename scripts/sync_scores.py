#!/usr/bin/env python3
"""Sync public Yahoo Fantasy Basketball league ('ur mom', 106209) + ESPN public NBA stats
into static JSON files for zutony.com/scores.

Works completely standalone with ZERO OAuth/API secrets as long as the Yahoo league
is set to "Publicly Viewable".

Adapted from E-Feng/FantasyBBallAnalytics (Apache-2.0) for single-league static hosting.
"""

from __future__ import annotations

import html
import json
import os
import re
import unicodedata
from concurrent.futures import ThreadPoolExecutor, as_completed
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
MINS = "40"

SEASON = "0"
LAST7 = "1"
LAST15 = "2"
LAST30 = "3"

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

ESPN_BASE_URL = (
    "https://lm-api-reads.fantasy.espn.com/apis/v3/games/fba/seasons/{}/segments/0/leagues/{}"
)
ESPN_DATA_FETCH_LEAGUE_ID = "1978554631"

YAHOO_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
    )
}

# Standard 9-cat + MINS for ur mom league
DEFAULT_CATEGORY_IDS = [
    int(MINS),
    int(FG_PER),
    int(FT_PER),
    int(THREES),
    int(PTS),
    int(REBS),
    int(ASTS),
    int(STLS),
    int(BLKS),
    int(TOS),
]

DEFAULT_LINEUP_SLOT_COUNTS = {
    "0": 1, "1": 1, "5": 1, "2": 1, "3": 1, "6": 1, "4": 2, "11": 2, "12": 3, "13": 3
}

# Name normalization overrides between Yahoo and ESPN
NAME_ALIASES = {
    "alex sarr": "alexandre sarr",
    "nic claxton": "nicolas claxton",
    "cam thomas": "cameron thomas",
    "herb jones": "herbert jones",
    "trey murphy": "trey murphy iii",
    "gary trent": "gary trent jr",
    "jabari smith": "jabari smith jr",
    "jaime jaquez": "jaime jaquez jr",
    "jaren jackson": "jaren jackson jr",
    "kelly oubre": "kelly oubre jr",
    "kenyon martin": "kj martin",
    "michael porter": "michael porter jr",
    "wendell carter": "wendell carter jr",
    "tim hardaway": "tim hardaway jr",
    "derrick jones": "derrick jones jr",
    "dereck lively": "dereck lively ii",
    "gary payton": "gary payton ii",
    "robert williams": "robert williams iii",
    "ron holland": "ronald holland ii",
    "gg jackson": "gg jackson ii",
    "jimmy butler iii": "jimmy butler",
}


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def strip_character_accents(value: str) -> str:
    nfkd_form = unicodedata.normalize("NFKD", value)
    return "".join(c for c in nfkd_form if not unicodedata.combining(c))


def normalize_name(name: str) -> str:
    s = strip_character_accents(html.unescape(name)).replace(".", "").strip().lower()
    s = re.sub(r"\s+", " ", s)
    return NAME_ALIASES.get(s, s)


def strip_tags(raw: str) -> str:
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", raw))).strip()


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


def make_team_abbrev(name: str, team_id: int) -> str:
    letters = "".join(ch for ch in name.upper() if ch.isalnum())
    return letters[:4] if letters else f"T{team_id:02d}"


def clean_records(df: pd.DataFrame) -> list[dict[str, Any]]:
    if df.empty:
        return []
    raw = df.to_dict(orient="records")
    return [{k: v for k, v in row.items() if v == v} for row in raw]


def _safe_int(val: Any) -> int:
    if val in (None, "", "-", "--"):
        return 0
    cleaned = str(val).replace("*", "").replace(",", "").strip()
    if not cleaned or cleaned in ("-", "--"):
        return 0
    return int(float(cleaned))


def _safe_float(val: Any) -> float:
    if val in (None, "", "-", "--"):
        return 0.0
    cleaned = str(val).replace("*", "").replace(",", "").strip()
    if not cleaned or cleaned in ("-", "--"):
        return 0.0
    return float(cleaned)


def _parse_made_att(val: str) -> tuple[int, int]:
    if not val or "/" not in val:
        return 0, 0
    parts = val.split("/", 1)
    return _safe_int(parts[0]), _safe_int(parts[1])


def yahoo_fetch_html(session: requests.Session, url: str) -> str:
    res = session.get(url, headers=YAHOO_HEADERS, timeout=30)
    res.raise_for_status()
    if "login.yahoo.com" in res.url:
        raise RuntimeError(
            f"Yahoo redirected {url} to login. Make sure the league is set to Publicly Viewable."
        )
    return res.text


# ---------------------------------------------------------------------------
# Public Yahoo League Scrapers
# ---------------------------------------------------------------------------

def parse_standings_and_week(home_html: str, league_id: str) -> tuple[list[dict[str, Any]], int, str]:
    title_m = re.search(r"<title[^>]*>(.*?)</title>", home_html, re.S | re.I)
    league_name = "ur mom"
    if title_m:
        raw_title = html.unescape(title_m.group(1)).split("|")[0].strip()
        if raw_title:
            league_name = raw_title

    week_m = re.search(rf"/nba/{re.escape(league_id)}/matchup\?week=(\d+)", home_html)
    current_week = int(week_m.group(1)) if week_m else 1

    table_m = re.search(
        r'<table[^>]*id="standingstable"[^>]*>(.*?)</table>', home_html, re.S | re.I
    )
    if not table_m:
        raise RuntimeError("Could not find #standingstable on Yahoo league page.")

    managers_path = Path(__file__).resolve().parent / "managers.json"
    managers_map: dict[str, str] = {}
    if managers_path.exists():
        try:
            managers_map = json.loads(managers_path.read_text(encoding="utf-8"))
        except Exception:
            managers_map = {}

    teams: list[dict[str, Any]] = []
    for tr in re.findall(r"<tr[^>]*>(.*?)</tr>", table_m.group(1), re.S | re.I):
        link_m = re.search(rf'href="[^"]*/nba/{re.escape(league_id)}/(\d+)"', tr)
        if not link_m:
            continue
        team_id = int(link_m.group(1))
        cells = [strip_tags(td) for td in re.findall(r"<t[hd][^>]*>(.*?)</t[hd]>", tr, re.S | re.I)]
        if len(cells) < 3:
            continue
        seed = _safe_int(re.sub(r"\D", "", cells[0]))
        team_name = cells[1]
        wlt = cells[2].split("-")
        wins = _safe_int(wlt[0]) if len(wlt) >= 1 else 0
        losses = _safe_int(wlt[1]) if len(wlt) >= 2 else 0

        teams.append(
            {
                "teamId": team_id,
                "fullTeamName": team_name,
                "abbrev": make_team_abbrev(team_name, team_id),
                "seed": seed,
                "wins": wins,
                "losses": losses,
                "firstName": managers_map.get(str(team_id), team_name),
                "lastName": "",
            }
        )

    teams.sort(key=lambda t: t["teamId"])
    return teams, current_week, league_name


def _extract_yahoo_player_name(tr: str, pid: str) -> str:
    fallback = ""
    for a_m in re.finditer(
        rf'(<a\b[^>]*sports\.yahoo\.com/nba/players/{re.escape(pid)}(?:["\'\s/?#][^>]*)?>)(.*?)</a>',
        tr,
        re.S | re.I,
    ):
        open_tag, inner = a_m.group(1), a_m.group(2)
        inner_txt = strip_tags(inner).strip()
        if not inner_txt:
            continue
        title_m = re.search(r"""\btitle=(?:"([^"]+)"|'([^']+)')""", open_tag, re.I)
        if title_m:
            title_val = html.unescape((title_m.group(1) or title_m.group(2) or "")).strip()
            if title_val:
                return title_val
        if not fallback:
            fallback = inner_txt
    return fallback


def parse_team_roster(roster_html: str, team_id: int) -> tuple[list[dict[str, Any]], dict[str, str]]:
    roster_rows: list[dict[str, Any]] = []
    id_to_name: dict[str, str] = {}
    seen_pids: set[str] = set()

    for tr in re.findall(r"<tr[^>]*>(.*?)</tr>", roster_html, re.S | re.I):
        pid_m = re.search(r"sports\.yahoo\.com/nba/players/(\d+)", tr)
        if not pid_m:
            continue
        pid = pid_m.group(1)
        if pid in seen_pids:
            continue
        seen_pids.add(pid)

        cells = [strip_tags(td) for td in re.findall(r"<t[hd][^>]*>(.*?)</t[hd]>", tr, re.S | re.I)]
        slot_str = cells[0] if cells else "BN"
        slot_id = SLOT_IDS_MAP_TO_ESPN.get(slot_str, 12)

        player_name = _extract_yahoo_player_name(tr, pid)
        if player_name:
            id_to_name[pid] = strip_character_accents(player_name)

        # Extract positions like "CLE - PG,SG"
        eligible: list[int] = []
        col_text = cells[1] if len(cells) > 1 else ""
        pos_m = re.search(r"\b[A-Z]{2,3}\s*-\s*([A-Z,]+)", col_text)
        if pos_m:
            for p in pos_m.group(1).split(","):
                sid = SLOT_IDS_MAP_TO_ESPN.get(p.strip(), -1)
                if 0 <= sid <= 4 and sid not in eligible:
                    eligible.append(sid)

        roster_rows.append(
            {
                "teamId": team_id,
                "playerId": pid,
                "lineupSlotId": slot_id,
                "eligibleSlots": eligible,
                "acquisitionType": "",
            }
        )

    return roster_rows, id_to_name


def parse_draft_results(
    draft_html: str, name_to_team_id: dict[str, int]
) -> tuple[list[dict[str, Any]], dict[str, str]]:
    draft_rows: list[dict[str, Any]] = []
    id_to_name: dict[str, str] = {}
    num_teams = max(len(name_to_team_id), 1)
    overall_pick = 0

    for tbl in re.findall(r"<table[^>]*>(.*?)</table>", draft_html, re.S | re.I):
        rows = re.findall(r"<tr[^>]*>(.*?)</tr>", tbl, re.S | re.I)
        if not rows:
            continue
        header_txt = strip_tags(rows[0])
        round_m = re.search(r"Round\s+(\d+)", header_txt, re.I)
        if not round_m:
            continue
        round_num = int(round_m.group(1))

        for tr in rows[1:]:
            pid_m = re.search(r"sports\.yahoo\.com/nba/players/(\d+)", tr)
            if not pid_m:
                continue
            pid = pid_m.group(1)
            cells = [strip_tags(td) for td in re.findall(r"<t[hd][^>]*>(.*?)</t[hd]>", tr, re.S | re.I)]
            if len(cells) < 3:
                continue

            pick_in_round = _safe_int(re.sub(r"\D", "", cells[0]))
            overall_pick = (round_num - 1) * num_teams + pick_in_round if pick_in_round else overall_pick + 1

            # Prefer full player name from anchor title; fallback to text before "(" in cells[1]
            player_name = _extract_yahoo_player_name(tr, pid) or cells[1].split("(")[0].strip()
            if player_name:
                id_to_name[pid] = strip_character_accents(player_name)

            team_name = cells[2].strip()
            team_id = name_to_team_id.get(team_name, 0)

            draft_rows.append(
                {
                    "pickNumber": overall_pick,
                    "round": round_num,
                    "teamId": team_id,
                    "playerId": pid,
                }
            )

    draft_rows.sort(key=lambda r: r["pickNumber"])
    return draft_rows, id_to_name


def fetch_week_matchup_pairs(
    session: requests.Session, league_id: str, week: int
) -> list[tuple[int, int, int]]:
    url = f"https://basketball.fantasysports.yahoo.com/nba/{league_id}?matchup_week={week}"
    page = yahoo_fetch_html(session, url)
    pairs: set[tuple[int, int, int]] = set()
    for m in re.finditer(
        rf"/nba/{re.escape(league_id)}/matchup\?week=(\d+)(?:&amp;|&)mid1=(\d+)(?:&amp;|&)mid2=(\d+)",
        page,
    ):
        w, m1, m2 = int(m.group(1)), int(m.group(2)), int(m.group(3))
        if w == week:
            pairs.add((w, m1, m2))
    return sorted(pairs)


def parse_matchup_page(
    session: requests.Session, league_id: str, week: int, mid1: int, mid2: int
) -> list[dict[str, Any]]:
    url = (
        f"https://basketball.fantasysports.yahoo.com/nba/{league_id}/matchup"
        f"?week={week}&mid1={mid1}&mid2={mid2}&date=totals"
    )
    page = yahoo_fetch_html(session, url)

    tables = re.findall(r"<table[^>]*>(.*?)</table>", page, re.S | re.I)
    summary_rows = None
    headers: list[str] = []
    for tbl in tables:
        rows = re.findall(r"<tr[^>]*>(.*?)</tr>", tbl, re.S | re.I)
        if len(rows) < 3:
            continue
        hdr = [strip_tags(td) for td in re.findall(r"<t[hd][^>]*>(.*?)</t[hd]>", rows[0], re.S | re.I)]
        if "PTS" in hdr and "REB" in hdr and "AST" in hdr:
            headers = hdr
            summary_rows = [
                [strip_tags(td) for td in re.findall(r"<t[hd][^>]*>(.*?)</t[hd]>", r, re.S | re.I)]
                for r in rows[1:3]
            ]
            break

    if not summary_rows or len(summary_rows) < 2:
        return [
            {
                "week": week,
                "teamId": tid,
                "awayId": opp_id,
                "won": False,
                "fgMade": 0,
                "fgAtt": 0,
                "fgPer": 0.0,
                "ftMade": 0,
                "ftAtt": 0,
                "ftPer": 0.0,
                "threes": 0,
                "rebs": 0,
                "asts": 0,
                "stls": 0,
                "blks": 0,
                "tos": 0,
                "pts": 0,
            }
            for tid, opp_id in [(mid1, mid2), (mid2, mid1)]
        ]

    def col(row: list[str], name: str) -> str:
        for idx, h in enumerate(headers):
            if h.replace("*", "").strip().upper() == name.upper() and idx < len(row):
                return row[idx]
        return ""

    def score_val(row: list[str]) -> float:
        # Last column is category win score (e.g. "3" or "6")
        return _safe_float(row[-1]) if row else 0.0

    s1 = score_val(summary_rows[0])
    s2 = score_val(summary_rows[1])

    out: list[dict[str, Any]] = []
    for idx, (tid, opp_id, my_score, opp_score) in enumerate(
        [(mid1, mid2, s1, s2), (mid2, mid1, s2, s1)]
    ):
        r = summary_rows[idx]
        fg_made, fg_att = _parse_made_att(col(r, "FGM/A"))
        ft_made, ft_att = _parse_made_att(col(r, "FTM/A"))
        out.append(
            {
                "week": week,
                "teamId": tid,
                "awayId": opp_id,
                "won": my_score > opp_score,
                "fgMade": fg_made,
                "fgAtt": fg_att,
                "fgPer": _safe_float(col(r, "FG%")),
                "ftMade": ft_made,
                "ftAtt": ft_att,
                "ftPer": _safe_float(col(r, "FT%")),
                "threes": _safe_int(col(r, "3PTM")),
                "rebs": _safe_int(col(r, "REB")),
                "asts": _safe_int(col(r, "AST")),
                "stls": _safe_int(col(r, "ST")),
                "blks": _safe_int(col(r, "BLK")),
                "tos": _safe_int(col(r, "TO")),
                "pts": _safe_int(col(r, "PTS")),
            }
        )
    return out


# ---------------------------------------------------------------------------
# ESPN Public NBA Stats & Schedule
# ---------------------------------------------------------------------------

def espn_get_current_season_year() -> int:
    url = "https://lm-api-reads.fantasy.espn.com/apis/v3/games/fba/seasons/"
    res = requests.get(url, timeout=30)
    res.raise_for_status()
    return int(res.json()[0]["id"])


def espn_fetch_players_and_daily(season_year: int) -> tuple[pd.DataFrame, pd.DataFrame]:
    season_url = f"https://lm-api-reads.fantasy.espn.com/apis/v3/games/fba/seasons/{season_year}"
    season_info = requests.get(season_url, timeout=30).json()
    current_scoring_period = max(1, int(season_info["currentScoringPeriod"]["id"]))
    scoring_period = max(1, current_scoring_period - 1)

    league_url = ESPN_BASE_URL.format(season_year, ESPN_DATA_FETCH_LEAGUE_ID)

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

    daily_df = espn_fetch_daily_period(season_year, scoring_period)
    return players_df, daily_df, current_scoring_period


def espn_fetch_daily_period(season_year: int, scoring_period: int) -> pd.DataFrame:
    league_url = ESPN_BASE_URL.format(season_year, ESPN_DATA_FETCH_LEAGUE_ID)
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
                "limit": 400,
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
    return transform_espn_daily(r_daily.json())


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

        if p.get("stats"):
            year = max(d["seasonId"] for d in p["stats"])
            proj_entries = [
                d
                for d in p["stats"]
                if d.get("id") == f"10{year}"
                or (
                    d.get("statSourceId") == 1
                    and d.get("statSplitTypeId") == 0
                    and d.get("seasonId") == year
                )
            ]
            if proj_entries:
                proj_avg = proj_entries[0].get("averageStats")
                if not proj_avg and proj_entries[0].get("stats"):
                    raw_s = proj_entries[0]["stats"]
                    gp = float(raw_s.get("42", 0) or 0)
                    if gp > 0:
                        proj_avg = {
                            k: (
                                raw_s.get(k, 0)
                                if k in (FG_PER, FT_PER, THREE_PER)
                                else float(raw_s.get(k, 0)) / gp
                            )
                            for k in (category_ids or raw_s.keys())
                        }
                if proj_avg:
                    if category_ids:
                        proj_avg = {k: proj_avg.get(k, 0) for k in category_ids}
                    row["statsProjected"] = format_stats(proj_avg)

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
            "proTeamId": player["player"].get("proTeamId", 0),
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


def build_yahoo_week_schedule(
    season_year: int,
    nba_schedule: list[dict[str, Any]],
    current_week: int | None = None,
) -> dict[str, list[str]]:
    # Derive Monday of the NBA opening week from nba_schedule, or fall back to Oct 19
    if nba_schedule:
        first_date = date.fromisoformat(nba_schedule[0]["date"])
        week1_monday = first_date - timedelta(days=first_date.weekday())
    else:
        week1_monday = date(season_year - 1, 10, 19)

    eastern = timezone(timedelta(hours=-5))
    today_et = datetime.now(eastern).date()
    current_monday = today_et - timedelta(days=today_et.weekday())

    sched: dict[str, list[str]] = {}
    for w in range(1, 26):
        if current_week and w >= current_week:
            s = current_monday + timedelta(days=(w - current_week) * 7)
            e = s + timedelta(days=6)
        else:
            s = week1_monday + timedelta(days=(w - 1) * 7)
            e = s + timedelta(days=6)
            # If the prior week was a 2-week Yahoo period (e.g. NBA Cup / All-Star),
            # stretch its end date up to the day before current_monday.
            if current_week and w == current_week - 1 and e < current_monday - timedelta(days=1):
                e = current_monday - timedelta(days=1)
        sched[str(w)] = [s.isoformat(), e.isoformat()]
    return sched


# ---------------------------------------------------------------------------
# Combined Transforms
# ---------------------------------------------------------------------------

def adjust_player_ratings(players: pd.DataFrame, category_ids: list[int]) -> pd.DataFrame:
    if players.empty:
        return players
    stats_cols = ["statsSeason", "statsLast7", "statsLast15", "statsLast30"]
    rating_cols = ["statRatingsSeason", "statRatingsLast7", "statRatingsLast15", "statRatingsLast30"]

    scoring_cids = [cid for cid in category_ids if cid >= 0 and cid != int(MINS)]
    stats_cids = list(category_ids)
    if int(FG_PER) in stats_cids:
        stats_cids.extend([int(FG_MADE), int(FG_ATT)])
    if int(FT_PER) in stats_cids:
        stats_cids.extend([int(FT_MADE), int(FT_ATT)])

    for col in stats_cols:
        if col in players.columns:
            mask = players[col].notnull()
            players.loc[mask, col] = players.loc[mask, col].apply(
                lambda d: {str(k): float(d.get(str(k), 0)) for k in stats_cids}
            )

    for col in rating_cols:
        if col in players.columns:
            mask = players[col].notnull()
            players.loc[mask, col] = players.loc[mask, col].apply(
                lambda d: {str(k): float(d.get(str(k), 0)) for k in scoring_cids}
            )
            period = col.replace("statRatings", "")
            players.loc[mask, f"totalRating{period}"] = players.loc[mask, col].apply(
                lambda d: round(sum(d.values()), 2)
            )
            players.loc[mask, f"totalRanking{period}"] = players.loc[
                mask, f"totalRating{period}"
            ].rank(method="min", ascending=False)

    return players


def map_and_truncate_players(
    players: pd.DataFrame,
    yahoo_id_to_name: dict[str, str],
    rosters: pd.DataFrame,
    draft: pd.DataFrame,
) -> pd.DataFrame:
    if players.empty:
        return pd.DataFrame()

    norm_to_yid = {normalize_name(name): pid for pid, name in yahoo_id_to_name.items()}
    rostered_ids = set(rosters["playerId"].astype(str)) if not rosters.empty else set()
    drafted_ids = set(draft["playerId"].astype(str)) if not draft.empty else set()

    p = players.copy()
    p["espnId"] = p["playerId"].astype(str)
    p["normName"] = p["playerName"].map(normalize_name)
    p["yahooId"] = p["normName"].map(norm_to_yid)
    # Use Yahoo playerId when matched, otherwise keep ESPN id prefixed for unrostered trending players
    p["playerId"] = p.apply(
        lambda row: row["yahooId"] if pd.notna(row["yahooId"]) else f"espn_{row['playerId']}",
        axis=1,
    )
    p = p.drop(columns=["normName", "yahooId"])

    is_owned = p["playerId"].isin(rostered_ids)
    is_drafted = p["playerId"].isin(drafted_ids)
    unowned = p[~is_owned]
    trending = unowned.sort_values("percentChange", ascending=False).head(25)
    is_trending = p["playerId"].isin(trending["playerId"])

    if "totalRankingSeason" in unowned.columns:
        top_fa = unowned.sort_values(
            ["totalRankingSeason", "percentOwned"], ascending=[True, False], na_position="last"
        ).head(250)
    else:
        top_fa = unowned.sort_values("percentOwned", ascending=False).head(250)
    is_top_fa = p["playerId"].isin(top_fa["playerId"])

    return p[is_owned | is_drafted | is_trending | is_top_fa]


def build_unrostered_daily(
    daily: pd.DataFrame,
    yahoo_id_to_name: dict[str, str],
    rosters: pd.DataFrame,
) -> pd.DataFrame:
    if daily.empty:
        return pd.DataFrame()
    rostered_ids = set(rosters["playerId"].astype(str)) if not rosters.empty else set()
    rostered_norm_names = {
        normalize_name(yahoo_id_to_name[pid])
        for pid in rostered_ids
        if pid in yahoo_id_to_name
    }
    d = daily.copy()
    d["normName"] = d["fullName"].map(normalize_name)
    d = d[~d["normName"].isin(rostered_norm_names)].drop(columns=["normName"])
    return d.head(4)


def build_daily_alerts(
    daily: pd.DataFrame,
    existing_board: dict[str, Any],
    date_str: str | None = None,
) -> dict[str, Any]:
    board = dict(existing_board or {})
    if daily.empty:
        return board

    today_str = date_str or date.today().strftime("%Y-%m-%d")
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
    sorted_dates = sorted(board.keys())[-30:]
    return {d: board[d] for d in sorted_dates}


def _compact_boxscore_rows(daily: pd.DataFrame) -> list[dict[str, Any]]:
    if daily.empty:
        return []
    played = daily[daily["mins"] > 0].copy()
    if played.empty:
        return []
    compact_rows: list[dict[str, Any]] = []
    for rec in clean_records(played):
        compact_rows.append(
            {
                "playerId": rec.get("playerId"),
                "proTeamId": rec.get("proTeamId", 0),
                "fullName": rec.get("fullName"),
                "fgMade": int(round(rec.get("fgMade", 0))),
                "fgAtt": int(round(rec.get("fgAtt", 0))),
                "ftMade": int(round(rec.get("ftMade", 0))),
                "ftAtt": int(round(rec.get("ftAtt", 0))),
                "threes": int(round(rec.get("threes", 0))),
                "pts": int(round(rec.get("pts", 0))),
                "rebs": int(round(rec.get("rebs", 0))),
                "asts": int(round(rec.get("asts", 0))),
                "stls": int(round(rec.get("stls", 0))),
                "blks": int(round(rec.get("blks", 0))),
                "tos": int(round(rec.get("tos", 0))),
                "mins": int(round(rec.get("mins", 0))),
                "ejs": int(round(rec.get("ejs", 0))),
                "gs": round(float(rec.get("gs", 0)), 1),
            }
        )
    return compact_rows


def backfill_daily_boxscores(
    season_year: int,
    current_scoring_period: int,
    latest_daily: pd.DataFrame,
    nba_schedule: list[dict[str, Any]],
    existing_boxscores: dict[str, Any],
    backfill_days: int = 14,
    max_cached_days: int = 30,
) -> tuple[dict[str, Any], str]:
    boxes = dict(existing_boxscores or {})

    # Map ESPN scoringPeriod -> real NBA game date (YYYY-MM-DD)
    sp_to_date: dict[int, str] = {}
    for g in nba_schedule or []:
        sp = int(g.get("scoringPeriod", 0) or 0)
        dt = g.get("date")
        if sp > 0 and dt and sp not in sp_to_date:
            sp_to_date[sp] = dt

    yesterday_sp = max(1, current_scoring_period - 1)
    eastern = timezone(timedelta(hours=-5))
    yesterday_date = sp_to_date.get(
        yesterday_sp,
        (datetime.now(eastern) - timedelta(days=1)).strftime("%Y-%m-%d"),
    )
    today_date = sp_to_date.get(current_scoring_period)

    # Always refresh yesterday's completed slate
    latest_rows = _compact_boxscore_rows(latest_daily)
    if latest_rows:
        boxes[yesterday_date] = latest_rows

    # Identify past NBA game dates in the last `backfill_days` not yet cached
    past_sps = sorted(sp for sp in sp_to_date.keys() if sp < yesterday_sp)
    target_sps = past_sps[-backfill_days:]
    missing_sps = [
        sp for sp in target_sps if len(boxes.get(sp_to_date[sp], [])) < 10
    ]

    # Also check today's scoring period in case games have already started
    sps_to_fetch = list(missing_sps)
    if today_date:
        sps_to_fetch.append(current_scoring_period)

    if sps_to_fetch:
        print(
            f"Backfilling daily box scores for {len(sps_to_fetch)} scoring periods "
            f"(missing history: {len(missing_sps)})..."
        )
        with ThreadPoolExecutor(max_workers=6) as pool:
            futs = {
                pool.submit(espn_fetch_daily_period, season_year, sp): sp
                for sp in sps_to_fetch
            }
            for fut in as_completed(futs):
                sp = futs[fut]
                dt = sp_to_date.get(sp)
                if not dt:
                    continue
                try:
                    rows = _compact_boxscore_rows(fut.result())
                    if rows:
                        boxes[dt] = rows
                    elif sp == current_scoring_period:
                        # Drop stale/mislabeled entry if today's games haven't started
                        boxes.pop(dt, None)
                except Exception as exc:
                    print(f"Warning: failed to fetch daily box scores for {dt} (sp={sp}): {exc}")

    sorted_dates = sorted(boxes.keys())[-max_cached_days:]
    return {d: boxes[d] for d in sorted_dates}, yesterday_date


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

def main() -> int:
    raw_league_id = os.environ.get("YAHOO_LEAGUE_ID", "106209").strip()
    league_id = raw_league_id.split(".l.")[-1]
    output_dir = Path(os.environ.get("OUTPUT_DIR", "scores/data"))
    force_full_sync = os.environ.get("FORCE_FULL_SYNC", "").strip().lower() in ("1", "true", "yes")
    league_key = f"478.l.{league_id}"

    existing_league: dict[str, Any] = {}
    league_path = output_dir / "league.json"
    if not force_full_sync and league_path.exists():
        try:
            loaded = json.loads(league_path.read_text(encoding="utf-8"))
            if loaded.get("leagueId") == league_key:
                existing_league = loaded
        except Exception:
            existing_league = {}

    session = requests.Session()

    print(f"Fetching public Yahoo league {league_id}...")
    home_html = yahoo_fetch_html(
        session, f"https://basketball.fantasysports.yahoo.com/nba/{league_id}"
    )
    teams, current_week, league_name = parse_standings_and_week(home_html, league_id)
    print(f"Found league '{league_name}': {len(teams)} teams, current week {current_week}")

    name_to_team_id = {t["fullTeamName"]: t["teamId"] for t in teams}

    # Seed Yahoo playerId -> name map from existing cached players (covers dropped draftees)
    yahoo_id_to_name: dict[str, str] = {}
    for p in existing_league.get("players") or []:
        pid = str(p.get("playerId", ""))
        pname = p.get("playerName", "")
        if pid and not pid.startswith("espn_") and pname:
            yahoo_id_to_name[pid] = strip_character_accents(pname)

    # Fetch all team rosters concurrently
    roster_rows: list[dict[str, Any]] = []
    with ThreadPoolExecutor(max_workers=6) as pool:
        futs = {
            pool.submit(
                yahoo_fetch_html,
                session,
                f"https://basketball.fantasysports.yahoo.com/nba/{league_id}/{t['teamId']}",
            ): t["teamId"]
            for t in teams
        }
        for fut in as_completed(futs):
            tid = futs[fut]
            rows, names = parse_team_roster(fut.result(), tid)
            roster_rows.extend(rows)
            yahoo_id_to_name.update(names)

    # Reuse cached draft results if already saved (draft never changes mid-season)
    cached_draft = existing_league.get("draft") or []
    if cached_draft and not force_full_sync:
        draft_rows = cached_draft
        print(f"Fetched {len(roster_rows)} roster entries; reused {len(draft_rows)} cached draft picks.")
    else:
        draft_html = yahoo_fetch_html(
            session, f"https://basketball.fantasysports.yahoo.com/nba/{league_id}/draftresults"
        )
        draft_rows, draft_names = parse_draft_results(draft_html, name_to_team_id)
        yahoo_id_to_name.update(draft_names)
        print(f"Fetched {len(roster_rows)} roster entries and {len(draft_rows)} draft picks.")

    # Reuse cached finalized weeks (< current_week - 1); always refresh current_week & current_week - 1
    cached_by_week: dict[int, list[dict[str, Any]]] = {}
    for row in existing_league.get("scoreboard") or []:
        w = int(row.get("week", 0))
        if w > 0:
            cached_by_week.setdefault(w, []).append(row)

    scoreboard_rows: list[dict[str, Any]] = []
    weeks_to_fetch: list[int] = []
    cached_weeks: list[int] = []
    for w in range(1, current_week + 1):
        rows_w = cached_by_week.get(w, [])
        is_finalized = w < current_week - 1
        has_complete_data = len(rows_w) == len(teams) and any(r.get("pts", 0) > 0 for r in rows_w)
        if not force_full_sync and is_finalized and has_complete_data:
            scoreboard_rows.extend(rows_w)
            cached_weeks.append(w)
        else:
            weeks_to_fetch.append(w)

    all_pairs: list[tuple[int, int, int]] = []
    if weeks_to_fetch:
        with ThreadPoolExecutor(max_workers=6) as pool:
            futs = [
                pool.submit(fetch_week_matchup_pairs, session, league_id, w)
                for w in weeks_to_fetch
            ]
            for fut in as_completed(futs):
                all_pairs.extend(fut.result())

        all_pairs.sort()
        with ThreadPoolExecutor(max_workers=8) as pool:
            futs = [
                pool.submit(parse_matchup_page, session, league_id, w, m1, m2)
                for w, m1, m2 in all_pairs
            ]
            for fut in as_completed(futs):
                scoreboard_rows.extend(fut.result())

    scoreboard_rows.sort(key=lambda r: (r["week"], r["teamId"]))
    print(
        f"Scoreboard: {len(scoreboard_rows)} rows "
        f"(cached weeks {cached_weeks}, fetched weeks {weeks_to_fetch})."
    )

    # Fetch ESPN public NBA stats & schedule
    season_year = espn_get_current_season_year()
    print(f"Fetching ESPN public NBA stats & schedule for season {season_year}...")
    espn_players_df, espn_daily_df, current_scoring_period = espn_fetch_players_and_daily(season_year)
    nba_schedule = fetch_nba_schedule(season_year)
    yahoo_week_schedule = build_yahoo_week_schedule(season_year, nba_schedule, current_week)

    rosters_df = pd.DataFrame.from_records(roster_rows)
    draft_df = pd.DataFrame.from_records(draft_rows)

    adjusted_players = adjust_player_ratings(espn_players_df, DEFAULT_CATEGORY_IDS)
    mapped_players = map_and_truncate_players(
        adjusted_players, yahoo_id_to_name, rosters_df, draft_df
    )
    unrostered_daily = build_unrostered_daily(espn_daily_df, yahoo_id_to_name, rosters_df)

    updated_at = datetime.now(timezone.utc).replace(tzinfo=None).isoformat()

    league_payload = {
        "leagueId": league_key,
        "leagueName": league_name,
        "leagueYear": season_year,
        "allLeagueKeys": [[league_key, season_year]],
        "platform": "yahoo",
        "updatedAt": updated_at,
        "settings": [
            {
                "isActive": True,
                "startWeek": 1,
                "currentWeek": current_week,
                "scoringType": "head",
                "categoryIds": DEFAULT_CATEGORY_IDS,
                "lineupSlotCounts": DEFAULT_LINEUP_SLOT_COUNTS,
            }
        ],
        "teams": teams,
        "rosters": clean_records(rosters_df),
        "scoreboard": scoreboard_rows,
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

    # Clear out initial seed notice once real data syncs
    existing_board = existing_common.get("messageboard", {})
    for d_key in list(existing_board.keys()):
        if "!notice0" in existing_board[d_key]:
            existing_board.pop(d_key, None)

    daily_boxscores, latest_game_date = backfill_daily_boxscores(
        season_year,
        current_scoring_period,
        espn_daily_df,
        nba_schedule,
        existing_common.get("dailyBoxScores", {}),
    )
    # Prune any mislabeled future messageboard date beyond latest_game_date if no games played
    max_box_date = max(daily_boxscores.keys()) if daily_boxscores else latest_game_date
    for d_key in list(existing_board.keys()):
        if d_key > max_box_date:
            existing_board.pop(d_key, None)

    common_payload = {
        "messageboard": build_daily_alerts(
            espn_daily_df, existing_board, date_str=latest_game_date
        ),
        "dailyBoxScores": daily_boxscores,
        "nbaSchedule": nba_schedule,
        "matchupsSchedule": {
            "yahoo": yahoo_week_schedule,
        },
    }

    (output_dir / "league.json").write_text(
        json.dumps(league_payload, separators=(",", ":")), encoding="utf-8"
    )
    common_path.write_text(
        json.dumps(common_payload, separators=(",", ":")), encoding="utf-8"
    )

    latest_box_count = (
        len(daily_boxscores[max_box_date])
        if daily_boxscores and max_box_date in daily_boxscores
        else 0
    )
    print(
        f"Wrote {output_dir / 'league.json'} "
        f"({len(league_payload['teams'])} teams, {len(league_payload['players'])} players, "
        f"{len(league_payload['scoreboard'])} matchup rows) and {common_path} "
        f"({len(daily_boxscores)} cached dates, latest {max_box_date}: {latest_box_count} players)."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

#!/usr/bin/env python3
"""
Export all WTA Tour JSON snapshots in data/ into a normalized, indexed SQLite
database at data/wta_tour.db using only the Python standard library.
"""

from __future__ import annotations

import json
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
DB_PATH = DATA / "wta_tour.db"


def load(name: str):
    return json.loads((DATA / name).read_text(encoding="utf-8"))


def main() -> int:
    rankings = load("rankings-singles.json")
    bios = load("bios.json")
    stats = load("season-stats.json")
    history = load("ranking-history.json")
    matches = load("matches.json")
    tournaments = load("tournaments.json")
    h2h = load("h2h.json")
    zh = load("zh.json")

    zh_players = zh.get("players", {})
    zh_tourns = zh.get("tournaments", {})

    if DB_PATH.exists():
        DB_PATH.unlink()

    conn = sqlite3.connect(DB_PATH)
    cur = conn.cursor()

    cur.executescript("""
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;

    CREATE TABLE players (
        id INTEGER PRIMARY KEY,
        rank INTEGER,
        name TEXT NOT NULL,
        zh_name TEXT,
        country TEXT,
        points INTEGER,
        played INTEGER,
        move INTEGER,
        age INTEGER,
        height TEXT,
        hand TEXT,
        career_high INTEGER,
        career_titles INTEGER,
        career_won INTEGER,
        career_lost INTEGER,
        career_prize INTEGER,
        ytd_won INTEGER,
        ytd_lost INTEGER,
        ytd_titles INTEGER
    );

    CREATE TABLE season_stats (
        player_id INTEGER PRIMARY KEY,
        year INTEGER,
        matches INTEGER,
        aces INTEGER,
        double_faults INTEGER,
        first_serve_pct REAL,
        first_serve_won_pct REAL,
        second_serve_won_pct REAL,
        service_games_won_pct REAL,
        return_games_won_pct REAL,
        bp_saved_pct REAL,
        bp_converted_pct REAL
    );

    CREATE TABLE ranking_history (
        player_id INTEGER NOT NULL,
        week_date TEXT NOT NULL,
        singles_rank INTEGER,
        doubles_rank INTEGER,
        PRIMARY KEY (player_id, week_date)
    );

    CREATE TABLE matches (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        player_id INTEGER NOT NULL,
        match_date TEXT,
        year INTEGER,
        tournament TEXT,
        level TEXT,
        surface TEXT,
        round TEXT,
        opponent_id INTEGER,
        opponent_name TEXT,
        opponent_country TEXT,
        opponent_rank INTEGER,
        player_seed INTEGER,
        won INTEGER,
        score TEXT
    );

    CREATE TABLE tournaments (
        id INTEGER NOT NULL,
        year INTEGER NOT NULL,
        name TEXT NOT NULL,
        zh_name TEXT,
        level TEXT,
        surface TEXT,
        start_date TEXT,
        end_date TEXT,
        city TEXT,
        country TEXT,
        draw_size INTEGER,
        prize INTEGER,
        status TEXT,
        champion_id INTEGER,
        champion_name TEXT,
        PRIMARY KEY (id, year)
    );

    CREATE TABLE h2h (
        pair_key TEXT PRIMARY KEY,
        player_a INTEGER NOT NULL,
        player_b INTEGER NOT NULL,
        a_wins INTEGER NOT NULL,
        b_wins INTEGER NOT NULL,
        total_meetings INTEGER NOT NULL
    );

    CREATE INDEX idx_matches_player_date ON matches(player_id, match_date);
    CREATE INDEX idx_matches_surface ON matches(surface);
    CREATE INDEX idx_matches_level ON matches(level);
    CREATE INDEX idx_players_rank ON players(rank);
    """)

    # 1. Players
    rank_map = {str(p["id"]): p for p in rankings.get("players", [])}
    all_ids = sorted(set(rank_map.keys()) | set(bios.keys()), key=int)
    player_rows = []
    for sid in all_ids:
        r = rank_map.get(sid, {})
        b = bios.get(sid, {})
        player_rows.append((
            int(sid),
            r.get("rank") or b.get("sglRank"),
            r.get("name") or b.get("name") or f"Player {sid}",
            zh_players.get(sid),
            r.get("country") or b.get("country"),
            r.get("points"),
            r.get("played"),
            r.get("move"),
            b.get("age"),
            b.get("height"),
            b.get("hand"),
            b.get("sglHighRank"),
            b.get("sglCareerTitles"),
            b.get("sglCareerWon"),
            b.get("sglCareerLost"),
            b.get("careerPrize"),
            b.get("sglYtdWon"),
            b.get("sglYtdLost"),
            b.get("sglYtdTitles"),
        ))
    cur.executemany("INSERT INTO players VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)", player_rows)

    # 2. Season stats
    stat_rows = []
    for sid, s in stats.items():
        stat_rows.append((
            int(sid), s.get("year"), s.get("matches"), s.get("aces"), s.get("doubleFaults"),
            s.get("firstServePct"), s.get("firstServeWonPct"), s.get("secondServeWonPct"),
            s.get("serviceGamesWonPct"), s.get("returnGamesWonPct"),
            s.get("breakPointsSavedPct"), s.get("breakPointsConvertedPct"),
        ))
    cur.executemany("INSERT INTO season_stats VALUES (?,?,?,?,?,?,?,?,?,?,?,?)", stat_rows)

    # 3. Ranking history
    hist_rows = []
    for sid, arr in history.items():
        pid = int(sid)
        for item in arr:
            hist_rows.append((pid, item[0], item[1], item[2] if len(item) > 2 else None))
    cur.executemany("INSERT OR IGNORE INTO ranking_history VALUES (?,?,?,?)", hist_rows)

    # 4. Matches
    match_rows = []
    for sid, arr in matches.items():
        pid = int(sid)
        for m in arr:
            match_rows.append((
                pid, m.get("d"), m.get("yr"), m.get("t"), m.get("lvl"), m.get("sfc"),
                m.get("r"), m.get("oid"), m.get("o"), m.get("oc"), m.get("orank"),
                m.get("seed"), m.get("w"), m.get("sc"),
            ))
    cur.executemany(
        "INSERT INTO matches (player_id, match_date, year, tournament, level, surface, round, "
        "opponent_id, opponent_name, opponent_country, opponent_rank, player_seed, won, score) "
        "VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        match_rows,
    )

    # 5. Tournaments
    tourn_rows = []
    for ev in tournaments.get("events", []):
        ch = ev.get("champion") or {}
        tourn_rows.append((
            ev.get("id"), ev.get("year"), ev.get("name"), zh_tourns.get(ev.get("name")),
            ev.get("level"), ev.get("surface"), ev.get("start"), ev.get("end"),
            ev.get("city"), ev.get("country"), ev.get("drawSize"), ev.get("prize"),
            ev.get("status"), ch.get("id"), ch.get("name"),
        ))
    cur.executemany("INSERT OR IGNORE INTO tournaments VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)", tourn_rows)

    # 6. H2H
    h2h_rows = []
    for pk, rec in h2h.items():
        h2h_rows.append((pk, rec["a"], rec["b"], rec["aWins"], rec["bWins"], rec.get("n", rec["aWins"] + rec["bWins"])))
    cur.executemany("INSERT INTO h2h VALUES (?,?,?,?,?,?)", h2h_rows)

    conn.commit()
    conn.close()

    size_mb = DB_PATH.stat().st_size / (1024 * 1024)
    print(f"SQLite exported to {DB_PATH} ({size_mb:.2f} MB)")
    print(f"  players={len(player_rows)}, season_stats={len(stat_rows)}, history={len(hist_rows)}, "
          f"matches={len(match_rows)}, tournaments={len(tourn_rows)}, h2h={len(h2h_rows)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

from flask import Flask, render_template, request, jsonify
import sqlite3
from pathlib import Path

app = Flask(__name__)

DB_PATH = Path.home() / "NOOK-BRAND" / "speedtest" / "speedtest.db"

def get_db():
    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row
    return connection


def init_db():
    with get_db() as db:
        db.execute("""
            CREATE TABLE IF NOT EXISTS test_runs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                session_id TEXT NOT NULL,
                run_number INTEGER NOT NULL,
                ping_ms REAL NOT NULL,
                download_mbps REAL NOT NULL,
                upload_mbps REAL NOT NULL,
                created_at TEXT NOT NULL DEFAULT
                    (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
                UNIQUE(session_id, run_number)
            )
        """)

        db.execute("""
            CREATE TABLE IF NOT EXISTS test_sessions (
                session_id TEXT PRIMARY KEY,
                avg_ping_ms REAL NOT NULL,
                avg_download_mbps REAL NOT NULL,
                avg_upload_mbps REAL NOT NULL,
                created_at TEXT NOT NULL DEFAULT
                    (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
            )
        """)


@app.route("/")
def home():
    return render_template("index.html")


@app.route("/api/results", methods=["POST"])
def save_results():
    data = request.get_json(silent=True) or {}

    session_id = data.get("session_id")
    runs = data.get("runs")

    if not isinstance(session_id, str) or not session_id.strip():
        return jsonify(error="Invalid session ID"), 400

    if not isinstance(runs, list) or len(runs) != 3:
        return jsonify(error="Exactly three test runs are required"), 400

    clean_runs = []

    try:
        for expected_number, run in enumerate(runs, start=1):
            if not isinstance(run, dict):
                raise ValueError()

            if int(run["run_number"]) != expected_number:
                raise ValueError()

            ping = float(run["ping_ms"])
            download = float(run["download_mbps"])
            upload = float(run["upload_mbps"])

            if not all(map(
                lambda value: value >= 0
                and value < float("inf"),
                [ping, download, upload]
            )):
                raise ValueError()

            clean_runs.append(
                (expected_number, ping, download, upload)
            )

    except (KeyError, TypeError, ValueError, OverflowError):
        return jsonify(error="Invalid test measurements"), 400

    averages = [
        sum(run[index] for run in clean_runs) / 3
        for index in (1, 2, 3)
    ]

    try:
        with get_db() as db:
            db.execute(
                "DELETE FROM test_runs WHERE session_id = ?",
                (session_id,)
            )
            db.execute(
                "DELETE FROM test_sessions WHERE session_id = ?",
                (session_id,)
            )

            db.executemany("""
                INSERT INTO test_runs
                    (session_id, run_number, ping_ms,
                     download_mbps, upload_mbps)
                VALUES (?, ?, ?, ?, ?)
            """, [
                (
                    session_id, number, ping, download, upload
                )
                for number, ping, download, upload in clean_runs
            ])

            db.execute("""
                INSERT INTO test_sessions
                    (session_id, avg_ping_ms,
                     avg_download_mbps, avg_upload_mbps)
                VALUES (?, ?, ?, ?)
            """, (session_id, *averages))

    except sqlite3.Error:
        app.logger.exception("Could not save speed test")
        return jsonify(error="Could not save results"), 500

    return jsonify(
        saved=True,
        averages={
            "ping_ms": round(averages[0], 2),
            "download_mbps": round(averages[1], 2),
            "upload_mbps": round(averages[2], 2),
        }
    )


@app.route("/api/history")
def history():
    with get_db() as db:
        rows = db.execute("""
            SELECT session_id, avg_ping_ms, avg_download_mbps,
                   avg_upload_mbps, created_at
            FROM test_sessions
            ORDER BY created_at DESC
            LIMIT 50
        """).fetchall()

    return jsonify([dict(row) for row in rows])


init_db()

if __name__ == "__main__":
    app.run(debug=True)

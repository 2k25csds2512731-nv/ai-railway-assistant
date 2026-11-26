from flask import Flask, render_template, request, jsonify
import os
import sqlite3
from pathlib import Path

app = Flask(__name__)
DB_PATH = Path(os.environ.get("DATABASE_PATH", Path(__file__).with_name("railway.db")))


def get_db_connection():
    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row
    return connection


def initialize_database():
    connection = get_db_connection()

    connection.execute("""
        CREATE TABLE IF NOT EXISTS trains (
            train_no TEXT PRIMARY KEY,
            train_name TEXT NOT NULL,
            source TEXT NOT NULL,
            destination TEXT NOT NULL,
            departure TEXT NOT NULL,
            arrival TEXT NOT NULL,
            duration TEXT NOT NULL,
            running_days TEXT NOT NULL
        )
    """)

    connection.execute("""
        CREATE TABLE IF NOT EXISTS stations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            train_no TEXT NOT NULL,
            station_name TEXT NOT NULL,
            arrival_time TEXT NOT NULL,
            departure_time TEXT NOT NULL,
            platform TEXT NOT NULL,
            FOREIGN KEY (train_no) REFERENCES trains(train_no)
        )
    """)

    train = connection.execute(
        "SELECT train_no FROM trains WHERE train_no = ?", ("22436",)
    ).fetchone()

    if train is None:
        connection.execute("""
            INSERT INTO trains
            (train_no, train_name, source, destination, departure, arrival, duration, running_days)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            "22436", "Vande Bharat Express", "New Delhi", "Varanasi",
            "06:00 AM", "02:00 PM", "8 hours", "Monday to Sunday (sample)"
        ))

        sample_stations = [
            ("22436", "New Delhi", "—", "06:00 AM", "—"),
            ("22436", "Kanpur Central", "10:00 AM", "10:05 AM", "—"),
            ("22436", "Prayagraj Junction", "12:00 PM", "12:05 PM", "—"),
            ("22436", "Varanasi", "02:00 PM", "—", "—")
        ]
        connection.executemany("""
            INSERT INTO stations
            (train_no, station_name, arrival_time, departure_time, platform)
            VALUES (?, ?, ?, ?, ?)
        """, sample_stations)

    connection.commit()
    connection.close()


@app.route("/")
def home():
    return render_template("index.html")


@app.route("/healthz")
def health_check():
    return jsonify({"status": "ok"})


@app.route("/api/train/<train_no>")
def search_train(train_no):
    connection = get_db_connection()

    train = connection.execute(
        "SELECT * FROM trains WHERE train_no = ?", (train_no,)
    ).fetchone()

    if train is None:
        connection.close()
        return jsonify({"found": False, "message": "Train not found in our sample database."}), 404

    stations = connection.execute(
        "SELECT station_name, arrival_time, departure_time, platform "
        "FROM stations WHERE train_no = ?",
        (train_no,)
    ).fetchall()

    connection.close()

    return jsonify({
        "found": True,
        "train": dict(train),
        "stations": [dict(station) for station in stations]
    })


def get_chatbot_reply(message):
    question = message.lower().strip()

    if any(word in question for word in ["hello", "hi", "hey", "namaste"]):
        return "Hello! Welcome to AI Railway Assistant. How can I help you with your train journey?"

    if "miss" in question or "missed" in question:
        return (
            "If you miss your train, first check your ticket conditions and contact railway "
            "staff or the official railway enquiry service. Ask about your available options. "
            "Do not assume that your ticket is automatically valid on another train."
        )

    if "platform" in question:
        return (
            "Platform numbers can change. Check the station display boards and official "
            "railway announcements before boarding. This mini project does not receive live platform data."
        )

    if "late" in question or "delay" in question:
        return (
            "This demo cannot check live train delays. Please verify the latest running status "
            "through an official railway source before travelling."
        )

    if "ticket" in question or "pnr" in question:
        return (
            "Keep your ticket and valid ID ready. For PNR status or ticket changes, use an "
            "official railway service. This demo does not access personal ticket records."
        )

    if "time" in question or "schedule" in question or "timing" in question:
        return (
            "You can search a train by its number on the home page to see the sample schedule "
            "stored in this project database. Please verify actual timings before travel."
        )

    if "thank" in question:
        return "You're welcome! Have a safe and comfortable journey."

    return (
        "I can help with basic railway questions about train searches, schedules, platforms, "
        "tickets and missed trains. Please ask a question related to your railway journey."
    )


@app.route("/api/chat", methods=["POST"])
def chat():
    data = request.get_json(silent=True) or {}
    message = data.get("message", "").strip()

    if not message:
        return jsonify({"reply": "Please enter a question."}), 400

    return jsonify({"reply": get_chatbot_reply(message)})


initialize_database()

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", "5000")), debug=False)

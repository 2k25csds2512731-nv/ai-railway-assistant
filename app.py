from flask import Flask, render_template, request, jsonify
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen
from functools import lru_cache
import json
import os
import re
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
    train_no = train_no.strip().upper()
    if not re.fullmatch(r"[A-Z0-9]{4,6}", train_no):
        return jsonify({"message": "Enter a valid 4–6 character train number."}), 400

    api_key = os.environ.get("RAILCORE_KEY", "").strip()
    if api_key:
        try:
            live_train = fetch_live_train(train_no, api_key)
            return jsonify({"source": "live", "train": live_train})
        except ValueError as error:
            return jsonify({"message": str(error)}), 404
        except RuntimeError as error:
            return jsonify({"message": str(error)}), 502

    # Keep the original sample record available until a live API key is configured.
    connection = get_db_connection()

    train = connection.execute(
        "SELECT * FROM trains WHERE train_no = ?", (train_no,)
    ).fetchone()

    if train is None:
        connection.close()
        return jsonify({
            "message": "Live status is not configured yet. Add RAILCORE_KEY in Render, or search the sample train 22436."
        }), 503

    stations = connection.execute(
        "SELECT station_name, arrival_time, departure_time, platform "
        "FROM stations WHERE train_no = ?",
        (train_no,)
    ).fetchall()

    connection.close()

    return jsonify({"source": "sample", "train": dict(train), "stations": [dict(station) for station in stations]})


@lru_cache(maxsize=256)
def _cached_live_train(train_no, api_key, cache_slot):
    url = f"https://ir.railcore.tech/v1/trains/{train_no}/live"
    request = Request(url, headers={"X-RailCore-Key": api_key, "Accept": "application/json"})
    try:
        with urlopen(request, timeout=15) as response:
            payload = json.loads(response.read().decode("utf-8"))
    except HTTPError as error:
        try:
            payload = json.loads(error.read().decode("utf-8"))
            detail = payload.get("error", {}).get("message") or payload.get("error", {}).get("code")
        except (ValueError, AttributeError):
            detail = None
        if error.code == 404:
            raise ValueError("No live run was found for this train right now.") from error
        if error.code == 429:
            raise RuntimeError("Live status limit reached. Please try again later.") from error
        if error.code in (401, 403):
            raise RuntimeError("Live status API key is invalid or missing the live:read permission.") from error
        raise RuntimeError(f"Live status provider returned an error ({error.code}). {detail or ''}".strip()) from error
    except (URLError, TimeoutError, json.JSONDecodeError) as error:
        raise RuntimeError("Could not reach the live train status provider. Please try again shortly.") from error

    if not payload.get("success") or not isinstance(payload.get("data"), dict):
        raise RuntimeError("Live status provider returned an unexpected response.")
    return payload["data"]


def fetch_live_train(train_no, api_key):
    # Reuse one provider call for 30 seconds to avoid wasting the small free quota.
    import time
    cache_slot = int(time.time() // 30)
    return _cached_live_train(train_no, api_key, cache_slot)


def get_chatbot_reply(message):
    question = message.lower().strip()
    hindi_mode = bool(re.search(r"[\u0900-\u097f]", question)) or any(
        word in question for word in ["namaste", "namaskar", "meri train", "aapki train", "kitni late", "kahan hai", "kaha hai", "kaun sa platform", "kab ayegi", "kab aayegi", "kitne baje", "samay"]
    )

    if any(word in question for word in ["hello", "hi", "hey", "namaste", "namaskar", "नमस्ते", "नमस्कार"]):
        return "नमस्ते! मैं आपकी ट्रेन यात्रा में कैसे मदद कर सकता हूँ?" if hindi_mode else "Hello! Welcome to AI Railway Assistant. How can I help you with your train journey?"

    if "miss" in question or "missed" in question or "chhoot" in question or "छूट" in question:
        return "अगर ट्रेन छूट जाए, तो टिकट की शर्तें जाँचें और रेलवे स्टाफ या आधिकारिक enquiry service से उपलब्ध विकल्प पूछें। टिकट अपने आप दूसरी ट्रेन में मान्य नहीं होता।" if hindi_mode else (
            "If you miss your train, first check your ticket conditions and contact railway "
            "staff or the official railway enquiry service. Ask about your available options. "
            "Do not assume that your ticket is automatically valid on another train."
        )

    if "platform" in question or "प्लेटफॉर्म" in question:
        return "अगर प्लेटफॉर्म की जानकारी उपलब्ध होगी तो वह ट्रेन के route में दिखेगी। प्लेटफॉर्म बदल सकता है, इसलिए स्टेशन display या आधिकारिक घोषणा से पुष्टि करें।" if hindi_mode else (
            "If a platform is reported, it appears in the train route after you search its number. "
            "Platforms can change, so verify with station displays or official railway announcements before boarding."
        )

    if "late" in question or "delay" in question or "der" in question or "देरी" in question:
        return "ट्रेन नंबर डालकर ताज़ा running status देखें। ज़रूरी यात्रा जानकारी की पुष्टि आधिकारिक रेलवे स्रोत से भी करें।" if hindi_mode else (
            "Search the train by number to see its latest running status when live API access is configured. "
            "Verify critical travel information through an official railway source before travelling."
        )

    if "ticket" in question or "pnr" in question or "टिकट" in question:
        return "टिकट और मान्य पहचान पत्र साथ रखें। PNR status या ticket बदलाव के लिए आधिकारिक रेलवे सेवा का उपयोग करें; यह demo व्यक्तिगत ticket record नहीं देखता।" if hindi_mode else (
            "Keep your ticket and valid ID ready. For PNR status or ticket changes, use an "
            "official railway service. This demo does not access personal ticket records."
        )

    if "time" in question or "schedule" in question or "timing" in question or "samay" in question or "समय" in question or "कब" in question:
        return "होम पेज पर ट्रेन नंबर खोजें। Live API जुड़ने पर running status और route timings मिलेंगे; अभी 22436 sample data है। यात्रा से पहले वास्तविक समय की पुष्टि करें।" if hindi_mode else (
            "Search a train by number on the home page. With live API access configured, the result includes "
            "reported status and route timings; otherwise 22436 is sample data. Verify actual timings before travel."
        )

    if "thank" in question or "धन्यवाद" in question or "shukriya" in question:
        return "आपका स्वागत है! आपकी यात्रा सुरक्षित और सुखद हो।" if hindi_mode else "You're welcome! Have a safe and comfortable journey."

    if any(word in question for word in ["status", "live", "position", "kahan", "kaha", "where", "कहाँ", "कहां", "स्थिति"]):
        return "ट्रेन नंबर से Live Running Status खोजें। आप अपना सवाल बोलकर भी पूछ सकते हैं।" if hindi_mode else "Search the train number in Train Search for its live running status. You can also ask me by voice."

    return "मैं ट्रेन स्थिति, समय, प्लेटफॉर्म और यात्रा से जुड़े सामान्य सवालों में मदद कर सकता हूँ। ट्रेन status के लिए उसका नंबर खोजें।" if hindi_mode else (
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

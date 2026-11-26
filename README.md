# AI Railway Assistant – Mini Project

A beginner-friendly railway information web application built with Flask, SQLite,
HTML, CSS and JavaScript.

## Features

- Search sample train information by train number.
- View sample route and station schedule.
- Ask a basic rule-based railway chatbot questions.
- Look up the current or next run of a train by number with a configured live API key.
- Read a ticket photo in the browser and search the detected train number.
- Ask questions by voice and hear replies in supported browsers.
- Responsive web interface.
- SQLite database is created automatically when the app starts.

## Requirements

- Python 3.9 or newer
- Internet connection is not required after Flask is installed.
- VS Code (recommended) or another code editor.

## Setup on Windows

1. Extract the ZIP file.
2. Open the project folder in VS Code.
3. Open the VS Code terminal.
4. Create a virtual environment:

   ```bash
   python -m venv venv
   ```

5. Activate it:

   ```bash
   venv\Scripts\activate
   ```

6. Install Flask:

   ```bash
   pip install -r requirements.txt
   ```

7. Start the application:

   ```bash
   python app.py
   ```

8. Open this address in your browser:

   http://127.0.0.1:5000

## Test the application

- Search train number: `22436`
- Try chatbot questions:
  - Hello
  - What if I miss my train?
  - How can I know the platform?
  - Is my train delayed?
  - How can I check my ticket?

## Project structure

```text
ai_railway_assistant/
│
├── app.py
├── requirements.txt
├── README.md
├── railway.db              # Created automatically on first run
│
├── templates/
│   └── index.html
│
└── static/
    ├── css/
    │   └── style.css
    └── js/
        └── script.js
```

## Database

The application creates two SQLite tables:

### trains
- train_no
- train_name
- source
- destination
- departure
- arrival
- duration
- running_days

### stations
- id
- train_no
- station_name
- arrival_time
- departure_time
- platform

A sample train record for demonstration is inserted automatically.

## How the chatbot works

This beginner version uses keyword-based rules in the `get_chatbot_reply()`
function in `app.py`. It does not use a large language model or an external AI API.

## Live train status and voice

- Searching a train number can show its current or next run, reported delay,
  location, ETA, and route when a RailCore API key is configured. This is a
  third-party data service, not a direct CRIS/NTES integration. Verify critical
  travel details with official railway sources.
- RailCore's documented free plan provides 500 requests/month, 100/day, and
  10/minute, with live status included. Each uncached lookup uses one request.
  This is individual train lookup, not an all-trains map or background tracking.
- Without `RAILCORE_KEY`, only the existing sample train 22436 is available.
- The chatbot is rule-based. Voice input and output use browser Web Speech APIs;
  microphone recognition support varies by browser and may use an online service.
- OCR reads the image locally in the browser. Recognition can fail on blurry or
  unusual ticket layouts; confirm the detected number. PNR lookup, booking, and
  ticket changes are not supported.

## Deploy publicly on Render

This project is configured for Render with Gunicorn and a `/healthz` health check.

1. Push this folder's contents to a GitHub repository. Do not upload a virtual
   environment (`venv`); it is machine-specific and is not included here.
2. In Render, choose **New → Blueprint** and connect the GitHub repository.
3. Render reads `render.yaml`, installs `requirements.txt`, and starts the Flask app.
4. Open the service's `onrender.com` URL after the first deploy completes.

You can also create a Render Web Service directly with build command
`pip install -r requirements.txt` and start command
`gunicorn app:app --workers 1 --threads 4 --timeout 120`.

### Deployment and data notes

- The included SQLite database contains demonstration data only. Live running
  status comes from the configured third-party API, not from SQLite.
- Render's free web services use an ephemeral filesystem. The included sample
  database is part of the deployed code and can be recreated with the sample record,
  but any database edits made at runtime are not durable. For durable data, use a
  managed database such as PostgreSQL; a persistent disk for SQLite requires a paid
  Render service.
- Free services may sleep when idle and take time to wake on the next visit.
- The ticket photo is processed locally in the browser for OCR; it is not uploaded
  to the Flask server. The OCR library and its language data load from jsDelivr.

### Configure live status on Render

1. Create a RailCore account and a free API key with the `live:read` scope.
2. In the Render service, open **Environment** and add `RAILCORE_KEY` with the key
   as its value. Save changes to trigger a redeploy.
3. Keep the key only in Render's environment settings. Never commit it to GitHub,
   put it in frontend JavaScript, or send it in chat.

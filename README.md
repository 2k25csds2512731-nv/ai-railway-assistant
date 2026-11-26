# AI Railway Assistant – Mini Project

A beginner-friendly railway information web application built with Flask, SQLite,
HTML, CSS and JavaScript.

## Features

- Search sample train information by train number.
- View sample route and station schedule.
- Ask a basic rule-based railway chatbot questions.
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

## Important limitation

All train and station records are demonstration data. The project does not connect
to Indian Railways live train tracking, PNR, or platform systems. Do not use its
sample schedule for real travel decisions.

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

- The included SQLite database contains demonstration data only. The app does not
  connect to live railway, PNR, delay, or platform systems.
- Render's free web services use an ephemeral filesystem. The included sample
  database is part of the deployed code and can be recreated with the sample record,
  but any database edits made at runtime are not durable. For durable data, use a
  managed database such as PostgreSQL; a persistent disk for SQLite requires a paid
  Render service.
- Free services may sleep when idle and take time to wake on the next visit.
- The ticket image control currently provides a local preview only; it does not
  upload or read ticket information.

const trainNumberInput = document.getElementById("trainNumber");
const searchButton = document.getElementById("searchButton");
const searchMessage = document.getElementById("searchMessage");
const trainResult = document.getElementById("trainResult");

searchButton.addEventListener("click", searchTrain);

trainNumberInput.addEventListener("keydown", function (event) {
    if (event.key === "Enter") {
        searchTrain();
    }
});

async function searchTrain() {
    const trainNumber = trainNumberInput.value.trim();

    trainResult.innerHTML = "";
    searchMessage.textContent = "";

    if (trainNumber === "") {
        searchMessage.textContent = "Please enter a train number.";
        return;
    }

    searchMessage.textContent = "Searching...";

    try {
        const response = await fetch(`/api/train/${encodeURIComponent(trainNumber)}`);
        const data = await response.json();

        if (!response.ok) {
            searchMessage.textContent = data.message;
            return;
        }

        searchMessage.textContent = "";
        if (data.source === "live") {
            displayLiveTrain(data.train);
        } else {
            displaySampleTrain(data);
        }
    } catch (error) {
        searchMessage.textContent = "Unable to connect to the server.";
    }
}

function displaySampleTrain(data) {
    const train = data.train;

    let stationRows = "";

    data.stations.forEach(function (station) {
        stationRows += `
            <tr>
                <td>${escapeHTML(station.station_name)}</td>
                <td>${escapeHTML(station.arrival_time)}</td>
                <td>${escapeHTML(station.departure_time)}</td>
            </tr>
        `;
    });

    trainResult.innerHTML = `
        <div class="train-card">
            <h3>${escapeHTML(train.train_name)} (${escapeHTML(train.train_no)})</h3>

            <div class="train-info">
                <div class="info-item">
                    <small>From</small>
                    <strong>${escapeHTML(train.source)}</strong>
                </div>
                <div class="info-item">
                    <small>To</small>
                    <strong>${escapeHTML(train.destination)}</strong>
                </div>
                <div class="info-item">
                    <small>Departure</small>
                    <strong>${escapeHTML(train.departure)}</strong>
                </div>
                <div class="info-item">
                    <small>Arrival</small>
                    <strong>${escapeHTML(train.arrival)}</strong>
                </div>
                <div class="info-item">
                    <small>Duration</small>
                    <strong>${escapeHTML(train.duration)}</strong>
                </div>
                <div class="info-item">
                    <small>Running days (sample)</small>
                    <strong>${escapeHTML(train.running_days)}</strong>
                </div>
            </div>

            <h4>Route Information</h4>
            <table class="station-table">
                <thead>
                    <tr>
                        <th>Station</th>
                        <th>Arrival</th>
                        <th>Departure</th>
                    </tr>
                </thead>
                <tbody>${stationRows}</tbody>
            </table>
            <p class="message">Demo data only. Verify actual railway timings before travel.</p>
        </div>
    `;
}

function displayLiveTrain(train) {
    const stations = Array.isArray(train.stations) ? train.stations : [];
    const stationRows = stations.map(function (station) {
        const arrival = station.actual_arrival || station.eta || station.scheduled_arrival || "—";
        const departure = station.actual_departure || station.etd || station.scheduled_departure || "—";
        const delay = station.delay_arrival_minutes ?? station.delay_departure_minutes;
        const platform = station.platform_number || "—";
        return `
            <tr>
                <td>${escapeHTML(station.station_name || "—")}</td>
                <td>${escapeHTML(arrival)}</td>
                <td>${escapeHTML(departure)}</td>
                <td>${delay === undefined || delay === null ? "—" : `${escapeHTML(delay)} min`}</td>
                <td>${escapeHTML(platform)}</td>
            </tr>
        `;
    }).join("");

    const delay = Number(train.delay_minutes);
    const delayText = Number.isFinite(delay)
        ? (delay > 0 ? `${delay} min late` : delay < 0 ? `${Math.abs(delay)} min early` : "On time")
        : "Not available";
    const reportTime = train.last_reported_at || train.freshness?.last_reported_at || "Not reported";
    const status = train.status_text || train.status || "Status not available";
    const currentLocation = train.current_station_name || "Location not reported";
    const nextStation = train.next_stop?.station_name || train.approaching_station_name || "Not available";
    const eta = train.eta_destination_at || "Not available";

    trainResult.innerHTML = `
        <div class="train-card">
            <p class="eyebrow">LIVE RUNNING STATUS</p>
            <h3>${escapeHTML(train.train_name || "Train")} (${escapeHTML(train.train_number || "")})</h3>
            <div class="train-info">
                <div class="info-item"><small>Status</small><strong>${escapeHTML(status)}</strong></div>
                <div class="info-item"><small>Current / last reported station</small><strong>${escapeHTML(currentLocation)}</strong></div>
                <div class="info-item"><small>Delay</small><strong>${escapeHTML(delayText)}</strong></div>
                <div class="info-item"><small>Next stop</small><strong>${escapeHTML(nextStation)}</strong></div>
                <div class="info-item"><small>Destination ETA</small><strong>${escapeHTML(eta)}</strong></div>
                <div class="info-item"><small>Journey date</small><strong>${escapeHTML(train.journey_date || "Not available")}</strong></div>
            </div>
            <p class="message">Last report: ${escapeHTML(reportTime)} · Confidence: ${escapeHTML(train.confidence || "not provided")}</p>
            <h4>Live Route Information</h4>
            <div class="table-scroll">
                <table class="station-table">
                    <thead><tr><th>Station</th><th>Arrival</th><th>Departure</th><th>Delay</th><th>Platform</th></tr></thead>
                    <tbody>${stationRows || "<tr><td colspan='5'>Route details are unavailable.</td></tr>"}</tbody>
                </table>
            </div>
            <p class="message">Live data provided by RailCore. Updates depend on source reporting; verify critical travel details with official railway sources.</p>
        </div>
    `;
}

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, function (character) {
        const replacements = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        };
        return replacements[character];
    });
}

const chatForm = document.getElementById("chatForm");
const chatInput = document.getElementById("chatInput");
const chatMessages = document.getElementById("chatMessages");
const voiceButton = document.getElementById("voiceButton");
const readReplyButton = document.getElementById("readReplyButton");
const voiceLanguage = document.getElementById("voiceLanguage");
let recognition = null;
let speakNextReply = false;
let latestBotReply = "";

chatForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const message = chatInput.value.trim();

    if (message === "") {
        return;
    }

    addMessage(message, "user");
    chatInput.value = "";

    try {
        const response = await fetch("/api/chat", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ message: message })
        });

        const data = await response.json();
        addMessage(data.reply, "bot");
        latestBotReply = data.reply;
        if (speakNextReply) {
            speakText(data.reply);
        }
    } catch (error) {
        addMessage("Sorry, I could not connect to the server.", "bot");
    } finally {
        speakNextReply = false;
    }
});

function addMessage(message, sender) {
    const messageElement = document.createElement("div");
    messageElement.className = `chat-message ${sender}`;
    messageElement.textContent = message;

    chatMessages.appendChild(messageElement);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

function getSpeechRecognition() {
    return window.SpeechRecognition || window.webkitSpeechRecognition;
}

if (!getSpeechRecognition()) {
    voiceButton.disabled = true;
    voiceButton.title = "Voice input is not supported in this browser. Try a recent version of Chrome or Edge.";
    voiceButton.textContent = "🎙 Voice unavailable";
}

voiceButton.addEventListener("click", function () {
    if (recognition) {
        recognition.stop();
        return;
    }

    const SpeechRecognition = getSpeechRecognition();
    if (!SpeechRecognition) {
        return;
    }

    recognition = new SpeechRecognition();
    recognition.lang = voiceLanguage.value;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = function () {
        voiceButton.textContent = "Listening… (click to stop)";
    };

    recognition.onresult = function (event) {
        const transcript = event.results[0][0].transcript.trim();
        if (transcript) {
            chatInput.value = transcript;
            speakNextReply = true;
            chatForm.requestSubmit();
        }
    };

    recognition.onerror = function (event) {
        const messages = {
            "not-allowed": "Please allow microphone access in your browser to use voice input.",
            "no-speech": "I did not hear anything. Please try again.",
            "network": "Speech recognition could not connect. Check your internet and try again."
        };
        addMessage(messages[event.error] || "Voice recognition stopped. You can type your question instead.", "bot");
    };

    recognition.onend = function () {
        recognition = null;
        voiceButton.textContent = "🎙 Speak";
    };

    try {
        recognition.start();
    } catch (error) {
        recognition = null;
        voiceButton.textContent = "🎙 Speak";
        addMessage("Could not start the microphone. Please try again.", "bot");
    }
});

function speakText(text) {
    if (!("speechSynthesis" in window)) {
        addMessage("Speech playback is not supported in this browser.", "bot");
        return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = voiceLanguage.value;
    const voices = window.speechSynthesis.getVoices();
    const voice = voices.find(function (item) {
        return item.lang.toLowerCase() === voiceLanguage.value.toLowerCase();
    }) || voices.find(function (item) {
        return item.lang.toLowerCase().startsWith(voiceLanguage.value.slice(0, 2).toLowerCase());
    });
    if (voice) {
        utterance.voice = voice;
    }
    window.speechSynthesis.speak(utterance);
}

readReplyButton.addEventListener("click", function () {
    if (latestBotReply) {
        speakText(latestBotReply);
    }
});
const ticketInput = document.getElementById("ticketInput");
const ticketPreview = document.getElementById("ticketPreview");
const removeTicket = document.getElementById("removeTicket");
const ticketStatus = document.getElementById("ticketStatus");
const ticketCandidates = document.getElementById("ticketCandidates");
let ocrWorker = null;

ticketInput.addEventListener("change", function () {
    const file = ticketInput.files[0];

    ticketPreview.innerHTML = "";
    ticketCandidates.innerHTML = "";
    ticketStatus.textContent = "";

    if (!file) {
        return;
    }

    if (!["image/jpeg", "image/png"].includes(file.type)) {
        alert("Please select a JPG or PNG image.");
        ticketInput.value = "";
        return;
    }

    if (file.size > 5 * 1024 * 1024) {
        alert("Image size must be less than 5 MB.");
        ticketInput.value = "";
        return;
    }

    const image = document.createElement("img");
    image.src = URL.createObjectURL(file);

    ticketPreview.appendChild(image);
    removeTicket.hidden = false;
    recognizeTicket(file);
});

async function recognizeTicket(file) {
    if (!window.Tesseract) {
        ticketStatus.textContent = "Ticket reading library did not load. Check your internet and refresh the page.";
        return;
    }

    ticketStatus.textContent = "Reading ticket text in your browser…";
    try {
        ocrWorker = await Tesseract.createWorker("eng", 1, {
            logger: function (progress) {
                if (progress.status === "recognizing text" && progress.progress) {
                    ticketStatus.textContent = `Reading ticket: ${Math.round(progress.progress * 100)}%`;
                }
            }
        });
        const result = await ocrWorker.recognize(file);
        const detection = findTrainNumberCandidates(result.data.text || "");
        const candidates = detection.candidates;

        if (candidates.length === 0) {
            ticketStatus.textContent = "I couldn't find a train number. Try a clearer photo or enter the number below.";
            return;
        }

        if (candidates.length === 1 && detection.confident) {
            ticketStatus.textContent = `Train number ${candidates[0]} detected. Searching its current/next run…`;
            trainNumberInput.value = candidates[0];
            searchTrain();
            return;
        }

        ticketStatus.textContent = candidates.length === 1
            ? "Possible train number found. Confirm it before searching:"
            : "More than one possible train number found. Choose the correct one:";
        candidates.forEach(function (candidate) {
            const button = document.createElement("button");
            button.type = "button";
            button.textContent = candidate;
            button.addEventListener("click", function () {
                ticketStatus.textContent = `Train number ${candidate} selected. Searching its current/next run…`;
                trainNumberInput.value = candidate;
                ticketCandidates.innerHTML = "";
                searchTrain();
            });
            ticketCandidates.appendChild(button);
        });
    } catch (error) {
        ticketStatus.textContent = "Ticket reading failed. Try a clearer JPG/PNG photo or enter the train number below.";
    } finally {
        if (ocrWorker) {
            await ocrWorker.terminate();
            ocrWorker = null;
        }
    }
}

function findTrainNumberCandidates(text) {
    const lines = text.split(/\r?\n/);
    const explicit = [];
    const trainLabel = /train|trn|tr\.?\s*no|गाड़ी|रेलगाड़ी|रेलवे/i;

    lines.forEach(function (line, index) {
        if (trainLabel.test(line)) {
            const nearbyText = lines.slice(index, index + 3).join(" ");
            explicit.push(...(nearbyText.match(/\b\d{4,6}\b/g) || []));
        }
    });

    const allNumbers = text.match(/\b\d{4,6}\b/g) || [];
    const confidentCandidates = [...new Set(explicit)];
    return {
        candidates: confidentCandidates.length ? confidentCandidates : [...new Set(allNumbers)],
        confident: confidentCandidates.length === 1
    };
}

removeTicket.addEventListener("click", function () {
    ticketInput.value = "";
    ticketPreview.innerHTML = "";
    ticketStatus.textContent = "";
    ticketCandidates.innerHTML = "";
    removeTicket.hidden = true;
});

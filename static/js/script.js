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
        displayTrain(data);
    } catch (error) {
        searchMessage.textContent = "Unable to connect to the server.";
    }
}

function displayTrain(data) {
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
    } catch (error) {
        addMessage("Sorry, I could not connect to the server.", "bot");
    }
});

function addMessage(message, sender) {
    const messageElement = document.createElement("div");
    messageElement.className = `chat-message ${sender}`;
    messageElement.textContent = message;

    chatMessages.appendChild(messageElement);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}
const ticketInput = document.getElementById("ticketInput");
const ticketPreview = document.getElementById("ticketPreview");
const removeTicket = document.getElementById("removeTicket");

ticketInput.addEventListener("change", function () {
    const file = ticketInput.files[0];

    ticketPreview.innerHTML = "";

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
});

removeTicket.addEventListener("click", function () {
    ticketInput.value = "";
    ticketPreview.innerHTML = "";
    removeTicket.hidden = true;
});
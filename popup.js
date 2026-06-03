const statusTitle = document.querySelector("#statusTitle");
const statusDescription = document.querySelector("#statusDescription");
const scoreValue = document.querySelector("#scoreValue");
const statusCard = document.querySelector("#statusCard");
const progressFill = document.querySelector(".progress-fill");
const siteName = document.querySelector("#siteName");
const reasonsTitle = document.querySelector("#reasonsTitle");
const reasonsList = document.querySelector("#reasonsList");

const copyUrlBtn = document.querySelector("#copyUrlBtn");
const settingsBtn = document.querySelector("#settingsBtn");
const settingsPanel = document.querySelector("#settingsPanel");
const historyList = document.querySelector("#historyList");
const clearHistoryBtn = document.querySelector("#clearHistoryBtn");

let currentWebsiteUrl = "";

settingsBtn.addEventListener("click", () => {
    settingsPanel.classList.toggle("show-settings");
});

copyUrlBtn.addEventListener("click", async () => {
    try {
        await navigator.clipboard.writeText(currentWebsiteUrl);
        copyUrlBtn.textContent = "Copied!";
        setTimeout(() => {
            copyUrlBtn.textContent = "Copy URL";
        }, 1500);
    } catch {
        alert("Could not copy URL");
    }
});

clearHistoryBtn.addEventListener("click", () => {
    chrome.storage.local.remove("history", () => {
        historyList.innerHTML = "<li>No history yet</li>";
    });
});

chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
    const currentUrl = tabs[0].url;
    currentWebsiteUrl = currentUrl;

    if (currentUrl.startsWith("chrome://")) {
        siteName.textContent = "Chrome Internal Page";

        updateUI(0, [
            "Chrome system page detected",
            "No phishing indicators found"
        ]);

        saveHistory("Chrome Internal Page", "Safe");
        return;
    }

    const urlObject = new URL(currentUrl);
    const domain = urlObject.hostname;

    siteName.textContent = domain;

    let score = 0;
    let reasons = [];

    if (!currentUrl.startsWith("https://")) {
        score += 25;
        reasons.push("Website does not use HTTPS");
    }

    if (currentUrl.length > 60) {
        score += 20;
        reasons.push("URL is unusually long");
    }

    const suspiciousWords = [
        "login",
        "verify",
        "secure",
        "account",
        "bank",
        "update",
        "password"
    ];

    suspiciousWords.forEach(word => {
        if (currentUrl.toLowerCase().includes(word)) {
            score += 15;
            reasons.push(`Suspicious keyword detected: ${word}`);
        }
    });

    if ((domain.match(/-/g) || []).length >= 2) {
        score += 15;
        reasons.push("Multiple hyphens found in domain");
    }

    if (/^\d+\.\d+\.\d+\.\d+$/.test(domain)) {
        score += 25;
        reasons.push("IP address used instead of domain");
    }

    if (currentUrl.includes("@")) {
        score += 15;
        reasons.push("@ symbol found in URL");
    }

    const numbers = currentUrl.match(/\d/g);

    if (numbers && numbers.length >= 4) {
        score += 15;
        reasons.push("Large amount of numbers detected");
    }

    const domainParts = domain.split(".");

    if (domainParts.length >= 4) {
        score += 15;
        reasons.push("Multiple subdomains detected");
    }

    if (score > 100) {
        score = 100;
    }

    updateUI(score, reasons);

    let status = "Safe";

    if (score >= 60) {
        status = "Risky";
    } else if (score >= 20) {
        status = "Suspicious";
    }

    saveHistory(domain, status);
});

function updateUI(score, reasons) {
    scoreValue.textContent = score + "%";
    progressFill.style.width = score + "%";
    reasonsList.innerHTML = "";

    if (score <= 19) {
        statusTitle.textContent = "Safe Website";
        statusDescription.textContent = "This website appears to be safe.";
        statusCard.className = "status-card safe";
        reasonsTitle.textContent = "Why is this safe?";
        progressFill.style.background = "#22c55e";
        scoreValue.style.color = "#22c55e";

        if (reasons.length === 0) {
            reasons.push("No suspicious indicators found");
            reasons.push("HTTPS connection is active");
            reasons.push("URL structure looks normal");
        }
    } else if (score <= 59) {
        statusTitle.textContent = "Suspicious Website";
        statusDescription.textContent = "This website should be used with caution.";
        statusCard.className = "status-card suspicious";
        reasonsTitle.textContent = "Why is this suspicious?";
        progressFill.style.background = "#facc15";
        scoreValue.style.color = "#facc15";
    } else {
        statusTitle.textContent = "Phishing Risk";
        statusDescription.textContent = "This website may be unsafe.";
        statusCard.className = "status-card danger";
        reasonsTitle.textContent = "Why is this risky?";
        progressFill.style.background = "#ef4444";
        scoreValue.style.color = "#ef4444";
    }

    reasons.forEach(reason => {
        const li = document.createElement("li");
        li.textContent = reason;
        reasonsList.appendChild(li);
    });
}

function saveHistory(domain, status) {
    const now = new Date();

const time =
    String(now.getHours()).padStart(2, "0") +
    ":" +
    String(now.getMinutes()).padStart(2, "0");
    chrome.storage.local.get(["history"], function (result) {
        let history = result.history || [];

        history = history.filter(item => item.domain !== domain);

        history.unshift({
            domain: domain,
            status: status,
            time: time,
        });

        history = history.slice(0, 5);

        chrome.storage.local.set({ history: history }, function () {
            loadHistory();
        });
    });
}

function loadHistory() {
    chrome.storage.local.get(["history"], function (result) {
        const history = result.history || [];

        historyList.innerHTML = "";

        if (history.length === 0) {
            historyList.innerHTML = "<li>No history yet</li>";
            return;
        }

        history.forEach(item => {
            const li = document.createElement("li");

            const dot = document.createElement("span");
            dot.classList.add("history-dot");

            const content = document.createElement("div");
            content.classList.add("history-content");

            const domainText = document.createElement("strong");
            domainText.textContent = item.domain;

            const statusText = document.createElement("span");
            statusText.textContent = item.status + " | " + item.time;

            if (item.status === "Safe") {
                dot.classList.add("dot-safe");
                statusText.classList.add("history-safe");
            } else if (item.status === "Suspicious") {
                dot.classList.add("dot-suspicious");
                statusText.classList.add("history-suspicious");
            } else {
                dot.classList.add("dot-danger");
                statusText.classList.add("history-danger");
            }

            content.appendChild(domainText);
            content.appendChild(statusText);

            li.appendChild(dot);
            li.appendChild(content);

            historyList.appendChild(li);
        });
    });
}

const elements = {
    form: document.getElementById("scanForm"),
    run: document.getElementById("runBtn"),
    example: document.getElementById("exampleBtn"),
    play: document.getElementById("playBtn"),
    pause: document.getElementById("pauseBtn"),
    reset: document.getElementById("resetBtn"),
    previous: document.getElementById("previousBtn"),
    next: document.getElementById("nextBtn"),
    speed: document.getElementById("speedSlider"),
    speedValue: document.getElementById("speedValue"),
    diskSize: document.getElementById("diskSize"),
    head: document.getElementById("head"),
    requests: document.getElementById("requests"),
    direction: document.getElementById("direction"),
    error: document.getElementById("errorMessage"),
    headMarker: document.getElementById("headMarker"),
    markers: document.getElementById("markers"),
    trackLabels: document.getElementById("trackLabels"),
    pathLine: document.getElementById("pathLine"),
    sequence: document.getElementById("sequence"),
    resultSequence: document.getElementById("resultSequence"),
    stepCounter: document.getElementById("stepCounter"),
    positionText: document.getElementById("positionText"),
    directionText: document.getElementById("directionText"),
    explanation: document.getElementById("explanation"),
    explanationStep: document.getElementById("explanationStep"),
    statHead: document.getElementById("statHead"),
    statDirection: document.getElementById("statDirection"),
    statNow: document.getElementById("statNow"),
    statCompleted: document.getElementById("statCompleted"),
    completedNote: document.getElementById("completedNote"),
    statMovement: document.getElementById("statMovement"),
    resultMovement: document.getElementById("resultMovement"),
    resultAverage: document.getElementById("resultAverage"),
    resultRequests: document.getElementById("resultRequests")
};

const example = {
    diskSize: 200,
    head: 50,
    direction: "right",
    requests: [82, 170, 43, 140, 24, 16, 190]
};

let result = null;
let timer = null;
let currentStep = 0;
let startHead = example.head;
let diskSize = example.diskSize;
let initialDirection = example.direction;
let requests = [];
let servicedRequestIndexes = new Set();

function positionOf(cylinder) {
    const maxCylinder = diskSize - 1;
    const fraction = maxCylinder === 0 ? 0 : cylinder / maxCylinder;
    return 2 + fraction * 96;
}

function stopPlayback() {
    if (timer !== null) {
        clearInterval(timer);
        timer = null;
    }
}

function formatMovement(value) {
    return Math.round(value).toLocaleString();
}

function createSequence(path, container, compact) {
    container.replaceChildren();
    path.forEach((cylinder, index) => {
        if (index > 0) {
            const arrow = document.createElement("span");
            arrow.className = "sequence-arrow";
            arrow.textContent = "→";
            arrow.setAttribute("aria-hidden", "true");
            container.appendChild(arrow);
        }

        const pill = document.createElement("span");
        pill.className = "sequence-pill";
        pill.dataset.pathIndex = index;
        pill.textContent = cylinder;
        if (compact) pill.setAttribute("aria-label", `Step ${index + 1}: cylinder ${cylinder}`);
        container.appendChild(pill);
    });
}

function drawMarkers() {
    elements.markers.replaceChildren();
    const cylinders = diskSize <= 1
        ? [0]
        : [...new Set([0, ...requests, diskSize - 1])].sort((a, b) => a - b);

    cylinders.forEach(cylinder => {
        const matchingRequests = requests
            .map((request, index) => ({ request, index }))
            .filter(item => item.request === cylinder);
        const boundaryOnly = matchingRequests.length === 0;
        const count = boundaryOnly ? 1 : matchingRequests.length;

        for (let index = 0; index < count; index += 1) {
            const marker = document.createElement("span");
            const requestIndex = boundaryOnly ? null : matchingRequests[index].index;
            marker.className = "marker";
            if (cylinder === 0 || cylinder === diskSize - 1) marker.classList.add("is-boundary");
            if (requestIndex !== null) {
                marker.dataset.requestIndex = requestIndex;
                marker.dataset.cylinder = cylinder;
                if (servicedRequestIndexes.has(requestIndex)) marker.classList.add("serviced");
            } else {
                marker.dataset.boundary = "true";
            }

            const stackOffset = count > 1 ? (index - (count - 1) / 2) * 11 : 0;
            marker.style.left = `${positionOf(cylinder)}%`;
            marker.style.top = `calc(61px + ${stackOffset}px)`;
            marker.setAttribute("aria-hidden", "true");
            elements.markers.appendChild(marker);
        }
    });
}

function drawTrackLabels() {
    elements.trackLabels.replaceChildren();
    const maxCylinder = diskSize - 1;
    const ticks = new Set([0, maxCylinder]);
    if (maxCylinder >= 50) {
        for (let cylinder = 50; cylinder < maxCylinder; cylinder += 50) ticks.add(cylinder);
    } else if (maxCylinder > 0) {
        for (let index = 1; index < 4; index += 1) {
            ticks.add(Math.round(maxCylinder * index / 4));
        }
    }

    [...ticks].sort((a, b) => a - b).forEach(cylinder => {
        const label = document.createElement("span");
        label.className = "track-label";
        label.textContent = cylinder;
        label.style.left = `${positionOf(cylinder)}%`;
        elements.trackLabels.appendChild(label);
    });
}

function markServicedRequests(cylinder) {
    requests.forEach((request, index) => {
        if (request === cylinder) servicedRequestIndexes.add(index);
    });
}

function getDirectionAtStep() {
    for (let index = currentStep; index > 0; index -= 1) {
        const movement = result.path[index] - result.path[index - 1];
        if (movement > 0) return "right";
        if (movement < 0) return "left";
    }
    return initialDirection;
}

function movementAtStep() {
    let movement = 0;
    for (let index = 1; index <= currentStep; index += 1) {
        movement += Math.abs(result.path[index] - result.path[index - 1]);
    }
    return movement;
}

function getExplanation(position, direction) {
    const previousPosition = currentStep > 0 ? result.path[currentStep - 1] : position;
    const movement = position - previousPosition;
    const boundary = initialDirection === "right" ? diskSize - 1 : 0;

    if (currentStep === 0) return `The disk head starts at cylinder ${startHead}.`;
    if (currentStep === result.path.length - 1) {
        return `The SCAN sweep is complete. The head travelled ${formatMovement(result.total)} cylinders in total.`;
    }
    if (previousPosition === boundary && movement !== 0 &&
        ((initialDirection === "right" && movement < 0) ||
            (initialDirection === "left" && movement > 0))) {
        return `The head reached the boundary at cylinder ${boundary}. The direction is reversed and the sweep continues ${direction}.`;
    }
    if (position === boundary && previousPosition !== position) {
        return `The head reaches the ${initialDirection} boundary at cylinder ${boundary}. It will reverse direction next.`;
    }
    if (requests.includes(position)) return `Request ${position} has been serviced. The head continues ${direction}.`;
    return `The head moves to cylinder ${position}, sweeping ${direction} across the disk.`;
}

function renderStep() {
    if (!result || result.path.length === 0) return;

    const position = result.path[currentStep];
    const direction = getDirectionAtStep();
    const completedPath = result.path.slice(0, currentStep + 1);
    const maxCylinder = diskSize - 1;
    const points = completedPath.map((cylinder, index) => {
        const x = maxCylinder === 0 ? 20 : 20 + cylinder / maxCylinder * 960;
        const y = index % 2 === 0 ? 27 : 73;
        return `${x},${y}`;
    });

    elements.headMarker.style.left = `${positionOf(position)}%`;
    elements.pathLine.setAttribute("points", points.join(" "));
    elements.statHead.textContent = position;
    elements.statDirection.textContent = direction.toUpperCase();
    elements.statNow.textContent = currentStep > 0 && requests.includes(position) ? position : "—";
    elements.statCompleted.textContent = servicedRequestIndexes.size;
    elements.statMovement.textContent = formatMovement(movementAtStep());
    elements.completedNote.textContent = `of ${requests.length} request${requests.length === 1 ? "" : "s"}`;
    elements.positionText.textContent = `HEAD AT CYLINDER ${position}`;
    elements.directionText.innerHTML = `<span class="direction-arrow">${direction === "right" ? "→" : "←"}</span> SWEEPING ${direction.toUpperCase()}`;
    elements.stepCounter.textContent = `STEP ${currentStep + 1} / ${result.path.length}`;
    elements.explanation.textContent = getExplanation(position, direction);
    elements.explanationStep.textContent = String(currentStep + 1).padStart(2, "0");

    elements.sequence.querySelectorAll(".sequence-pill").forEach((pill, index) => {
        pill.classList.toggle("is-current", index === currentStep);
        pill.classList.toggle("is-visited", index < currentStep);
    });
    elements.resultSequence.querySelectorAll(".sequence-pill").forEach((pill, index) => {
        pill.classList.toggle("is-current", index === currentStep);
        pill.classList.toggle("is-visited", index < currentStep);
    });
    elements.markers.querySelectorAll(".marker[data-request-index]").forEach(marker => {
        marker.classList.toggle(
            "serviced",
            servicedRequestIndexes.has(Number(marker.dataset.requestIndex))
        );
    });
}

function advanceStep() {
    if (!result || currentStep >= result.path.length - 1) {
        stopPlayback();
        return;
    }

    currentStep += 1;
    markServicedRequests(result.path[currentStep]);
    renderStep();
    if (currentStep >= result.path.length - 1) stopPlayback();
}

function parseInputs() {
    const size = Number(elements.diskSize.value);
    const head = Number(elements.head.value);
    const requestText = elements.requests.value.trim();
    const requestList = requestText === ""
        ? []
        : requestText.split(",").map(value => {
            if (value.trim() === "") return NaN;
            return Number(value.trim());
        });

    if (!Number.isInteger(size) || size < 1 || size > 100000) {
        throw new Error("Disk size must be an integer between 1 and 100000.");
    }
    if (!Number.isInteger(head) || head < 0 || head >= size) {
        throw new Error(`Head position must be between 0 and ${size - 1}.`);
    }
    if (requestList.length > 100) {
        throw new Error("Enter no more than 100 requests.");
    }
    if (requestList.some(request => !Number.isInteger(request) || request < 0 || request >= size)) {
        throw new Error(`Every request must be a whole cylinder between 0 and ${size - 1}.`);
    }
    if (!["left", "right"].includes(elements.direction.value)) {
        throw new Error("Choose a valid initial direction.");
    }

    return { diskSize: size, head, direction: elements.direction.value, requests: requestList };
}

async function runScan() {
    stopPlayback();
    elements.error.textContent = "";
    elements.run.disabled = true;

    try {
        const input = parseInputs();
        const response = await fetch("/api/scan", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(input)
        });
        const data = await response.json();

        if (!response.ok) throw new Error(data.error || "SCAN calculation failed.");
        if (!data || !Array.isArray(data.path) || data.path.length === 0 ||
            !Number.isFinite(data.total) || data.path.some(value => !Number.isInteger(value))) {
            throw new Error("The SCAN service returned an invalid result.");
        }

        result = data;
        diskSize = input.diskSize;
        startHead = input.head;
        initialDirection = input.direction;
        requests = input.requests;
        currentStep = 0;
        servicedRequestIndexes = new Set();
        markServicedRequests(result.path[0]);

        drawMarkers();
        drawTrackLabels();
        createSequence(result.path, elements.sequence, false);
        createSequence(result.path, elements.resultSequence, true);

        elements.resultMovement.textContent = formatMovement(result.total);
        elements.resultAverage.textContent = requests.length
            ? (result.total / requests.length).toFixed(2)
            : "0.00";
        elements.resultRequests.textContent = requests.length;
        renderStep();
    } catch (error) {
        elements.error.textContent = error instanceof Error ? error.message : "Unable to run the SCAN calculation.";
    } finally {
        elements.run.disabled = false;
    }
}

function playbackDelay() {
    return Number(elements.speed.value);
}

function updateSpeedLabel() {
    const multiplier = 900 / playbackDelay();
    elements.speedValue.textContent = `${multiplier.toFixed(1)}×`;
    document.documentElement.style.setProperty(
        "--move-duration",
        `${Math.min(playbackDelay(), 800)}ms`
    );
}

elements.form.addEventListener("submit", event => {
    event.preventDefault();
    runScan();
});

elements.example.addEventListener("click", () => {
    elements.diskSize.value = example.diskSize;
    elements.head.value = example.head;
    elements.requests.value = example.requests.join(", ");
    elements.direction.value = example.direction;
    runScan();
});

elements.play.addEventListener("click", () => {
    if (!result || timer !== null) return;
    if (currentStep >= result.path.length - 1) {
        currentStep = 0;
        servicedRequestIndexes = new Set();
        markServicedRequests(result.path[0]);
        renderStep();
    }
    timer = setInterval(advanceStep, playbackDelay());
});

elements.pause.addEventListener("click", stopPlayback);
elements.reset.addEventListener("click", () => {
    stopPlayback();
    if (!result) return;
    currentStep = 0;
    servicedRequestIndexes = new Set();
    markServicedRequests(result.path[0]);
    renderStep();
});

elements.previous.addEventListener("click", () => {
    stopPlayback();
    if (!result || currentStep === 0) return;
    currentStep -= 1;
    servicedRequestIndexes = new Set();
    result.path.slice(0, currentStep + 1).forEach(markServicedRequests);
    renderStep();
});

elements.next.addEventListener("click", () => {
    stopPlayback();
    advanceStep();
});

elements.speed.addEventListener("input", () => {
    updateSpeedLabel();
    if (timer !== null) {
        stopPlayback();
        timer = setInterval(advanceStep, playbackDelay());
    }
});

updateSpeedLabel();
runScan();

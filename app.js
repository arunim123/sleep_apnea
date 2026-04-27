// ==========================================
// CONFIGURATION
// ==========================================
const SENSOR_API = "http://192.168.198.191/";
const MOCK_FALLBACK = true;

// ==========================================
// DOM ELEMENTS
// ==========================================
const breathCountEl = document.getElementById('breath-count');
const statusCardEl = document.getElementById('status-card');
const statusTextEl = document.getElementById('status-text');
const statusDescEl = document.getElementById('status-desc');
const lastBreathTimeEl = document.getElementById('last-breath-time');
const timestampEl = document.getElementById('timestamp');
const connectionBadgeEl = document.getElementById('connection-badge');
const connectionTextEl = document.getElementById('connection-text');
const aiConfidenceEl = document.querySelector('.confidence-val');
const aiConfidenceContainer = document.getElementById('ai-confidence');
const toggleBtn = document.getElementById('audio-toggle');

// ==========================================
// AUDIO ALARM BEEP (MEDICAL STYLE)
// ==========================================
let audioCtx;
let beepInterval;
let alarmEnabled = false;

toggleBtn.addEventListener('click', () => {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if(audioCtx.state === 'suspended') audioCtx.resume();
    
    alarmEnabled = !alarmEnabled;
    if (alarmEnabled) {
        toggleBtn.classList.add('alarm-on');
        toggleBtn.querySelector('span').textContent = 'Alarm On';
    } else {
        toggleBtn.classList.remove('alarm-on');
        toggleBtn.querySelector('span').textContent = 'Alarm Off';
        stopAlarm();
    }
});

function playBeep() {
    if (!audioCtx || !alarmEnabled) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(850, audioCtx.currentTime); // High pitch typical of medical devices
    
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    
    osc.start();
    // Sharp attack and quick decay for a solid "beep"
    gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.2);
    osc.stop(audioCtx.currentTime + 0.25);
}

function startAlarm() {
    if (!beepInterval && alarmEnabled) {
        // Immediate double beep
        playBeep();
        setTimeout(playBeep, 150);
        
        // Followed by interval double beeps
        beepInterval = setInterval(() => {
            playBeep();
            setTimeout(playBeep, 150);
        }, 1200);
    }
}

function stopAlarm() {
    if (beepInterval) {
        clearInterval(beepInterval);
        beepInterval = null;
    }
}

// ==========================================
// CHART.JS SETUP
// ==========================================
const ctx = document.getElementById('breathChart').getContext('2d');
const maxDataPoints = 80;
const chartData = {
    labels: Array(maxDataPoints).fill(''),
    datasets: [{
        label: 'Respiration Signal',
        data: Array(maxDataPoints).fill(0),
        borderColor: '#06b6d4',
        borderWidth: 3,
        tension: 0.4, // Smooth waves
        pointRadius: 0, // Hide points for a solid waveform
        fill: true,
        backgroundColor: 'rgba(6, 182, 212, 0.1)'
    }]
};
const breathChart = new Chart(ctx, {
    type: 'line',
    data: chartData,
    options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        scales: {
            y: { min: -100, max: 100, display: false },
            x: { display: false }
        },
        plugins: { legend: { display: false } }
    }
});

function addDataPoint(val) {
    chartData.datasets[0].data.push(val);
    chartData.datasets[0].data.shift();
    
    // Change line color if apnea is detected
    if (currentApneaState) {
        chartData.datasets[0].borderColor = '#ef4444';
        chartData.datasets[0].backgroundColor = 'rgba(239, 68, 68, 0.1)';
    } else {
        chartData.datasets[0].borderColor = '#06b6d4';
        chartData.datasets[0].backgroundColor = 'rgba(6, 182, 212, 0.1)';
    }

    breathChart.update();
}

// ==========================================
// ROLLING AI PATTERN MATCHER
// ==========================================
const windowSize = 30; // 3 seconds window (at 100ms ticks)
let historyWindow = [];

function runAIEngine(val) {
    historyWindow.push(val);
    if (historyWindow.length > windowSize) historyWindow.shift();
    
    if (historyWindow.length < windowSize) return { apnea: false, confidence: 'Calibrating' };
    
    // Calculate signal variance (amplitude)
    let sum = historyWindow.reduce((a, b) => a + b, 0);
    let mean = sum / historyWindow.length;
    let variance = historyWindow.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / historyWindow.length;
    
    // If signal goes flat, variance drops. Below a threshold, we define it as apnea.
    let isApnea = variance < 30; 
    
    // Pseudo-confidence score based on variance separation
    let confScore;
    if (isApnea) {
        confScore = Math.min(99.9, 80 + (30 - variance)); // higher confidence as variance drops further
    } else {
        confScore = Math.min(99.9, 70 + (variance / 20)); // higher confidence as variance is healthy
    }
    
    return { apnea: isApnea, confidence: confScore.toFixed(1) + '%' };
}

// ==========================================
// STATE & MOCK SIMULATION
// ==========================================
let isOffline = true;
let lastApiData = null;
let currentApneaState = false;

// Mock generation variables
let timeT = 0;
let isMockApnea = false;
let lastBreathTs = Date.now();
let mockBreathCount = 124;

function generateMockSignal() {
    timeT += 0.1;
    
    // Trigger random apnea events for testing
    if (!isMockApnea && Math.random() > 0.995) {
        isMockApnea = true;
        // Lasts for ~6 seconds
        setTimeout(() => { isMockApnea = false; }, 6000);
    }
    
    let baseVal = 0;
    if (!isMockApnea) {
        // Normal breathing sine wave matching human rhythm somewhat
        baseVal = Math.sin(timeT * 1.5) * 65; 
        
        // Count breath at peak
        if (Math.sin(timeT * 1.5) > 0.95 && Math.sin((timeT - 0.1) * 1.5) <= 0.95) {
            mockBreathCount++;
            lastBreathTs = Date.now();
        }
    } else {
        // Apnea flatlining (slight physiological drift)
        baseVal = Math.sin(timeT * 0.2) * 5; 
    }
    
    // Sensor noise
    let noise = (Math.random() - 0.5) * 12;
    return baseVal + noise;
}

// ==========================================
// UI RENDER LOOP (High-speed 100ms Tick)
// ==========================================
function uiTick() {
    let currentVal = 0;
    let hwApnea = false;
    let hwBreathCount = mockBreathCount;
    let hwTs = lastBreathTs;

    if (isOffline && MOCK_FALLBACK) {
        currentVal = generateMockSignal();
    } else if (!isOffline && lastApiData) {
        // Try to read analog value if Pico updated to provide it, else fallback to math noise
        currentVal = lastApiData.sensor_value ?? ((Math.random()-0.5)*10); 
        hwApnea = lastApiData.apnea_detected;
        if (lastApiData.breath_count) hwBreathCount = lastApiData.breath_count;
        if (lastApiData.timestamp) hwTs = lastApiData.timestamp;
    }
    
    // 1. Plot Graph
    addDataPoint(currentVal);
    
    // 2. Run AI Engine
    const aiResult = runAIEngine(currentVal);
    
    // 3. Merge hardware flags with AI flags
    currentApneaState = aiResult.apnea || hwApnea;
    
    // 4. Update Audio Alarm
    if (currentApneaState) {
        startAlarm();
    } else {
        stopAlarm();
    }

    // 5. Update DOM
    updateDashboardDom({
        breathCount: hwBreathCount,
        timestamp: hwTs,
        apnea: currentApneaState,
        aiConf: aiResult.confidence
    });
}

// ==========================================
// DOM RENDER LOGIC
// ==========================================
function updateDashboardDom(data) {
    // Top connection badge
    if (isOffline) {
        if (MOCK_FALLBACK) {
            connectionBadgeEl.classList.remove('disconnected');
            connectionBadgeEl.style.borderColor = '#eab308';
            connectionBadgeEl.querySelector('.status-indicator').style.background = '#eab308';
            connectionBadgeEl.querySelector('.status-indicator').style.boxShadow = '0 0 12px #eab308';
            connectionTextEl.textContent = 'Demo Mode (Pi Offline)';
            connectionTextEl.style.color = '#eab308';
        } else {
            connectionBadgeEl.classList.add('disconnected');
            connectionTextEl.textContent = 'Disconnected';
            connectionTextEl.style.color = '';
            connectionBadgeEl.style.borderColor = '';
        }
    } else {
        connectionBadgeEl.classList.remove('disconnected');
        connectionBadgeEl.style.borderColor = '';
        connectionBadgeEl.querySelector('.status-indicator').style.background = '';
        connectionBadgeEl.querySelector('.status-indicator').style.boxShadow = '';
        connectionTextEl.textContent = 'System Online';
        connectionTextEl.style.color = '#f0f6fc';
    }

    // Card stats
    breathCountEl.textContent = data.breathCount;
    
    // Format timestamp
    let lastBreathTime = "--:--:--";
    if (data.timestamp) {
        const tsNumber = Number(data.timestamp);
        const tsMillis = tsNumber.toString().length <= 10 ? tsNumber * 1000 : tsNumber;
        lastBreathTime = new Date(tsMillis).toLocaleTimeString([], {
            hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true
        });
    }
    lastBreathTimeEl.textContent = lastBreathTime;
    
    timestampEl.textContent = new Date().toLocaleTimeString([], {
        hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true
    });

    // Orb and state
    if (data.apnea || (!MOCK_FALLBACK && isOffline)) {
        statusCardEl.classList.add('apnea');
        statusTextEl.textContent = isOffline && !MOCK_FALLBACK ? "OFFLINE" : "APNEA DETECTED";
        statusDescEl.textContent = isOffline && !MOCK_FALLBACK ? "Cannot reach Pico" : "Critical: Abnormal breathing pause";
    } else {
        statusCardEl.classList.remove('apnea');
        statusTextEl.textContent = "NORMAL TRACKING";
        statusDescEl.textContent = "Breathing rhythm is stable";
    }

    // AI Confidence update
    aiConfidenceEl.textContent = data.aiConf;
    if (data.apnea) {
        aiConfidenceContainer.classList.add('warning');
    } else {
        aiConfidenceContainer.classList.remove('warning');
    }
}

// ==========================================
// NETWORK POLLING (Slow tick)
// ==========================================
async function fetchData() {
    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 1500); 

        const response = await fetch(SENSOR_API, { signal: controller.signal });
        clearTimeout(timeoutId);

        if (!response.ok) throw new Error('HTTP error');
        lastApiData = await response.json();
        isOffline = false;
    } catch (error) {
        isOffline = true;
    }
}

// ==========================================
// STARTUP
// ==========================================
setInterval(uiTick, 100); // 100ms GUI and logic tick
fetchData();
setInterval(fetchData, 2000); // 2s Network tick

// ==========================================
// CONFIGURATION
// ==========================================
// The local IP of your Raspberry Pi Pico
const SENSOR_API = "http://192.168.198.191/";

// MOCK_FALLBACK: If true, the dashboard will simulate data when the device is unreachable.
// This is great for visualizing the UI without needing the hardware connected.
// Set to false if you strictly only want real data or a "Disconnected" state.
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

// ==========================================
// MOCK STATE (Used if MOCK_FALLBACK is true)
// ==========================================
let mockBreathCount = 124;
let mockApnea = false;
let mockLastBreathTs = Date.now();

// ==========================================
// MAIN UPDATE LOGIC
// ==========================================
function updateDashboard(data, isMock = false) {
    // 1. Update Connection Status Badge
    if (isMock) {
        connectionBadgeEl.classList.remove('disconnected');
        connectionBadgeEl.style.borderColor = '#eab308'; // Warning Yellow
        
        const indicator = connectionBadgeEl.querySelector('.status-indicator');
        indicator.style.background = '#eab308';
        indicator.style.boxShadow = '0 0 12px #eab308';
        
        connectionTextEl.textContent = 'Demo Mode (Pi Offline)';
        connectionTextEl.style.color = '#eab308';
    } else {
        // Reset to normal styles (from CSS)
        connectionBadgeEl.classList.remove('disconnected');
        connectionBadgeEl.style.borderColor = '';
        
        const indicator = connectionBadgeEl.querySelector('.status-indicator');
        indicator.style.background = '';
        indicator.style.boxShadow = '';
        
        connectionTextEl.textContent = 'System Online';
        connectionTextEl.style.color = '#f0f6fc';
    }

    // 2. Update Breath Count
    breathCountEl.textContent = data.breath_count ?? '--';

    // 3. Update Health Status Orb & Text
    if (data.apnea_detected) {
        statusCardEl.classList.add('apnea');
        statusTextEl.textContent = "APNEA DETECTED";
        statusDescEl.textContent = "Critical: Abnormal breathing pause";
    } else {
        statusCardEl.classList.remove('apnea');
        statusTextEl.textContent = "NORMAL TRACKING";
        statusDescEl.textContent = "Breathing rhythm is stable";
    }

    // 4. Time Formatting Logic
    // Fixes the previous timezone bug by correctly leveraging JS native Date logic
    let lastBreathTime = "--:--:--";
    if (data.timestamp) {
        const tsNumber = Number(data.timestamp);
        // Autodetect epoch seconds vs epoch milliseconds
        const tsMillis = tsNumber.toString().length <= 10 ? tsNumber * 1000 : tsNumber;
        const dateObj = new Date(tsMillis);
        
        lastBreathTime = dateObj.toLocaleTimeString([], {
            hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true
        });
    }
    lastBreathTimeEl.textContent = lastBreathTime;

    // 5. Update Current Sync Timestamp
    timestampEl.textContent = new Date().toLocaleTimeString([], {
        hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true
    });
}

// ==========================================
// ERROR HANDLING & MOCK SIMULATION
// ==========================================
function handleOffline() {
    if (MOCK_FALLBACK) {
        // Simulate normal breathing (+1 breath every couple iterations roughly)
        if (Math.random() > 0.4) {
            mockBreathCount += 1;
            mockLastBreathTs = Date.now() - (Math.random() * 1000);
        }

        // Randomly simulate an apnea event (approx 3% chance per tick) purely for demonstration
        if (Math.random() > 0.97 && !mockApnea) {
            mockApnea = true;
            // Recover from mock apnea after 6 seconds
            setTimeout(() => { mockApnea = false; }, 6000); 
        }
        
        updateDashboard({
            breath_count: mockBreathCount,
            apnea_detected: mockApnea,
            timestamp: mockLastBreathTs
        }, true);
    } else {
        // Strict Offline Mode
        connectionBadgeEl.classList.add('disconnected');
        connectionTextEl.textContent = 'Disconnected';
        connectionTextEl.style.color = '';
        connectionBadgeEl.style.borderColor = '';
        
        statusTextEl.textContent = "OFFLINE";
        statusDescEl.textContent = "Cannot reach Raspberry Pi";
        statusCardEl.classList.add('apnea'); // Turn red/disconnected state
    }
}

// ==========================================
// API FETCH ENGINE
// ==========================================
async function fetchData() {
    try {
        // Set a 1.5 second timeout so the UI doesn't hang if the device drops
        // off the network abruptly.
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 1500); 

        const response = await fetch(SENSOR_API, { signal: controller.signal });
        clearTimeout(timeoutId);

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const data = await response.json();
        
        // Pass strictly live data
        updateDashboard(data, false);
    } catch (error) {
        handleOffline();
    }
}

// ==========================================
// INITIALIZATION
// ==========================================
fetchData();
setInterval(fetchData, 2000); // Poll every 2 seconds

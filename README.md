# Breatheasy: Sleep Apnea Monitor Dashboard

Breatheasy is a sleek, premium health-telemetry dashboard designed to monitor breathing patterns and detect sleep apnea in real-time. It interfaces with a Raspberry Pi Pico unit utilizing piezoelectric sensors.

## Features
- **Real-Time Breath Tracking**: Tracks breathing cycles via hardware-level sensors.
- **Real-Time Breathing Chart**: Visualizes analog breathing signals over a smooth, continuous waveform chart (using Chart.js).
- **Embedded AI Engine**: Features a powerful rolling-window statistical anomaly detector that calculates signal variance and pattern match probabilities in real time.
- **Audio Buzzer Alarm**: Built-in Web Audio API synthesizer for an audible, medical-style double-beep alert when apnea sequences occur.
- **Sleep Apnea Detection**: Immediately flags severe pauses in breathing via hardware APIs or the AI Engine, shifting the UI into a critical alert mode.
- **Premium Glassmorphic UI**: A dark-mode, high-tech, visually stunning dashboard built to modern design standards.
- **Demo Fallback Mode**: Instantly visualizes the UI without needing the Raspberry Pi connected by simulating rolling waveform telemetry and synthetic apnea events.
- **Timezone Agnostic**: Intelligently parses epoch timestamps originating from the Pico hardware directly into the browser's local timezone.

## Hardware Architecture
- **Microcontroller**: Raspberry Pi Pico
- **Sensor**: Piezoelectric vibration/pressure sensor attached to the patient to map thoracic/abdominal excursions (breathing movements).
- **Communication Protocol**: HTTP Polling (Pico runs a local web server returning JSON telemetry data over the local network).

## Software Stack
- Pure HTML5, CSS3, Vanilla ES6 JavaScript
- **Chart.js**: Utilized for rendering the high-framerate waveform.
- Responsive CSS Grid + Flexbox Layouts
- **Web Audio API**: Real-time auditory synthesis.

## Setup & Usage

1. **Hardware Configuration**
   - Ensure the Raspberry Pi Pico is connected to your local Wi-Fi network and running its server loop.
   - The default static IP expected by the dashboard is `192.168.198.191`.

2. **Dashboard Configuration**
   - Open `app.js`.
   - Update `SENSOR_API` to match the local IP address of your Raspberry Pi Pico (if different).
   - Example: 
     ```javascript
     const SENSOR_API = "http://YOUR_PICO_IP/";
     ```

3. **Running the Application**
   - No Node.js backend or build steps are required! Simply double-click `index.html` to open it locally in any modern web browser (Chrome, Edge, Firefox, Safari).

## Disabling Demo Mode
By default, the dashboard runs in a "Mock Fallback" mode if it cannot detect the Raspberry Pi on the network. This is ideal for demonstrations or debugging the interface layout.

If you are using this physically with the Pi unit, you may want strict reporting. To disable the fallback:
- Open `app.js`.
- Change `const MOCK_FALLBACK = true;` to `false`.
- If the hardware disconnects, the UI will safely fall back to an "OFFLINE" state instead of simulating data.

---
*Developed by Arunim Jervin Atharav | © 2024*

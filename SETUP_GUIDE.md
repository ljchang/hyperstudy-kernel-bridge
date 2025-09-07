# HyperStudy Kernel Bridge - Setup & Usage Guide

This guide will walk you through setting up the HyperStudy Kernel Bridge to enable communication between HyperStudy and your Kernel Flow2 device.

## Prerequisites

- **Node.js** (version 14 or higher) - [Download here](https://nodejs.org/)
- **Kernel Flow2 device** connected to your local network
- **HyperStudy** application access

## Installation Steps

### Step 1: Download the Bridge

```bash
# Clone the repository (or download as ZIP)
git clone https://github.com/[your-org]/hyperstudy-kernel-bridge.git
cd hyperstudy-kernel-bridge
```

### Step 2: Install Dependencies

```bash
npm install
```

### Step 3: Start the Bridge

```bash
npm start
```

You should see output like:
```
Web interface running at http://localhost:8766
Local network URL: http://192.168.1.100:8766
WebSocket bridge running on port 8767

========================================
HyperStudy Kernel Bridge Service Started
========================================
Web Interface: http://localhost:8766
Bridge Port: ws://localhost:8767
Local IP: 192.168.1.100
========================================
```

### Step 4: Verify Bridge is Running

Open your web browser and go to: **http://localhost:8766**

You should see the HyperStudy Kernel Bridge dashboard showing:
- ✅ Bridge Status: Active
- Connection information
- Statistics panel

## Testing Your Kernel Device Connection

### Before Running HyperStudy

1. **Find your Kernel device IP address**
   - This is typically shown on the Kernel acquisition computer
   - Common format: `192.168.x.x` (e.g., `192.168.50.14`)

2. **Test the connection** using the bridge dashboard:
   - Go to http://localhost:8766
   - Scroll to "Test Kernel Connection" section
   - Enter your Kernel device IP address
   - Click "Test Connection"
   - You should see: ✅ Successfully connected to Kernel device

### Troubleshooting Connection Issues

If the test fails, check:

1. **Network connectivity**
   - Ensure your computer and Kernel device are on the same network
   - Can you ping the Kernel device? `ping 192.168.50.14`

2. **Firewall settings**
   - Port 6767 must be open for TCP connections
   - The bridge needs to communicate on ports 8766 and 8767

3. **Kernel device status**
   - Verify the Kernel acquisition software is running
   - Check that the Tasks SDK server is enabled on port 6767

## Using with HyperStudy

### During Experiment Setup

1. **Keep the bridge running** - Do not close the terminal window

2. **In HyperStudy**, when you see the Kernel Flow2 setup dialog:
   - Enter the IP address of your Kernel device (e.g., `192.168.50.14`)
   - Click "Test Connection"
   - If successful, click "Connect"

3. **Verify connection** in the bridge dashboard:
   - You'll see an active connection listed
   - Message count will increase as events are sent

### During the Experiment

- The bridge will automatically forward all events from HyperStudy to your Kernel device
- Keep the bridge terminal window open throughout the experiment
- Monitor the dashboard for connection status and statistics

## Auto-Start Configuration (macOS)

To have the bridge start automatically when you log in:

### Install Auto-Start

```bash
npm run install-service-macos
```

This will:
- Create a LaunchAgent that starts the bridge on login
- The bridge will run in the background
- Access the dashboard at http://localhost:8766 anytime

### Managing Auto-Start

**Check if service is running:**
```bash
launchctl list | grep com.hyperstudy.kernel-bridge
```

**Stop the service:**
```bash
launchctl unload ~/Library/LaunchAgents/com.hyperstudy.kernel-bridge.plist
```

**Start the service:**
```bash
launchctl load ~/Library/LaunchAgents/com.hyperstudy.kernel-bridge.plist
```

**Uninstall auto-start:**
```bash
launchctl unload ~/Library/LaunchAgents/com.hyperstudy.kernel-bridge.plist
rm ~/Library/LaunchAgents/com.hyperstudy.kernel-bridge.plist
```

## Manual Start Options

### Basic Start
```bash
npm start
```

### Run in Background (using screen)
```bash
# Start in background
screen -dmS kernel-bridge npm start

# Reattach to view logs
screen -r kernel-bridge

# Detach again: Press Ctrl+A, then D
```

### Run in Background (using nohup)
```bash
# Start in background
nohup npm start > bridge.log 2>&1 &

# View logs
tail -f bridge.log

# Stop the process
# First find the process ID
ps aux | grep "node server.js"
# Then kill it
kill [PID]
```

## Common Issues & Solutions

### Issue: "EADDRINUSE: address already in use"

The ports are already in use. Either:
- Another instance of the bridge is running
- Another application is using ports 8766 or 8767

**Solution:**
```bash
# Find and kill existing processes
lsof -i :8766
lsof -i :8767
kill -9 [PID]
```

### Issue: "Cannot connect to Kernel device"

1. **Verify network setup:**
   ```bash
   # Check your IP
   ifconfig | grep inet
   
   # Ping the Kernel device
   ping 192.168.50.14
   ```

2. **Check if you're on the same subnet:**
   - Your IP should be similar (e.g., 192.168.50.x)
   - If not, you may need to adjust network settings

### Issue: "Bridge not detected by HyperStudy"

1. Ensure the bridge is running:
   - Check http://localhost:8766
   - Verify the terminal shows no errors

2. Try restarting both:
   - Stop the bridge (Ctrl+C)
   - Refresh HyperStudy
   - Start the bridge again
   - Retry connection in HyperStudy

### Issue: "Connection drops during experiment"

1. **Disable sleep/power saving:**
   - System Preferences → Energy Saver
   - Prevent computer from sleeping
   - Keep display awake during experiments

2. **Check network stability:**
   - Use ethernet instead of WiFi if possible
   - Ensure stable power to all devices

## Monitoring During Experiments

### Bridge Dashboard

Keep http://localhost:8766 open to monitor:
- Active connections
- Messages relayed (should increase during experiment)
- Bytes transferred
- Connection uptime

### Terminal Logs

The terminal running the bridge shows:
- Connection events
- Error messages
- Data transfer confirmations

### Checking Event Flow

In the browser console (F12) while running HyperStudy:
```javascript
// Check if events are being sent
localStorage.setItem('debug', 'hyperstudy:*');
// Reload the page to see detailed logs
```

## Best Practices

1. **Start the bridge before experiments**
   - Allow a few seconds for it to fully initialize
   - Test connection before participants arrive

2. **Keep the bridge running**
   - Don't close the terminal/command window
   - Consider using auto-start for reliability

3. **Monitor the dashboard**
   - Check periodically during long experiments
   - Note any connection drops or errors

4. **Network setup**
   - Use wired connections when possible
   - Ensure all devices are on the same subnet
   - Document IP addresses for your setup

5. **Backup plan**
   - Know how to restart the bridge quickly
   - Keep this guide accessible during experiments
   - Have network admin contact if needed

## Support

If you encounter issues not covered here:

1. Check the bridge logs in the terminal
2. Review the main README.md for technical details
3. Open an issue on the GitHub repository
4. Contact your system administrator for network-related issues

## Quick Reference Card

```
Start Bridge:           npm start
Dashboard:             http://localhost:8766
Bridge Port:           ws://localhost:8767
Kernel Port:           TCP 6767
Test Connection:       Use dashboard test feature
Auto-start (macOS):    npm run install-service-macos
Stop Service:          Ctrl+C (or launchctl unload)
```

Remember: The bridge must be running whenever you use HyperStudy with Kernel Flow2!
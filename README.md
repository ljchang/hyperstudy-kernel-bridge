# HyperStudy Kernel Bridge

A local bridge service that enables HyperStudy to communicate with Kernel Flow2 devices on your local network.

## Why is this needed?

Web browsers cannot make direct TCP connections for security reasons. The Kernel Flow2 Tasks SDK uses raw TCP connections on port 6767. This bridge service runs locally on your computer and:

1. Accepts WebSocket connections from the HyperStudy web application
2. Forwards commands to your Kernel Flow2 device via TCP
3. Relays responses back to HyperStudy

## Quick Start

### Installation

1. Clone or download this repository
2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the bridge:
   ```bash
   npm start
   ```

4. Open the web interface at http://localhost:8766 to verify the bridge is running

### Auto-start on macOS

To have the bridge start automatically when you log in:

```bash
npm run install-service-macos
```

To uninstall the auto-start service:
```bash
launchctl unload ~/Library/LaunchAgents/com.hyperstudy.kernel-bridge.plist
rm ~/Library/LaunchAgents/com.hyperstudy.kernel-bridge.plist
```

## Using with HyperStudy

1. Ensure the bridge is running (check http://localhost:8766)
2. Make sure your Kernel Flow2 device is on the same network as your computer
3. In HyperStudy, when prompted for Kernel setup:
   - Enter the IP address of your Kernel device (e.g., 192.168.50.14)
   - The connection will automatically route through the bridge

## Architecture

```
HyperStudy Web App (Browser)
        ↓
    WebSocket
        ↓
Kernel Bridge (localhost:8767)
        ↓
      TCP
        ↓
Kernel Flow2 Device (192.168.x.x:6767)
```

## Ports

- **8766**: Web interface (status dashboard)
- **8767**: WebSocket bridge port (HyperStudy connects here)
- **6767**: Kernel Flow2 TCP port (standard Tasks SDK port)

## Troubleshooting

### Bridge won't start
- Check if ports 8766 and 8767 are available
- Ensure Node.js is installed (version 14 or higher)

### Cannot connect to Kernel device
- Verify the Kernel device IP address is correct
- Ensure both your computer and Kernel device are on the same network
- Check that port 6767 is not blocked by a firewall
- Use the test feature at http://localhost:8766 to verify connectivity

### HyperStudy shows "Bridge not running" error
- Ensure the bridge service is running
- Check http://localhost:8766 to verify status
- Restart the bridge if necessary

## Development

The bridge consists of:
- `server.js`: Main bridge service
- `public/index.html`: Web interface for status and testing
- `scripts/install-macos.js`: macOS auto-start installer

## License

MIT License - see [LICENSE](LICENSE) file for details.
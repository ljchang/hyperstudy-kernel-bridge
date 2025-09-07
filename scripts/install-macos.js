#!/usr/bin/env node

/**
 * macOS auto-start installer
 * Creates a LaunchAgent to start the bridge service on login
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');

const serviceName = 'com.hyperstudy.kernel-bridge';
const plistPath = path.join(os.homedir(), 'Library', 'LaunchAgents', `${serviceName}.plist`);

const plistContent = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key>
    <string>${serviceName}</string>
    
    <key>ProgramArguments</key>
    <array>
        <string>${process.execPath}</string>
        <string>${path.join(__dirname, '..', 'server.js')}</string>
    </array>
    
    <key>RunAtLoad</key>
    <true/>
    
    <key>KeepAlive</key>
    <true/>
    
    <key>StandardOutPath</key>
    <string>${path.join(os.tmpdir(), 'hyperstudy-kernel-bridge.log')}</string>
    
    <key>StandardErrorPath</key>
    <string>${path.join(os.tmpdir(), 'hyperstudy-kernel-bridge.error.log')}</string>
    
    <key>WorkingDirectory</key>
    <string>${path.join(__dirname, '..')}</string>
</dict>
</plist>`;

console.log('Installing HyperStudy Kernel Bridge as macOS LaunchAgent...');

try {
    // Create LaunchAgents directory if it doesn't exist
    const launchAgentsDir = path.dirname(plistPath);
    if (!fs.existsSync(launchAgentsDir)) {
        fs.mkdirSync(launchAgentsDir, { recursive: true });
    }

    // Write plist file
    fs.writeFileSync(plistPath, plistContent);
    console.log(`Created LaunchAgent at: ${plistPath}`);

    // Load the service
    try {
        execSync(`launchctl unload ${plistPath} 2>/dev/null`, { stdio: 'ignore' });
    } catch (e) {
        // Ignore error if service wasn't loaded
    }
    
    execSync(`launchctl load ${plistPath}`);
    console.log('Service loaded successfully');

    console.log('\n✅ Installation complete!');
    console.log('\nThe HyperStudy Kernel Bridge will now start automatically when you log in.');
    console.log(`\nTo check service status: launchctl list | grep ${serviceName}`);
    console.log(`To stop service: launchctl unload ${plistPath}`);
    console.log(`To start service: launchctl load ${plistPath}`);
    console.log(`To uninstall: launchctl unload ${plistPath} && rm ${plistPath}`);
    console.log(`\nWeb interface: http://localhost:8766`);

} catch (error) {
    console.error('Installation failed:', error.message);
    process.exit(1);
}
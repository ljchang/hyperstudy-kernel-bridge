#!/usr/bin/env node

/**
 * Windows auto-start installer
 * Creates a Windows service or startup shortcut
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');

console.log('Installing HyperStudy Kernel Bridge for Windows...');

// Method 1: Create startup shortcut (simpler, no admin required)
function installStartupShortcut() {
    const startupFolder = path.join(os.homedir(), 'AppData', 'Roaming', 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup');
    const scriptPath = path.join(__dirname, '..', 'start-bridge.bat');
    const shortcutPath = path.join(startupFolder, 'HyperStudy-Kernel-Bridge.bat');

    // Create batch file to start the service
    const batchContent = `@echo off
cd /d "${path.join(__dirname, '..')}"
start "HyperStudy Kernel Bridge" /min cmd /c "node server.js"
exit`;

    try {
        // Write batch file
        fs.writeFileSync(scriptPath, batchContent);
        console.log(`Created start script at: ${scriptPath}`);

        // Create shortcut in startup folder
        fs.copyFileSync(scriptPath, shortcutPath);
        console.log(`Created startup shortcut at: ${shortcutPath}`);

        console.log('\n✅ Installation complete!');
        console.log('\nThe HyperStudy Kernel Bridge will start automatically when Windows starts.');
        console.log('\nTo start now, run: node server.js');
        console.log(`To uninstall, delete: ${shortcutPath}`);
        console.log(`\nWeb interface: http://localhost:8766`);
        
        return true;
    } catch (error) {
        console.error('Failed to create startup shortcut:', error.message);
        return false;
    }
}

// Method 2: Create Windows service (requires admin and node-windows)
function installWindowsService() {
    try {
        const Service = require('node-windows').Service;

        // Create a new service object
        const svc = new Service({
            name: 'HyperStudy Kernel Bridge',
            description: 'Local bridge service for HyperStudy to Kernel Flow2 communication',
            script: path.join(__dirname, '..', 'server.js'),
            nodeOptions: [],
            workingDirectory: path.join(__dirname, '..')
        });

        // Listen for the "install" event
        svc.on('install', () => {
            console.log('\n✅ Service installed successfully!');
            console.log('Starting service...');
            svc.start();
        });

        svc.on('start', () => {
            console.log('✅ Service started!');
            console.log('\nThe HyperStudy Kernel Bridge is now running as a Windows service.');
            console.log('\nService management:');
            console.log('- Check status: Open Services (services.msc) and look for "HyperStudy Kernel Bridge"');
            console.log('- Stop service: net stop "HyperStudy Kernel Bridge"');
            console.log('- Start service: net start "HyperStudy Kernel Bridge"');
            console.log(`\nWeb interface: http://localhost:8766`);
        });

        svc.on('error', (error) => {
            console.error('Service error:', error);
        });

        // Install the service
        console.log('Installing as Windows service (requires administrator privileges)...');
        svc.install();
        
    } catch (error) {
        console.log('node-windows not available, falling back to startup shortcut method...');
        installStartupShortcut();
    }
}

// Check if running as administrator
try {
    execSync('net session', { stdio: 'ignore' });
    console.log('Running with administrator privileges, installing as Windows service...');
    installWindowsService();
} catch (error) {
    console.log('Not running as administrator, installing as startup shortcut...');
    installStartupShortcut();
}
/**
 * HyperStudy Kernel Bridge Service with SSL Support
 * Provides WSS (secure WebSocket) for HTTPS sites
 */

const express = require('express');
const WebSocket = require('ws');
const net = require('net');
const path = require('path');
const cors = require('cors');
const ip = require('ip');
const fs = require('fs');
const https = require('https');
const http = require('http');

// Configuration
const WEB_PORT = 8766;          // Web interface port
const WS_PORT = 8767;           // WebSocket bridge port (non-SSL)
const WSS_PORT = 8768;          // Secure WebSocket port (SSL)
const KERNEL_PORT = 6767;       // Kernel Flow2 TCP port

// State tracking
const state = {
  connections: new Map(),
  kernelDevices: new Map(),
  stats: {
    totalConnections: 0,
    activeConnections: 0,
    messagesRelayed: 0,
    bytesRelayed: 0,
    startTime: Date.now()
  }
};

// Create Express app
const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// API endpoints
app.get('/api/status', (req, res) => {
  const uptime = Math.floor((Date.now() - state.stats.startTime) / 1000);
  res.json({
    bridge: {
      webPort: WEB_PORT,
      wsPort: WS_PORT,
      wssPort: WSS_PORT,
      localIP: ip.address(),
      uptime,
      version: '1.1.0',
      sslEnabled: true
    },
    stats: state.stats,
    connections: Array.from(state.connections.values()).map(conn => ({
      id: conn.id,
      kernelIP: conn.kernelIP,
      connected: conn.connected,
      connectedAt: conn.connectedAt
    })),
    kernelDevices: Array.from(state.kernelDevices.values())
  });
});

app.get('/api/test/:ip', async (req, res) => {
  const kernelIP = req.params.ip;
  const result = await testKernelConnection(kernelIP);
  res.json(result);
});

// Start web server
app.listen(WEB_PORT, () => {
  console.log(`Web interface running at http://localhost:${WEB_PORT}`);
  console.log(`Local network URL: http://${ip.address()}:${WEB_PORT}`);
});

// Helper function to handle WebSocket connections
function handleWebSocketServer(wss, isSecure = false) {
  wss.on('connection', (ws, req) => {
    const connectionId = generateId();
    const protocol = isSecure ? 'WSS' : 'WS';
    console.log(`[${connectionId}] ${protocol} client connected from ${req.socket.remoteAddress}`);
    
    const connection = {
      id: connectionId,
      ws,
      tcpClient: null,
      kernelIP: null,
      connected: false,
      connectedAt: Date.now(),
      protocol
    };
    
    state.connections.set(connectionId, connection);
    state.stats.totalConnections++;
    state.stats.activeConnections++;

    ws.on('message', (message) => {
      try {
        handleWebSocketMessage(connection, message);
      } catch (error) {
        console.error(`[${connectionId}] Error handling message:`, error);
        ws.send(JSON.stringify({ 
          type: 'error', 
          message: error.message 
        }));
      }
    });

    ws.on('close', () => {
      console.log(`[${connectionId}] ${protocol} disconnected`);
      cleanupConnection(connectionId);
    });

    ws.on('error', (error) => {
      console.error(`[${connectionId}] ${protocol} error:`, error);
      cleanupConnection(connectionId);
    });
  });
}

// Create standard WebSocket server
const wsServer = new WebSocket.Server({ port: WS_PORT });
handleWebSocketServer(wsServer, false);
console.log(`WebSocket bridge running on port ${WS_PORT}`);

// Create secure WebSocket server with self-signed certificates
try {
  // Generate self-signed certificate if it doesn't exist
  const certDir = path.join(__dirname, 'certs');
  const keyPath = path.join(certDir, 'key.pem');
  const certPath = path.join(certDir, 'cert.pem');
  
  if (!fs.existsSync(certDir)) {
    fs.mkdirSync(certDir);
  }
  
  // Check if certificates exist
  if (!fs.existsSync(keyPath) || !fs.existsSync(certPath)) {
    console.log('Generating self-signed certificates for WSS...');
    const { execSync } = require('child_process');
    
    // Generate self-signed certificate
    execSync(`openssl req -x509 -newkey rsa:4096 -keyout ${keyPath} -out ${certPath} -days 365 -nodes -subj "/CN=localhost"`, {
      stdio: 'ignore'
    });
    
    console.log('Self-signed certificates generated');
  }
  
  // Create HTTPS server for WSS
  const httpsServer = https.createServer({
    key: fs.readFileSync(keyPath),
    cert: fs.readFileSync(certPath)
  });
  
  // Create secure WebSocket server
  const wssServer = new WebSocket.Server({ server: httpsServer });
  handleWebSocketServer(wssServer, true);
  
  httpsServer.listen(WSS_PORT, () => {
    console.log(`Secure WebSocket (WSS) bridge running on port ${WSS_PORT}`);
    console.log('Note: You may need to accept the self-signed certificate by visiting:');
    console.log(`https://localhost:${WSS_PORT} in your browser first`);
  });
  
} catch (error) {
  console.error('Failed to create secure WebSocket server:', error);
  console.log('Continuing with non-secure WebSocket only...');
}

function handleWebSocketMessage(connection, message) {
  const data = JSON.parse(message);
  
  switch (data.type) {
    case 'connect':
      if (data.ip) {
        connectToKernel(connection, data.ip);
      }
      break;
      
    case 'event':
      if (connection.tcpClient && connection.connected && data.payload) {
        const buffer = Buffer.from(data.payload, 'base64');
        connection.tcpClient.write(buffer);
        
        state.stats.messagesRelayed++;
        state.stats.bytesRelayed += buffer.length;
      }
      break;
      
    case 'disconnect':
      cleanupConnection(connection.id);
      break;
      
    case 'ping':
      connection.ws.send(JSON.stringify({ type: 'pong' }));
      break;
  }
}

function connectToKernel(connection, kernelIP) {
  if (connection.tcpClient) {
    console.log(`[${connection.id}] Already connected`);
    return;
  }
  
  console.log(`[${connection.id}] Connecting to Kernel at ${kernelIP}:${KERNEL_PORT}`);
  connection.kernelIP = kernelIP;
  
  const tcpClient = new net.Socket();
  connection.tcpClient = tcpClient;
  
  tcpClient.on('connect', () => {
    console.log(`[${connection.id}] Connected to Kernel at ${kernelIP}`);
    connection.connected = true;
    
    state.kernelDevices.set(kernelIP, {
      ip: kernelIP,
      lastSeen: Date.now(),
      active: true
    });
    
    connection.ws.send(JSON.stringify({ 
      type: 'connected', 
      ip: kernelIP 
    }));
  });

  tcpClient.on('data', (data) => {
    connection.ws.send(JSON.stringify({
      type: 'data',
      data: data.toString('base64')
    }));
    
    state.stats.messagesRelayed++;
    state.stats.bytesRelayed += data.length;
  });

  tcpClient.on('error', (error) => {
    console.error(`[${connection.id}] TCP Error:`, error.message);
    connection.ws.send(JSON.stringify({ 
      type: 'error', 
      message: error.message 
    }));
    cleanupConnection(connection.id);
  });

  tcpClient.on('close', () => {
    console.log(`[${connection.id}] TCP connection closed`);
    connection.ws.send(JSON.stringify({ type: 'disconnected' }));
    cleanupConnection(connection.id);
  });

  const timeout = setTimeout(() => {
    if (!connection.connected) {
      console.log(`[${connection.id}] Connection timeout`);
      connection.ws.send(JSON.stringify({ 
        type: 'error', 
        message: 'Connection timeout' 
      }));
      cleanupConnection(connection.id);
    }
  }, 5000);

  tcpClient.connect(KERNEL_PORT, kernelIP, () => {
    clearTimeout(timeout);
  });
}

function cleanupConnection(connectionId) {
  const connection = state.connections.get(connectionId);
  if (connection) {
    if (connection.tcpClient) {
      connection.tcpClient.destroy();
    }
    if (connection.kernelIP) {
      const device = state.kernelDevices.get(connection.kernelIP);
      if (device) {
        device.active = false;
      }
    }
    state.connections.delete(connectionId);
    state.stats.activeConnections--;
  }
}

async function testKernelConnection(kernelIP) {
  return new Promise((resolve) => {
    const tcpClient = new net.Socket();
    let connected = false;
    
    const timeout = setTimeout(() => {
      if (!connected) {
        tcpClient.destroy();
        resolve({ 
          success: false, 
          message: 'Connection timeout',
          ip: kernelIP 
        });
      }
    }, 2000);

    tcpClient.on('connect', () => {
      connected = true;
      clearTimeout(timeout);
      tcpClient.end();
      resolve({ 
        success: true, 
        message: 'Connection successful',
        ip: kernelIP 
      });
    });

    tcpClient.on('error', (error) => {
      clearTimeout(timeout);
      resolve({ 
        success: false, 
        message: error.message,
        ip: kernelIP 
      });
    });

    tcpClient.connect(KERNEL_PORT, kernelIP);
  });
}

function generateId() {
  return Math.random().toString(36).substring(2, 15);
}

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\nShutting down bridge service...');
  
  for (const [id, connection] of state.connections) {
    cleanupConnection(id);
  }
  
  wsServer.close(() => {
    console.log('WebSocket servers closed');
    process.exit(0);
  });
});

console.log('\n========================================');
console.log('HyperStudy Kernel Bridge Service Started');
console.log('========================================');
console.log(`Web Interface: http://localhost:${WEB_PORT}`);
console.log(`WebSocket: ws://localhost:${WS_PORT}`);
console.log(`Secure WebSocket: wss://localhost:${WSS_PORT}`);
console.log(`Local IP: ${ip.address()}`);
console.log('========================================');
console.log('\nFor HTTPS sites, use wss://localhost:8768');
console.log('You may need to accept the certificate at:');
console.log(`https://localhost:${WSS_PORT}`);
console.log('========================================\n');
const express = require('express');
const cors = require('cors');
require('dotenv').config();

const incidentRoutes = require('./routes/incidentRoutes');
const connectDB = require('./config/db');

const authRoutes = require('./routes/authRoutes');
const projectRoutes = require('./routes/projectRoutes');
const deploymentRoutes = require('./routes/deploymentRoutes');

const app = express();

const clientOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
const configuredProxyHops = process.env.TRUST_PROXY_HOPS || '0';
const trustProxyHops = Number(configuredProxyHops);

if (!Number.isSafeInteger(trustProxyHops) || trustProxyHops < 0) {
    throw new Error('TRUST_PROXY_HOPS must be a non-negative integer');
}

app.set('trust proxy', trustProxyHops);

// Middleware
app.use(cors({
    origin: clientOrigin,
    credentials: true
}));

// Origin protection
app.use((req, res, next) => {
    const stateChangingMethods = ['POST', 'PUT', 'PATCH', 'DELETE'];
    const requestOrigin = req.get('Origin');

    if (
        stateChangingMethods.includes(req.method) &&
        requestOrigin &&
        requestOrigin !== clientOrigin
    ) {
        return res.status(403).json({
            message: 'Request origin is not allowed'
        });
    }

    next();
});

app.use(express.json());

// API Routes
app.use('/api/incidents', incidentRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/deployments', deploymentRoutes);

// Home Route
app.get('/', (req, res) => {
    res.json({
        message: 'Welcome to DeployTrack Backend!',
        status: 'Server is running successfully'
    });
});

// Server Port
const PORT = process.env.PORT || 5000;

// Start Server
const startServer = async () => {
    try {
        await connectDB();

        app.listen(PORT, () => {
            console.log(`DeployTrack server running on port ${PORT}`);
        });
    } catch (error) {
        console.error('Server startup failed:', error.message);
        process.exit(1);
    }
};

startServer();

const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const User = require('../models/User');
const LoginAttempt = require('../models/LoginAttempt');
const protect = require('../middleware/authMiddleware');

const router = express.Router();

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_ATTEMPT_LIMIT = 10;

const AUTH_COOKIE_NAME = 'deploytrackToken';
const AUTH_COOKIE_MAX_AGE_SECONDS = 24 * 60 * 60;

const cookieSameSite = ['strict', 'lax', 'none'].includes(
    (process.env.COOKIE_SAME_SITE || 'lax').toLowerCase()
)
    ? (process.env.COOKIE_SAME_SITE || 'lax').toLowerCase()
    : 'lax';

const cookieSecure =
    process.env.NODE_ENV === 'production' ||
    process.env.COOKIE_SECURE === 'true' ||
    cookieSameSite === 'none';

// Set authentication cookie
const setAuthCookie = (res, token) => {
    const attributes = [
        `${AUTH_COOKIE_NAME}=${token}`,
        'HttpOnly',
        'Path=/',
        `Max-Age=${AUTH_COOKIE_MAX_AGE_SECONDS}`,
        `SameSite=${cookieSameSite}`
    ];

    if (cookieSecure) {
        attributes.push('Secure');
    }

    res.setHeader('Set-Cookie', attributes.join('; '));
};

// Clear authentication cookie
const clearAuthCookie = res => {
    const attributes = [
        `${AUTH_COOKIE_NAME}=`,
        'HttpOnly',
        'Path=/',
        'Max-Age=0',
        'Expires=Thu, 01 Jan 1970 00:00:00 GMT',
        `SameSite=${cookieSameSite}`
    ];

    if (cookieSecure) {
        attributes.push('Secure');
    }

    res.setHeader('Set-Cookie', attributes.join('; '));
};

// MongoDB login counter
const incrementLoginCounter = async (
    dimension,
    value,
    bucket,
    expiresAt
) => {
    const id = crypto
        .createHash('sha256')
        .update(`${dimension}:${value}:${bucket}`)
        .digest('hex');

    try {
        return await LoginAttempt.findByIdAndUpdate(
            id,
            {
                $inc: { count: 1 },
                $setOnInsert: { expiresAt }
            },
            {
                new: true,
                upsert: true
            }
        );
    } catch (error) {
        if (error.code !== 11000) {
            throw error;
        }

        return LoginAttempt.findByIdAndUpdate(
            id,
            { $inc: { count: 1 } },
            { new: true }
        );
    }
};

// Login rate limiter
const limitLoginAttempts = async (req, res, next) => {
    const bucket = Math.floor(Date.now() / LOGIN_WINDOW_MS);
    const expiresAt = new Date((bucket + 1) * LOGIN_WINDOW_MS);

    const counters = [
        ['ip', req.ip || req.socket.remoteAddress || 'unknown']
    ];

    const email = req.body && typeof req.body.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : '';

    if (email && email.length <= 254) {
        counters.push(['email', email]);
    }

    try {
        const results = await Promise.all(
            counters.map(([dimension, value]) =>
                incrementLoginCounter(
                    dimension,
                    value,
                    bucket,
                    expiresAt
                )
            )
        );

        if (results.some(result => result.count > LOGIN_ATTEMPT_LIMIT)) {
            return res.status(429).json({
                message: 'Too many login attempts. Please try again later.'
            });
        }

        next();
    } catch (error) {
        console.error('Login rate limit error:', error);

        return res.status(503).json({
            message: 'Login is temporarily unavailable. Please try again later.'
        });
    }
};

// Request validation
const isRequestBody = body =>
    body !== null &&
    typeof body === 'object' &&
    !Array.isArray(body);

const isValidEmail = email =>
    typeof email === 'string' &&
    email.trim().length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

const isValidPassword = password =>
    typeof password === 'string' &&
    password.length >= 8 &&
    Buffer.byteLength(password, 'utf8') <= 72;


// ===============================
// USER REGISTRATION
// ===============================
router.post('/register', async (req, res) => {
    try {
        if (!isRequestBody(req.body)) {
            return res.status(400).json({
                message: 'Invalid request body'
            });
        }

        const { name, email, password } = req.body;

        if (
            typeof name !== 'string' ||
            typeof email !== 'string' ||
            typeof password !== 'string'
        ) {
            return res.status(400).json({
                message: 'All fields are required'
            });
        }

        const normalizedEmail = email.trim().toLowerCase();
        const normalizedName = name.trim();

        if (!isValidEmail(email)) {
            return res.status(400).json({
                message: 'Please enter a valid email'
            });
        }

        if (!normalizedName || normalizedName.length > 80) {
            return res.status(400).json({
                message: 'Name must be between 1 and 80 characters'
            });
        }

        if (!isValidPassword(password)) {
            return res.status(400).json({
                message: 'Password must be at least 8 characters and no more than 72 bytes'
            });
        }

        const existingUser = await User.findOne({
            email: normalizedEmail
        });

        if (existingUser) {
            return res.status(409).json({
                message: 'Email already registered'
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const newUser = await User.create({
            name: normalizedName,
            email: normalizedEmail,
            password: hashedPassword
        });

        return res.status(201).json({
            message: 'Account created successfully!',
            user: {
                id: newUser._id,
                name: newUser.name,
                email: newUser.email
            }
        });

    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                message: 'Email already registered'
            });
        }

        console.error('Registration Error:', error);

        return res.status(500).json({
            message: 'Server error during registration'
        });
    }
});


// ===============================
// USER LOGIN
// ===============================
router.post('/login', limitLoginAttempts, async (req, res) => {
    try {
        if (!isRequestBody(req.body)) {
            return res.status(400).json({
                message: 'Invalid request body'
            });
        }

        const { email, password } = req.body;

        if (
            typeof email !== 'string' ||
            typeof password !== 'string' ||
            !password
        ) {
            return res.status(400).json({
                message: 'Email and password are required'
            });
        }

        if (
            !isValidEmail(email) ||
            Buffer.byteLength(password, 'utf8') > 72
        ) {
            return res.status(401).json({
                message: 'Invalid email or password'
            });
        }

        const user = await User.findOne({
            email: email.trim().toLowerCase()
        });

        if (!user) {
            return res.status(401).json({
                message: 'Invalid email or password'
            });
        }

        const isMatch = await bcrypt.compare(
            password,
            user.password
        );

        if (!isMatch) {
            return res.status(401).json({
                message: 'Invalid email or password'
            });
        }

        if (!process.env.JWT_SECRET) {
            throw new Error('JWT_SECRET is missing');
        }

        const token = jwt.sign(
            {
                id: user._id,
                version: user.tokenVersion
            },
            process.env.JWT_SECRET,
            {
                expiresIn: AUTH_COOKIE_MAX_AGE_SECONDS
            }
        );

        setAuthCookie(res, token);

        return res.status(200).json({
            message: 'Login successful!',
            user: {
                id: user._id,
                name: user.name,
                email: user.email
            }
        });

    } catch (error) {
        console.error('Login Error:', error);

        return res.status(500).json({
            message: 'Server error during login'
        });
    }
});


// ===============================
// GET LOGGED-IN USER PROFILE
// ===============================
router.get('/me', protect, async (req, res) => {
    return res.status(200).json({
        message: 'User authenticated successfully!',
        user: req.user
    });
});


// ===============================
// USER LOGOUT
// ===============================
router.post('/logout', protect, async (req, res) => {
    try {
        await User.updateOne(
            { _id: req.user._id },
            { $inc: { tokenVersion: 1 } }
        );

        clearAuthCookie(res);

        return res.status(200).json({
            message: 'Logout successful'
        });

    } catch (error) {
        console.error('Logout Error:', error);

        return res.status(500).json({
            message: 'Server error during logout'
        });
    }
});

module.exports = router;


const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const protect = require('../middleware/authMiddleware');
const router = express.Router();

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_ATTEMPT_LIMIT = 10;
const loginAttempts = new Map();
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

const cleanupLoginAttempts = setInterval(() => {
    const now = Date.now();
    for (const [ip, attempt] of loginAttempts) {
        if (attempt.resetAt <= now) {
            loginAttempts.delete(ip);
        }
    }
}, LOGIN_WINDOW_MS);
cleanupLoginAttempts.unref();

const limitLoginAttempts = (req, res, next) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    let attempt = loginAttempts.get(ip);

    if (!attempt || attempt.resetAt <= now) {
        attempt = { count: 0, resetAt: now + LOGIN_WINDOW_MS };
        loginAttempts.set(ip, attempt);
    }

    if (attempt.count >= LOGIN_ATTEMPT_LIMIT) {
        return res.status(429).json({
            message: 'Too many login attempts. Please try again later.'
        });
    }

    attempt.count += 1;
    next();
};

const isRequestBody = body =>
    body !== null && typeof body === 'object' && !Array.isArray(body);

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
            return res.status(400).json({ message: 'Invalid request body' });
        }

        const { name, email, password } = req.body;

        if (typeof name !== 'string' || typeof email !== 'string' || typeof password !== 'string') {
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

        // Check existing user
        const existingUser = await User.findOne({
            email: normalizedEmail
        });

        if (existingUser) {
            return res.status(409).json({
                message: 'Email already registered'
            });
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 10);

        // Create user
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
            return res.status(400).json({ message: 'Invalid request body' });
        }

        const { email, password } = req.body;

        if (typeof email !== 'string' || typeof password !== 'string' || !password) {
            return res.status(400).json({
                message: 'Email and password are required'
            });
        }

        if (!isValidEmail(email) || Buffer.byteLength(password, 'utf8') > 72) {
            return res.status(401).json({
                message: 'Invalid email or password'
            });
        }

        // Find user
        const user = await User.findOne({
            email: email.trim().toLowerCase()
        });

        if (!user) {
            return res.status(401).json({
                message: 'Invalid email or password'
            });
        }

        // Compare password
        const isMatch = await bcrypt.compare(
            password,
            user.password
        );

        if (!isMatch) {
            return res.status(401).json({
                message: 'Invalid email or password'
            });
        }

        loginAttempts.delete(req.ip || req.socket.remoteAddress || 'unknown');

        // Check JWT secret
        if (!process.env.JWT_SECRET) {
            throw new Error('JWT_SECRET is missing');
        }

        // Generate JWT token
        const token = jwt.sign(
            { id: user._id, version: user.tokenVersion },
            process.env.JWT_SECRET,
            { expiresIn: AUTH_COOKIE_MAX_AGE_SECONDS }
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
    res.status(200).json({
        message: 'User authenticated successfully!',
        user: req.user
    });
});

router.post('/logout', protect, async (req, res) => {
    try {
        await User.updateOne(
            { _id: req.user._id },
            { $inc: { tokenVersion: 1 } }
        );
        clearAuthCookie(res);
        return res.status(200).json({ message: 'Logout successful' });
    } catch (error) {
        console.error('Logout Error:', error);
        return res.status(500).json({
            message: 'Server error during logout'
        });
    }
});

module.exports = router;

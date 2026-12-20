
const jwt = require('jsonwebtoken');
const User = require('../models/User');

const protect = async (req, res, next) => {
    try {
        // Prefer the HttpOnly cookie; keep Bearer support for existing API clients.
        const authHeader = req.headers.authorization;
        const cookieHeader = req.headers.cookie || '';
        const tokenCookie = cookieHeader
            .split(';')
            .map(cookie => cookie.trim())
            .find(cookie => cookie.startsWith('deploytrackToken='));
        const cookieToken = tokenCookie ? tokenCookie.slice('deploytrackToken='.length) : '';

        const bearerToken =
            authHeader && authHeader.startsWith('Bearer ')
                ? authHeader.slice('Bearer '.length)
                : '';
        const token = cookieToken || bearerToken;

        if (!token) {
            return res.status(401).json({
                message: 'Access denied. Please login first.'
            });
        }

        // Verify token
        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        // Find logged-in user
        const user = await User.findById(decoded.id).select('-password');

        if (!user) {
            return res.status(401).json({
                message: 'User not found. Please login again.'
            });
        }

        if (decoded.version !== user.tokenVersion) {
            return res.status(401).json({
                message: 'Invalid or expired token.'
            });
        }

        // Attach user to request
        req.user = user;

        next();

    } catch (error) {
        return res.status(401).json({
            message: 'Invalid or expired token.'
        });
    }
};

module.exports = protect;

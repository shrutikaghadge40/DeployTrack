const mongoose = require('mongoose');

const loginAttemptSchema = new mongoose.Schema({
    _id: {
        type: String,
        required: true
    },
    count: {
        type: Number,
        required: true,
        min: 1
    },
    expiresAt: {
        type: Date,
        required: true
    }
}, {
    versionKey: false
});

loginAttemptSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('LoginAttempt', loginAttemptSchema);

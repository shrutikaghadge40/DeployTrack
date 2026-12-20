
const mongoose = require('mongoose');

const deploymentSchema = new mongoose.Schema({
    project: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Project',
        required: true
    },

    owner: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },

    version: {
        type: String,
        required: true,
        trim: true
    },

    environment: {
        type: String,
        enum: ['Development', 'Staging', 'Production'],
        required: true
    },

    status: {
        type: String,
        enum: ['Pending', 'Running', 'Successful', 'Failed'],
        default: 'Pending'
    },

    notes: {
        type: String,
        default: ''
    }

}, {
    timestamps: true
});

module.exports = mongoose.model('Deployment', deploymentSchema);

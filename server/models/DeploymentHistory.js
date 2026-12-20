
const mongoose = require('mongoose');

const deploymentHistorySchema = new mongoose.Schema({
    deployment: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Deployment',
        default: null
    },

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
        required: true
    },

    environment: {
        type: String,
        required: true
    },

    status: {
        type: String,
        required: true
    },

    notes: {
        type: String,
        default: ''
    },

    action: {
        type: String,
        enum: ['Created', 'Updated', 'Deleted'],
        required: true
    }

}, {
    timestamps: true
});

module.exports = mongoose.model(
    'DeploymentHistory',
    deploymentHistorySchema
);

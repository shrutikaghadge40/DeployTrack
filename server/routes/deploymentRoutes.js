
const express = require('express');
const mongoose = require('mongoose');
const Deployment = require('../models/Deployment');
const DeploymentHistory = require('../models/DeploymentHistory');
const Project = require('../models/Project');
const protect = require('../middleware/authMiddleware');

const router = express.Router();


// SAVE DEPLOYMENT HISTORY
const saveHistory = async (deployment, action) => {
    await DeploymentHistory.create({
        deployment: deployment._id,
        project: deployment.project,
        owner: deployment.owner,
        version: deployment.version,
        environment: deployment.environment,
        status: deployment.status,
        notes: deployment.notes || '',
        action
    });
};


// CREATE DEPLOYMENT
router.post('/', protect, async (req, res) => {
    try {
        const { project, version, environment, notes } = req.body;

        if (!project || !version || !environment) {
            return res.status(400).json({
                message: 'Project, version and environment are required'
            });
        }

        if (!mongoose.isValidObjectId(project)) {
            return res.status(400).json({
                message: 'Invalid project ID'
            });
        }

        if (!['Development', 'Staging', 'Production'].includes(environment)) {
            return res.status(400).json({
                message: 'Invalid environment'
            });
        }

        const existingProject = await Project.findOne({
            _id: project,
            owner: req.user._id
        });

        if (!existingProject) {
            return res.status(404).json({
                message: 'Project not found'
            });
        }

        const deployment = await Deployment.create({
            project,
            owner: req.user._id,
            version: version.trim(),
            environment,
            notes
        });

        await saveHistory(deployment, 'Created');

        return res.status(201).json({
            message: 'Deployment created successfully!',
            deployment
        });

    } catch (error) {
        console.error('Create Deployment Error:', error);

        return res.status(500).json({
            message: 'Failed to create deployment'
        });
    }
});


// GET ALL DEPLOYMENTS
router.get('/', protect, async (req, res) => {
    try {
        const deployments = await Deployment.find({
            owner: req.user._id
        })
        .populate('project', 'name')
        .sort({ createdAt: -1 });

        return res.status(200).json({
            message: 'Deployments fetched successfully!',
            count: deployments.length,
            deployments
        });

    } catch (error) {
        console.error('Get Deployments Error:', error);

        return res.status(500).json({
            message: 'Failed to fetch deployments'
        });
    }
});


// GET DEPLOYMENT HISTORY
router.get('/history', protect, async (req, res) => {
    try {
        const history = await DeploymentHistory.find({
            owner: req.user._id
        })
        .populate('project', 'name')
        .sort({ createdAt: -1 });

        return res.status(200).json({
            message: 'Deployment history fetched successfully!',
            count: history.length,
            history
        });

    } catch (error) {
        console.error('Get Deployment History Error:', error);

        return res.status(500).json({
            message: 'Failed to fetch deployment history'
        });
    }
});


// UPDATE DEPLOYMENT
router.put('/:id', protect, async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                message: 'Invalid deployment ID'
            });
        }

        const deployment = await Deployment.findOne({
            _id: req.params.id,
            owner: req.user._id
        });

        if (!deployment) {
            return res.status(404).json({
                message: 'Deployment not found'
            });
        }

        const { version, environment, status, notes } = req.body;

        if (version !== undefined) {
            if (typeof version !== 'string' || !version.trim()) {
                return res.status(400).json({
                    message: 'Version cannot be empty'
                });
            }
            deployment.version = version.trim();
        }

        if (environment !== undefined) {
            if (!['Development', 'Staging', 'Production'].includes(environment)) {
                return res.status(400).json({
                    message: 'Invalid environment'
                });
            }
            deployment.environment = environment;
        }

        if (status !== undefined) {
            if (!['Pending', 'Running', 'Successful', 'Failed'].includes(status)) {
                return res.status(400).json({
                    message: 'Invalid deployment status'
                });
            }
            deployment.status = status;
        }

        if (notes !== undefined) {
            deployment.notes = notes;
        }

        await deployment.save();
        await saveHistory(deployment, 'Updated');

        return res.status(200).json({
            message: 'Deployment updated successfully!',
            deployment
        });

    } catch (error) {
        console.error('Update Deployment Error:', error);

        return res.status(500).json({
            message: 'Failed to update deployment'
        });
    }
});


// DELETE DEPLOYMENT
router.delete('/:id', protect, async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                message: 'Invalid deployment ID'
            });
        }

        const deployment = await Deployment.findOne({
            _id: req.params.id,
            owner: req.user._id
        });

        if (!deployment) {
            return res.status(404).json({
                message: 'Deployment not found'
            });
        }

        await saveHistory(deployment, 'Deleted');
        await deployment.deleteOne();

        return res.status(200).json({
            message: 'Deployment deleted successfully!'
        });

    } catch (error) {
        console.error('Delete Deployment Error:', error);

        return res.status(500).json({
            message: 'Failed to delete deployment'
        });
    }
});

module.exports = router;

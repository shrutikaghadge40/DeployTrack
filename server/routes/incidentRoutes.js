
const express = require('express');
const mongoose = require('mongoose');
const Incident = require('../models/Incident');
const Project = require('../models/Project');
const protect = require('../middleware/authMiddleware');

const router = express.Router();

// CREATE INCIDENT
router.post('/', protect, async (req, res) => {
    try {
        const { project, title, description, priority } = req.body;

        if (!project || !title || !title.trim()) {
            return res.status(400).json({
                message: 'Project and title are required'
            });
        }

        if (!mongoose.isValidObjectId(project)) {
            return res.status(400).json({
                message: 'Invalid project ID'
            });
        }

        const validPriorities = ['Low', 'Medium', 'High', 'Critical'];

        if (priority && !validPriorities.includes(priority)) {
            return res.status(400).json({
                message: 'Invalid incident priority'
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

        const incident = await Incident.create({
            project,
            owner: req.user._id,
            title: title.trim(),
            description,
            priority
        });

        return res.status(201).json({
            message: 'Incident created successfully!',
            incident
        });

    } catch (error) {
        console.error('Create Incident Error:', error);
        return res.status(500).json({
            message: 'Failed to create incident'
        });
    }
});

// GET ALL INCIDENTS
router.get('/', protect, async (req, res) => {
    try {
        const incidents = await Incident.find({
            owner: req.user._id
        })
        .populate('project', 'name')
        .sort({ createdAt: -1 });

        return res.status(200).json({
            message: 'Incidents fetched successfully!',
            count: incidents.length,
            incidents
        });

    } catch (error) {
        console.error('Get Incidents Error:', error);
        return res.status(500).json({
            message: 'Failed to fetch incidents'
        });
    }
});

// UPDATE INCIDENT
router.put('/:id', protect, async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                message: 'Invalid incident ID'
            });
        }

        const incident = await Incident.findOne({
            _id: req.params.id,
            owner: req.user._id
        });

        if (!incident) {
            return res.status(404).json({
                message: 'Incident not found'
            });
        }

        const { title, description, priority, status } = req.body;

        if (title !== undefined) {
            if (typeof title !== 'string' || !title.trim()) {
                return res.status(400).json({
                    message: 'Title cannot be empty'
                });
            }
            incident.title = title.trim();
        }

        if (description !== undefined) {
            incident.description = description;
        }

        if (priority !== undefined) {
            if (!['Low', 'Medium', 'High', 'Critical'].includes(priority)) {
                return res.status(400).json({
                    message: 'Invalid incident priority'
                });
            }
            incident.priority = priority;
        }

        if (status !== undefined) {
            if (!['Open', 'In Progress', 'Resolved', 'Closed'].includes(status)) {
                return res.status(400).json({
                    message: 'Invalid incident status'
                });
            }
            incident.status = status;
        }

        await incident.save();

        return res.status(200).json({
            message: 'Incident updated successfully!',
            incident
        });

    } catch (error) {
        console.error('Update Incident Error:', error);
        return res.status(500).json({
            message: 'Failed to update incident'
        });
    }
});

// DELETE INCIDENT
router.delete('/:id', protect, async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                message: 'Invalid incident ID'
            });
        }

        const incident = await Incident.findOneAndDelete({
            _id: req.params.id,
            owner: req.user._id
        });

        if (!incident) {
            return res.status(404).json({
                message: 'Incident not found'
            });
        }

        return res.status(200).json({
            message: 'Incident deleted successfully!'
        });

    } catch (error) {
        console.error('Delete Incident Error:', error);
        return res.status(500).json({
            message: 'Failed to delete incident'
        });
    }
});

module.exports = router;

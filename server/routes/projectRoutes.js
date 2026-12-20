
const express = require('express');
const Project = require('../models/Project');
const protect = require('../middleware/authMiddleware');

const router = express.Router();

// CREATE PROJECT
router.post('/', protect, async (req, res) => {
    try {
        const { name, description, status } = req.body;

        if (!name || !name.trim()) {
            return res.status(400).json({
                message: 'Project name is required'
            });
        }

        const project = await Project.create({
            name: name.trim(),
            description,
            status,
            owner: req.user._id
        });

        res.status(201).json({
            message: 'Project created successfully!',
            project
        });

    } catch (error) {
        res.status(500).json({
            message: 'Failed to create project'
        });
    }
});


// GET ALL USER PROJECTS
router.get('/', protect, async (req, res) => {
    try {
        const projects = await Project.find({
            owner: req.user._id
        }).sort({ createdAt: -1 });

        res.status(200).json({
            message: 'Projects fetched successfully!',
            count: projects.length,
            projects
        });

    } catch (error) {
        res.status(500).json({
            message: 'Failed to fetch projects'
        });
    }
});


// UPDATE PROJECT
router.put('/:id', protect, async (req, res) => {
    try {
        const { name, description, status } = req.body;

        const project = await Project.findOne({
            _id: req.params.id,
            owner: req.user._id
        });

        if (!project) {
            return res.status(404).json({
                message: 'Project not found'
            });
        }

        if (name !== undefined) {
            if (!name.trim()) {
                return res.status(400).json({
                    message: 'Project name cannot be empty'
                });
            }
            project.name = name.trim();
        }

        if (description !== undefined) {
            project.description = description;
        }

        if (status !== undefined) {
            project.status = status;
        }

        await project.save();

        res.status(200).json({
            message: 'Project updated successfully!',
            project
        });

    } catch (error) {
        res.status(500).json({
            message: 'Failed to update project'
        });
    }
});


// DELETE PROJECT
router.delete('/:id', protect, async (req, res) => {
    try {
        const project = await Project.findOneAndDelete({
            _id: req.params.id,
            owner: req.user._id
        });

        if (!project) {
            return res.status(404).json({
                message: 'Project not found'
            });
        }

        res.status(200).json({
            message: 'Project deleted successfully!'
        });

    } catch (error) {
        res.status(500).json({
            message: 'Failed to delete project'
        });
    }
});

module.exports = router;

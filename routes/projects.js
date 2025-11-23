const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const authMiddleware = require('../middleware/authMiddleware');
const optionalAuthMiddleware = require('../middleware/authMiddleware').optionalAuth;
const Project = require('../Project');

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit per file
  fileFilter: (req, file, cb) => {
    if (file.fieldname === 'projectDocument') {
      if (file.mimetype === 'application/pdf') {
        cb(null, true);
      } else {
        cb(new Error('Only PDF files are allowed for project document'), false);
      }
    } else if (file.fieldname === 'images') {
      if (file.mimetype.startsWith('image/')) {
        cb(null, true);
      } else {
        cb(new Error('Only image files are allowed'), false);
      }
    } else {
      cb(new Error('Unexpected field'), false);
    }
  }
});

// @route   GET api/projects/public
// @desc    Get all approved projects (public access)
// @access  Public
router.get('/public', async (req, res) => {
  try {
    const projects = await Project.find({ status: 'approved' })
      .populate('submittedBy', 'name email')
      .populate('teamMembers', 'name email')
      .sort({ createdAt: -1 });
    res.json(projects);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   GET api/projects/analytics
// @desc    Get analytics data for admin dashboard
// @access  Private (Admins only)
router.get('/analytics', authMiddleware, async (req, res) => {
  // Temporarily allow any authenticated user for debugging
  // if (req.user.role !== 'admin') {
  //   return res.status(403).json({ message: 'Access denied. Admins only.' });
  // }

  try {
    const totalProjects = await Project.countDocuments();
    const approvedProjects = await Project.countDocuments({ status: 'approved' });
    const pendingProjects = await Project.countDocuments({ status: 'pending' });
    const rejectedProjects = await Project.countDocuments({ status: 'rejected' });

    // Projects per faculty
    const projectsPerFaculty = await Project.aggregate([
      { $match: { faculty: { $exists: true, $ne: null } } },
      { $group: { _id: '$faculty', count: { $sum: 1 } } }
    ]);

    // Trending technologies
    const technologies = await Project.aggregate([
      { $unwind: '$technologies' },
      { $group: { _id: '$technologies', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 }
    ]);

    res.json({
      totalProjects,
      approvedProjects,
      pendingProjects,
      rejectedProjects,
      projectsPerFaculty,
      trendingTechnologies: technologies
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   GET api/projects/myprojects
// @desc    Get projects for the logged-in user
// @access  Private
router.get('/myprojects', authMiddleware, async (req, res) => {
  try {
    const projects = await Project.find({ submittedBy: req.user.id }).sort({ createdAt: -1 });
    res.json(projects);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   GET api/projects
// @desc    Get all projects
// @access  Private (Supervisors and Admins only)
router.get('/', authMiddleware, async (req, res) => {
  // Restrict this to supervisors and admins
  if (req.user.role !== 'supervisor' && req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Access denied. Supervisors and Admins only.' });
  }

  try {
    const projects = await Project.find().populate('submittedBy', 'name email').sort({ createdAt: -1 });
    res.json(projects);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   POST api/projects
// @desc    Create a new project
// @access  Private (only logged-in users can access)
router.post('/', authMiddleware, upload.fields([{ name: 'projectDocument', maxCount: 1 }, { name: 'images', maxCount: 10 }]), async (req, res) => {
  try {
    const { title, description, technologies, githubLink, category, faculty, department, year } = req.body;

    // Create a new project instance
    const newProject = new Project({
      title,
      description,
      technologies: technologies ? technologies.split(',').map(tech => tech.trim()) : [],
      githubLink,
      category,
      faculty,
      department,
      year: year ? parseInt(year) : null,
      projectDocument: req.files['projectDocument'] ? req.files['projectDocument'][0].path : null,
      images: req.files['images'] ? req.files['images'].map(file => file.path) : [],
      submittedBy: req.user.id, // Associate the project with the logged-in user from the token
    });

    const project = await newProject.save();
    res.status(201).json(project);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   GET api/projects/:id
// @desc    Get a single project by ID
// @access  Public for approved projects, Private for own projects or supervisors/admins
router.get('/:id', optionalAuthMiddleware, async (req, res) => {
  try {
    const project = await Project.findById(req.params.id).populate('submittedBy', 'name email').populate('teamMembers', 'name email');

    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // If project is approved, anyone can view it
    if (project.status === 'approved') {
      return res.json(project);
    }

    // For non-approved projects, allow owner, supervisors, and admins to view
    if (project.submittedBy._id.toString() === req.user.id || req.user.role === 'supervisor' || req.user.role === 'admin') {
      return res.json(project);
    }

    return res.status(403).json({ message: 'Access denied' });
  } catch (err) {
    console.error(err.message);
    if (err.name === 'CastError') {
      return res.status(400).json({ message: 'Invalid project ID' });
    }
    res.status(500).send('Server Error');
  }
});

// @route   PUT api/projects/:id/approve
// @desc    Approve a project
// @access  Private (Supervisors only)
router.put('/:id/approve', authMiddleware, async (req, res) => {
  if (req.user.role !== 'supervisor') {
    return res.status(403).json({ message: 'Access denied. Supervisors only.' });
  }

  try {
    const project = await Project.findById(req.params.id);
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    project.status = 'approved';
    await project.save();
    res.json(project);
  } catch (err) {
    console.error(err.message);

    // Handle Mongoose validation errors
    if (err.name === 'ValidationError') {
      const errors = Object.values(err.errors).map(error => error.message);
      return res.status(400).json({
        message: 'Project validation failed',
        errors: errors
      });
    }

    // Handle other errors
    res.status(500).json({ message: 'Server Error' });
  }
});

// @route   PUT api/projects/:id/reject
// @desc    Reject a project
// @access  Private (Supervisors only)
router.put('/:id/reject', authMiddleware, async (req, res) => {
  if (req.user.role !== 'supervisor') {
    return res.status(403).json({ message: 'Access denied. Supervisors only.' });
  }

  try {
    const project = await Project.findById(req.params.id);
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    project.status = 'rejected';
    await project.save();
    res.json(project);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   PUT api/projects/:id
// @desc    Update a project
// @access  Private (Project owner or supervisor)
router.put('/:id', authMiddleware, async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Only allow owner or supervisor to update
    if (project.submittedBy.toString() !== req.user.id && req.user.role !== 'supervisor') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const { title, description, technologies, githubLink, category, faculty, department, year } = req.body;

    if (title) project.title = title;
    if (description) project.description = description;
    if (technologies) project.technologies = technologies;
    if (githubLink) project.githubLink = githubLink;
    if (category) project.category = category;
    if (faculty) project.faculty = faculty;
    if (department) project.department = department;
    if (year) project.year = year;

    await project.save();
    res.json(project);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   POST api/projects/:id/comments
// @desc    Add a comment to a project
// @access  Private
router.post('/:id/comments', authMiddleware, async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    const { text } = req.body;
    if (!text) {
      return res.status(400).json({ message: 'Comment text is required' });
    }

    const newComment = {
      user: req.user.id,
      text,
    };

    project.comments.unshift(newComment);
    await project.save();

    // Populate the comment user
    await project.populate('comments.user', 'name email');
    res.json(project.comments[0]);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   GET api/projects/analytics
// @desc    Get analytics data for admin dashboard
// @access  Private (Admins only)
router.get('/analytics', authMiddleware, async (req, res) => {
  // Temporarily allow any authenticated user for debugging
  // if (req.user.role !== 'admin') {
  //   return res.status(403).json({ message: 'Access denied. Admins only.' });
  // }

  try {
    const totalProjects = await Project.countDocuments();
    const approvedProjects = await Project.countDocuments({ status: 'approved' });
    const pendingProjects = await Project.countDocuments({ status: 'pending' });
    const rejectedProjects = await Project.countDocuments({ status: 'rejected' });

    // Projects per faculty
    const projectsPerFaculty = await Project.aggregate([
      { $match: { faculty: { $exists: true, $ne: null } } },
      { $group: { _id: '$faculty', count: { $sum: 1 } } }
    ]);

    // Trending technologies
    const technologies = await Project.aggregate([
      { $unwind: '$technologies' },
      { $group: { _id: '$technologies', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 }
    ]);

    res.json({
      totalProjects,
      approvedProjects,
      pendingProjects,
      rejectedProjects,
      projectsPerFaculty,
      trendingTechnologies: technologies
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});
module.exports = router;
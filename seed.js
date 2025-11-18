const mongoose = require('mongoose');
const dotenv = require('dotenv');
const Project = require('./Project');
const User = require('./User');
const connectDB = require('./db');

dotenv.config();
connectDB();

const seedProjects = async () => {
  try {
    // Clear existing projects
    await Project.deleteMany();

    // Get a user to assign projects to (assuming there's at least one user)
    const user = await User.findOne();
    if (!user) {
      console.log('No users found. Please create a user first.');
      process.exit(1);
    }

    const projects = [
      {
        title: 'AI-Powered Health Monitoring System',
        description: 'A comprehensive health monitoring system using machine learning to predict health risks and provide personalized recommendations.',
        category: 'AI/ML',
        technologies: ['Python', 'TensorFlow', 'React', 'Node.js'],
        githubLink: 'https://github.com/example/health-monitor',
        faculty: 'Faculty of Computing',
        department: 'Computer Science',
        year: 2024,
        submittedBy: user._id,
        status: 'pending'
      },
      {
        title: 'Smart Agriculture IoT Platform',
        description: 'An IoT-based platform for monitoring soil conditions, weather patterns, and crop health to optimize farming practices.',
        category: 'IoT',
        technologies: ['Arduino', 'Python', 'Django', 'MQTT'],
        githubLink: 'https://github.com/example/smart-agri',
        faculty: 'Faculty of Engineering',
        department: 'Electrical Engineering',
        year: 2024,
        submittedBy: user._id,
        status: 'approved'
      },
      {
        title: 'E-Learning Mobile Application',
        description: 'A mobile app designed to facilitate online learning with interactive quizzes, video lectures, and progress tracking.',
        category: 'Mobile App',
        technologies: ['React Native', 'Firebase', 'Node.js'],
        githubLink: 'https://github.com/example/e-learning',
        faculty: 'Faculty of Education',
        department: 'Educational Technology',
        year: 2023,
        submittedBy: user._id,
        status: 'approved'
      },
      {
        title: 'Blockchain-Based Voting System',
        description: 'A secure and transparent voting system using blockchain technology to ensure election integrity.',
        category: 'Blockchain',
        technologies: ['Solidity', 'Web3.js', 'React', 'Ethereum'],
        githubLink: 'https://github.com/example/blockchain-vote',
        faculty: 'Faculty of Computing',
        department: 'Information Technology',
        year: 2024,
        submittedBy: user._id,
        status: 'pending'
      },
      {
        title: 'Waste Management Optimization',
        description: 'An AI-driven system to optimize waste collection routes and predict waste generation patterns in urban areas.',
        category: 'AI/ML',
        technologies: ['Python', 'Machine Learning', 'GIS', 'PostgreSQL'],
        githubLink: 'https://github.com/example/waste-opt',
        faculty: 'Faculty of Engineering',
        department: 'Environmental Engineering',
        year: 2023,
        submittedBy: user._id,
        status: 'rejected'
      }
    ];

    await Project.insertMany(projects);
    console.log('Projects seeded successfully!');
    process.exit(0);
  } catch (error) {
    console.error('Error seeding projects:', error);
    process.exit(1);
  }
};

seedProjects();
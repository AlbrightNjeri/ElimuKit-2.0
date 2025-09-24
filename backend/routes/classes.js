// C:\ElimuKit\backend\routes\classes.js
const express = require('express');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();
const router = express.Router();

// List classes and subjects
router.get('/', async (req, res) => {
  try {
    const classes = await prisma.class.findMany({ 
      include: { 
        subjects: {
          include: {
            lessons: {
              select: {
                id: true,
                title: true
              }
            }
          }
        } 
      },
      orderBy: {
        name: 'asc'
      }
    });
    
    res.json(classes);
  } catch (error) {
    console.error('Error fetching classes:', error);
    res.status(500).json({ error: 'Failed to fetch classes' });
  }
});

// Get specific class with subjects
router.get('/:id', async (req, res) => {
  try {
    const classId = parseInt(req.params.id);
    const classWithSubjects = await prisma.class.findUnique({
      where: { id: classId },
      include: { 
        subjects: {
          include: {
            lessons: true
          }
        }
      }
    });
    
    if (!classWithSubjects) {
      return res.status(404).json({ error: 'Class not found' });
    }
    
    res.json(classWithSubjects);
  } catch (error) {
    console.error('Error fetching class:', error);
    res.status(500).json({ error: 'Failed to fetch class' });
  }
});

// Create new class (admin/teacher only)
router.post('/', async (req, res) => {
  try {
    if (!['teacher', 'admin'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden: Insufficient permissions' });
    }
    
    const { name } = req.body;
    
    if (!name) {
      return res.status(400).json({ error: 'Class name is required' });
    }
    
    const newClass = await prisma.class.create({ 
      data: { name },
      include: { subjects: true }
    });
    
    res.status(201).json(newClass);
  } catch (error) {
    console.error('Error creating class:', error);
    if (error.code === 'P2002') {
      return res.status(400).json({ error: 'Class name already exists' });
    }
    res.status(500).json({ error: 'Failed to create class' });
  }
});

module.exports = router;
// C:\ElimuKit\backend\routes\lessons.js
const express = require('express');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();
const router = express.Router();

// Get all lessons
router.get('/', async (req, res) => {
  try {
    const { subjectId } = req.query;
    
    const whereClause = subjectId ? { subjectId: parseInt(subjectId) } : {};
    
    const lessons = await prisma.lesson.findMany({
      where: whereClause,
      include: {
        subject: {
          include: {
            class: true
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    });
    
    res.json(lessons);
  } catch (error) {
    console.error('Error fetching lessons:', error);
    res.status(500).json({ error: 'Failed to fetch lessons' });
  }
});

// Get specific lesson
router.get('/:id', async (req, res) => {
  try {
    const lessonId = parseInt(req.params.id);
    const lesson = await prisma.lesson.findUnique({
      where: { id: lessonId },
      include: {
        subject: {
          include: {
            class: true
          }
        }
      }
    });
    
    if (!lesson) {
      return res.status(404).json({ error: 'Lesson not found' });
    }
    
    res.json(lesson);
  } catch (error) {
    console.error('Error fetching lesson:', error);
    res.status(500).json({ error: 'Failed to fetch lesson' });
  }
});

// Create lesson (teacher/admin only)
router.post('/', async (req, res) => {
  try {
    if (!['teacher', 'admin'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden: Only teachers and admins can create lessons' });
    }
    
    const { title, content, subjectId } = req.body;
    
    if (!title || !content || !subjectId) {
      return res.status(400).json({ error: 'Title, content, and subjectId are required' });
    }
    
    // Verify subject exists
    const subject = await prisma.subject.findUnique({
      where: { id: parseInt(subjectId) }
    });
    
    if (!subject) {
      return res.status(404).json({ error: 'Subject not found' });
    }
    
    const lesson = await prisma.lesson.create({ 
      data: { 
        title, 
        content, 
        subjectId: parseInt(subjectId) 
      },
      include: {
        subject: {
          include: {
            class: true
          }
        }
      }
    });
    
    res.status(201).json(lesson);
  } catch (error) {
    console.error('Error creating lesson:', error);
    res.status(500).json({ error: 'Failed to create lesson' });
  }
});

// Update lesson (teacher/admin only)
router.put('/:id', async (req, res) => {
  try {
    if (!['teacher', 'admin'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden: Only teachers and admins can update lessons' });
    }
    
    const lessonId = parseInt(req.params.id);
    const { title, content } = req.body;
    
    if (!title || !content) {
      return res.status(400).json({ error: 'Title and content are required' });
    }
    
    const lesson = await prisma.lesson.update({ 
      where: { id: lessonId }, 
      data: { title, content },
      include: {
        subject: {
          include: {
            class: true
          }
        }
      }
    });
    
    res.json(lesson);
  } catch (error) {
    console.error('Error updating lesson:', error);
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Lesson not found' });
    }
    res.status(500).json({ error: 'Failed to update lesson' });
  }
});

// Delete lesson (teacher/admin only)
router.delete('/:id', async (req, res) => {
  try {
    if (!['teacher', 'admin'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden: Only teachers and admins can delete lessons' });
    }
    
    const lessonId = parseInt(req.params.id);
    
    await prisma.lesson.delete({ 
      where: { id: lessonId } 
    });
    
    res.json({ message: 'Lesson deleted successfully' });
  } catch (error) {
    console.error('Error deleting lesson:', error);
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Lesson not found' });
    }
    res.status(500).json({ error: 'Failed to delete lesson' });
  }
});

module.exports = router;
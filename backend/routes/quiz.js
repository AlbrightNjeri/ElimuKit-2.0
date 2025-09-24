// C:\ElimuKit\backend\routes\quiz.js
const express = require('express');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();
const router = express.Router();

// Get user's quiz scores
router.get('/scores', async (req, res) => {
  try {
    const scores = await prisma.quizScore.findMany({
      where: { userId: req.user.userId },
      orderBy: { createdAt: 'desc' },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      }
    });
    
    res.json(scores);
  } catch (error) {
    console.error('Error fetching quiz scores:', error);
    res.status(500).json({ error: 'Failed to fetch quiz scores' });
  }
});

// Get leaderboard
router.get('/leaderboard', async (req, res) => {
  try {
    const { limit = 10 } = req.query;
    
    // Get top scores with user info
    const topScores = await prisma.quizScore.findMany({
      orderBy: { score: 'desc' },
      take: parseInt(limit),
      include: {
        user: {
          select: {
            id: true,
            name: true,
            role: true
          }
        }
      }
    });
    
    // Group by user and get their best score
    const leaderboard = [];
    const userScores = new Map();
    
    topScores.forEach(scoreRecord => {
      const userId = scoreRecord.user.id;
      if (!userScores.has(userId) || userScores.get(userId).score < scoreRecord.score) {
        userScores.set(userId, {
          user: scoreRecord.user,
          score: scoreRecord.score,
          createdAt: scoreRecord.createdAt
        });
      }
    });
    
    // Convert to array and sort
    const sortedLeaderboard = Array.from(userScores.values())
      .sort((a, b) => b.score - a.score)
      .slice(0, parseInt(limit));
    
    res.json(sortedLeaderboard);
  } catch (error) {
    console.error('Error fetching leaderboard:', error);
    res.status(500).json({ error: 'Failed to fetch leaderboard' });
  }
});

// Create quiz (teacher/admin only)
router.post('/', async (req, res) => {
  try {
    if (!['teacher', 'admin'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden: Only teachers and admins can create quizzes' });
    }
    
    const { title, questions, subjectId } = req.body;
    
    if (!title || !questions || !Array.isArray(questions)) {
      return res.status(400).json({ error: 'Title and questions array are required' });
    }
    
    // Validate questions format
    for (const question of questions) {
      if (!question.question || !question.options || !Array.isArray(question.options) || !question.correctAnswer) {
        return res.status(400).json({ error: 'Invalid question format' });
      }
    }
    
    // For now, we'll store quiz metadata (in a real app, you'd have a Quiz model)
    // This is a placeholder implementation
    res.status(201).json({ 
      message: 'Quiz created successfully',
      quiz: {
        id: Date.now(),
        title,
        questionCount: questions.length,
        subjectId
      }
    });
  } catch (error) {
    console.error('Error creating quiz:', error);
    res.status(500).json({ error: 'Failed to create quiz' });
  }
});

// Submit quiz answers and calculate score
router.post('/submit', async (req, res) => {
  try {
    const { answers, quizId, totalQuestions } = req.body;
    
    if (!answers || !Array.isArray(answers)) {
      return res.status(400).json({ error: 'Answers array is required' });
    }
    
    // For demo purposes, we'll calculate score based on provided answers
    // In a real implementation, you'd compare against stored correct answers
    let correctAnswers = 0;
    const sampleQuiz = [
      { question: "What is 2 + 2?", correctAnswer: "4" },
      { question: "What is the capital of Kenya?", correctAnswer: "Nairobi" },
      { question: "How many sides does a triangle have?", correctAnswer: "3" }
    ];
    
    // Calculate score (this is simplified - in reality, you'd fetch the quiz and compare)
    answers.forEach((answer, index) => {
      if (index < sampleQuiz.length && answer === sampleQuiz[index].correctAnswer) {
        correctAnswers++;
      }
    });
    
    const totalQuestions_calc = totalQuestions || sampleQuiz.length;
    const score = Math.round((correctAnswers / totalQuestions_calc) * 100);
    
    // Save quiz score
    const quizScore = await prisma.quizScore.create({
      data: {
        userId: req.user.userId,
        score: score
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      }
    });
    
    res.json({ 
      message: 'Quiz submitted successfully',
      score: score,
      correctAnswers: correctAnswers,
      totalQuestions: totalQuestions_calc,
      quizScore
    });
  } catch (error) {
    console.error('Error submitting quiz:', error);
    res.status(500).json({ error: 'Failed to submit quiz' });
  }
});

// Get quiz statistics (admin/teacher only)
router.get('/stats', async (req, res) => {
  try {
    if (!['teacher', 'admin'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden: Insufficient permissions' });
    }
    
    const stats = await prisma.quizScore.aggregate({
      _avg: { score: true },
      _max: { score: true },
      _min: { score: true },
      _count: { score: true }
    });
    
    const recentScores = await prisma.quizScore.findMany({
      take: 5,
      orderBy: { createdAt: 'desc' },
      include: {
        user: {
          select: {
            name: true,
            email: true
          }
        }
      }
    });
    
    res.json({
      averageScore: Math.round(stats._avg.score || 0),
      highestScore: stats._max.score || 0,
      lowestScore: stats._min.score || 0,
      totalAttempts: stats._count.score || 0,
      recentScores
    });
  } catch (error) {
    console.error('Error fetching quiz stats:', error);
    res.status(500).json({ error: 'Failed to fetch quiz statistics' });
  }
});

// Get sample quiz questions (for demo)
router.get('/sample', async (req, res) => {
  try {
    const sampleQuiz = {
      id: 1,
      title: "Basic Mathematics Quiz",
      questions: [
        {
          id: 1,
          question: "What is 2 + 2?",
          options: ["3", "4", "5", "6"],
          correctAnswer: "4"
        },
        {
          id: 2,
          question: "What is 10 - 7?",
          options: ["2", "3", "4", "5"],
          correctAnswer: "3"
        },
        {
          id: 3,
          question: "How many sides does a triangle have?",
          options: ["2", "3", "4", "5"],
          correctAnswer: "3"
        },
        {
          id: 4,
          question: "What is 5 × 2?",
          options: ["8", "9", "10", "11"],
          correctAnswer: "10"
        },
        {
          id: 5,
          question: "What is half of 8?",
          options: ["3", "4", "5", "6"],
          correctAnswer: "4"
        }
      ]
    };
    
    res.json(sampleQuiz);
  } catch (error) {
    console.error('Error fetching sample quiz:', error);
    res.status(500).json({ error: 'Failed to fetch sample quiz' });
  }
});

module.exports = router;
// C:\ElimuKit\backend\routes\payments.js
const express = require('express');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();
const router = express.Router();

// Get user's payment history
router.get('/', async (req, res) => {
  try {
    const payments = await prisma.payment.findMany({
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
    
    res.json(payments);
  } catch (error) {
    console.error('Error fetching payments:', error);
    res.status(500).json({ error: 'Failed to fetch payment history' });
  }
});

// Get all payments (admin only)
router.get('/all', async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Forbidden: Admin access required' });
    }
    
    const payments = await prisma.payment.findMany({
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
    
    res.json(payments);
  } catch (error) {
    console.error('Error fetching all payments:', error);
    res.status(500).json({ error: 'Failed to fetch payments' });
  }
});

// Initiate M-Pesa payment
router.post('/', async (req, res) => {
  try {
    const { amount, phone } = req.body;
    
    if (!amount || !phone) {
      return res.status(400).json({ error: 'Amount and phone number are required' });
    }
    
    // Validate phone number format (Kenyan format)
    const phoneRegex = /^(254|0)[17][0-9]{8}$/;
    if (!phoneRegex.test(phone.replace(/\s/g, ''))) {
      return res.status(400).json({ error: 'Invalid phone number format' });
    }
    
    // Generate transaction ID
    const transactionId = `TX${Date.now()}${Math.floor(Math.random() * 1000)}`;
    
    // TODO: Integrate with Daraja API here
    // For now, we'll simulate the payment process
    
    // Create payment record with pending status
    const payment = await prisma.payment.create({
      data: {
        userId: req.user.userId,
        amount: parseFloat(amount),
        transactionId: transactionId,
        status: 'pending'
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
    
    // Simulate M-Pesa STK Push
    console.log(`M-Pesa STK Push initiated for ${phone} - Amount: KSH ${amount}`);
    
    // In a real implementation, you would:
    // 1. Call Daraja API STK Push
    // 2. Handle the callback
    // 3. Update payment status accordingly
    
    // For demo purposes, simulate success after a delay
    setTimeout(async () => {
      try {
        await prisma.payment.update({
          where: { id: payment.id },
          data: { status: 'success' }
        });
        console.log(`Payment ${transactionId} completed successfully`);
      } catch (error) {
        console.error('Error updating payment status:', error);
      }
    }, 5000);
    
    res.json({ 
      message: 'Payment initiated successfully', 
      transactionId: transactionId,
      status: 'pending',
      amount: payment.amount
    });
  } catch (error) {
    console.error('Error initiating payment:', error);
    res.status(500).json({ error: 'Failed to initiate payment' });
  }
});

// M-Pesa callback endpoint (for real implementation)
router.post('/callback', async (req, res) => {
  try {
    const { TransactionID, ResultCode, ResultDesc } = req.body;
    
    // Find payment by transaction ID
    const payment = await prisma.payment.findUnique({
      where: { transactionId: TransactionID }
    });
    
    if (!payment) {
      return res.status(404).json({ error: 'Payment not found' });
    }
    
    // Update payment status based on M-Pesa response
    const status = ResultCode === 0 ? 'success' : 'failed';
    
    await prisma.payment.update({
      where: { id: payment.id },
      data: { status }
    });
    
    console.log(`Payment ${TransactionID} updated to ${status}: ${ResultDesc}`);
    
    res.json({ message: 'Callback processed successfully' });
  } catch (error) {
    console.error('Error processing M-Pesa callback:', error);
    res.status(500).json({ error: 'Callback processing failed' });
  }
});

// Check payment status
router.get('/status/:transactionId', async (req, res) => {
  try {
    const { transactionId } = req.params;
    
    const payment = await prisma.payment.findUnique({
      where: { transactionId },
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
    
    if (!payment) {
      return res.status(404).json({ error: 'Payment not found' });
    }
    
    // Check if user owns this payment or is admin
    if (payment.userId !== req.user.userId && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Forbidden: Access denied' });
    }
    
    res.json(payment);
  } catch (error) {
    console.error('Error checking payment status:', error);
    res.status(500).json({ error: 'Failed to check payment status' });
  }
});

module.exports = router;
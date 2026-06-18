import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import prisma from '../prisma';

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || 'after18_super_secret_jwt_key_that_should_be_long_and_secure';

// 1. SIGNUP
router.post('/signup', async (req: Request, res: Response) => {
  try {
    const { email, password, username, phoneNumber } = req.body;

    if (!email || !password || !username) {
      return res.status(400).json({ error: 'Email, password, and username are required' });
    }

    // Check if user exists
    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [
          { email },
          { username }
        ]
      }
    });

    if (existingUser) {
      return res.status(400).json({ error: 'Username or Email is already taken' });
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 10);

    // Create user (verified and selfieApproved are false initially)
    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        username,
        phoneNumber,
        verified: false,
        selfieApproved: false,
      },
    });

    // Sign JWT
    const token = jwt.sign(
      { id: user.id, email: user.email, username: user.username, verified: user.verified },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.status(201).json({
      message: 'User created successfully',
      token,
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        verified: user.verified,
        selfieApproved: user.selfieApproved,
      }
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Internal server error during signup' });
  }
});

// 2. LOGIN
router.post('/login', async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { email },
          { username: email } // support logging in with either username or email
        ]
      }
    });

    if (!user) {
      return res.status(400).json({ error: 'Invalid credentials' });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(400).json({ error: 'Invalid credentials' });
    }

    // Sign JWT
    const token = jwt.sign(
      { id: user.id, email: user.email, username: user.username, verified: user.verified },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.status(200).json({
      message: 'Login successful',
      token,
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        verified: user.verified,
        selfieApproved: user.selfieApproved,
      }
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Internal server error during login' });
  }
});

// 3. MOCK AGE VERIFICATION (OCR ID + Face Comparison)
// Since this is an MVP, we mock the OCR processing and face comparison, and save a SHA256 of the ID for 2257 compliance.
router.post('/verify-age', async (req: Request, res: Response) => {
  try {
    const { userId, idBase64, selfieBase64 } = req.body;

    if (!userId) {
      return res.status(400).json({ error: 'User ID is required' });
    }

    // Simple mock check
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Generate mock SHA256 of ID for 2257 compliance audit records
    const crypto = await import('crypto');
    const mockHash = crypto.createHash('sha256').update(idBase64 || 'mock_id_data').digest('hex');

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: {
        verified: true,
        selfieApproved: true,
        ageVerifiedAt: new Date(),
        idVerificationHash: mockHash,
      }
    });

    // Re-sign JWT with verified status
    const token = jwt.sign(
      { id: updatedUser.id, email: updatedUser.email, username: updatedUser.username, verified: updatedUser.verified },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.status(200).json({
      message: 'Age verification approved (mocked)',
      token,
      user: {
        id: updatedUser.id,
        username: updatedUser.username,
        verified: updatedUser.verified,
        selfieApproved: updatedUser.selfieApproved,
        idVerificationHash: updatedUser.idVerificationHash,
      }
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Internal server error during age verification' });
  }
});

// 4. MOCK SMS VERIFICATION
router.post('/verify-sms', async (req: Request, res: Response) => {
  try {
    const { userId, code } = req.body;

    if (!userId || !code) {
      return res.status(400).json({ error: 'User ID and SMS code are required' });
    }

    // Simple verification (accept any 6 digit code for mock MVP)
    if (code.length !== 6 || isNaN(Number(code))) {
      return res.status(400).json({ error: 'Invalid SMS code format. Must be a 6-digit number.' });
    }

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: {
        smsVerified: true,
      }
    });

    res.status(200).json({
      message: 'SMS verification successful (mocked)',
      smsVerified: updatedUser.smsVerified,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Internal server error during SMS verification' });
  }
});

export default router;

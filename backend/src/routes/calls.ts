import { Router, Response } from 'express';
import { authenticateJWT, AuthenticatedRequest } from '../middleware/auth';
import prisma from '../prisma';

const router = Router();

// 1. INITIATE A VOICE/VIDEO CALL
router.post('/initiate', authenticateJWT, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { receiverId } = req.body;
    const callerId = req.user?.id;

    if (!callerId) {
      return res.status(401).json({ error: 'Unauthorized: Caller ID not found' });
    }

    if (!receiverId) {
      return res.status(400).json({ error: 'Receiver ID is required to start a call' });
    }

    const call = await prisma.voiceVideoCall.create({
      data: {
        callerId,
        receiverId,
        status: 'initiated',
      },
      include: {
        caller: {
          select: {
            id: true,
            username: true,
            avatar: true,
          }
        },
        receiver: {
          select: {
            id: true,
            username: true,
            avatar: true,
          }
        }
      }
    });

    res.status(201).json({
      message: 'Call initiated successfully',
      call,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Internal server error initiating call' });
  }
});

// 2. CONNECT / ANSWER CALL
router.post('/:id/connect', authenticateJWT, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const callId = req.params.id;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const call = await prisma.voiceVideoCall.findUnique({
      where: { id: callId }
    });

    if (!call) {
      return res.status(404).json({ error: 'Call log not found' });
    }

    if (call.receiverId !== userId) {
      return res.status(403).json({ error: 'Forbidden: Only the receiver can answer the call' });
    }

    const updatedCall = await prisma.voiceVideoCall.update({
      where: { id: callId },
      data: {
        status: 'connected',
      }
    });

    res.status(200).json({
      message: 'Call connected',
      call: updatedCall,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Internal server error connecting call' });
  }
});

// 3. END CALL (Set duration and update status to 'ended')
router.post('/:id/end', authenticateJWT, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const callId = req.params.id;
    const userId = req.user?.id;
    const { duration } = req.body; // Duration in seconds

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const call = await prisma.voiceVideoCall.findUnique({
      where: { id: callId }
    });

    if (!call) {
      return res.status(404).json({ error: 'Call not found' });
    }

    if (call.callerId !== userId && call.receiverId !== userId) {
      return res.status(403).json({ error: 'Forbidden: You are not part of this call' });
    }

    const updatedCall = await prisma.voiceVideoCall.update({
      where: { id: callId },
      data: {
        status: 'ended',
        duration: duration ? parseInt(duration) : 0,
      }
    });

    res.status(200).json({
      message: 'Call ended successfully',
      call: updatedCall,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Internal server error ending call' });
  }
});

// 4. GET CALL HISTORY FOR LOGGED IN USER
router.get('/history', authenticateJWT, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const history = await prisma.voiceVideoCall.findMany({
      where: {
        OR: [
          { callerId: userId },
          { receiverId: userId }
        ]
      },
      orderBy: { createdAt: 'desc' },
      include: {
        caller: {
          select: {
            id: true,
            username: true,
            avatar: true,
          }
        },
        receiver: {
          select: {
            id: true,
            username: true,
            avatar: true,
          }
        }
      }
    });

    res.status(200).json({ history });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Internal server error fetching call history' });
  }
});

export default router;

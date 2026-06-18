import { Router, Response } from 'express';
import { authenticateJWT, AuthenticatedRequest } from '../middleware/auth';
import prisma from '../prisma';

const router = Router();

// 1. POST A BOUNTY (By a brand/business user)
router.post('/', authenticateJWT, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { title, description, rewardAmount } = req.body;
    const creatorId = req.user?.id; // Brand is the creator of the bounty

    if (!creatorId) {
      return res.status(401).json({ error: 'Unauthorized: Creator ID not found' });
    }

    if (!title || !description || rewardAmount === undefined) {
      return res.status(400).json({ error: 'Title, description, and rewardAmount are required' });
    }

    const bounty = await prisma.bounty.create({
      data: {
        creatorId,
        title,
        description,
        rewardAmount: parseFloat(rewardAmount),
        escrowStatus: 'held', // MVPs automatically place bounty into held status once posted
      },
      include: {
        creator: {
          select: {
            id: true,
            username: true,
            name: true,
          }
        }
      }
    });

    res.status(201).json({
      message: 'Bounty created and escrow held successfully',
      bounty,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Internal server error during bounty posting' });
  }
});

// 2. LIST ALL BOUNTIES
router.get('/', async (req, res) => {
  try {
    const bounties = await prisma.bounty.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        creator: {
          select: {
            id: true,
            username: true,
            name: true,
          }
        },
        winner: {
          select: {
            id: true,
            username: true,
            name: true,
          }
        }
      }
    });

    res.status(200).json({ bounties });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Internal server error fetching bounties' });
  }
});

// 3. AWARD BOUNTY WINNER & RELEASE ESCROW (By the bounty creator/brand)
router.post('/:id/award', authenticateJWT, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const bountyId = req.params.id;
    const brandId = req.user?.id;
    const { winnerId } = req.body;

    if (!brandId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    if (!winnerId) {
      return res.status(400).json({ error: 'Winner ID is required to award the bounty' });
    }

    // Check if bounty exists and brand owns it
    const bounty = await prisma.bounty.findUnique({
      where: { id: bountyId }
    });

    if (!bounty) {
      return res.status(404).json({ error: 'Bounty not found' });
    }

    if (bounty.creatorId !== brandId) {
      return res.status(403).json({ error: 'Forbidden: Only the bounty creator can award the winner' });
    }

    // Transition bounty status and winnerId, release escrow
    const updatedBounty = await prisma.bounty.update({
      where: { id: bountyId },
      data: {
        winnerId,
        escrowStatus: 'released',
      },
      include: {
        winner: {
          select: {
            id: true,
            username: true,
            name: true,
          }
        }
      }
    });

    res.status(200).json({
      message: 'Bounty winner awarded and escrow payment released to creator successfully',
      bounty: updatedBounty,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Internal server error awarding bounty winner' });
  }
});

export default router;

import { Router, Response } from 'express';
import { authenticateJWT, AuthenticatedRequest } from '../middleware/auth';
import prisma from '../prisma';

const router = Router();

// 1. CREATE A POST
router.post('/', authenticateJWT, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { content, mediaUrls } = req.body;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized: User ID not found' });
    }

    if (!content && (!mediaUrls || mediaUrls.length === 0)) {
      return res.status(400).json({ error: 'Content or media URLs must be provided to create a post' });
    }

    const post = await prisma.post.create({
      data: {
        userId,
        content: content || null,
        mediaUrls: mediaUrls || [],
      },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            avatar: true,
            verified: true,
          }
        }
      }
    });

    res.status(201).json({
      message: 'Post created successfully',
      post,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Internal server error during post creation' });
  }
});

// 2. GET POST FEED (WITH ENGAGEMENT METRICS)
router.get('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const posts = await prisma.post.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            avatar: true,
            verified: true,
          }
        },
        likes: {
          select: {
            userId: true,
          }
        },
        comments: {
          select: {
            id: true,
            content: true,
            createdAt: true,
            user: {
              select: {
                id: true,
                username: true,
                avatar: true,
              }
            }
          }
        },
        reactions: {
          select: {
            emoji: true,
            userId: true,
          }
        }
      }
    });

    // Format feed with engagement aggregates
    const formattedPosts = posts.map(post => {
      const likesCount = post.likes.length;
      const commentsCount = post.comments.length;
      
      // Group emoji reactions by emoji type
      const reactionsCount: Record<string, number> = {};
      post.reactions.forEach(react => {
        reactionsCount[react.emoji] = (reactionsCount[react.emoji] || 0) + 1;
      });

      return {
        id: post.id,
        content: post.content,
        mediaUrls: post.mediaUrls,
        viewsCount: post.viewsCount,
        createdAt: post.createdAt,
        updatedAt: post.updatedAt,
        user: post.user,
        likesCount,
        commentsCount,
        reactionsCount,
        comments: post.comments,
      };
    });

    res.status(200).json({ posts: formattedPosts });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Internal server error fetching feed' });
  }
});

// 3. LIKE/UNLIKE A POST
router.post('/:id/like', authenticateJWT, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const postId = req.params.id;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const existingLike = await prisma.like.findUnique({
      where: {
        userId_postId: {
          userId,
          postId,
        }
      }
    });

    if (existingLike) {
      // Unlike
      await prisma.like.delete({
        where: {
          userId_postId: {
            userId,
            postId,
          }
        }
      });
      return res.status(200).json({ message: 'Post unliked successfully', liked: false });
    } else {
      // Like
      await prisma.like.create({
        data: {
          userId,
          postId,
        }
      });
      return res.status(200).json({ message: 'Post liked successfully', liked: true });
    }
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Internal server error during post like' });
  }
});

// 4. ADD COMMENT TO A POST
router.post('/:id/comment', authenticateJWT, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const postId = req.params.id;
    const userId = req.user?.id;
    const { content } = req.body;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    if (!content) {
      return res.status(400).json({ error: 'Comment content is required' });
    }

    const comment = await prisma.comment.create({
      data: {
        userId,
        postId,
        content,
      },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            avatar: true,
          }
        }
      }
    });

    res.status(201).json({
      message: 'Comment added successfully',
      comment,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Internal server error adding comment' });
  }
});

// 5. REACT WITH EMOJI TO A POST (Unlimited reactions per post)
router.post('/:id/react', authenticateJWT, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const postId = req.params.id;
    const userId = req.user?.id;
    const { emoji } = req.body;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    if (!emoji) {
      return res.status(400).json({ error: 'Emoji character is required' });
    }

    // Since we support unlimited reaction types, we check if they already reacted with this specific emoji
    const existingReaction = await prisma.emojiReaction.findUnique({
      where: {
        userId_postId_emoji: {
          userId,
          postId,
          emoji,
        }
      }
    });

    if (existingReaction) {
      // Remove reaction if already made
      await prisma.emojiReaction.delete({
        where: {
          userId_postId_emoji: {
            userId,
            postId,
            emoji,
          }
        }
      });
      return res.status(200).json({ message: 'Reaction removed', reacted: false });
    } else {
      // Create reaction
      await prisma.emojiReaction.create({
        data: {
          userId,
          postId,
          emoji,
        }
      });
      return res.status(201).json({ message: 'Reaction added', reacted: true });
    }
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Internal server error during emoji reaction' });
  }
});

export default router;

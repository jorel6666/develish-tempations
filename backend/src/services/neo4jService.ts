import neo4j, { Driver, Session } from 'neo4j-driver';

export class Neo4jService {
  private static driver: Driver | null = null;

  /**
   * Initializes the Neo4j Driver singleton instance.
   */
  public static init(): Driver {
    if (this.driver) {
      return this.driver;
    }

    const uri = process.env.NEO4J_URI || 'bolt://localhost:7687';
    const user = process.env.NEO4J_USER || 'neo4j';
    const password = process.env.NEO4J_PASSWORD || 'after18securepass';

    this.driver = neo4j.driver(uri, neo4j.auth.basic(user, password));
    console.log(`[Neo4jService] Connected to Neo4j at ${uri}`);
    return this.driver;
  }

  /**
   * Closes the Neo4j Driver connection.
   */
  public static async close(): Promise<void> {
    if (this.driver) {
      await this.driver.close();
      this.driver = null;
      console.log('[Neo4jService] Connection closed');
    }
  }

  /**
   * Helper to get an active session.
   */
  private static getSession(): Session {
    const driver = this.init();
    return driver.session();
  }

  /**
   * Syncs a USER node from PostgreSQL to Neo4j, updating properties.
   */
  public static async syncUser(userId: string, properties: Record<string, any> = {}): Promise<void> {
    const session = this.getSession();
    try {
      await session.executeWrite(async (tx) => {
        await tx.run(
          `
          MERGE (u:USER { id: $userId })
          SET u += $properties
          RETURN u
          `,
          { userId, properties }
        );
      });
    } catch (error) {
      console.error(`[Neo4jService] Error syncing user ${userId}:`, error);
      throw error;
    } finally {
      await session.close();
    }
  }

  /**
   * Syncs a POST node from PostgreSQL to Neo4j, updating properties.
   */
  public static async syncPost(postId: string, properties: Record<string, any> = {}): Promise<void> {
    const session = this.getSession();
    try {
      await session.executeWrite(async (tx) => {
        await tx.run(
          `
          MERGE (p:POST { id: $postId })
          SET p += $properties
          RETURN p
          `,
          { postId, properties }
        );
      });
    } catch (error) {
      console.error(`[Neo4jService] Error syncing post ${postId}:`, error);
      throw error;
    } finally {
      await session.close();
    }
  }

  /**
   * Syncs a BOUNTY node from PostgreSQL to Neo4j, updating properties.
   */
  public static async syncBounty(bountyId: string, properties: Record<string, any> = {}): Promise<void> {
    const session = this.getSession();
    try {
      await session.executeWrite(async (tx) => {
        await tx.run(
          `
          MERGE (b:BOUNTY { id: $bountyId })
          SET b += $properties
          RETURN b
          `,
          { bountyId, properties }
        );
      });
    } catch (error) {
      console.error(`[Neo4jService] Error syncing bounty ${bountyId}:`, error);
      throw error;
    } finally {
      await session.close();
    }
  }

  /**
   * Records a user following another user in Neo4j.
   * Stores relationship as USER -[USER_FOLLOWS]-> USER.
   */
  public static async followUser(userId: string, targetId: string): Promise<void> {
    const session = this.getSession();
    try {
      await session.executeWrite(async (tx) => {
        await tx.run(
          `
          MERGE (u1:USER { id: $userId })
          MERGE (u2:USER { id: $targetId })
          MERGE (u1)-[r:USER_FOLLOWS]->(u2)
          SET r.createdAt = datetime()
          RETURN r
          `,
          { userId, targetId }
        );
      });
    } catch (error) {
      console.error(`[Neo4jService] Error following user ${userId} -> ${targetId}:`, error);
      throw error;
    } finally {
      await session.close();
    }
  }

  /**
   * Removes a user following another user in Neo4j.
   */
  public static async unfollowUser(userId: string, targetId: string): Promise<void> {
    const session = this.getSession();
    try {
      await session.executeWrite(async (tx) => {
        await tx.run(
          `
          MATCH (u1:USER { id: $userId })-[r:USER_FOLLOWS]->(u2:USER { id: $targetId })
          DELETE r
          `,
          { userId, targetId }
        );
      });
    } catch (error) {
      console.error(`[Neo4jService] Error unfollowing user ${userId} -> ${targetId}:`, error);
      throw error;
    } finally {
      await session.close();
    }
  }

  /**
   * Records a post like event.
   * Stores relationship as USER -[USER_LIKES]-> POST.
   */
  public static async likePost(userId: string, postId: string): Promise<void> {
    const session = this.getSession();
    try {
      await session.executeWrite(async (tx) => {
        await tx.run(
          `
          MERGE (u:USER { id: $userId })
          MERGE (p:POST { id: $postId })
          MERGE (u)-[r:USER_LIKES]->(p)
          SET r.createdAt = datetime()
          RETURN r
          `,
          { userId, postId }
        );
      });
    } catch (error) {
      console.error(`[Neo4jService] Error liking post ${userId} -> ${postId}:`, error);
      throw error;
    } finally {
      await session.close();
    }
  }

  /**
   * Removes a post like event.
   */
  public static async unlikePost(userId: string, postId: string): Promise<void> {
    const session = this.getSession();
    try {
      await session.executeWrite(async (tx) => {
        await tx.run(
          `
          MATCH (u:USER { id: $userId })-[r:USER_LIKES]->(p:POST { id: $postId })
          DELETE r
          `,
          { userId, postId }
        );
      });
    } catch (error) {
      console.error(`[Neo4jService] Error unliking post ${userId} -> ${postId}:`, error);
      throw error;
    } finally {
      await session.close();
    }
  }

  /**
   * Records a user claiming a bounty.
   * Stores relationship as USER -[USER_CLAIMS]-> BOUNTY.
   */
  public static async claimBounty(userId: string, bountyId: string): Promise<void> {
    const session = this.getSession();
    try {
      await session.executeWrite(async (tx) => {
        await tx.run(
          `
          MERGE (u:USER { id: $userId })
          MERGE (b:BOUNTY { id: $bountyId })
          MERGE (u)-[r:USER_CLAIMS]->(b)
          SET r.createdAt = datetime()
          RETURN r
          `,
          { userId, bountyId }
        );
      });
    } catch (error) {
      console.error(`[Neo4jService] Error claiming bounty ${userId} -> ${bountyId}:`, error);
      throw error;
    } finally {
      await session.close();
    }
  }

  /**
   * Removes a user claiming a bounty.
   */
  public static async unclaimBounty(userId: string, bountyId: string): Promise<void> {
    const session = this.getSession();
    try {
      await session.executeWrite(async (tx) => {
        await tx.run(
          `
          MATCH (u:USER { id: $userId })-[r:USER_CLAIMS]->(b:BOUNTY { id: $bountyId })
          DELETE r
          `,
          { userId, bountyId }
        );
      });
    } catch (error) {
      console.error(`[Neo4jService] Error unclaiming bounty ${userId} -> ${bountyId}:`, error);
      throw error;
    } finally {
      await session.close();
    }
  }

  /**
   * "Friends of Friends" (FoF) recommendation engine.
   * Finds users who are followed by the users that $userId follows,
   * excluding $userId themselves and any users they already follow.
   * Returns recommended user IDs sorted by the number of common/mutual connections.
   */
  public static async getFriendsOfFriendsRecommendations(
    userId: string,
    limit: number = 10
  ): Promise<Array<{ recommendedUserId: string; mutualFollowsCount: number }>> {
    const session = this.getSession();
    try {
      const result = await session.executeRead(async (tx) => {
        return await tx.run(
          `
          MATCH (u:USER { id: $userId })-[:USER_FOLLOWS]->(f:USER)-[:USER_FOLLOWS]->(fof:USER)
          WHERE fof.id <> $userId AND NOT (u)-[:USER_FOLLOWS]->(fof)
          RETURN fof.id AS recommendedUserId, count(f) AS mutualFollowsCount
          ORDER BY mutualFollowsCount DESC, recommendedUserId ASC
          LIMIT toInteger($limit)
          `,
          { userId, limit }
        );
      });

      return result.records.map((record) => ({
        recommendedUserId: record.get('recommendedUserId') as string,
        mutualFollowsCount: record.get('mutualFollowsCount').toNumber() as number,
      }));
    } catch (error) {
      console.error(`[Neo4jService] Error getting recommendations for ${userId}:`, error);
      throw error;
    } finally {
      await session.close();
    }
  }
}
export default Neo4jService;

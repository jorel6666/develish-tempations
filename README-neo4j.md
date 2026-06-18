# Neo4j Social Graph & Infrastructure Integration

This directory contains the Docker Compose infrastructure setup and the Node.js/TypeScript driver service for our Neo4j graph database.

## Architecture & Schema

We model the social network in Neo4j to leverage high-performance graph queries for follows, engagement, and recommendations.

### Graph Schema

- **Nodes**:
  - `(:USER { id: "userId", username: "username", name: "name" })`
  - `(:POST { id: "postId", caption: "caption" })`
  - `(:BOUNTY { id: "bountyId", title: "title" })`

- **Relationships**:
  - `(u1:USER)-[:USER_FOLLOWS]->(u2:USER)`
  - `(u:USER)-[:USER_LIKES]->(p:POST)`
  - `(u:USER)-[:USER_CLAIMS]->(b:BOUNTY)`

---

## Infrastructure (Docker Compose)

The multi-container configuration is defined in `docker-compose.yml` in the root directory. It runs:
1. **PostgreSQL 15** (Port `5432`): Core relational database.
2. **Redis 7** (Port `6379`): Cache and real-time pub/sub layer.
3. **Neo4j 5 Community** (Ports `7474` for Browser console, `7687` for Bolt protocol): Graph Database.
4. **MinIO** (Ports `9000` for API, `9001` for Console): Self-hosted S3-compatible media storage.

To start the infrastructure:
```bash
sudo docker compose up -d
```

---

## Neo4j TypeScript Service

The Neo4j Service is implemented in TypeScript under `backend/src/services/neo4jService.ts`.

It provides:
- **Prisma/PostgreSQL Sync Helpers**:
  - `syncUser(userId, properties)`: Updates or merges a user node with Postgres fields.
  - `syncPost(postId, properties)`: Updates or merges a post node with Postgres fields.
  - `syncBounty(bountyId, properties)`: Updates or merges a bounty node with Postgres fields.
- **Social Graph Actions**:
  - `followUser(userId, targetId)`: Establishes a follow connection.
  - `unfollowUser(userId, targetId)`: Deletes a follow connection.
  - `likePost(userId, postId)`: Establishes a post like.
  - `unlikePost(userId, postId)`: Deletes a post like.
  - `claimBounty(userId, bountyId)`: Establishes a bounty claim.
  - `unclaimBounty(userId, bountyId)`: Deletes a bounty claim.
- **"Friends of Friends" (FoF) Recommendation Algorithm**:
  - `getFriendsOfFriendsRecommendations(userId, limit)`: Uses a high-performance Cypher query to recommend new users to follow.

### Cypher Recommendation Query
```cypher
MATCH (u:USER { id: $userId })-[:USER_FOLLOWS]->(f:USER)-[:USER_FOLLOWS]->(fof:USER)
WHERE fof.id <> $userId AND NOT (u)-[:USER_FOLLOWS]->(fof)
RETURN fof.id AS recommendedUserId, count(f) AS mutualFollowsCount
ORDER BY mutualFollowsCount DESC, recommendedUserId ASC
LIMIT toInteger($limit)
```

---

## Validation & Testing

A JavaScript validation test script is available at `test-neo4j.js`. It runs end-to-end integration tests using the live Neo4j container.

To run the validation test:
1. Make sure the Docker services are running: `sudo docker compose up -d`
2. Install the driver dependency: `npm install`
3. Run the test: `node test-neo4j.js`

### Expected Output
```text
Connecting to Neo4j at bolt://localhost:7687...
Cleaning database for test...
Creating users (Alice, Bob, Charlie, Dave, Eve)...
Establishing follow relationships...
Creating posts and recording likes...
Creating bounties and recording claims...

--- Testing Friends of Friends Recommendations for Alice ---
Recommendations found:
- Recommended User ID: usr_dave, Name: Dave, Mutual Follows: 2
- Recommended User ID: usr_eve, Name: Eve, Mutual Follows: 1

Testing Unfollow...
Is Alice following Bob still? false

All test sequences finished successfully and passed!
```

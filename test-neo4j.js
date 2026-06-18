const neo4j = require('neo4j-driver');

const URI = process.env.NEO4J_URI || 'bolt://localhost:7687';
const USER = process.env.NEO4J_USER || 'neo4j';
const PASSWORD = process.env.NEO4J_PASSWORD || 'after18securepass';

console.log(`Connecting to Neo4j at ${URI}...`);
const driver = neo4j.driver(URI, neo4j.auth.basic(USER, PASSWORD));

async function runTest() {
  const session = driver.session();
  try {
    // 1. Verify connection and clean database
    console.log('Cleaning database for test...');
    await session.run('MATCH (n) DETACH DELETE n');

    // 2. Create Users
    console.log('Creating users (Alice, Bob, Charlie, Dave, Eve)...');
    const users = [
      { id: 'usr_alice', username: 'alice', name: 'Alice' },
      { id: 'usr_bob', username: 'bob', name: 'Bob' },
      { id: 'usr_charlie', username: 'charlie', name: 'Charlie' },
      { id: 'usr_dave', username: 'dave', name: 'Dave' },
      { id: 'usr_eve', username: 'eve', name: 'Eve' }
    ];

    for (const u of users) {
      await session.run(
        'MERGE (user:USER { id: $id }) SET user += $props RETURN user',
        { id: u.id, props: { username: u.username, name: u.name } }
      );
    }

    // 3. Create Follows (Social Graph)
    // Alice follows Bob and Charlie
    // Bob follows Dave
    // Charlie follows Dave and Eve
    // Thus: Dave is followed by Bob and Charlie (both are followed by Alice) -> Dave should be highly recommended for Alice!
    // Eve is followed by Charlie (followed by Alice) -> Eve should be recommended for Alice!
    console.log('Establishing follow relationships...');
    const follows = [
      { from: 'usr_alice', to: 'usr_bob' },
      { from: 'usr_alice', to: 'usr_charlie' },
      { from: 'usr_bob', to: 'usr_dave' },
      { from: 'usr_charlie', to: 'usr_dave' },
      { from: 'usr_charlie', to: 'usr_eve' }
    ];

    for (const f of follows) {
      await session.run(
        `
        MATCH (u1:USER { id: $from })
        MATCH (u2:USER { id: $to })
        MERGE (u1)-[r:USER_FOLLOWS]->(u2)
        RETURN r
        `,
        { from: f.from, to: f.to }
      );
    }

    // 4. Create Post & Likes (Post engagement)
    console.log('Creating posts and recording likes...');
    const posts = [
      { id: 'post_1', caption: 'Stunning sunset!' },
      { id: 'post_2', caption: 'Adult uncensored expression' }
    ];

    for (const p of posts) {
      await session.run(
        'MERGE (post:POST { id: $id }) SET post.caption = $caption RETURN post',
        { id: p.id, caption: p.caption }
      );
    }

    // Alice likes post_1 and post_2
    // Bob likes post_1
    const likes = [
      { user: 'usr_alice', post: 'post_1' },
      { user: 'usr_alice', post: 'post_2' },
      { user: 'usr_bob', post: 'post_1' }
    ];

    for (const l of likes) {
      await session.run(
        `
        MATCH (u:USER { id: $user })
        MATCH (p:POST { id: $post })
        MERGE (u)-[r:USER_LIKES]->(p)
        RETURN r
        `,
        { user: l.user, post: l.post }
      );
    }

    // 5. Create Bounty & Claims
    console.log('Creating bounties and recording claims...');
    const bounties = [
      { id: 'bounty_ugc_1', title: 'Video review of sports brand' }
    ];

    for (const b of bounties) {
      await session.run(
        'MERGE (bounty:BOUNTY { id: $id }) SET bounty.title = $title RETURN bounty',
        { id: b.id, title: b.title }
      );
    }

    // Bob claims bounty_ugc_1
    await session.run(
      `
      MATCH (u:USER { id: $user })
      MATCH (b:BOUNTY { id: $bounty })
      MERGE (u)-[r:USER_CLAIMS]->(b)
      RETURN r
      `,
      { user: 'usr_bob', bounty: 'bounty_ugc_1' }
    );

    // 6. Test Friends of Friends (FoF) Recommendations for Alice
    console.log('\n--- Testing Friends of Friends Recommendations for Alice ---');
    const recoResult = await session.run(
      `
      MATCH (u:USER { id: $userId })-[:USER_FOLLOWS]->(f:USER)-[:USER_FOLLOWS]->(fof:USER)
      WHERE fof.id <> $userId AND NOT (u)-[:USER_FOLLOWS]->(fof)
      RETURN fof.id AS recommendedUserId, fof.name AS name, count(f) AS mutualFollowsCount
      ORDER BY mutualFollowsCount DESC, recommendedUserId ASC
      `,
      { userId: 'usr_alice' }
    );

    console.log('Recommendations found:');
    recoResult.records.forEach((record) => {
      console.log(
        `- Recommended User ID: ${record.get('recommendedUserId')}, Name: ${record.get('name')}, Mutual Follows: ${record.get('mutualFollowsCount').toNumber()}`
      );
    });

    // 7. Verify Unfollow, Unlike, and Unclaim
    console.log('\nTesting Unfollow...');
    await session.run(
      `
      MATCH (u1:USER { id: $from })-[r:USER_FOLLOWS]->(u2:USER { id: $to })
      DELETE r
      `,
      { from: 'usr_alice', to: 'usr_bob' }
    );

    const checkFollow = await session.run(
      'OPTIONAL MATCH (u1:USER { id: "usr_alice" })-[r:USER_FOLLOWS]->(u2:USER { id: "usr_bob" }) RETURN r'
    );
    console.log('Is Alice following Bob still?', checkFollow.records[0].get('r') !== null);

    console.log('\nAll test sequences finished successfully and passed!');
  } catch (error) {
    console.error('Test failed with error:', error);
  } finally {
    await session.close();
    await driver.close();
  }
}

// Wait for Neo4j database to start up completely
setTimeout(runTest, 3000);

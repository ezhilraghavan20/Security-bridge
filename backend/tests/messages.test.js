const request = require('supertest');
const { app } = require('../server');
const { seedTwoOrgs, authHeader } = require('./helpers');

describe('Messages', () => {
  async function createIncident(user) {
    const res = await request(app)
      .post('/api/incidents')
      .set(authHeader(user))
      .send({ title: 'Joint IR', description: 'Testing messages', severity: 'medium' });
    return res.body.incident;
  }

  test('returns empty message history for a new incident', async () => {
    const { alphaAdmin } = await seedTwoOrgs();
    const incident = await createIncident(alphaAdmin);

    const res = await request(app)
      .get(`/api/messages/${incident.id}`)
      .set(authHeader(alphaAdmin));

    expect(res.status).toBe(200);
    expect(res.body.messages).toEqual([]);
  });

  test('returns 404 when fetching messages for an incident not belonging to the org', async () => {
    const orgsA = await seedTwoOrgs();
    const orgsB = await seedTwoOrgs();

    const incident = await createIncident(orgsA.alphaAdmin);

    const res = await request(app)
      .get(`/api/messages/${incident.id}`)
      .set(authHeader(orgsB.alphaAdmin));

    expect(res.status).toBe(404);
  });

  test('unauthenticated request to message history is rejected', async () => {
    const { alphaAdmin } = await seedTwoOrgs();
    const incident = await createIncident(alphaAdmin);

    const res = await request(app).get(`/api/messages/${incident.id}`);
    expect(res.status).toBe(401);
  });

  test('returns 404 for a completely nonexistent incident id', async () => {
    const { alphaAdmin } = await seedTwoOrgs();

    const res = await request(app)
      .get('/api/messages/00000000-0000-0000-0000-000000000000')
      .set(authHeader(alphaAdmin));

    expect(res.status).toBe(404);
  });
});

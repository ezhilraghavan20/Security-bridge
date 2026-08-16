const request = require('supertest');
const { app } = require('../server');
const { seedTwoOrgs, authHeader } = require('./helpers');

describe('Incidents', () => {
  test('creates a joint incident visible to both orgs', async () => {
    const { alphaAdmin, bravoAdmin } = await seedTwoOrgs();

    const create = await request(app)
      .post('/api/incidents')
      .set(authHeader(alphaAdmin))
      .send({ title: 'Coordinated phishing campaign', description: 'Targeting both orgs', severity: 'high' });

    expect(create.status).toBe(201);
    expect(create.body.incident.origin_org_id).toBe(alphaAdmin.org_id);

    const alphaView = await request(app).get('/api/incidents').set(authHeader(alphaAdmin));
    expect(alphaView.body.incidents.find((i) => i.id === create.body.incident.id)).toBeTruthy();

    const bravoView = await request(app).get('/api/incidents').set(authHeader(bravoAdmin));
    expect(bravoView.body.incidents.find((i) => i.id === create.body.incident.id)).toBeTruthy();
  });

  test('unauthenticated request cannot list incidents', async () => {
    const res = await request(app).get('/api/incidents');
    expect(res.status).toBe(401);
  });

  test('updates incident status and both orgs see the change', async () => {
    const { alphaAdmin, bravoAdmin } = await seedTwoOrgs();

    const create = await request(app)
      .post('/api/incidents')
      .set(authHeader(alphaAdmin))
      .send({ title: 'Lateral movement detected', description: 'Suspicious', severity: 'critical' });

    const update = await request(app)
      .patch(`/api/incidents/${create.body.incident.id}/status`)
      .set(authHeader(bravoAdmin))
      .send({ status: 'investigating' });

    expect(update.status).toBe(200);
    expect(update.body.incident.status).toBe('investigating');

    const alphaView = await request(app).get('/api/incidents').set(authHeader(alphaAdmin));
    const incident = alphaView.body.incidents.find((i) => i.id === create.body.incident.id);
    expect(incident.status).toBe('investigating');
  });

  test('rejects an invalid status value', async () => {
    const { alphaAdmin } = await seedTwoOrgs();

    const create = await request(app)
      .post('/api/incidents')
      .set(authHeader(alphaAdmin))
      .send({ title: 'Test', description: 'Test', severity: 'low' });

    const res = await request(app)
      .patch(`/api/incidents/${create.body.incident.id}/status`)
      .set(authHeader(alphaAdmin))
      .send({ status: 'deleted' });

    expect(res.status).toBe(400);
  });

  test('returns 404 for an incident that does not belong to the requesting org', async () => {
    const orgsA = await seedTwoOrgs();
    const orgsB = await seedTwoOrgs();

    // orgsB are a completely separate pair — they share no incidents with orgsA
    const create = await request(app)
      .post('/api/incidents')
      .set(authHeader(orgsA.alphaAdmin))
      .send({ title: 'Internal only', description: 'Private', severity: 'medium' });

    // An admin from an unrelated seeded org pair tries to view it
    const res = await request(app)
      .get(`/api/incidents/${create.body.incident.id}`)
      .set(authHeader(orgsB.alphaAdmin));

    expect(res.status).toBe(404);
  });

  test('rejects incident creation with missing required fields', async () => {
    const { alphaAdmin } = await seedTwoOrgs();

    const res = await request(app)
      .post('/api/incidents')
      .set(authHeader(alphaAdmin))
      .send({ title: 'No description or severity' });

    expect(res.status).toBe(400);
  });
});

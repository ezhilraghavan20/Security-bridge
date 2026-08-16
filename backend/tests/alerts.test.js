const request = require('supertest');
const { app } = require('../server');
const { seedTwoOrgs, authHeader } = require('./helpers');

describe('Alerts — cross-org visibility', () => {
  test('a private alert is invisible to the partner org', async () => {
    const { alphaAnalyst, bravoAdmin } = await seedTwoOrgs();

    const create = await request(app)
      .post('/api/alerts')
      .set(authHeader(alphaAnalyst))
      .send({ title: 'Suspicious login', description: 'internal-only', severity: 'medium', shared: false });
    expect(create.status).toBe(201);

    const bravoView = await request(app).get('/api/alerts').set(authHeader(bravoAdmin));
    expect(bravoView.status).toBe(200);
    expect(bravoView.body.alerts.find((a) => a.id === create.body.alert.id)).toBeUndefined();
  });

  test('a shared alert becomes visible to the partner org', async () => {
    const { alphaAnalyst, bravoAdmin } = await seedTwoOrgs();

    const create = await request(app)
      .post('/api/alerts')
      .set(authHeader(alphaAnalyst))
      .send({ title: 'C2 beacon detected', description: 'shared IOC', severity: 'high', shared: true });
    expect(create.status).toBe(201);

    const bravoView = await request(app).get('/api/alerts').set(authHeader(bravoAdmin));
    expect(bravoView.body.alerts.find((a) => a.id === create.body.alert.id)).toBeTruthy();
  });

  test('only the owning org can toggle sharing on an alert', async () => {
    const { alphaAnalyst, bravoAdmin } = await seedTwoOrgs();

    const create = await request(app)
      .post('/api/alerts')
      .set(authHeader(alphaAnalyst))
      .send({ title: 'Port scan', description: 'internal', severity: 'low', shared: false });

    const forbidden = await request(app)
      .patch(`/api/alerts/${create.body.alert.id}/share`)
      .set(authHeader(bravoAdmin))
      .send({ shared: true });

    expect(forbidden.status).toBe(403);
  });

  test('rejects an alert with an invalid severity', async () => {
    const { alphaAnalyst } = await seedTwoOrgs();

    const res = await request(app)
      .post('/api/alerts')
      .set(authHeader(alphaAnalyst))
      .send({ title: 'Bad severity', description: 'x', severity: 'apocalyptic' });

    expect(res.status).toBe(400);
  });
});

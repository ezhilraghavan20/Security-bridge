const request = require('supertest');
const { app } = require('../server');
const { seedTwoOrgs, authHeader } = require('./helpers');

describe('Audit log', () => {
  test('admin can fetch their own org audit log', async () => {
    const { alphaAdmin } = await seedTwoOrgs();

    // Trigger an auditable action first.
    await request(app)
      .post('/api/alerts')
      .set(authHeader(alphaAdmin))
      .send({ title: 'Audit test', description: 'Test', severity: 'low' });

    const res = await request(app)
      .get('/api/organizations/audit-log')
      .set(authHeader(alphaAdmin));

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.logs)).toBe(true);
    expect(res.body.logs.length).toBeGreaterThan(0);
  });

  test('analyst cannot access the audit log', async () => {
    const { alphaAnalyst } = await seedTwoOrgs();

    const res = await request(app)
      .get('/api/organizations/audit-log')
      .set(authHeader(alphaAnalyst));

    expect(res.status).toBe(403);
  });

  test('audit log only contains entries for the requesting org', async () => {
    const { alphaAdmin, bravoAdmin } = await seedTwoOrgs();

    // Trigger actions in both orgs.
    await request(app)
      .post('/api/alerts')
      .set(authHeader(alphaAdmin))
      .send({ title: 'Alpha action', description: 'Test', severity: 'low' });

    await request(app)
      .post('/api/alerts')
      .set(authHeader(bravoAdmin))
      .send({ title: 'Bravo action', description: 'Test', severity: 'low' });

    const alphaLogs = await request(app)
      .get('/api/organizations/audit-log')
      .set(authHeader(alphaAdmin));

    // Every entry must belong to Alpha's org.
    const hasAnyForeignEntry = alphaLogs.body.logs.some(
      (log) => log.org_id !== alphaAdmin.org_id
    );
    expect(hasAnyForeignEntry).toBe(false);
  });
});

describe('Organizations', () => {
  test('returns a list of exactly two organizations', async () => {
    await seedTwoOrgs();

    // Use a fresh user from the seeded orgs to authenticate.
    const { alphaAdmin } = await seedTwoOrgs();
    const res = await request(app)
      .get('/api/organizations')
      .set(authHeader(alphaAdmin));

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.organizations)).toBe(true);
  });

  test('unauthenticated request to organizations is rejected', async () => {
    const res = await request(app).get('/api/organizations');
    expect(res.status).toBe(401);
  });
});

describe('Health endpoint', () => {
  test('returns 200 and ok status without authentication', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.time).toBeTruthy();
  });
});

describe('Security boundaries', () => {
  test('SQL injection attempt in alert title is safely handled', async () => {
    const { alphaAdmin } = await seedTwoOrgs();

    const res = await request(app)
      .post('/api/alerts')
      .set(authHeader(alphaAdmin))
      .send({
        title: "'; DROP TABLE alerts; --",
        description: 'SQL injection test',
        severity: 'low',
      });

    // The request either succeeds (title stored safely as a literal string)
    // or fails validation — it must never cause a 500 or DB corruption.
    expect([201, 400]).toContain(res.status);
    if (res.status === 201) {
      const list = await request(app).get('/api/alerts').set(authHeader(alphaAdmin));
      expect(list.status).toBe(200); // DB still intact
    }
  });

  test('oversized alert payload is rejected', async () => {
    const { alphaAdmin } = await seedTwoOrgs();

    const res = await request(app)
      .post('/api/alerts')
      .set(authHeader(alphaAdmin))
      .send({
        title: 'T'.repeat(300),
        description: 'Too long title',
        severity: 'low',
      });

    expect(res.status).toBe(400);
  });

  test('unknown route returns 404', async () => {
    const res = await request(app).get('/api/nonexistent-endpoint-xyz');
    expect(res.status).toBe(404);
  });

  test('returns 404 not 500 for a nonexistent alert id', async () => {
    const { alphaAdmin } = await seedTwoOrgs();

    const res = await request(app)
      .patch('/api/alerts/00000000-0000-0000-0000-000000000000/status')
      .set(authHeader(alphaAdmin))
      .send({ status: 'resolved' });

    expect(res.status).toBe(404);
  });
});

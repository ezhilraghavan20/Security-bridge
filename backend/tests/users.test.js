const request = require('supertest');
const { app } = require('../server');
const { seedTwoOrgs, authHeader } = require('./helpers');

describe('User management', () => {
  test('admin can create a user in their own org', async () => {
    const { alphaAdmin } = await seedTwoOrgs();

    const res = await request(app)
      .post('/api/users')
      .set(authHeader(alphaAdmin))
      .send({ email: 'new.analyst@alpha.example', role: 'analyst' });

    expect(res.status).toBe(201);
    expect(res.body.user.email).toBe('new.analyst@alpha.example');
    expect(res.body.tempPassword).toBeTruthy();
  });

  test('a non-admin analyst cannot create users', async () => {
    const { alphaAnalyst } = await seedTwoOrgs();

    const res = await request(app)
      .post('/api/users')
      .set(authHeader(alphaAnalyst))
      .send({ email: 'x@alpha.example', role: 'analyst' });

    expect(res.status).toBe(403);
  });

  test('admin cannot see or manage the partner org\'s users', async () => {
    const { alphaAdmin, bravoAdmin } = await seedTwoOrgs();

    const created = await request(app)
      .post('/api/users')
      .set(authHeader(bravoAdmin))
      .send({ email: 'bravo.only@bravo.example', role: 'analyst' });

    const alphaList = await request(app).get('/api/users').set(authHeader(alphaAdmin));
    expect(alphaList.body.users.find((u) => u.id === created.body.user.id)).toBeUndefined();

    const deactivateAttempt = await request(app)
      .patch(`/api/users/${created.body.user.id}/deactivate`)
      .set(authHeader(alphaAdmin));
    expect(deactivateAttempt.status).toBe(404);
  });

  test('admin cannot deactivate their own account', async () => {
    const { alphaAdmin } = await seedTwoOrgs();

    const res = await request(app)
      .patch(`/api/users/${alphaAdmin.id}/deactivate`)
      .set(authHeader(alphaAdmin));

    expect(res.status).toBe(400);
  });

  test('a deactivated user cannot log in', async () => {
    const { alphaAdmin } = await seedTwoOrgs();

    const created = await request(app)
      .post('/api/users')
      .set(authHeader(alphaAdmin))
      .send({ email: 'temp.user@alpha.example', role: 'analyst' });

    await request(app).patch(`/api/users/${created.body.user.id}/deactivate`).set(authHeader(alphaAdmin));

    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'temp.user@alpha.example', password: created.body.tempPassword });

    expect(login.status).toBe(401);
  });

  test('a newly created user is flagged to change their temp password', async () => {
    const { alphaAdmin } = await seedTwoOrgs();

    const created = await request(app)
      .post('/api/users')
      .set(authHeader(alphaAdmin))
      .send({ email: 'flagged@alpha.example', role: 'analyst' });

    expect(created.body.user.force_password_change).toBe(1);
  });

  test('self-service password change rejects a weak new password', async () => {
    const { alphaAdmin, password } = await seedTwoOrgs();

    const res = await request(app)
      .patch('/api/users/me/password')
      .set(authHeader(alphaAdmin))
      .send({ currentPassword: password, newPassword: 'short1' });

    expect(res.status).toBe(400);
  });

  test('self-service password change succeeds with a strong password and clears the force-change flag', async () => {
    const { alphaAdmin, password } = await seedTwoOrgs();

    const res = await request(app)
      .patch('/api/users/me/password')
      .set(authHeader(alphaAdmin))
      .send({ currentPassword: password, newPassword: 'Str0ng!Passphrase' });

    expect(res.status).toBe(200);

    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: alphaAdmin.email, password: 'Str0ng!Passphrase' });
    expect(login.status).toBe(200);
    expect(login.body.user.force_password_change).toBe(0);
  });

  test('a user with a pending forced password change is blocked from other routes until they change it', async () => {
    const { alphaAdmin } = await seedTwoOrgs();

    const created = await request(app)
      .post('/api/users')
      .set(authHeader(alphaAdmin))
      .send({ email: 'must.change@alpha.example', role: 'analyst' });

    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'must.change@alpha.example', password: created.body.tempPassword });
    expect(login.status).toBe(200);

    const newUserAuth = { Authorization: `Bearer ${login.body.accessToken}` };

    // Blocked from ordinary API access while the flag is set.
    const blocked = await request(app).get('/api/alerts').set(newUserAuth);
    expect(blocked.status).toBe(403);
    expect(blocked.body.code).toBe('PASSWORD_CHANGE_REQUIRED');

    // The password-change route itself must remain reachable.
    const change = await request(app)
      .patch('/api/users/me/password')
      .set(newUserAuth)
      .send({ currentPassword: created.body.tempPassword, newPassword: 'Br4nd-New-Passphrase' });
    expect(change.status).toBe(200);

    // Old sessions are revoked by the password change, so re-authenticate.
    const reLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'must.change@alpha.example', password: 'Br4nd-New-Passphrase' });
    expect(reLogin.status).toBe(200);

    const unblocked = await request(app)
      .get('/api/alerts')
      .set({ Authorization: `Bearer ${reLogin.body.accessToken}` });
    expect(unblocked.status).toBe(200);
  });
});

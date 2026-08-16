const request = require('supertest');
const { app } = require('../server');
const { seedTwoOrgs, PASSWORD } = require('./helpers');

describe('Auth', () => {
  test('logs in with valid credentials and returns tokens + user', async () => {
    const { alphaAdmin } = await seedTwoOrgs();

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: alphaAdmin.email, password: PASSWORD });

    expect(res.status).toBe(200);
    expect(res.body.accessToken).toBeTruthy();
    expect(res.body.refreshToken).toBeTruthy();
    expect(res.body.user.email).toBe(alphaAdmin.email);
    expect(res.body.user.password_hash).toBeUndefined();
  });

  test('rejects an invalid password with a generic error', async () => {
    const { alphaAdmin } = await seedTwoOrgs();

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: alphaAdmin.email, password: 'WrongPassword1!' });

    expect(res.status).toBe(401);
    expect(res.body.error).toBe('Invalid email or password');
  });

  test('rejects an unknown email with the same generic error (no user enumeration)', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@nowhere.example', password: 'WrongPassword1!' });

    expect(res.status).toBe(401);
    expect(res.body.error).toBe('Invalid email or password');
  });

  test('blocks access to a protected route without a token', async () => {
    const res = await request(app).get('/api/alerts');
    expect(res.status).toBe(401);
  });

  test('blocks access with a malformed/garbage token', async () => {
    const res = await request(app).get('/api/alerts').set('Authorization', 'Bearer not-a-real-token');
    expect(res.status).toBe(401);
  });

  test('refresh token rotates and rejects reuse of the old token', async () => {
    const { alphaAdmin } = await seedTwoOrgs();
    const login = await request(app).post('/api/auth/login').send({ email: alphaAdmin.email, password: PASSWORD });

    const first = await request(app).post('/api/auth/refresh').send({ refreshToken: login.body.refreshToken });
    expect(first.status).toBe(200);
    expect(first.body.accessToken).toBeTruthy();
    expect(first.body.refreshToken).toBeTruthy();
    expect(first.body.refreshToken).not.toBe(login.body.refreshToken);

    // The new refresh token works.
    const second = await request(app).post('/api/auth/refresh').send({ refreshToken: first.body.refreshToken });
    expect(second.status).toBe(200);

    // Reusing the original (now-rotated-out) refresh token is rejected —
    // and because reuse implies possible theft, it also burns the
    // second/newer token too (every session for the user is revoked).
    const reuse = await request(app).post('/api/auth/refresh').send({ refreshToken: login.body.refreshToken });
    expect(reuse.status).toBe(401);

    const afterReuse = await request(app).post('/api/auth/refresh').send({ refreshToken: second.body.refreshToken });
    expect(afterReuse.status).toBe(401);
  });

  test('logout revokes refresh tokens', async () => {
    const { alphaAdmin } = await seedTwoOrgs();
    const login = await request(app).post('/api/auth/login').send({ email: alphaAdmin.email, password: PASSWORD });

    const logout = await request(app).post('/api/auth/logout').set('Authorization', `Bearer ${login.body.accessToken}`);
    expect(logout.status).toBe(200);

    const refreshAfterLogout = await request(app).post('/api/auth/refresh').send({ refreshToken: login.body.refreshToken });
    expect(refreshAfterLogout.status).toBe(401);
  });
});

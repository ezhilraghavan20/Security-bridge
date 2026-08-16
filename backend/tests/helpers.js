const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');

const Organization = require('../models/Organization');
const User = require('../models/User');
const { signAccessToken } = require('../utils/tokens');

const PASSWORD = 'ChangeMe123!';

/** Creates both tenant orgs and one admin + one analyst user per org. */
async function seedTwoOrgs() {
  const passwordHash = await bcrypt.hash(PASSWORD, 4); // low cost factor: tests only

  const alpha = Organization.create({ id: uuidv4(), name: `Org Alpha ${uuidv4().slice(0, 4)}` });
  const bravo = Organization.create({ id: uuidv4(), name: `Org Bravo ${uuidv4().slice(0, 4)}` });

  const alphaAdmin = User.create({ id: uuidv4(), orgId: alpha.id, email: `admin-${uuidv4()}@alpha.example`, passwordHash, role: 'admin' });
  const alphaAnalyst = User.create({ id: uuidv4(), orgId: alpha.id, email: `analyst-${uuidv4()}@alpha.example`, passwordHash, role: 'analyst' });
  const bravoAdmin = User.create({ id: uuidv4(), orgId: bravo.id, email: `admin-${uuidv4()}@bravo.example`, passwordHash, role: 'admin' });

  return { alpha, bravo, alphaAdmin, alphaAnalyst, bravoAdmin, password: PASSWORD };
}

function authHeader(user) {
  const token = signAccessToken(user);
  return { Authorization: `Bearer ${token}` };
}

module.exports = { seedTwoOrgs, authHeader, PASSWORD };

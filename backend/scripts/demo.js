/**
 * demo.js — Seeds two realistic organizations with a full set of demo
 * data: alerts at every severity, shared and private IOCs, joint incidents
 * at different stages, and a pre-populated chat history, so a first-time
 * evaluator can open the app and see every feature working immediately,
 * without having to manually create anything.
 *
 * Usage:
 *   node scripts/demo.js
 *
 * Safe to run multiple times — uses INSERT OR IGNORE.
 * Run AFTER the basic seed (npm run seed) or standalone on a fresh DB.
 */

require('dotenv').config();
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const db = require('../config/db');

const DEMO_PASSWORD = process.env.SEED_PASSWORD || 'ChangeMe123!';

// ── helpers ──────────────────────────────────────────────────────────────────

function upsertOrg(name) {
  const existing = db.prepare('SELECT * FROM organizations WHERE name = ?').get(name);
  if (existing) return existing;
  const id = uuidv4();
  db.prepare('INSERT OR IGNORE INTO organizations (id, name) VALUES (?, ?)').run(id, name);
  return db.prepare('SELECT * FROM organizations WHERE name = ?').get(name);
}

function upsertUser(orgId, email, role, passwordHash) {
  const existing = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (existing) return existing;
  const id = uuidv4();
  db.prepare(`
    INSERT OR IGNORE INTO users (id, org_id, email, password_hash, role, force_password_change)
    VALUES (?, ?, ?, ?, ?, 0)
  `).run(id, orgId, email, passwordHash, role);
  return db.prepare('SELECT * FROM users WHERE email = ?').get(email);
}

function createAlert({ orgId, createdBy, title, description, severity, iocType, iocValue, shared, status }) {
  const id = uuidv4();
  db.prepare(`
    INSERT OR IGNORE INTO alerts
      (id, org_id, created_by, title, description, severity, ioc_type, ioc_value, shared, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, orgId, createdBy, title, description, severity, iocType || null, iocValue || null, shared ? 1 : 0, status || 'open');
  return db.prepare('SELECT * FROM alerts WHERE id = ?').get(id);
}

function createIncident({ title, description, severity, status, originOrgId, partnerOrgId, createdBy }) {
  const id = uuidv4();
  db.prepare(`
    INSERT OR IGNORE INTO incidents
      (id, title, description, severity, status, origin_org_id, partner_org_id, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, title, description, severity, status || 'open', originOrgId, partnerOrgId, createdBy);
  return db.prepare('SELECT * FROM incidents WHERE id = ?').get(id);
}

function createMessage({ incidentId, senderId, orgId, content }) {
  const id = uuidv4();
  db.prepare(`
    INSERT OR IGNORE INTO messages (id, incident_id, sender_id, org_id, content)
    VALUES (?, ?, ?, ?, ?)
  `).run(id, incidentId, senderId, orgId, content);
}

// ── main ─────────────────────────────────────────────────────────────────────

async function main() {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);

  // Organizations — realistic names for a finance + tech partnership
  const alpha = upsertOrg('Apex Financial Services');
  const bravo = upsertOrg('Nexus Technology Group');

  // Users — two per org so you can demo both sides simultaneously
  const alphaAdmin    = upsertUser(alpha.id, 'admin@apex.demo',     'admin',   passwordHash);
  const alphaAnalyst  = upsertUser(alpha.id, 'analyst@apex.demo',   'analyst', passwordHash);
  const bravoAdmin    = upsertUser(bravo.id, 'admin@nexus.demo',    'admin',   passwordHash);
  const bravoAnalyst  = upsertUser(bravo.id, 'analyst@nexus.demo',  'analyst', passwordHash);

  // ── Alerts ──────────────────────────────────────────────────────────────────

  // Critical — shared C2 beacon
  createAlert({
    orgId: alpha.id, createdBy: alphaAnalyst.id,
    title: 'Active C2 beacon — Cobalt Strike',
    description: 'Endpoint APC-WS-047 is beaconing to an external IP every 60s using HTTPS with an unusual JA3 fingerprint consistent with Cobalt Strike malleable C2. Memory scan confirms injected shellcode.',
    severity: 'critical', shared: true, status: 'investigating',
    iocType: 'ip', iocValue: '185.220.101.47',
  });

  // Critical — shared ransomware precursor
  createAlert({
    orgId: bravo.id, createdBy: bravoAdmin.id,
    title: 'Ransomware precursor — credential harvester on file server',
    description: 'LSASS dump detected on NTX-FS-003 via ProcDump executed by a service account. Lateral movement observed to two additional hosts. Pattern consistent with pre-ransomware staging.',
    severity: 'critical', shared: true, status: 'open',
    iocType: 'hash', iocValue: 'a3f1c2d7e8b94a1d6f2e3c4b5a6d7e8f9c0b1a2d3e4f5a6b7c8d9e0f1a2b3c4',
  });

  // High — shared phishing campaign
  createAlert({
    orgId: alpha.id, createdBy: alphaAdmin.id,
    title: 'Targeted spear-phishing campaign — both orgs impersonated',
    description: 'Finance team received 14 emails impersonating the CFO requesting urgent wire transfers. Domain apexfinancial-secure.net registered 3 days ago. Sharing because sender infrastructure appears to be targeting multiple financial sector orgs.',
    severity: 'high', shared: true, status: 'investigating',
    iocType: 'domain', iocValue: 'apexfinancial-secure.net',
  });

  // High — shared suspicious outbound
  createAlert({
    orgId: bravo.id, createdBy: bravoAnalyst.id,
    title: 'Anomalous outbound data transfer — 22GB to cloud storage',
    description: 'DLP alert triggered on developer workstation NTX-DEV-012. 22GB transferred to an unmanaged Mega.nz account over 4 hours overnight. User is currently on leave. Possible insider threat or compromised credential.',
    severity: 'high', shared: true, status: 'open',
    iocType: 'domain', iocValue: 'mega.nz',
  });

  // Medium — shared brute force
  createAlert({
    orgId: alpha.id, createdBy: alphaAnalyst.id,
    title: 'SSH brute-force from TOR exit node',
    description: 'Auth logs show 4,200 failed SSH attempts against DMZ host APC-DMZ-001 over 6 hours from a known TOR exit node. No successful authentication. Sharing IOC for partner awareness.',
    severity: 'medium', shared: true, status: 'resolved',
    iocType: 'ip', iocValue: '23.129.64.190',
  });

  // Medium — private internal only
  createAlert({
    orgId: alpha.id, createdBy: alphaAdmin.id,
    title: '[INTERNAL] Misconfigured S3 bucket — customer PII exposed',
    description: 'Security audit found an S3 bucket with public read access containing customer PII. Bucket has been secured. Internal remediation in progress. Not sharing pending legal review.',
    severity: 'medium', shared: false, status: 'investigating',
  });

  // Low — shared IOC
  createAlert({
    orgId: bravo.id, createdBy: bravoAnalyst.id,
    title: 'Cryptominer detected on cloud instance',
    description: 'AWS GuardDuty flagged NTX-EC2-prod-07 for cryptocurrency mining activity. Instance isolated. Likely via unpatched Log4Shell on a legacy Java service. Sharing miner hash.',
    severity: 'low', shared: true, status: 'resolved',
    iocType: 'hash', iocValue: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
  });

  // Low — private noise
  createAlert({
    orgId: bravo.id, createdBy: bravoAnalyst.id,
    title: '[INTERNAL] Port scan from internal host — false positive',
    description: 'Vulnerability scanner NTX-VS-001 ran an unscheduled scan due to a cron misconfiguration. All alerts from this source between 02:00–04:00 UTC on the 14th are false positives.',
    severity: 'low', shared: false, status: 'false_positive',
  });

  // ── Incidents ────────────────────────────────────────────────────────────────

  // Incident 1: Active, joint investigation — both sides are working it
  const inc1 = createIncident({
    title: 'Joint IR — Coordinated intrusion campaign targeting both orgs',
    description: 'Threat intelligence from both organizations suggests a coordinated actor is targeting the financial services and technology sectors simultaneously. TTPs match a known APT group. Opening joint incident for coordinated response and IOC sharing.',
    severity: 'critical', status: 'investigating',
    originOrgId: alpha.id, partnerOrgId: bravo.id, createdBy: alphaAdmin.id,
  });

  // Incident 2: Contained, winding down
  const inc2 = createIncident({
    title: 'Shared supply chain compromise — third-party SDK',
    description: 'MoveIt-style vulnerability in a shared third-party document processing SDK used by both organizations. Vendor patch available. Coordinating remediation timeline and verifying no data was exfiltrated before the patch window.',
    severity: 'high', status: 'contained',
    originOrgId: bravo.id, partnerOrgId: alpha.id, createdBy: bravoAdmin.id,
  });

  // Incident 3: Resolved — historical record
  const inc3 = createIncident({
    title: 'DDoS mitigation — shared upstream provider',
    description: 'Volumetric DDoS attack targeting shared upstream ISP affecting both organizations. Coordinated with ISP for upstream scrubbing. Attack mitigated within 2 hours.',
    severity: 'medium', status: 'resolved',
    originOrgId: bravo.id, partnerOrgId: alpha.id, createdBy: bravoAnalyst.id,
  });

  // ── Messages (chat history) ───────────────────────────────────────────────

  // Inc1 — active joint IR conversation
  [
    { user: alphaAdmin,   content: 'Opening this incident for the coordinated campaign. We\'re seeing the same Cobalt Strike C2 infrastructure hitting our environment — C2 IP 185.220.101.47. Can you check if that\'s in your logs?' },
    { user: bravoAdmin,   content: 'Confirmed — that IP appears in our proxy logs as of 06:14 UTC yesterday. Also seeing outbound on port 443 to 91.92.128.144 from two of our developer workstations. Adding that as a second IOC.' },
    { user: alphaAnalyst, content: 'Memory forensics on APC-WS-047 shows Cobalt Strike beacon compiled with the same watermark (0x5eedfacedead). This is the same actor. Pivoting on the JA3 fingerprint now.' },
    { user: bravoAnalyst, content: 'Our EDR picked up the same JA3 — a77b4b0cc0af86d0c4b32c0dda9f2c07 — on three endpoints. All in the engineering subnet. Isolating now.' },
    { user: alphaAdmin,   content: 'Good call. We\'re escalating to our DFIR retainer. Recommend both orgs preserve memory images before remediation. Can you confirm your legal team is looped in for potential breach notification?' },
    { user: bravoAdmin,   content: 'Legal and DPO are briefed. We\'re under a 72-hour GDPR clock if PII is confirmed exfiltrated. Forensics team is on-site. Will share findings here as they come in.' },
    { user: alphaAnalyst, content: 'Threat intel match: TTPs align with APT41 subgroup. See shared alert for C2 IOC. Recommend both orgs check for WMI persistence and scheduled task modifications in the last 72 hours.' },
    { user: bravoAnalyst, content: 'Checking now. Found two suspicious scheduled tasks on NTX-DEV-012 and NTX-DEV-019 — both run encoded PowerShell. Sharing hashes in the alerts panel.' },
  ].forEach(({ user, content }) =>
    createMessage({ incidentId: inc1.id, senderId: user.id, orgId: user.org_id, content })
  );

  // Inc2 — contained, winding down
  [
    { user: bravoAdmin,   content: 'Third-party confirmed the SDK vulnerability. Patch is available. Our team is running impact assessment — do you need the vendor\'s advisory?' },
    { user: alphaAdmin,   content: 'Yes please. Also need to know the affected version range — we\'re running 3.1.4 and 3.2.0 across different environments.' },
    { user: bravoAdmin,   content: 'Advisory attached to the shared alert. Both 3.1.x and 3.2.x are affected. Patched version is 3.3.1. We\'re staging the patch now, targeting rollout by 18:00 UTC.' },
    { user: alphaAdmin,   content: 'We\'ll match that window. No evidence of exploitation in our logs yet but forensics is still running. Status updated to contained — will move to resolved once both orgs confirm clean.' },
    { user: bravoAdmin,   content: 'Patch deployed and verified on all instances our side. No indicators of exploitation found. Good to close from our end.' },
    { user: alphaAdmin,   content: 'Same here — patched and clean. Marking resolved. Good teamwork on the quick turnaround.' },
  ].forEach(({ user, content }) =>
    createMessage({ incidentId: inc2.id, senderId: user.id, orgId: user.org_id, content })
  );

  // Inc3 — historical, brief
  [
    { user: bravoAnalyst, content: 'ISP confirmed upstream scrubbing is active. Traffic normalizing. Peak was 380 Gbps — NTP amplification.' },
    { user: alphaAnalyst, content: 'Our side is back to normal. Good to coordinate on this — the ISP response was much faster with both of us on the call.' },
    { user: bravoAdmin,   content: 'Agreed. Closing this out. Recommend both orgs follow up with ISP on improved DDoS notification SLAs.' },
  ].forEach(({ user, content }) =>
    createMessage({ incidentId: inc3.id, senderId: user.id, orgId: user.org_id, content })
  );

  // ── Summary ──────────────────────────────────────────────────────────────────

  console.log('\n✅  Demo data seeded successfully.\n');
  console.log('──────────────────────────────────────────────────────');
  console.log('  ORGANIZATIONS');
  console.log(`  • Apex Financial Services  (Org Alpha)`);
  console.log(`  • Nexus Technology Group   (Org Bravo)\n`);
  console.log('  DEMO ACCOUNTS  (password for all: ' + DEMO_PASSWORD + ')');
  console.log('  ┌─────────────────────────────┬──────────┬─────────┐');
  console.log('  │ Email                       │ Org      │ Role    │');
  console.log('  ├─────────────────────────────┼──────────┼─────────┤');
  console.log('  │ admin@apex.demo             │ Apex     │ admin   │');
  console.log('  │ analyst@apex.demo           │ Apex     │ analyst │');
  console.log('  │ admin@nexus.demo            │ Nexus    │ admin   │');
  console.log('  │ analyst@nexus.demo          │ Nexus    │ analyst │');
  console.log('  └─────────────────────────────┴──────────┴─────────┘\n');
  console.log('  DEMO SCENARIOS LOADED');
  console.log('  • 8 alerts (critical/high/medium/low, shared and private)');
  console.log('  • 3 joint incidents (active, contained, resolved)');
  console.log('  • 17 pre-populated chat messages across incidents\n');
  console.log('  HOW TO DEMO');
  console.log('  1. Open two browser windows (or one incognito)');
  console.log('  2. Log in as admin@apex.demo in one, admin@nexus.demo in the other');
  console.log('  3. Create a new alert in Apex and share it — watch it appear in Nexus live');
  console.log('  4. Open the active joint incident and send a message — it appears on both sides instantly');
  console.log('  5. Change an incident status — both sides update in real time');
  console.log('──────────────────────────────────────────────────────\n');
}

main().catch((err) => {
  console.error('Demo seed failed:', err);
  process.exit(1);
});

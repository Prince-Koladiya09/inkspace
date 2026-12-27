const router = require('express').Router();
const { randomBytes, createHash } = require('node:crypto');
const bcrypt = require('bcryptjs');
const { query } = require('../config/db');
const { authenticate } = require('../middleware/auth.middleware');
const mail = require('nodemailer');
const digest = token => createHash('sha256').update(token).digest('hex');

async function sendLink(email, purpose) {
  const token = randomBytes(32).toString('hex');
  const result = await query(`
    INSERT INTO account_links(user_id, purpose, digest, expires_at)
      SELECT id, $2, $3, NOW()+interval '30 minutes' FROM users WHERE email=$1 AND is_active
      ON CONFLICT(user_id,purpose) DO UPDATE SET digest=$3, expires_at=excluded.expires_at
      RETURNING user_id`, [email,purpose,digest(token)]);
  if (!result.rowCount) return;
  const link = new URL('/account', process.env.SITE_URL || 'http://localhost:3000');
  link.hash = purpose + '=' + token;
  await mail.createTransport(process.env.SMTP_URL).sendMail({
    from: process.env.MAIL_FROM || 'InkSpace <accounts@inkspace.local>',
    to: email, subject: purpose === 'verify' ? 'Verify your email' : 'Reset your password',
    text: 'Open this link within 30 minutes to continue.\n' + link.href
  });
}

function requestLink(purpose) {
  return (req,res) => {
    if (!process.env.SMTP_URL) return res.status(503).json({message:'Email is not configured'});
    const email = purpose === 'verify' ? req.user.email : req.body.email;
    if (typeof email !== 'string') return res.sendStatus(400);
    sendLink(email.trim().toLowerCase(),purpose).catch(err =>
      require('../utils/logger').error('Account email failed', {code:err.code}));
    res.sendStatus(202);
  };
}
router.post('/verify', authenticate, requestLink('verify'));
router.post('/reset', requestLink('reset'));
router.post('/confirm', async (req,res,next) => {
  try {
    const { purpose, token, password } = req.body;
    if (!['verify','reset'].includes(purpose) || typeof token !== 'string' || token.length !== 64) {
      return res.sendStatus(400);
    }
    const reset = purpose === 'reset';
    if (reset && (typeof password !== 'string' || !/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,72}$/.test(password))) {
      return res.sendStatus(400);
    }
    const hash = reset ? await bcrypt.hash(password,12) : null;
    const result = await query(`
      WITH used AS (
        DELETE FROM account_links WHERE digest=$1 AND purpose=$2 AND expires_at>NOW() RETURNING user_id
      ), revoked AS (
        DELETE FROM refresh_tokens WHERE user_id IN (SELECT user_id FROM used) AND $2='reset'
      )
      UPDATE users SET password=COALESCE($3,password),
        is_verified=is_verified OR $2='verify'
      WHERE id IN (SELECT user_id FROM used) RETURNING id`, [digest(token),purpose,hash]);
    res.sendStatus(result.rowCount ? 204 : 400);
  } catch (error) { next(error); }
});
module.exports = router;

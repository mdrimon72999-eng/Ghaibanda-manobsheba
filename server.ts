import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { adminAuth } from './src/lib/firebase-admin.ts';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  addAuthorizedAdmin,
  autoVerifyPaymentBySms,
  countActiveAdminSessions,
  createExpense,
  createExtraFund,
  createMember,
  createNationalRegistration,
  deleteExpense,
  deleteExtraFund,
  deleteMember,
  endAdminSession,
  findOrBootstrapAdminUser,
  getAdminDashboardData,
  getPublicOverview,
  getSystemSettings,
  recordLoginLog,
  removeAuthorizedAdmin,
  revokeAdminSessionById,
  startOrRefreshAdminSession,
  submitPayment,
  updateExpense,
  updateMaxActiveAdmins,
  updateMember,
  updateNationalRegistrationStatus,
  updatePaymentStatus,
  validateActiveAdminSession,
} from './src/db/repository.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  if (Array.isArray(forwarded) && forwarded.length > 0) {
    return forwarded[0].split(',')[0].trim();
  }
  return req.ip || req.socket.remoteAddress || 'unknown';
}

interface AdminSessionRequest extends AuthRequest {
  adminUser?: {
    id: number;
    uid: string;
    email: string;
    displayName: string | null;
    role: string;
  };
  adminSessionToken?: string;
}

const requireActiveAdminSession = async (
  req: AdminSessionRequest,
  res: Response,
  next: NextFunction
) => {
  if (!req.user?.uid || !req.user?.email) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const sessionToken = req.headers['x-admin-session'];
  if (typeof sessionToken !== 'string' || !sessionToken.trim()) {
    return res.status(401).json({ error: 'Missing active admin session token.' });
  }

  try {
    const adminUser = await findOrBootstrapAdminUser(
      req.user.uid,
      req.user.email,
      req.user.name
    );

    if (!adminUser || !adminUser.isActive) {
      return res.status(403).json({ error: 'Admin account is unauthorized or inactive.' });
    }

    const session = await validateActiveAdminSession(req.user.uid, sessionToken.trim());
    if (!session) {
      return res.status(401).json({
        error: 'Your admin session has expired or been revoked by Super Admin.',
      });
    }

    req.adminUser = adminUser;
    req.adminSessionToken = session.sessionToken;
    next();
  } catch (error) {
    console.error('Admin session verification error:', error);
    return res.status(500).json({ error: 'Failed to verify admin session.' });
  }
};

const requireSuperAdmin = (
  req: AdminSessionRequest,
  res: Response,
  next: NextFunction
) => {
  if (req.adminUser?.role !== 'super_admin') {
    return res.status(403).json({ error: 'Super Admin privileges are required for this action.' });
  }
  next();
};

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '1mb' }));

  // Public overview endpoint (Member Directory, Fund Summary, Expenses, Extra Funds, Payments)
  app.get('/api/overview', async (req: Request, res: Response) => {
    try {
      const month = typeof req.query.month === 'string' ? req.query.month : undefined;
      const data = await getPublicOverview(month);
      res.json(data);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to load data';
      res.status(500).json({ error: message });
    }
  });

  // Independent National Registration Form Submission (strictly isolated table)
  app.post('/api/national-registrations', async (req: Request, res: Response) => {
    const { fullName, phone, email, district, upazila, nidLast4, occupation, motivation } =
      req.body || {};

    if (!fullName || typeof fullName !== 'string' || fullName.trim().length < 2) {
      return res.status(400).json({ error: 'Full name is required.' });
    }
    if (!phone || typeof phone !== 'string' || phone.trim().length < 6) {
      return res.status(400).json({ error: 'Valid phone number is required.' });
    }
    if (!district || typeof district !== 'string' || district.trim().length < 2) {
      return res.status(400).json({ error: 'District is required.' });
    }

    try {
      const created = await createNationalRegistration({
        fullName: fullName.trim(),
        phone: phone.trim(),
        email: typeof email === 'string' ? email.trim() : undefined,
        district: district.trim(),
        upazila: typeof upazila === 'string' ? upazila.trim() : undefined,
        nidLast4: typeof nidLast4 === 'string' ? nidLast4.trim().slice(0, 10) : undefined,
        occupation: typeof occupation === 'string' ? occupation.trim() : undefined,
        motivation: typeof motivation === 'string' ? motivation.trim() : undefined,
      });
      res.status(201).json(created);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to submit registration';
      res.status(500).json({ error: message });
    }
  });

  // Member Monthly Subscription Payment Submission (initially saved as pending)
  app.post('/api/payments', async (req: Request, res: Response) => {
    const { memberName, memberPhone, gateway, amount, trxId, subscriptionMonth, notes } =
      req.body || {};

    const allowedGateways = ['bKash', 'Nagad', 'Rocket'];
    if (!memberName || typeof memberName !== 'string' || memberName.trim().length < 2) {
      return res.status(400).json({ error: 'Member name is required.' });
    }
    if (!memberPhone || typeof memberPhone !== 'string' || memberPhone.trim().length < 6) {
      return res.status(400).json({ error: 'Valid mobile number is required.' });
    }
    if (!allowedGateways.includes(gateway)) {
      return res.status(400).json({ error: 'Select bKash, Nagad, or Rocket.' });
    }
    const parsedAmount = Number(amount);
    if (!Number.isInteger(parsedAmount) || parsedAmount <= 0 || parsedAmount > 10000000) {
      return res.status(400).json({ error: 'Enter a valid positive integer amount.' });
    }
    if (!trxId || typeof trxId !== 'string' || trxId.trim().length < 4) {
      return res.status(400).json({ error: 'Valid Transaction ID (TrxID) is required.' });
    }
    if (!subscriptionMonth || !/^\d{4}-\d{2}$/.test(subscriptionMonth)) {
      return res.status(400).json({ error: 'Valid subscription month (YYYY-MM) is required.' });
    }

    try {
      const created = await submitPayment({
        memberName: memberName.trim(),
        memberPhone: memberPhone.trim(),
        gateway,
        amount: parsedAmount,
        trxId: trxId.trim(),
        subscriptionMonth,
        notes: typeof notes === 'string' ? notes.trim() : undefined,
      });
      res.status(201).json(created);
    } catch (error: unknown) {
      if (error instanceof Error && error.message === 'DUPLICATE_TRX_ID') {
        return res.status(409).json({
          error:
            'This Transaction ID (TrxID) has already been submitted. Duplicate Transaction IDs are blocked.',
        });
      }
      const message = error instanceof Error ? error.message : 'Failed to submit payment';
      res.status(500).json({ error: message });
    }
  });

  // External SMS Payment Gateway Auto-Verification Webhook
  // Matches pending payment by TrxID + Amount and atomically updates status to approved
  app.post('/api/payments/webhook/auto-verify', async (req: Request, res: Response) => {
    const configuredSecret = process.env.PAYMENT_WEBHOOK_SECRET;
    const headerSecret = req.headers['x-webhook-secret'];
    const authHeader = req.headers.authorization;

    let authorized = false;

    if (configuredSecret && typeof headerSecret === 'string') {
      const a = Buffer.from(configuredSecret);
      const b = Buffer.from(headerSecret);
      if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
        authorized = true;
      }
    }

    // Also allow an authenticated admin to trigger the SMS gateway test/simulator
    if (!authorized && authHeader && authHeader.startsWith('Bearer ')) {
      try {
        const token = authHeader.split('Bearer ')[1];
        const decoded = await adminAuth.verifyIdToken(token);
        if (decoded?.uid && decoded?.email) {
          const adminUser = await findOrBootstrapAdminUser(
            decoded.uid,
            decoded.email,
            decoded.name
          );
          if (adminUser?.isActive) {
            authorized = true;
          }
        }
      } catch {
        authorized = false;
      }
    }

    if (!authorized) {
      return res.status(401).json({
        error:
          'Unauthorized webhook request. Provide valid x-webhook-secret or admin credentials.',
      });
    }

    const { trxId, trx_id, amount, gateway, senderPhone, sender_phone } = req.body || {};
    const resolvedTrxId = typeof trxId === 'string' ? trxId : trx_id;
    const resolvedAmount = Number(amount);
    const resolvedSender = typeof senderPhone === 'string' ? senderPhone : sender_phone;

    if (!resolvedTrxId || typeof resolvedTrxId !== 'string' || !resolvedTrxId.trim()) {
      return res.status(400).json({ error: 'Transaction ID (trxId) is required.' });
    }
    if (!Number.isInteger(resolvedAmount) || resolvedAmount <= 0) {
      return res.status(400).json({ error: 'Positive integer amount is required.' });
    }

    try {
      const matched = await autoVerifyPaymentBySms({
        trxId: resolvedTrxId,
        amount: resolvedAmount,
        gateway: typeof gateway === 'string' ? gateway : undefined,
        senderPhone: typeof resolvedSender === 'string' ? resolvedSender : undefined,
      });

      if (!matched) {
        return res.status(404).json({
          matched: false,
          error: 'No pending payment matched this Transaction ID and Amount.',
        });
      }

      res.json({ matched: true, payment: matched });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Auto-verification failed';
      res.status(500).json({ error: message });
    }
  });

  // High-Security Admin Login Session Start (Captures IP, enforces Max Active Admin Limit)
  app.post('/api/admin/session/start', requireAuth, async (req: AuthRequest, res: Response) => {
    if (!req.user?.uid || !req.user?.email) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const ipAddress = getClientIp(req);
    const userAgent =
      typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : 'Unknown';
    const existingSessionToken =
      typeof req.body?.existingSessionToken === 'string'
        ? req.body.existingSessionToken
        : undefined;

    try {
      const adminUser = await findOrBootstrapAdminUser(
        req.user.uid,
        req.user.email,
        req.user.name
      );

      if (!adminUser || !adminUser.isActive) {
        await recordLoginLog({
          email: req.user.email,
          ipAddress,
          userAgent,
          outcome: 'blocked_unauthorized',
          reason: 'Email is not in authorized admin list',
        });
        return res.status(403).json({
          error: 'Access denied. Your account is not authorized as an organization admin.',
        });
      }

      const settings = await getSystemSettings();
      const activeCount = await countActiveAdminSessions();

      // Check whether this caller is reusing an already-active session token
      const candidateToken = crypto.randomUUID();
      if (!existingSessionToken && activeCount >= settings.maxActiveAdmins) {
        await recordLoginLog({
          email: adminUser.email,
          ipAddress,
          userAgent,
          outcome: 'blocked_limit',
          reason: `Limit reached (${activeCount}/${settings.maxActiveAdmins} active)`,
        });
        return res.status(429).json({
          error: `Active admin login limit reached (${activeCount}/${settings.maxActiveAdmins} simultaneous admins active). Wait for an active admin to log out or ask Super Admin to revoke a session.`,
          activeCount,
          maxActiveAdmins: settings.maxActiveAdmins,
        });
      }

      const result = await startOrRefreshAdminSession({
        uid: req.user.uid,
        email: adminUser.email,
        ipAddress,
        userAgent,
        sessionToken: candidateToken,
        existingSessionToken,
      });

      // If existing token was stale/revoked and limit is now full, verify slot
      if (!result.isReused && activeCount >= settings.maxActiveAdmins) {
        await endAdminSession(req.user.uid, result.session.sessionToken);
        await recordLoginLog({
          email: adminUser.email,
          ipAddress,
          userAgent,
          outcome: 'blocked_limit',
          reason: `Limit reached (${activeCount}/${settings.maxActiveAdmins} active)`,
        });
        return res.status(429).json({
          error: `Active admin login limit reached (${activeCount}/${settings.maxActiveAdmins} simultaneous admins active).`,
          activeCount,
          maxActiveAdmins: settings.maxActiveAdmins,
        });
      }

      if (!result.isReused) {
        await recordLoginLog({
          email: adminUser.email,
          ipAddress,
          userAgent,
          outcome: 'allowed',
          reason: `Authenticated (${adminUser.role})`,
        });
      }

      res.json({
        sessionToken: result.session.sessionToken,
        user: {
          id: adminUser.id,
          uid: adminUser.uid,
          email: adminUser.email,
          displayName: adminUser.displayName,
          role: adminUser.role,
        },
        ipAddress: result.session.ipAddress,
        loggedInAt: result.session.loggedInAt,
        maxActiveAdmins: settings.maxActiveAdmins,
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to start admin session';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/admin/session/end', requireAuth, async (req: AuthRequest, res: Response) => {
    const sessionToken = req.headers['x-admin-session'];
    if (!req.user?.uid || typeof sessionToken !== 'string') {
      return res.status(400).json({ error: 'Missing active session.' });
    }

    try {
      const ended = await endAdminSession(req.user.uid, sessionToken);
      if (ended && req.user.email) {
        await recordLoginLog({
          email: req.user.email,
          ipAddress: getClientIp(req),
          userAgent: req.headers['user-agent'],
          outcome: 'logged_out',
          reason: 'Admin signed out cleanly',
        });
      }
      res.json({ ended: Boolean(ended) });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to end session';
      res.status(500).json({ error: message });
    }
  });

  // Protected Admin Dashboard Routes
  app.get(
    '/api/admin/dashboard',
    requireAuth,
    requireActiveAdminSession,
    async (_req: AdminSessionRequest, res: Response) => {
      try {
        const data = await getAdminDashboardData();
        res.json(data);
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Failed to load admin data';
        res.status(500).json({ error: message });
      }
    }
  );

  app.patch(
    '/api/admin/payments/:id',
    requireAuth,
    requireActiveAdminSession,
    async (req: AdminSessionRequest, res: Response) => {
      const id = Number(req.params.id);
      const { status, notes } = req.body || {};
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid payment ID.' });
      }
      if (status !== 'approved' && status !== 'rejected') {
        return res.status(400).json({ error: 'Status must be approved or rejected.' });
      }

      try {
        const updated = await updatePaymentStatus(
          id,
          status,
          req.adminUser?.email || 'admin',
          typeof notes === 'string' ? notes.trim() : undefined
        );
        if (!updated) {
          return res.status(404).json({ error: 'Payment not found.' });
        }
        res.json(updated);
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Failed to update payment';
        res.status(500).json({ error: message });
      }
    }
  );

  app.post(
    '/api/admin/expenses',
    requireAuth,
    requireActiveAdminSession,
    async (req: AdminSessionRequest, res: Response) => {
      const { title, category, description, amount, expenseDate } = req.body || {};
      const parsedAmount = Number(amount);
      if (!title || !category || !description || !expenseDate) {
        return res.status(400).json({ error: 'All expense fields are required.' });
      }
      if (!Number.isInteger(parsedAmount) || parsedAmount <= 0) {
        return res.status(400).json({ error: 'Amount must be a positive integer.' });
      }

      try {
        const created = await createExpense({
          title: String(title).trim(),
          category: String(category).trim(),
          description: String(description).trim(),
          amount: parsedAmount,
          expenseDate: String(expenseDate).trim(),
          recordedBy: req.adminUser?.email || 'admin',
        });
        res.status(201).json(created);
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Failed to create expense';
        res.status(500).json({ error: message });
      }
    }
  );

  app.patch(
    '/api/admin/expenses/:id',
    requireAuth,
    requireActiveAdminSession,
    async (req: AdminSessionRequest, res: Response) => {
      const id = Number(req.params.id);
      const { title, category, description, amount, expenseDate } = req.body || {};
      const parsedAmount = Number(amount);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid expense ID.' });
      }
      if (!title || !category || !description || !expenseDate) {
        return res.status(400).json({ error: 'All expense fields are required.' });
      }
      if (!Number.isInteger(parsedAmount) || parsedAmount <= 0) {
        return res.status(400).json({ error: 'Amount must be a positive integer.' });
      }

      try {
        const updated = await updateExpense(id, {
          title: String(title).trim(),
          category: String(category).trim(),
          description: String(description).trim(),
          amount: parsedAmount,
          expenseDate: String(expenseDate).trim(),
        });
        if (!updated) {
          return res.status(404).json({ error: 'Expense not found.' });
        }
        res.json(updated);
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Failed to update expense';
        res.status(500).json({ error: message });
      }
    }
  );

  app.delete(
    '/api/admin/expenses/:id',
    requireAuth,
    requireActiveAdminSession,
    async (req: AdminSessionRequest, res: Response) => {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid expense ID.' });
      }
      try {
        const deleted = await deleteExpense(id);
        if (!deleted) {
          return res.status(404).json({ error: 'Expense not found.' });
        }
        res.json({ deleted: true, id });
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Failed to delete expense';
        res.status(500).json({ error: message });
      }
    }
  );

  app.post(
    '/api/admin/extra-funds',
    requireAuth,
    requireActiveAdminSession,
    async (req: AdminSessionRequest, res: Response) => {
      const { title, source, amount, receivedDate, notes } = req.body || {};
      const parsedAmount = Number(amount);
      if (!title || !source || !receivedDate) {
        return res.status(400).json({ error: 'Title, source, and received date are required.' });
      }
      if (!Number.isInteger(parsedAmount) || parsedAmount <= 0) {
        return res.status(400).json({ error: 'Amount must be a positive integer.' });
      }
      try {
        const created = await createExtraFund({
          title: String(title).trim(),
          source: String(source).trim(),
          amount: parsedAmount,
          receivedDate: String(receivedDate).trim(),
          notes: typeof notes === 'string' ? notes.trim() : undefined,
          recordedBy: req.adminUser?.email || 'admin',
        });
        res.status(201).json(created);
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Failed to add extra fund';
        res.status(500).json({ error: message });
      }
    }
  );

  app.delete(
    '/api/admin/extra-funds/:id',
    requireAuth,
    requireActiveAdminSession,
    async (req: AdminSessionRequest, res: Response) => {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid extra fund ID.' });
      }
      try {
        const deleted = await deleteExtraFund(id);
        if (!deleted) {
          return res.status(404).json({ error: 'Extra fund record not found.' });
        }
        res.json({ deleted: true, id });
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Failed to delete extra fund';
        res.status(500).json({ error: message });
      }
    }
  );

  app.post(
    '/api/admin/members',
    requireAuth,
    requireActiveAdminSession,
    async (req: AdminSessionRequest, res: Response) => {
      const { fullName, designation, memberType, phone, email, district, joinedYear, avatarUrl } =
        req.body || {};
      if (!fullName || !designation || !phone) {
        return res.status(400).json({ error: 'Full name, designation, and phone are required.' });
      }
      const resolvedType = memberType === 'executive' ? 'executive' : 'general';
      try {
        const created = await createMember({
          fullName: String(fullName).trim(),
          designation: String(designation).trim(),
          memberType: resolvedType,
          phone: String(phone).trim(),
          email: typeof email === 'string' ? email.trim() : undefined,
          avatarUrl: typeof avatarUrl === 'string' ? avatarUrl.trim() : undefined,
          district: typeof district === 'string' ? district.trim() : undefined,
          joinedYear:
            typeof joinedYear === 'string' && joinedYear.trim()
              ? joinedYear.trim()
              : String(new Date().getFullYear()),
        });
        res.status(201).json(created);
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Failed to add member';
        res.status(500).json({ error: message });
      }
    }
  );

  app.patch(
    '/api/admin/members/:id',
    requireAuth,
    requireActiveAdminSession,
    async (req: AdminSessionRequest, res: Response) => {
      const id = Number(req.params.id);
      const { fullName, designation, memberType, phone, email, district } = req.body || {};
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid member ID.' });
      }
      if (!fullName || !designation || !phone) {
        return res.status(400).json({ error: 'Name, designation, and phone are required.' });
      }
      try {
        const updated = await updateMember(id, {
          fullName: String(fullName).trim(),
          designation: String(designation).trim(),
          memberType: memberType === 'executive' ? 'executive' : 'general',
          phone: String(phone).trim(),
          email: typeof email === 'string' ? email.trim() : undefined,
          district: typeof district === 'string' ? district.trim() : undefined,
        });
        if (!updated) {
          return res.status(404).json({ error: 'Member not found.' });
        }
        res.json(updated);
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Failed to update member';
        res.status(500).json({ error: message });
      }
    }
  );

  app.delete(
    '/api/admin/members/:id',
    requireAuth,
    requireActiveAdminSession,
    async (req: AdminSessionRequest, res: Response) => {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid member ID.' });
      }
      try {
        const deleted = await deleteMember(id);
        if (!deleted) {
          return res.status(404).json({ error: 'Member not found.' });
        }
        res.json({ deleted: true, id });
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Failed to delete member';
        res.status(500).json({ error: message });
      }
    }
  );

  app.patch(
    '/api/admin/national-registrations/:id',
    requireAuth,
    requireActiveAdminSession,
    async (req: AdminSessionRequest, res: Response) => {
      const id = Number(req.params.id);
      const { status } = req.body || {};
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid registration ID.' });
      }
      if (status !== 'pending' && status !== 'reviewed' && status !== 'archived') {
        return res.status(400).json({ error: 'Invalid registration status.' });
      }
      try {
        const updated = await updateNationalRegistrationStatus(id, status);
        if (!updated) {
          return res.status(404).json({ error: 'Registration record not found.' });
        }
        res.json(updated);
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Failed to update status';
        res.status(500).json({ error: message });
      }
    }
  );

  // Super Admin Security Controls: Adjustable Active Admin Limit & Session Revocation
  app.patch(
    '/api/admin/settings/login-limit',
    requireAuth,
    requireActiveAdminSession,
    requireSuperAdmin,
    async (req: AdminSessionRequest, res: Response) => {
      const limit = Number(req.body?.maxActiveAdmins);
      if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
        return res
          .status(400)
          .json({ error: 'Active admin limit must be an integer between 1 and 50.' });
      }
      try {
        const updated = await updateMaxActiveAdmins(limit, req.adminUser?.email || 'super_admin');
        res.json(updated);
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Failed to update limit';
        res.status(500).json({ error: message });
      }
    }
  );

  app.post(
    '/api/admin/sessions/:id/revoke',
    requireAuth,
    requireActiveAdminSession,
    requireSuperAdmin,
    async (req: AdminSessionRequest, res: Response) => {
      const sessionId = Number(req.params.id);
      if (!Number.isInteger(sessionId) || sessionId <= 0) {
        return res.status(400).json({ error: 'Invalid session ID.' });
      }
      try {
        const revoked = await revokeAdminSessionById(sessionId);
        if (!revoked) {
          return res.status(404).json({ error: 'Active session not found.' });
        }
        await recordLoginLog({
          email: revoked.email,
          ipAddress: revoked.ipAddress,
          outcome: 'revoked',
          reason: `Revoked by ${req.adminUser?.email || 'super_admin'}`,
        });
        res.json({ revoked: true, session: revoked });
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Failed to revoke session';
        res.status(500).json({ error: message });
      }
    }
  );

  app.post(
    '/api/admin/users',
    requireAuth,
    requireActiveAdminSession,
    requireSuperAdmin,
    async (req: AdminSessionRequest, res: Response) => {
      const { email, role, displayName } = req.body || {};
      if (!email || typeof email !== 'string' || !email.includes('@')) {
        return res.status(400).json({ error: 'Valid admin email is required.' });
      }
      const resolvedRole = role === 'super_admin' ? 'super_admin' : 'admin';
      try {
        const added = await addAuthorizedAdmin(
          email,
          resolvedRole,
          typeof displayName === 'string' ? displayName.trim() : undefined
        );
        res.status(201).json(added);
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Failed to authorize admin';
        res.status(500).json({ error: message });
      }
    }
  );

  app.delete(
    '/api/admin/users/:id',
    requireAuth,
    requireActiveAdminSession,
    requireSuperAdmin,
    async (req: AdminSessionRequest, res: Response) => {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid admin user ID.' });
      }
      if (req.adminUser?.id === id) {
        return res.status(400).json({ error: 'You cannot deactivate your own admin account.' });
      }
      try {
        const removed = await removeAuthorizedAdmin(id);
        if (!removed) {
          return res.status(404).json({ error: 'Admin user not found.' });
        }
        res.json({ removed: true, id });
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Failed to remove admin';
        res.status(500).json({ error: message });
      }
    }
  );

  // Vite middleware in dev, static serving in production
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

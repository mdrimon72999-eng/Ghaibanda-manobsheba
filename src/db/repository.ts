import { and, asc, desc, eq, gt, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  adminLoginLogs,
  adminSessions,
  expenses,
  extraFunds,
  members,
  nationalRegistrations,
  payments,
  systemSettings,
  users,
} from './schema.ts';

export async function getPublicOverview(monthFilter?: string) {
  try {
    const [allMembers, allExpenses, allExtraFunds, allPayments] = await Promise.all([
      db.select().from(members).orderBy(asc(members.sortOrder), asc(members.id)),
      db.select().from(expenses).orderBy(desc(expenses.expenseDate), desc(expenses.id)),
      db.select().from(extraFunds).orderBy(desc(extraFunds.receivedDate), desc(extraFunds.id)),
      db.select().from(payments).orderBy(desc(payments.createdAt), desc(payments.id)),
    ]);

    const approvedSubscriptions = allPayments
      .filter((p) => p.status === 'approved')
      .reduce((acc, p) => acc + p.amount, 0);

    const extraFundsTotal = allExtraFunds.reduce((acc, f) => acc + f.amount, 0);
    const totalExpenses = allExpenses.reduce((acc, e) => acc + e.amount, 0);

    const activeMonth = monthFilter && /^\d{4}-\d{2}$/.test(monthFilter)
      ? monthFilter
      : new Date().toISOString().slice(0, 7);

    const monthlyExpenses = allExpenses
      .filter((e) => e.expenseDate.startsWith(activeMonth))
      .reduce((acc, e) => acc + e.amount, 0);

    const totalFund = approvedSubscriptions + extraFundsTotal - totalExpenses;
    const pendingPaymentsCount = allPayments.filter((p) => p.status === 'pending').length;

    return {
      summary: {
        totalFund,
        approvedSubscriptions,
        extraFundsTotal,
        totalExpenses,
        monthlyExpenses,
        activeMonth,
        activeMembersCount: allMembers.length,
        pendingPaymentsCount,
      },
      members: allMembers,
      expenses: allExpenses,
      extraFunds: allExtraFunds,
      payments: allPayments,
    };
  } catch (error) {
    console.error('Failed to load overview:', error);
    throw new Error('Failed to load organization data.', { cause: error });
  }
}

export async function createNationalRegistration(input: {
  fullName: string;
  phone: string;
  email?: string;
  district: string;
  upazila?: string;
  nidLast4?: string;
  occupation?: string;
  motivation?: string;
}) {
  try {
    const [created] = await db
      .insert(nationalRegistrations)
      .values({
        fullName: input.fullName,
        phone: input.phone,
        email: input.email || null,
        district: input.district,
        upazila: input.upazila || null,
        nidLast4: input.nidLast4 || null,
        occupation: input.occupation || null,
        motivation: input.motivation || null,
        status: 'pending',
      })
      .returning();
    return created;
  } catch (error) {
    console.error('Failed to submit national registration:', error);
    throw new Error('Failed to submit registration.', { cause: error });
  }
}

export async function submitPayment(input: {
  memberName: string;
  memberPhone: string;
  gateway: string;
  amount: number;
  trxId: string;
  subscriptionMonth: string;
  notes?: string;
}) {
  const normalizedTrxId = input.trxId.trim().toUpperCase();
  try {
    const existing = await db
      .select({ id: payments.id })
      .from(payments)
      .where(eq(payments.trxId, normalizedTrxId))
      .limit(1);

    if (existing.length > 0) {
      const err = new Error('DUPLICATE_TRX_ID');
      throw err;
    }

    const [created] = await db
      .insert(payments)
      .values({
        memberName: input.memberName,
        memberPhone: input.memberPhone,
        gateway: input.gateway,
        amount: input.amount,
        trxId: normalizedTrxId,
        subscriptionMonth: input.subscriptionMonth,
        status: 'pending',
        notes: input.notes || null,
      })
      .returning();

    return created;
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'DUPLICATE_TRX_ID') {
      throw error;
    }
    const pgErr = error as { code?: string };
    if (pgErr?.code === '23505') {
      throw new Error('DUPLICATE_TRX_ID', { cause: error });
    }
    console.error('Failed to submit payment:', error);
    throw new Error('Failed to record subscription payment.', { cause: error });
  }
}

export async function autoVerifyPaymentBySms(input: {
  trxId: string;
  amount: number;
  gateway?: string;
  senderPhone?: string;
}) {
  const normalizedTrxId = input.trxId.trim().toUpperCase();
  try {
    const conditions = [
      eq(payments.trxId, normalizedTrxId),
      eq(payments.amount, input.amount),
      eq(payments.status, 'pending'),
    ];
    if (input.gateway) {
      conditions.push(eq(payments.gateway, input.gateway));
    }

    const [matched] = await db
      .update(payments)
      .set({
        status: 'approved',
        verifiedBy: 'auto_sms_gateway',
        verifiedAt: new Date(),
        notes: input.senderPhone
          ? `Auto-verified via SMS gateway (${input.senderPhone})`
          : 'Auto-verified via SMS gateway',
      })
      .where(and(...conditions))
      .returning();

    return matched || null;
  } catch (error) {
    console.error('Auto-verification failed:', error);
    throw new Error('Failed to process payment auto-verification.', { cause: error });
  }
}

export async function findOrBootstrapAdminUser(uid: string, email: string, displayName?: string) {
  try {
    const normalizedEmail = email.toLowerCase();
    const existingAll = await db.select().from(users).limit(1);

    if (existingAll.length === 0) {
      const [bootstrapped] = await db
        .insert(users)
        .values({
          uid,
          email: normalizedEmail,
          displayName: displayName || normalizedEmail.split('@')[0],
          role: 'super_admin',
          isActive: true,
        })
        .onConflictDoUpdate({
          target: users.uid,
          set: { email: normalizedEmail },
        })
        .returning();
      return bootstrapped;
    }

    const byUid = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (byUid.length > 0) {
      return byUid[0];
    }

    const byEmail = await db
      .select()
      .from(users)
      .where(eq(users.email, normalizedEmail))
      .limit(1);

    if (byEmail.length > 0) {
      const [linked] = await db
        .update(users)
        .set({
          uid,
          displayName: displayName || byEmail[0].displayName,
        })
        .where(eq(users.id, byEmail[0].id))
        .returning();
      return linked;
    }

    return null;
  } catch (error) {
    console.error('Admin user lookup failed:', error);
    throw new Error('Failed to verify admin account.', { cause: error });
  }
}

export async function getSystemSettings() {
  try {
    const rows = await db
      .select()
      .from(systemSettings)
      .where(eq(systemSettings.id, 1))
      .limit(1);

    if (rows.length > 0) {
      return rows[0];
    }

    const [created] = await db
      .insert(systemSettings)
      .values({ id: 1, maxActiveAdmins: 3, updatedBy: 'system' })
      .onConflictDoNothing()
      .returning();

    return created || { id: 1, maxActiveAdmins: 3, updatedBy: 'system', updatedAt: new Date() };
  } catch (error) {
    console.error('Failed to read system settings:', error);
    throw new Error('Failed to load system settings.', { cause: error });
  }
}

export async function countActiveAdminSessions() {
  try {
    const now = new Date();
    const rows = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(adminSessions)
      .where(and(eq(adminSessions.isActive, true), gt(adminSessions.expiresAt, now)));

    return rows[0]?.count ?? 0;
  } catch (error) {
    console.error('Failed to count active sessions:', error);
    throw new Error('Failed to check active admin sessions.', { cause: error });
  }
}

export async function recordLoginLog(input: {
  email: string;
  ipAddress: string;
  userAgent?: string;
  outcome: string;
  reason?: string;
}) {
  try {
    await db.insert(adminLoginLogs).values({
      email: input.email,
      ipAddress: input.ipAddress,
      userAgent: input.userAgent || null,
      outcome: input.outcome,
      reason: input.reason || null,
    });
  } catch (error) {
    console.error('Failed to record admin login log:', error);
  }
}

export async function startOrRefreshAdminSession(input: {
  uid: string;
  email: string;
  ipAddress: string;
  userAgent: string;
  sessionToken: string;
  existingSessionToken?: string;
}) {
  try {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 8 * 60 * 60 * 1000);

    if (input.existingSessionToken) {
      const existing = await db
        .select()
        .from(adminSessions)
        .where(
          and(
            eq(adminSessions.sessionToken, input.existingSessionToken),
            eq(adminSessions.userUid, input.uid),
            eq(adminSessions.isActive, true),
            gt(adminSessions.expiresAt, now)
          )
        )
        .limit(1);

      if (existing.length > 0) {
        const [refreshed] = await db
          .update(adminSessions)
          .set({
            lastSeenAt: now,
            ipAddress: input.ipAddress,
            expiresAt,
          })
          .where(eq(adminSessions.id, existing[0].id))
          .returning();
        return { session: refreshed, isReused: true };
      }
    }

    const [created] = await db
      .insert(adminSessions)
      .values({
        sessionToken: input.sessionToken,
        userUid: input.uid,
        email: input.email,
        ipAddress: input.ipAddress,
        userAgent: input.userAgent,
        isActive: true,
        loggedInAt: now,
        lastSeenAt: now,
        expiresAt,
      })
      .returning();

    return { session: created, isReused: false };
  } catch (error) {
    console.error('Failed to create admin session:', error);
    throw new Error('Failed to start admin session.', { cause: error });
  }
}

export async function validateActiveAdminSession(uid: string, sessionToken: string) {
  try {
    const now = new Date();
    const rows = await db
      .select()
      .from(adminSessions)
      .where(
        and(
          eq(adminSessions.sessionToken, sessionToken),
          eq(adminSessions.userUid, uid),
          eq(adminSessions.isActive, true),
          gt(adminSessions.expiresAt, now)
        )
      )
      .limit(1);

    if (rows.length === 0) {
      return null;
    }

    await db
      .update(adminSessions)
      .set({ lastSeenAt: now })
      .where(eq(adminSessions.id, rows[0].id));

    return rows[0];
  } catch (error) {
    console.error('Session validation error:', error);
    throw new Error('Failed to validate admin session.', { cause: error });
  }
}

export async function endAdminSession(uid: string, sessionToken: string) {
  try {
    const [ended] = await db
      .update(adminSessions)
      .set({ isActive: false, endedAt: new Date() })
      .where(
        and(
          eq(adminSessions.sessionToken, sessionToken),
          eq(adminSessions.userUid, uid),
          eq(adminSessions.isActive, true)
        )
      )
      .returning();
    return ended || null;
  } catch (error) {
    console.error('Failed to end admin session:', error);
    throw new Error('Failed to end admin session.', { cause: error });
  }
}

export async function getAdminDashboardData() {
  try {
    const now = new Date();
    const [registrations, allPayments, allUsers, activeSessions, loginLogs, settings] =
      await Promise.all([
        db
          .select()
          .from(nationalRegistrations)
          .orderBy(desc(nationalRegistrations.createdAt), desc(nationalRegistrations.id)),
        db.select().from(payments).orderBy(desc(payments.createdAt), desc(payments.id)),
        db.select().from(users).orderBy(asc(users.id)),
        db
          .select()
          .from(adminSessions)
          .where(and(eq(adminSessions.isActive, true), gt(adminSessions.expiresAt, now)))
          .orderBy(desc(adminSessions.loggedInAt)),
        db
          .select()
          .from(adminLoginLogs)
          .orderBy(desc(adminLoginLogs.createdAt), desc(adminLoginLogs.id))
          .limit(30),
        getSystemSettings(),
      ]);

    return {
      nationalRegistrations: registrations,
      payments: allPayments,
      adminUsers: allUsers,
      activeSessions,
      loginLogs,
      settings,
    };
  } catch (error) {
    console.error('Failed to fetch admin dashboard data:', error);
    throw new Error('Failed to fetch admin dashboard data.', { cause: error });
  }
}

export async function updatePaymentStatus(
  id: number,
  status: 'approved' | 'rejected',
  adminEmail: string,
  notes?: string
) {
  try {
    const [updated] = await db
      .update(payments)
      .set({
        status,
        verifiedBy: adminEmail,
        verifiedAt: new Date(),
        notes: notes || `Manually ${status} by ${adminEmail}`,
      })
      .where(eq(payments.id, id))
      .returning();
    return updated || null;
  } catch (error) {
    console.error('Failed to update payment status:', error);
    throw new Error('Failed to update payment status.', { cause: error });
  }
}

export async function createExpense(input: {
  title: string;
  category: string;
  description: string;
  amount: number;
  expenseDate: string;
  recordedBy: string;
}) {
  try {
    const [created] = await db.insert(expenses).values(input).returning();
    return created;
  } catch (error) {
    console.error('Failed to create expense:', error);
    throw new Error('Failed to create expense.', { cause: error });
  }
}

export async function updateExpense(
  id: number,
  input: {
    title: string;
    category: string;
    description: string;
    amount: number;
    expenseDate: string;
  }
) {
  try {
    const [updated] = await db
      .update(expenses)
      .set(input)
      .where(eq(expenses.id, id))
      .returning();
    return updated || null;
  } catch (error) {
    console.error('Failed to update expense:', error);
    throw new Error('Failed to update expense.', { cause: error });
  }
}

export async function deleteExpense(id: number) {
  try {
    const [deleted] = await db.delete(expenses).where(eq(expenses.id, id)).returning();
    return deleted || null;
  } catch (error) {
    console.error('Failed to delete expense:', error);
    throw new Error('Failed to delete expense.', { cause: error });
  }
}

export async function createExtraFund(input: {
  title: string;
  source: string;
  amount: number;
  receivedDate: string;
  notes?: string;
  recordedBy: string;
}) {
  try {
    const [created] = await db
      .insert(extraFunds)
      .values({
        title: input.title,
        source: input.source,
        amount: input.amount,
        receivedDate: input.receivedDate,
        notes: input.notes || null,
        recordedBy: input.recordedBy,
      })
      .returning();
    return created;
  } catch (error) {
    console.error('Failed to create extra fund:', error);
    throw new Error('Failed to add extra fund.', { cause: error });
  }
}

export async function deleteExtraFund(id: number) {
  try {
    const [deleted] = await db.delete(extraFunds).where(eq(extraFunds.id, id)).returning();
    return deleted || null;
  } catch (error) {
    console.error('Failed to delete extra fund:', error);
    throw new Error('Failed to delete extra fund.', { cause: error });
  }
}

export async function createMember(input: {
  fullName: string;
  designation: string;
  memberType: 'executive' | 'general';
  phone: string;
  email?: string;
  avatarUrl?: string;
  district?: string;
  joinedYear: string;
  sortOrder?: number;
}) {
  try {
    const [created] = await db
      .insert(members)
      .values({
        fullName: input.fullName,
        designation: input.designation,
        memberType: input.memberType,
        phone: input.phone,
        email: input.email || null,
        avatarUrl: input.avatarUrl || null,
        district: input.district || null,
        joinedYear: input.joinedYear,
        sortOrder: input.sortOrder ?? (input.memberType === 'executive' ? 10 : 100),
      })
      .returning();
    return created;
  } catch (error) {
    console.error('Failed to create member:', error);
    throw new Error('Failed to add member.', { cause: error });
  }
}

export async function updateMember(
  id: number,
  input: {
    fullName: string;
    designation: string;
    memberType: 'executive' | 'general';
    phone: string;
    email?: string;
    district?: string;
  }
) {
  try {
    const [updated] = await db
      .update(members)
      .set({
        fullName: input.fullName,
        designation: input.designation,
        memberType: input.memberType,
        phone: input.phone,
        email: input.email || null,
        district: input.district || null,
      })
      .where(eq(members.id, id))
      .returning();
    return updated || null;
  } catch (error) {
    console.error('Failed to update member:', error);
    throw new Error('Failed to update member.', { cause: error });
  }
}

export async function deleteMember(id: number) {
  try {
    const [deleted] = await db.delete(members).where(eq(members.id, id)).returning();
    return deleted || null;
  } catch (error) {
    console.error('Failed to delete member:', error);
    throw new Error('Failed to delete member.', { cause: error });
  }
}

export async function updateNationalRegistrationStatus(
  id: number,
  status: 'pending' | 'reviewed' | 'archived'
) {
  try {
    const [updated] = await db
      .update(nationalRegistrations)
      .set({ status })
      .where(eq(nationalRegistrations.id, id))
      .returning();
    return updated || null;
  } catch (error) {
    console.error('Failed to update registration status:', error);
    throw new Error('Failed to update registration status.', { cause: error });
  }
}

export async function updateMaxActiveAdmins(maxActiveAdmins: number, updatedBy: string) {
  try {
    const [updated] = await db
      .insert(systemSettings)
      .values({ id: 1, maxActiveAdmins, updatedBy, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: systemSettings.id,
        set: { maxActiveAdmins, updatedBy, updatedAt: new Date() },
      })
      .returning();
    return updated;
  } catch (error) {
    console.error('Failed to update active admin limit:', error);
    throw new Error('Failed to update active admin limit.', { cause: error });
  }
}

export async function revokeAdminSessionById(sessionId: number) {
  try {
    const [revoked] = await db
      .update(adminSessions)
      .set({ isActive: false, endedAt: new Date() })
      .where(and(eq(adminSessions.id, sessionId), eq(adminSessions.isActive, true)))
      .returning();
    return revoked || null;
  } catch (error) {
    console.error('Failed to revoke admin session:', error);
    throw new Error('Failed to revoke admin session.', { cause: error });
  }
}

export async function addAuthorizedAdmin(
  email: string,
  role: 'admin' | 'super_admin',
  displayName?: string
) {
  const normalizedEmail = email.trim().toLowerCase();
  try {
    const existing = await db
      .select()
      .from(users)
      .where(eq(users.email, normalizedEmail))
      .limit(1);

    if (existing.length > 0) {
      const [updated] = await db
        .update(users)
        .set({ role, isActive: true, displayName: displayName || existing[0].displayName })
        .where(eq(users.id, existing[0].id))
        .returning();
      return updated;
    }

    const [created] = await db
      .insert(users)
      .values({
        uid: `pending:${normalizedEmail}`,
        email: normalizedEmail,
        displayName: displayName || normalizedEmail.split('@')[0],
        role,
        isActive: true,
      })
      .returning();
    return created;
  } catch (error) {
    console.error('Failed to authorize admin:', error);
    throw new Error('Failed to add authorized admin.', { cause: error });
  }
}

export async function removeAuthorizedAdmin(userId: number) {
  try {
    const [updated] = await db
      .update(users)
      .set({ isActive: false })
      .where(eq(users.id, userId))
      .returning();
    return updated || null;
  } catch (error) {
    console.error('Failed to deactivate admin:', error);
    throw new Error('Failed to remove authorized admin.', { cause: error });
  }
}

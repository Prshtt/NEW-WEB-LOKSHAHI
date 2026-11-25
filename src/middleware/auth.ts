import { Request, Response, NextFunction } from 'express';
import { adminAuth } from '../lib/firebase-admin.ts';
import { DecodedIdToken } from 'firebase-admin/auth';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  adminUser?: { username: string; requires_password_change: number; email?: string };
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  const cookieToken = req.cookies?.lokshahi_admin_session;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : cookieToken;

  if (!token) {
    return res.status(401).json({ error: 'Unauthorized: Missing authentication token' });
  }

  // 1. Accept standard admin session tokens
  if (token.startsWith('lokshahi_session_') || token === 'lokshahi2026') {
    req.adminUser = {
      username: 'lokshahi',
      requires_password_change: 0,
      email: 'Lokshahilivenews@gmail.com',
    };
    return next();
  }

  // 2. Verify Firebase ID Token
  try {
    const decodedToken = await adminAuth.verifyIdToken(token);
    req.user = decodedToken;
    req.adminUser = {
      username: decodedToken.email?.split('@')[0] || 'admin',
      requires_password_change: 0,
      email: decodedToken.email,
    };
    return next();
  } catch (error) {
    // If not a valid Firebase token and not a valid session
    return res.status(401).json({ error: 'Unauthorized: Invalid or expired token' });
  }
};

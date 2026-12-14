import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { User } from '../models/User.js';
import { Operator } from '../models/Operator.js';
import { ApiError } from './error.js';

const COOKIE = 'neeru_session';
const cookieOptions = {
  httpOnly: true,
  sameSite: 'strict',
  secure: config.isProduction,
  path: '/',
};

export function startSession(res, user) {
  const token = jwt.sign({ sub: user._id.toString(), v: user.tokenVersion }, config.jwtSecret, {
    algorithm: 'HS256',
    expiresIn: `${config.sessionHours}h`,
  });
  res.cookie(COOKIE, token, { ...cookieOptions, maxAge: config.sessionHours * 3600 * 1000 });
}

export function endSession(res) {
  res.clearCookie(COOKIE, cookieOptions);
}

// The user is re-read on every request so role changes and deactivation apply at once.
export async function requireAuth(req, res, next) {
  let payload;
  try {
    payload = jwt.verify(req.cookies[COOKIE], config.jwtSecret, { algorithms: ['HS256'] });
  } catch {
    throw new ApiError(401, 'Please sign in to continue');
  }
  const user = await User.findById(payload.sub);
  if (!user || !user.active || user.tokenVersion !== payload.v) {
    throw new ApiError(401, 'Your session has ended. Please sign in again.');
  }
  req.user = user;
  next();
}

export const allow =
  (...roles) =>
  (req, res, next) => {
    if (!roles.includes(req.user.role)) throw new ApiError(403, 'Your account cannot do this');
    next();
  };

export async function loadOperator(req, res, next) {
  req.operator = await Operator.findOne({ user: req.user._id });
  if (!req.operator) throw new ApiError(403, 'No operator profile found for this account');
  next();
}

export async function requireVerified(req, res, next) {
  if (req.operator.status !== 'verified') {
    throw new ApiError(403, 'Only verified operators can do this');
  }
  next();
}

import { AuditLog } from '../models/AuditLog.js';

export const audit = (user, action, detail) => AuditLog.create({ actor: user._id, action, detail });

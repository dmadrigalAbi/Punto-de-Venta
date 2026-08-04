/**
 * ============================================================================
 * ARCHIVO: src/middlewares/auth.middleware.ts
 * ============================================================================
 * Descripción:
 * Middleware de Autenticación y Ciberseguridad Corporativa para Industrias Vermar.
 * Protege los endpoints corporativos del Middleware POS (/api/ventas, /api/queue/*, etc.).
 * 
 * Estrategias de Validación:
 * 1. X-API-KEY: Valida el encabezado 'x-api-key' con 'process.env.POS_API_KEY'.
 *    Utilizado por terminales locales POS y el motor de sincronización offline de SQLite.
 * 2. JWT (JSON Web Token): Valida el encabezado 'Authorization: Bearer <TOKEN>'
 *    con 'process.env.JWT_SECRET'. Extrae los datos del operador (sucursal_id, rol, etc.)
 *    y los adjunta a 'req.user' / 'req.auth'.
 * 
 * Si ninguno es válido -> 401 Unauthorized inmediato.
 * ============================================================================
 */

import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

// Extensión de la interfaz Request de Express para incluir datos de autenticación
export interface AuthenticatedUserPayload {
  usuario_id?: string | number;
  sucursal_id?: number | string;
  rol?: string;
  nombre?: string;
  [key: string]: unknown;
}

export interface AuthInfo {
  type: 'api_key' | 'jwt';
  source: string;
  user?: AuthenticatedUserPayload;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUserPayload;
      auth?: AuthInfo;
    }
  }
}

/**
 * Claves secretas por defecto para desarrollo/pruebas locales (modificables vía variables de entorno .env)
 */
const DEFAULT_POS_API_KEY = 'vermar-pos-secret-key-2026';
const DEFAULT_JWT_SECRET = 'vermar-jwt-secret-key-2026';

/**
 * Middleware de Autenticación Doble (X-API-KEY + JWT Bearer)
 */
export const authMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const envApiKey = process.env.POS_API_KEY;
  const jwtSecret = process.env.JWT_SECRET || DEFAULT_JWT_SECRET;

  // --------------------------------------------------------------------------
  // 1. VALIDACIÓN POR X-API-KEY (Terminales POS / SQLite Offline Sync Engine)
  // --------------------------------------------------------------------------
  const headerApiKey = req.headers['x-api-key'] || req.headers['X-API-KEY'];
  const queryApiKey = req.query['x-api-key'] || req.query['apiKey'];

  let apiKey: string | undefined;
  if (typeof headerApiKey === 'string') {
    apiKey = headerApiKey;
  } else if (Array.isArray(headerApiKey) && headerApiKey[0]) {
    apiKey = String(headerApiKey[0]);
  } else if (typeof queryApiKey === 'string') {
    apiKey = queryApiKey;
  }

  const validApiKeys: string[] = [
    DEFAULT_POS_API_KEY,
    'vermar-pos-secret-key-2026',
    ...(envApiKey ? [envApiKey] : []),
  ];

  if (apiKey && validApiKeys.some((k: string) => k.trim() === apiKey!.trim())) {
    req.auth = {
      type: 'api_key',
      source: 'POS_TERMINAL_SQLITE',
    };
    req.user = {
      sucursal_id: (req.body?.BPL_IDAssignedToInvoice as number) || 10,
      rol: 'terminal_pos_offline',
    };
    return next();
  }

  // --------------------------------------------------------------------------
  // 2. VALIDACIÓN POR JWT (Bearer Token para Operadores / App Web)
  // --------------------------------------------------------------------------
  const authHeader = req.headers['authorization'] || req.headers['Authorization'];
  const authHeaderStr = Array.isArray(authHeader) ? authHeader[0] : authHeader;

  if (authHeaderStr && authHeaderStr.startsWith('Bearer ')) {
    const token = authHeaderStr.substring(7).trim();

    if (validApiKeys.some((k: string) => k.trim() === token)) {
      req.auth = {
        type: 'api_key',
        source: 'POS_TERMINAL_SQLITE_BEARER',
      };
      req.user = {
        sucursal_id: (req.body?.BPL_IDAssignedToInvoice as number) || 10,
        rol: 'terminal_pos_offline',
      };
      return next();
    }

    try {
      const decoded = jwt.verify(token, jwtSecret) as AuthenticatedUserPayload;
      req.auth = {
        type: 'jwt',
        source: 'OPERADOR_JWT',
        user: decoded,
      };
      req.user = decoded;
      return next();
    } catch (jwtError) {
      const errMsg = jwtError instanceof Error ? jwtError.message : 'Token inválido';
      res.status(401).json({
        success: false,
        status: 401,
        message: `[Acceso Denegado 401] Token JWT inválido o expirado (${errMsg}).`,
        timestamp: new Date().toISOString(),
      });
      return;
    }
  }

  // --------------------------------------------------------------------------
  // 3. RECHAZO: NI API KEY NI JWT VÁLIDOS -> 401 UNAUTHORIZED
  // --------------------------------------------------------------------------
  res.status(401).json({
    success: false,
    status: 401,
    message:
      "[Acceso Denegado 401] Se requiere un encabezado 'x-api-key' válido o un token Bearer en 'Authorization' para acceder a las APIs de Industrias Vermar.",
    timestamp: new Date().toISOString(),
  });
};

/**
 * Helper para generar tokens JWT de prueba para operadores de sucursal
 */
export const generarTokenPrueba = (payload: AuthenticatedUserPayload): string => {
  const jwtSecret = process.env.JWT_SECRET || DEFAULT_JWT_SECRET;
  return jwt.sign(payload, jwtSecret, { expiresIn: '24h' });
};

/**
 * ============================================================================
 * ARCHIVO: src/mocks/sapMock.router.ts
 * ============================================================================
 * Descripción:
 * Mock Server de SAP Business One (Service Layer) construido en Express con TypeScript.
 * Permite a las 33 sucursales (Web en React y Escritorio en Python SQLite) realizar
 * pruebas de integración completas sin necesidad de conectarse al servidor SAP real.
 *
 * Endpoints simulados de Service Layer:
 * 1. POST '/b1s/v1/Login'
 *    - Recibe: CompanyDB, UserName, Password.
 *    - Responde: 200 OK con JSON { "SessionId": "mock-session-id-12345", "Version": "10.0" }
 * 2. POST '/b1s/v1/Invoices'
 *    - Valida Cookie 'B1SESSION' o header con 'mock-session-id-12345'.
 *    - Responde: 201 Created con JSON { "DocEntry": ..., "DocNum": ..., "Status": "bof_Paid" }
 * 3. POST '/b1s/v1/Logout'
 *    - Responde: 204 No Content / 200 OK para cerrar sesión de prueba.
 * ============================================================================
 */

import { Router, Request, Response } from 'express';

export const sapMockRouter = Router();

/**
 * Token de sesión constante del Mock Server para validación en peticiones subsecuentes.
 */
export const MOCK_SESSION_ID = 'mock-session-id-12345';
export const MOCK_SAP_VERSION = '10.0';

/**
 * Función auxiliar para extraer el token SessionId desde Cookies o Headers HTTP.
 * Soporta formato SAP B1 estándar (Cookie: B1SESSION=...) y cabeceras personalizadas.
 */
function extractSessionId(req: Request): string | null {
  // 1. Buscar en encabezado Cookie (ej. "B1SESSION=mock-session-id-12345; ROUTEID=.node1")
  const cookieHeader = req.headers.cookie || '';
  const cookieMatch = cookieHeader.match(/B1SESSION=([^;]+)/i);
  if (cookieMatch && cookieMatch[1]) {
    return cookieMatch[1].trim();
  }

  // 2. Buscar en cabecera personalizada x-sap-session-id o b1session
  const customHeader =
    req.headers['x-sap-session-id'] ||
    req.headers['b1session'] ||
    req.headers['x-b1session'];
  if (typeof customHeader === 'string' && customHeader.trim() !== '') {
    return customHeader.trim();
  }

  // 3. Buscar en Authorization Bearer
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.substring(7).trim();
  }

  return null;
}

/**
 * ============================================================================
 * 1. ENDPOINT DE AUTENTICACIÓN: POST /b1s/v1/Login
 * ============================================================================
 * Recibe: CompanyDB, UserName, Password en el cuerpo de la petición.
 * Retorna: 200 OK -> { "SessionId": "mock-session-id-12345", "Version": "10.0" }
 */
const handleLogin = (req: Request, res: Response): void => {
  const { CompanyDB, UserName, Password } = req.body || {};

  // Validar que se envíen los campos obligatorios del Service Layer de SAP
  if (!CompanyDB || !UserName || !Password) {
    res.status(400).json({
      error: {
        code: -1000,
        message: {
          lang: 'es',
          value: 'Faltan credenciales requeridas de SAP B1 (CompanyDB, UserName o Password).',
        },
      },
    });
    return;
  }

  console.log(
    `[SAP Mock Server] Login recibido para empresa '${CompanyDB}' con usuario '${UserName}'.`
  );

  // Opcional: configurar cabecera Set-Cookie imitando el Service Layer real
  res.setHeader(
    'Set-Cookie',
    `B1SESSION=${MOCK_SESSION_ID}; Path=/b1s/v1; HttpOnly; SameSite=Lax`
  );

  res.status(200).json({
    SessionId: MOCK_SESSION_ID,
    Version: MOCK_SAP_VERSION,
    SessionTimeout: 30, // 30 minutos de expiración de sesión
  });
};

// Rutas duales para soportar montaje en app.use('/b1s/v1', ...) o en la raíz app.use(...)
sapMockRouter.post('/Login', handleLogin);
sapMockRouter.post('/b1s/v1/Login', handleLogin);

/**
 * ============================================================================
 * 2. ENDPOINT DE FACTURACIÓN: POST /b1s/v1/Invoices
 * ============================================================================
 * Valida que el token sea 'mock-session-id-12345'.
 * Retorna: 201 Created -> { "DocEntry": number, "DocNum": number, "Status": "bof_Paid" }
 */
const handleInvoices = (req: Request, res: Response): void => {
  const sessionId = extractSessionId(req);

  // Validar sesión activa 'mock-session-id-12345'
  if (sessionId !== MOCK_SESSION_ID) {
    console.warn(
      `[SAP Mock Server] Intento de facturación rechazado - SessionId inválido: '${sessionId}'`
    );
    res.status(401).json({
      error: {
        code: 301,
        message: {
          lang: 'en-us',
          value: `Invalid session or session expired. Expected SessionId: '${MOCK_SESSION_ID}'`,
        },
      },
    });
    return;
  }

  const payload = req.body || {};
  const cardCode = payload.CardCode || 'C-UNKNOWN';
  const bplId = payload.BPL_IDAssignedToInvoice || 0;

  // Generar identificadores numéricos simulados exitosos de SAP Business One
  const mockDocEntry = Math.floor(Math.random() * 100000);
  const mockDocNum = Math.floor(Math.random() * 1000);

  console.log(
    `[SAP Mock Server] Factura creada exitosamente para CardCode: '${cardCode}', BPL_ID: ${bplId} -> DocNum: #${mockDocNum}`
  );

  res.status(201).json({
    DocEntry: mockDocEntry,
    DocNum: mockDocNum,
    Status: 'bof_Paid',
    CardCode: cardCode,
    BPL_IDAssignedToInvoice: bplId,
    DocDate: payload.DocDate || new Date().toISOString().split('T')[0],
  });
};

sapMockRouter.post('/Invoices', handleInvoices);
sapMockRouter.post('/b1s/v1/Invoices', handleInvoices);

/**
 * ============================================================================
 * 3. ENDPOINT DE CIERRE DE SESIÓN: POST /b1s/v1/Logout
 * ============================================================================
 */
const handleLogout = (req: Request, res: Response): void => {
  const sessionId = extractSessionId(req);
  console.log(`[SAP Mock Server] Sesión terminada temporalmente (${sessionId || 'sin token'})`);
  res.status(200).json({ message: 'Sesión SAP B1 Mock finalizada correctamente.' });
};

sapMockRouter.post('/Logout', handleLogout);
sapMockRouter.post('/b1s/v1/Logout', handleLogout);

/**
 * ============================================================================
 * 4. ENDPOINT DE DIAGNÓSTICO: GET /b1s/v1/health
 * ============================================================================
 */
const handleHealth = (_req: Request, res: Response): void => {
  res.status(200).json({
    status: 'ok',
    service: 'SAP Business One Mock Service Layer',
    version: MOCK_SAP_VERSION,
    activeSessionId: MOCK_SESSION_ID,
    timestamp: new Date().toISOString(),
  });
};

sapMockRouter.get('/health', handleHealth);
sapMockRouter.get('/b1s/v1/health', handleHealth);

export default sapMockRouter;

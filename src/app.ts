/**
 * ============================================================================
 * ARCHIVO: src/app.ts
 * ============================================================================
 * Descripción:
 * Aplicación principal de Express (Node.js + TypeScript) para el Middleware POS
 * de Industrias Vermar (33 Sucursales).
 * 
 * INSTRUCCIONES DE CONEXIÓN TEMPORAL DEL MOCK SERVER SAP BUSINESS ONE:
 * Para probar en vivo las aplicaciones (React Web y Escritorio Python SQLite)
 * sin conectarse al servidor SAP real, importamos y montamos 'sapMockRouter'
 * en las rutas '/b1s/v1' mediante:
 * 
 *    app.use('/b1s/v1', sapMockRouter);
 * 
 * Esto expondrá localmente:
 * 1) POST /b1s/v1/Login    -> Responde: {"SessionId": "mock-session-id-12345", "Version": "10.0"}
 * 2) POST /b1s/v1/Invoices -> Valida 'mock-session-id-12345' y responde: {"DocEntry": ..., "DocNum": ..., "Status": "bof_Paid"}
 * ============================================================================
 */

import express, { Application, Request, Response } from 'express';
import { sapMockRouter } from './mocks/sapMock.router';
import { SapSalesService } from './services/sapSales.service';
import { validateVentaPayload, TicketVenta } from './interfaces/venta.interface';
import { authMiddleware, generarTokenPrueba } from './middlewares/auth.middleware';

export const app: Application = express();

// Middlewares estándar
app.use(express.json());

/**
 * Endpoint público de autenticación para solicitar un Token JWT de prueba
 */
app.post('/api/auth/login', (req: Request, res: Response) => {
  const { usuario, sucursal_id, rol } = req.body || {};
  const payload = {
    usuario_id: usuario || 'OPERADOR-01',
    sucursal_id: sucursal_id || 10,
    rol: rol || 'cajero',
    nombre: 'Cajero Sucursal Vermar',
  };
  const token = generarTokenPrueba(payload);
  res.status(200).json({
    success: true,
    token,
    tokenType: 'Bearer',
    expiresIn: '24h',
    user: payload,
    timestamp: new Date().toISOString(),
  });
});

/**
 * ============================================================================
 * CAPA DE IDEMPOTENCIA TRANSACCIONAL (ALMACENAMIENTO EN MEMORIA / REDIS-READY)
 * ============================================================================
 * Mapa en memoria y Cola asíncrona para prevenir la generación de ventas
 * duplicadas y saturación desde las 33 sucursales (BullMQ + Redis Simulado).
 */
export type { IdempotencyRecord } from './services/sapSales.service';
export {
  idempotencyMap,
  colaVentas,
  procesarColaWorker,
} from './services/sapSales.service';
import {
  idempotencyMap,
  colaVentas,
  procesarColaWorker,
} from './services/sapSales.service';

/**
 * ============================================================================
 * 1. CONEXIÓN TEMPORAL DEL MOCK SERVER DE SAP BUSINESS ONE (SERVICE LAYER)
 * ============================================================================
 * Al montar 'sapMockRouter', se simulan localmente los endpoints críticos de SAP:
 *  - POST http://localhost:3000/b1s/v1/Login
 *  - POST http://localhost:3000/b1s/v1/Invoices
 *  - POST http://localhost:3000/b1s/v1/Logout
 *  - GET  http://localhost:3000/b1s/v1/health
 */
app.use('/b1s/v1', sapMockRouter);

/**
 * ============================================================================
 * 2. ENDPOINT CRÍTICO: POST /api/ventas (Y alias /api/pos/venta)
 *    CON CONTROL DE IDEMPOTENCIA Y TIPADO ESTRICTO 'TicketVenta'
 * ============================================================================
 * Flujo transaccional:
 * 1) Extraer 'transactionId'. Si no existe -> 400 Bad Request.
 * 2) Consultar 'idempotencyMap':
 *    - Si status === 'procesando' -> 409 Conflict / 429 Too Many Requests.
 *    - Si status === 'completado' -> 200 OK devolviendo la respuesta guardada (sin llamar al ERP).
 * 3) Si es un nuevo 'transactionId':
 *    - Registrar con estado 'procesando'.
 *    - Validar contrato 'TicketVenta'.
 *    - Enviar a SAP / Mock Server vía 'sapSales.service'.
 *    - Al obtener éxito, actualizar mapa a 'completado' guardando la respuesta.
 */
const handlePostVentas = async (req: Request, res: Response): Promise<void> => {
  try {
    const body = req.body || {};
    const rawTxId =
      typeof body === 'object' && body !== null
        ? (body as Record<string, unknown>).transactionId
        : undefined;

    // 1. Extraer 'transactionId'. Si no existe o es vacío -> devolver error 400.
    if (!rawTxId || typeof rawTxId !== 'string' || !rawTxId.trim()) {
      res.status(400).json({
        success: false,
        status: 400,
        transactionId: 'N/A',
        message:
          "[Rechazo por Idempotencia 400] El campo 'transactionId' es obligatorio para prevenir ventas duplicadas desde las sucursales.",
        timestamp: new Date().toISOString(),
      });
      return;
    }

    const cleanTxId = rawTxId.trim();

    // 2. Verificar si el 'transactionId' ya está registrado en el mapa de idempotencia
    const registroExistente = idempotencyMap.get(cleanTxId);
    if (registroExistente) {
      if (registroExistente.status === 'en_cola') {
        console.warn(
          `[Idempotencia: En Cola 409] Transacción '${cleanTxId}' ya se encuentra en fila de espera.`
        );
        res.status(409).json({
          success: false,
          status: 409,
          transactionId: cleanTxId,
          message: `[Idempotencia: En Cola] La transacción '${cleanTxId}' ya se encuentra en la cola de procesamiento para SAP B1. Por favor espere.`,
          timestamp: new Date().toISOString(),
        });
        return;
      }

      if (registroExistente.status === 'procesando') {
        // 409 Conflict (o 429 Too Many Requests): la transacción ya se está procesando en este momento
        console.warn(
          `[Idempotencia: Conflicto 409] Transacción '${cleanTxId}' ya se encuentra en estado 'procesando'.`
        );
        res.status(409).json({
          success: false,
          status: 409,
          transactionId: cleanTxId,
          message: `[Idempotencia: Conflicto] La transacción '${cleanTxId}' ya está siendo procesada por el servidor. Por favor espere la confirmación original.`,
          timestamp: new Date().toISOString(),
        });
        return;
      }

      if (registroExistente.status === 'completado') {
        // 200 OK: devolver directamente la respuesta guardada sin contactar al simulador de SAP
        console.info(
          `[Idempotencia: Caché 200 OK] Transacción '${cleanTxId}' encontrada como 'completado'. Devolviendo respuesta en caché.`
        );
        res.setHeader('x-idempotency-cache', 'HIT');
        res.status(200).json({
          ...registroExistente.respuesta,
          idempotencyCached: true,
          message: `${registroExistente.respuesta?.message || 'Venta procesada exitosamente en SAP'} [Respuesta desde caché de Idempotencia]`,
        });
        return;
      }
    }

    // 3.a Validación estricta usando el contrato TicketVenta antes de encolar
    const validacion = validateVentaPayload(body);

    if (!validacion.valid || !validacion.payload) {
      res.status(400).json({
        success: false,
        status: 400,
        transactionId: cleanTxId,
        message: `[Rechazo por Validación TicketVenta] ${validacion.errors.join(' | ')}`,
        timestamp: new Date().toISOString(),
      });
      return;
    }

    const ticketVenta: TicketVenta = validacion.payload;

    // 3.b FASE 3: Encolamiento Asíncrono (BullMQ + Redis Simulado)
    // En lugar de contactar directamente al ERP y bloquear, iniciamos en estado 'en_cola'
    idempotencyMap.set(cleanTxId, {
      status: 'en_cola',
      timestamp: Date.now(),
    });

    colaVentas.push(ticketVenta);
    console.log(
      `[Idempotencia & Cola: 202 Accepted] Transacción '${cleanTxId}' agregada a colaVentas. Posición: #${colaVentas.length}`
    );

    // Disparar procesamiento en segundo plano sin bloquear el hilo ni al cliente POS
    setTimeout(() => {
      procesarColaWorker();
    }, 0);

    // 3.c Responder de inmediato al POS con estatus 202 Accepted para liberar al cajero al instante
    res.status(202).json({
      success: true,
      status: 202,
      transactionId: cleanTxId,
      message: `[202 Accepted - BullMQ Simulado] Ticket recibido e ingresado en cola (#${colaVentas.length}) para procesamiento asíncrono hacia SAP B1 Service Layer. Cajero liberado de inmediato.`,
      queuePosition: colaVentas.length,
      timestamp: new Date().toISOString(),
    });
  } catch (error: unknown) {
    // Si ocurre un error interno inesperado, limpiar el estado de la transacción
    const body = req.body || {};
    const rawTxId =
      typeof body === 'object' && body !== null
        ? (body as Record<string, unknown>).transactionId
        : undefined;
    if (typeof rawTxId === 'string' && rawTxId.trim()) {
      idempotencyMap.delete(rawTxId.trim());
    }

    const errText = error instanceof Error ? error.message : String(error);
    res.status(500).json({
      success: false,
      status: 500,
      message: `Error interno en Middleware POS al procesar TicketVenta: ${errText}`,
      timestamp: new Date().toISOString(),
    });
  }
};

app.post('/api/ventas', authMiddleware, handlePostVentas);
app.post('/api/pos/venta', authMiddleware, handlePostVentas);

/**
 * ============================================================================
 * 3. ENDPOINTS DE CONTROL Y DIAGNÓSTICO DE COLA E IDEMPOTENCIA
 * ============================================================================
 */
app.get('/api/queue/status', authMiddleware, (_req: Request, res: Response) => {
  const sapService = SapSalesService.getInstance();
  res.status(200).json({
    success: true,
    queueEngine: 'InMemory Array Queue (BullMQ / Redis-Ready)',
    ...sapService.getQueueStatus(),
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/idempotency/status', authMiddleware, (_req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    engine: 'InMemory Map + Array Queue (Redis / BullMQ Ready)',
    count: idempotencyMap.size,
    queueLength: colaVentas.length,
    records: Array.from(idempotencyMap.entries()),
    timestamp: new Date().toISOString(),
  });
});

app.delete('/api/idempotency/clear', authMiddleware, (_req: Request, res: Response) => {
  const sapService = SapSalesService.getInstance();
  const count = sapService.clearIdempotencyCache();
  res.status(200).json({
    success: true,
    message: `Caché de idempotencia y cola de ventas reiniciadas correctamente (${count} registros liberados).`,
    timestamp: new Date().toISOString(),
  });
});

/**
 * Ruta de diagnóstico general del Middleware
 */
app.get('/api/health', (_req: Request, res: Response) => {
  res.status(200).json({
    service: 'Vermar POS Middleware -> SAP B1',
    status: 'online',
    idempotencyEngine: 'InMemory Map (Redis-Ready)',
    queueEngine: 'InMemory Array Queue (BullMQ-Ready)',
    idempotencyStoreCount: idempotencyMap.size,
    queueLength: colaVentas.length,
    mockServerEnabled: true,
    mockServerPrefix: '/b1s/v1',
    timestamp: new Date().toISOString(),
  });
});

// Inicio de servidor si es ejecutado directamente via tsx o node
if (process.env.NODE_ENV !== 'test' && !process.env.VITE) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`========================================================`);
    console.log(`[Middleware Vermar POS] Servidor corriendo en puerto ${PORT}`);
    console.log(`[SAP Mock Server] Habilitado temporalmente en: /b1s/v1`);
    console.log(`  -> POST http://localhost:${PORT}/b1s/v1/Login`);
    console.log(`  -> POST http://localhost:${PORT}/b1s/v1/Invoices`);
    console.log(`[Endpoint Ventas & Idempotencia] Activos:`);
    console.log(`  -> POST   http://localhost:${PORT}/api/ventas`);
    console.log(`  -> GET    http://localhost:${PORT}/api/idempotency/status`);
    console.log(`  -> DELETE http://localhost:${PORT}/api/idempotency/clear`);
    console.log(`========================================================`);
  });
}

export default app;

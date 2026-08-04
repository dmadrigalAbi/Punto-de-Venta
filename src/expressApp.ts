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
import cron from 'node-cron';
import fs from 'fs';
import path from 'path';
import { sapMockRouter } from './mocks/sapMock.router';
import { SapSalesService, SapItem } from './services/sapSales.service';
import { validateVentaPayload, TicketVenta } from './interfaces/venta.interface';
import { authMiddleware, generarTokenPrueba } from './middlewares/auth.middleware';

export const app: Application = express();

// Middlewares estándar
app.use(express.json());

/**
 * ============================================================================
 * ESTRUCTURAS DE DATOS Y CACHÉ EN MEMORIA PARA SINCRONIZACIÓN NOCTURNA
 * ============================================================================
 */
export interface RegistroBitacoraSincronizacion {
  id: string;
  sucursalId: string;
  timestamp: string;
  status: 'exitoso' | 'fallido';
  mensaje: string;
  totalProductos?: number;
}

export interface SucursalConfig {
  id: string;
  nombre: string;
  Activa: boolean;
  BPL_ID?: number;
  [key: string]: unknown;
}

/**
 * Caché interna en memoria dividida por el ID de la sucursal
 */
export const cacheCatalogoPorSucursal = new Map<string, SapItem[]>();

/**
 * Bitácora de sincronización nocturna indicando resultados exitosos o fallidos
 */
export const bitacoraSincronizacion: RegistroBitacoraSincronizacion[] = [];

/**
 * Proceso de sincronización nocturna (cron: 0 3 * * *)
 * 1. Lee src/config/sucursales.config.json
 * 2. Por cada sucursal activa (Activa === true), llama a obtenerCatalogoArticulosSAP()
 * 3. Guarda los productos descargados en cacheCatalogoPorSucursal por sucursalId
 * 4. Registra el resultado en bitacoraSincronizacion
 */
export async function ejecutarSincronizacionNocturna(): Promise<{
  procesadas: number;
  exitosas: number;
  fallidas: number;
  detalles: RegistroBitacoraSincronizacion[];
}> {
  console.log('⏰ [node-cron 0 3 * * *] Iniciando sincronización nocturna de catálogo desde SAP B1...');
  
  const configPath = path.join(process.cwd(), 'src', 'config', 'sucursales.config.json');
  let sucursales: SucursalConfig[] = [];
  const resultadosCron: RegistroBitacoraSincronizacion[] = [];

  try {
    if (fs.existsSync(configPath)) {
      const rawData = fs.readFileSync(configPath, 'utf-8');
      sucursales = JSON.parse(rawData);
    } else {
      console.warn(`[Cron Sincronización] El archivo '${configPath}' no existe. Creando registros con sucursales activas por defecto.`);
      sucursales = [
        { id: 'CDMX-01', nombre: 'Sucursal Matriz - CDMX', Activa: true },
        { id: 'GDL-02', nombre: 'Sucursal Occidente - GDL', Activa: true },
        { id: 'MTY-03', nombre: 'Sucursal Norte - MTY', Activa: true },
        { id: 'PUE-04', nombre: 'Sucursal Oriente - PUE', Activa: false },
      ];
    }
  } catch (error) {
    const errText = error instanceof Error ? error.message : String(error);
    console.error(`❌ [Cron Sincronización] Error al leer sucursales.config.json: ${errText}`);
    const registroError: RegistroBitacoraSincronizacion = {
      id: `sync-err-${Date.now()}`,
      sucursalId: 'GLOBAL',
      timestamp: new Date().toISOString(),
      status: 'fallido',
      mensaje: `Error al leer la configuración de sucursales: ${errText}`,
    };
    bitacoraSincronizacion.push(registroError);
    return { procesadas: 0, exitosas: 0, fallidas: 1, detalles: [registroError] };
  }

  const sucursalesActivas = sucursales.filter((s) => s.Activa === true);
  console.log(`[Cron Sincronización] Procesando ${sucursalesActivas.length} sucursales activas (de ${sucursales.length} totales).`);

  const sapService = SapSalesService.getInstance();
  let exitosas = 0;
  let fallidas = 0;

  for (const sucursal of sucursalesActivas) {
    const sucursalId = sucursal.id;
    try {
      console.log(`⏳ [Cron Sincronización] Solicitando catálogo SAP para sucursal activa '${sucursalId}' (${sucursal.nombre})...`);
      const productos = await sapService.obtenerCatalogoArticulosSAP();

      // Guardar en la caché interna en memoria dividida por ID de sucursal
      cacheCatalogoPorSucursal.set(sucursalId, productos);

      const registroExito: RegistroBitacoraSincronizacion = {
        id: `sync-${sucursalId}-${Date.now()}`,
        sucursalId,
        timestamp: new Date().toISOString(),
        status: 'exitoso',
        mensaje: `Sincronización nocturna exitosa para la sucursal ${sucursalId}. Se almacenaron ${productos.length} artículos en caché.`,
        totalProductos: productos.length,
      };

      bitacoraSincronizacion.push(registroExito);
      resultadosCron.push(registroExito);
      exitosas++;

      console.log(`✅ [Cron Sincronización] Sucursal '${sucursalId}' sincronizada con éxito: ${productos.length} items en caché.`);
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      console.error(`❌ [Cron Sincronización] Error al consultar catálogo SAP para sucursal '${sucursalId}':`, errMsg);

      const registroFallo: RegistroBitacoraSincronizacion = {
        id: `sync-fail-${sucursalId}-${Date.now()}`,
        sucursalId,
        timestamp: new Date().toISOString(),
        status: 'fallido',
        mensaje: `Error en la sincronización nocturna para la sucursal ${sucursalId}: ${errMsg}`,
      };

      bitacoraSincronizacion.push(registroFallo);
      resultadosCron.push(registroFallo);
      fallidas++;
    }
  }

  return {
    procesadas: sucursalesActivas.length,
    exitosas,
    fallidas,
    detalles: resultadosCron,
  };
}

/**
 * Configuración de la tarea programada con node-cron (0 3 * * * -> 3:00 AM diariamente)
 */
export const tareaSincronizacionNocturna = cron.schedule('0 3 * * *', async () => {
  console.log('⏰ [node-cron 0 3 * * *] Disparando tarea nocturna a las 3:00 AM...');
  await ejecutarSincronizacionNocturna();
});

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
 * ENDPOINT DE SINCRONIZACIÓN MASIVA DE CATÁLOGO E INVENTARIO (SAP -> SUCURSALES)
 * ============================================================================
 * GET /api/catalogo/sincronizar
 * Protegido por authMiddleware (X-API-KEY o JWT Bearer Token).
 * Revisa primero si los productos de la sucursal están en cacheCatalogoPorSucursal
 * para entregarlos de inmediato a las tiendas cuando los soliciten.
 */
app.get('/api/catalogo/sincronizar', authMiddleware, async (req: Request, res: Response) => {
  try {
    const rawSucursalId =
      (req.query.sucursal_id as string) ||
      (req.query.sucursalId as string) ||
      (req.headers['x-sucursal-id'] as string) ||
      ((req as unknown as { user?: { sucursal_id?: string | number } }).user?.sucursal_id?.toString());

    const sucursalId = rawSucursalId ? String(rawSucursalId).trim() : undefined;

    // 1. Si se solicita con sucursalId y existe en caché, entregar de inmediato
    if (sucursalId && cacheCatalogoPorSucursal.has(sucursalId)) {
      const productosCache = cacheCatalogoPorSucursal.get(sucursalId)!;
      console.log(
        `⚡ [GET /api/catalogo/sincronizar] Entregando de inmediato ${productosCache.length} artículos desde caché nocturna para sucursal '${sucursalId}'.`
      );
      res.status(200).json({
        success: true,
        status: 200,
        sucursalId,
        totalCount: productosCache.length,
        origen: 'CACHE_MEMORIA_SINCRONIZACION_NOCTURNA',
        productos: productosCache,
        timestamp: new Date().toISOString(),
      });
      return;
    }

    // 2. Si no especifica sucursalId pero hay catálogos cargados en la caché en memoria, entregar el primero
    if (!sucursalId && cacheCatalogoPorSucursal.size > 0) {
      const [primerSucursalId, productosCache] = Array.from(cacheCatalogoPorSucursal.entries())[0];
      console.log(
        `⚡ [GET /api/catalogo/sincronizar] Entregando desde caché en memoria de la sucursal '${primerSucursalId}' (${productosCache.length} artículos).`
      );
      res.status(200).json({
        success: true,
        status: 200,
        sucursalId: primerSucursalId,
        totalCount: productosCache.length,
        origen: 'CACHE_MEMORIA_SINCRONIZACION_NOCTURNA',
        productos: productosCache,
        timestamp: new Date().toISOString(),
      });
      return;
    }

    // 3. Si no se encuentra en la caché, obtener desde SAP Service Layer y guardar en la caché
    const sapService = SapSalesService.getInstance();
    const productos = await sapService.obtenerCatalogoArticulosSAP();

    const targetSucursalId = sucursalId || 'CDMX-01';
    cacheCatalogoPorSucursal.set(targetSucursalId, productos);

    console.log(
      `📦 [Middleware /api/catalogo/sincronizar]: Sincronización exitosa desde SAP B1. Guardados ${productos.length} artículos en caché para '${targetSucursalId}'.`
    );

    res.status(200).json({
      success: true,
      status: 200,
      sucursalId: targetSucursalId,
      totalCount: productos.length,
      origen: 'SAP_BUSINESS_ONE_SERVICE_LAYER',
      productos,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    console.error('❌ [Error /api/catalogo/sincronizar]:', errMsg);
    res.status(500).json({
      success: false,
      status: 500,
      message: `Error al sincronizar catálogo desde SAP: ${errMsg}`,
      timestamp: new Date().toISOString(),
    });
  }
});

/**
 * GET /api/catalogo/bitacora
 * Devuelve la bitácora de sincronización nocturna e historial de ejecuciones.
 */
app.get('/api/catalogo/bitacora', authMiddleware, (_req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    totalRegistros: bitacoraSincronizacion.length,
    cacheSucursales: Array.from(cacheCatalogoPorSucursal.keys()),
    bitacoraSincronizacion,
    timestamp: new Date().toISOString(),
  });
});

/**
 * POST /api/cron/sincronizar-nocturna
 * Permite ejecutar o probar manualmente el proceso de sincronización a las 3:00 AM.
 */
app.post('/api/cron/sincronizar-nocturna', authMiddleware, async (_req: Request, res: Response) => {
  const resultado = await ejecutarSincronizacionNocturna();
  res.status(200).json({
    success: true,
    message: `Sincronización nocturna ejecutada manual/automáticamente. (${resultado.exitosas} sucursales exitosas, ${resultado.fallidas} fallidas).`,
    resultado,
    timestamp: new Date().toISOString(),
  });
});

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

// Inicio de servidor solo si es ejecutado directamente
if (process.env.NODE_ENV !== 'test' && !process.env.VITE && process.argv[1] && (process.argv[1].endsWith('app.ts') || process.argv[1].endsWith('app.js'))) {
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

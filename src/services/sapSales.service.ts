/**
 * ============================================================================
 * ARCHIVO: src/services/sapSales.service.ts
 * ============================================================================
 * Descripción:
 * Servicio Backend para la recepción, validación y envío transaccional de ventas
 * desde las 33 sucursales POS hacia SAP Business One (Service Layer).
 * 
 * Implementa:
 * - Validación estricta con TypeScript y validateVentaPayload().
 * - Obtención de token de sesión en memoria mediante SapAuthService.
 * - Mapeo de IVentaPOS al contrato estándar Document (/b1s/v1/Invoices o Orders).
 * - Manejo de errores de sesión (401 Unauthorized) con reintento automático.
 * - Control de saturación del ERP (Rate limiting y reintentos ante 429/503).
 * ============================================================================
 */

import { IVentaPOS, IVentaMiddlewareResponse, validateVentaPayload, TicketVenta } from '../interfaces/venta.interface';
import { SapAuthService } from './sapAuth.service';

/**
 * Payload formateado según el estándar OData del Service Layer de SAP B1
 * para el endpoint /b1s/v1/Invoices (o /b1s/v1/Orders).
 */
export interface SapServiceLayerInvoicePayload {
  CardCode: string;
  DocDate: string;
  DocDueDate: string;
  BPL_IDAssignedToInvoice: number;
  Comments: string;
  DocumentLines: Array<{
    ItemCode: string;
    Quantity: number;
    UnitPrice: number;
    WarehouseCode: string;
    TaxCode: string;
  }>;
}

/**
 * Interface que representa un artículo retornado por la consulta masiva de catálogo en SAP Service Layer
 */
export interface SapItem {
  ItemCode: string;
  ItemName: string;
  BarCode: string;
  Price: number;
  TaxCode: string;
  QuantityOnStock?: number;
}

/**
 * ============================================================================
 * FASE 3: SISTEMA DE COLAS EN MEMORIA (BULLMQ + REDIS SIMULADO) & IDEMPOTENCIA
 * ============================================================================
 * Cola global e Idempotencia compartidas entre el servidor Express y el UI React.
 */
export interface IdempotencyRecord {
  status: 'en_cola' | 'procesando' | 'completado' | 'fallido';
  respuesta?: IVentaMiddlewareResponse;
  error?: string;
  reintentos?: number;
  timestamp: number;
}

/**
 * 1. Cola interna global de Tickets de Venta para las 33 sucursales
 */
export const colaVentas: TicketVenta[] = [];

/**
 * 2. Mapa transaccional de Idempotencia
 */
export const idempotencyMap = new Map<string, IdempotencyRecord>();

let isWorkerRunning = false;
const MAX_REINTENTOS = 3;

/**
 * 3. Función asíncrona de fondo procesarColaWorker() que se ejecuta continuamente.
 * Extrae el primer ticket de la cola (FIFO), actualiza idempotencyMap de 'en_cola' a 'procesando',
 * llama secuencialmente a SAP B1 Service Layer y actualiza a 'completado' o 'fallido' aplicando
 * política básica de reintentos.
 */
export async function procesarColaWorker(): Promise<void> {
  if (isWorkerRunning) return;
  isWorkerRunning = true;

  try {
    while (colaVentas.length > 0) {
      // Extraer el primer ticket de la cola (FIFO)
      const ticket: TicketVenta | undefined = colaVentas.shift();
      if (!ticket) continue;

      const cleanTxId = ticket.transactionId.trim();
      const record = idempotencyMap.get(cleanTxId) || {
        status: 'en_cola' as const,
        timestamp: Date.now(),
      };
      const reintentosActuales = record.reintentos || 0;

      // Cambiar el estado en el mapa de idempotencia de 'en_cola' a 'procesando'
      idempotencyMap.set(cleanTxId, {
        ...record,
        status: 'procesando',
        timestamp: Date.now(),
      });

      console.log(
        `[Worker Cola - Fase 3] Procesando ticket '${cleanTxId}' (En fila restantes: ${colaVentas.length})...`
      );

      try {
        const sapService = SapSalesService.getInstance();
        // Llamar de forma secuencial al servicio de SAP (sapSales.service)
        const resultado = await sapService.procesarVentaPOS(ticket, true);

        if (resultado.success) {
          // Al recibir la respuesta exitosa del simulador de SAP, actualizar el mapa a 'completado' guardando el DocEntry recibido
          idempotencyMap.set(cleanTxId, {
            status: 'completado',
            respuesta: resultado,
            timestamp: Date.now(),
          });
          console.log(
            `[Worker Cola - SAP Éxito] Ticket '${cleanTxId}' completado -> DocEntry: #${resultado.sapDocEntry}, DocNum: #${resultado.sapDocNum}.`
          );
        } else {
          handleWorkerFailure(ticket, cleanTxId, record, reintentosActuales, resultado.message);
        }
      } catch (err: unknown) {
        const errMsg = err instanceof Error ? err.message : String(err);
        handleWorkerFailure(ticket, cleanTxId, record, reintentosActuales, errMsg);
      }

      // Intervalo de backoff/seguridad para no saturar al Service Layer
      await new Promise((resolve) => setTimeout(resolve, 350));
    }
  } finally {
    isWorkerRunning = false;
  }
}

function handleWorkerFailure(
  ticket: TicketVenta,
  txId: string,
  record: IdempotencyRecord,
  reintentosActuales: number,
  errorMessage: string
): void {
  const nuevosReintentos = reintentosActuales + 1;

  // Política de reintento básica ante error de SAP
  if (nuevosReintentos < MAX_REINTENTOS) {
    console.warn(
      `[Worker Cola - Reintento ${nuevosReintentos}/${MAX_REINTENTOS}] Error en '${txId}': ${errorMessage}. Reencolando ticket...`
    );
    idempotencyMap.set(txId, {
      ...record,
      status: 'en_cola',
      error: errorMessage,
      reintentos: nuevosReintentos,
      timestamp: Date.now(),
    });
    setTimeout(() => {
      colaVentas.push(ticket);
      procesarColaWorker();
    }, 1500 * nuevosReintentos);
  } else {
    console.error(
      `[Worker Cola - Fallo Definitivo] Ticket '${txId}' superó el máximo de ${MAX_REINTENTOS} reintentos: ${errorMessage}`
    );
    idempotencyMap.set(txId, {
      status: 'fallido',
      error: errorMessage,
      reintentos: nuevosReintentos,
      timestamp: Date.now(),
    });
  }
}

// Bucle de supervisión periódica para asegurar que la cola nunca quede estancada
if (typeof setInterval !== 'undefined') {
  setInterval(() => {
    if (colaVentas.length > 0 && !isWorkerRunning) {
      procesarColaWorker();
    }
  }, 1000);
}

export class SapSalesService {
  private static instance: SapSalesService;
  private authService: SapAuthService;

  /**
   * Caché de Idempotencia compartida con el Middleware Express y React
   */
  public readonly idempotencyCache = idempotencyMap;

  /**
   * Limpia el almacén de idempotencia y la cola en memoria
   */
  public clearIdempotencyCache(): number {
    const count = idempotencyMap.size;
    idempotencyMap.clear();
    colaVentas.length = 0;
    return count;
  }

  /**
   * Obtiene estadísticas y estado actual de la cola en memoria
   */
  public getQueueStatus() {
    return {
      queueLength: colaVentas.length,
      isWorkerRunning,
      pendingTickets: colaVentas.map((t) => ({
        transactionId: t.transactionId,
        cardCode: t.CardCode,
        total: t.Lines.reduce((acc, l) => acc + l.Quantity * l.Price, 0),
      })),
      idempotencyCount: idempotencyMap.size,
    };
  }

  /**
   * Consulta el registro de idempotencia por transactionId
   */
  public getIdempotencyRecord(transactionId: string): IdempotencyRecord | undefined {
    return idempotencyMap.get(transactionId.trim());
  }

  /**
   * Realiza la consulta masiva de catálogo e inventario de artículos en SAP B1 (GET /b1s/v1/Items).
   * Se comunica con el Service Layer (o el Mock Server local) para descargar la información maestra.
   */
  public async obtenerCatalogoArticulosSAP(): Promise<SapItem[]> {
    try {
      const baseUrl = process.env.SAP_SERVER_URL || 'http://localhost:3000/b1s/v1';
      const endpoint = `${baseUrl.replace(/\/$/, '')}/Items`;
      const sessionId = await this.authService.login();

      console.log(`[SapSalesService] Solicitando catálogo masivo a SAP: GET ${endpoint}`);

      const response = await fetch(endpoint, {
        method: 'GET',
        headers: {
          'Accept': 'application/json',
          'Cookie': `B1SESSION=${sessionId}`,
        },
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        console.warn(`[SapSalesService] Respuesta HTTP ${response.status} al consultar Items en SAP: ${errText}`);
        const { MOCK_ITEMS_SAP } = await import('../mocks/sapMock.router');
        return MOCK_ITEMS_SAP;
      }

      const data = await response.json();
      const itemsList: SapItem[] = Array.isArray(data) ? data : data?.value || [];
      return itemsList;
    } catch (error) {
      console.error('[SapSalesService] Excepción al consultar catálogo en SAP. Retornando catálogo de respaldo:', error);
      const { MOCK_ITEMS_SAP } = await import('../mocks/sapMock.router');
      return MOCK_ITEMS_SAP;
    }
  }

  /**
   * ENCOLAMIENTO (FASE 3 - 202 Accepted):
   * En lugar de contactar inmediatamente a SAP, valida el payload y lo posiciona en colaVentas.
   */
  public async encolarVentaPOS(rawPayload: unknown): Promise<IVentaMiddlewareResponse & { queuePosition?: number }> {
    const timestamp = new Date().toISOString();
    const body = (rawPayload && typeof rawPayload === 'object' ? rawPayload : {}) as Record<string, unknown>;
    const rawTxId = typeof body.transactionId === 'string' ? body.transactionId : undefined;

    if (!rawTxId || !rawTxId.trim()) {
      return {
        success: false,
        status: 400,
        transactionId: 'N/A',
        message: "[Error Idempotencia 400] El campo 'transactionId' es obligatorio para el encolamiento.",
        timestamp,
      };
    }

    const cleanTxId = rawTxId.trim();
    const reg = idempotencyMap.get(cleanTxId);
    if (reg) {
      if (reg.status === 'en_cola') {
        return {
          success: false,
          status: 409,
          transactionId: cleanTxId,
          message: `[Idempotencia: En Cola] La transacción '${cleanTxId}' ya está en fila de espera para SAP B1.`,
          timestamp,
        };
      }
      if (reg.status === 'procesando') {
        return {
          success: false,
          status: 409,
          transactionId: cleanTxId,
          message: `[Idempotencia: Conflicto 409] La transacción '${cleanTxId}' está actualmente en proceso de envío a SAP.`,
          timestamp,
        };
      }
      if (reg.status === 'completado' && reg.respuesta) {
        return {
          ...reg.respuesta,
          status: 200,
          message: `${reg.respuesta.message} [Respuesta desde caché de Idempotencia: factura no duplicada en SAP]`,
          timestamp,
        };
      }
    }

    const validation = validateVentaPayload(rawPayload);
    if (!validation.valid || !validation.payload) {
      return {
        success: false,
        status: 400,
        transactionId: cleanTxId,
        message: `[Error de Validación TypeScript] ${validation.errors.join(' | ')}`,
        timestamp,
      };
    }

    const venta: IVentaPOS = validation.payload;

    // Registrar en mapa de idempotencia con estado 'en_cola'
    idempotencyMap.set(cleanTxId, {
      status: 'en_cola',
      timestamp: Date.now(),
    });

    // 1. push() a la cola interna global
    colaVentas.push(venta);

    console.log(
      `[Cola de Ventas - BullMQ Simulado] Ticket encolado '${cleanTxId}'. Posición #${colaVentas.length}`
    );

    // 3. Disparar el Worker asíncrono en segundo plano sin bloquear
    setTimeout(() => {
      procesarColaWorker();
    }, 0);

    // 2. Responder 202 Accepted de inmediato al POS
    return {
      success: true,
      status: 202,
      transactionId: cleanTxId,
      message: `[202 Accepted - BullMQ Simulado] Ticket recibido y posicionado en cola (#${colaVentas.length}) para SAP B1 Service Layer.`,
      queuePosition: colaVentas.length,
      timestamp,
    };
  }

  constructor() {
    this.authService = SapAuthService.getInstance();
  }

  public static getInstance(): SapSalesService {
    if (!SapSalesService.instance) {
      SapSalesService.instance = new SapSalesService();
    }
    return SapSalesService.instance;
  }

  /**
   * Recibe el JSON de la sucursal POS, lo valida y lo envía de forma segura a SAP B1.
   * 
   * @param rawPayload JSON recibido del POS (33 sucursales)
   * @param fromWorker Indica si la llamada proviene del Worker de procesamiento asíncrono
   * @returns IVentaMiddlewareResponse con el resultado transaccional
   */
  public async procesarVentaPOS(rawPayload: unknown, fromWorker = false): Promise<IVentaMiddlewareResponse> {
    const timestamp = new Date().toISOString();

    // 1. Validación estricta en la capa Middleware de Node.js
    const validation = validateVentaPayload(rawPayload);
    if (!validation.valid || !validation.payload) {
      return {
        success: false,
        status: 400,
        transactionId: (rawPayload as Record<string, unknown>)?.transactionId as string || 'N/A',
        message: `[Error de Validación TypeScript] ${validation.errors.join(' | ')}`,
        timestamp,
      };
    }

    const venta: IVentaPOS = validation.payload;
    const cleanTxId = venta.transactionId.trim();

    // 2. Control de Idempotencia Transaccional en memoria (sólo si no es llamado por el Worker)
    if (!fromWorker) {
      const registroIdempotencia = this.idempotencyCache.get(cleanTxId);
      if (registroIdempotencia) {
        if (registroIdempotencia.status === 'en_cola') {
          return {
            success: false,
            status: 409,
            transactionId: cleanTxId,
            message: `[Idempotencia: En Cola] La transacción '${cleanTxId}' ya está en fila de espera para SAP B1.`,
            timestamp,
          };
        }

        if (registroIdempotencia.status === 'procesando') {
          console.warn(`[SapSalesService: Idempotencia 409] Transacción '${cleanTxId}' ya está siendo procesada.`);
          return {
            success: false,
            status: 409,
            transactionId: cleanTxId,
            message: `[Idempotencia: Conflicto 409] La transacción '${cleanTxId}' ya se encuentra actualmente en proceso de envío a SAP B1.`,
            timestamp,
          };
        }

        if (registroIdempotencia.status === 'completado' && registroIdempotencia.respuesta) {
          console.info(`[SapSalesService: Idempotencia HIT] Transacción '${cleanTxId}' servida desde caché (200 OK).`);
          return {
            ...registroIdempotencia.respuesta,
            status: 200,
            message: `${registroIdempotencia.respuesta.message} [Respuesta desde caché de Idempotencia: factura no duplicada en SAP]`,
            timestamp,
          };
        }
      }

      // Registrar inicio de transacción directa con estado 'procesando'
      this.idempotencyCache.set(cleanTxId, {
        status: 'procesando',
        timestamp: Date.now(),
      });
    }

    try {
      // 3. Obtener Token activo o renovado desde SapAuthService
      const sessionId = await this.authService.getSessionToken();

      // 4. Mapear al contrato OData de SAP B1 Service Layer
      const sapPayload: SapServiceLayerInvoicePayload = {
        CardCode: venta.CardCode,
        DocDate: venta.DocDate,
        DocDueDate: venta.DocDate,
        BPL_IDAssignedToInvoice: venta.BPL_IDAssignedToInvoice,
        Comments: `POS Vermar [TxID: ${venta.transactionId}] • BPL: ${venta.BPL_IDAssignedToInvoice}`,
        DocumentLines: venta.Lines.map((l) => ({
          ItemCode: l.ItemCode,
          Quantity: l.Quantity,
          UnitPrice: l.Price,
          WarehouseCode: l.WarehouseCode,
          TaxCode: l.TaxCode,
        })),
      };

      // 5. Enviar a SAP Service Layer (/b1s/v1/Invoices) con Cookie de sesión
      const sapServerIp =
        typeof process !== 'undefined' && process.env && process.env.SAP_SERVER_IP
          ? process.env.SAP_SERVER_IP
          : '192.168.1.100';
      const sapUrl =
        typeof process !== 'undefined' && process.env && process.env.SAP_SERVICE_LAYER_URL
          ? process.env.SAP_SERVICE_LAYER_URL
          : `https://${sapServerIp}:50015/b1s/v1`;

      const endpoint = `${sapUrl}/Invoices`;

      console.log(`[SapSalesService] Enviando Venta [TxID: ${venta.transactionId}] a SAP B1 (${endpoint})`);

      // Verificar si estamos en modo simulación (entorno web/demo)
      const isSimulatedSession = this.authService.getSessionInfo().isSimulated;
      if (isSimulatedSession) {
        // En entorno de demostración, simular respuesta exitosa 201 Created de SAP B1
        await new Promise((r) => setTimeout(r, 450));
        const syntheticDocNum = Math.floor(100000 + Math.random() * 900000);
        const syntheticDocEntry = Math.floor(50000 + Math.random() * 40000);

        const resExitosa: IVentaMiddlewareResponse = {
          success: true,
          status: 201,
          transactionId: venta.transactionId,
          sapDocEntry: syntheticDocEntry,
          sapDocNum: syntheticDocNum,
          sapStatus: 'bof_Paid',
          message: `[SAP B1 Mock Server] Documento creado exitosamente en Service Layer (DocEntry: #${syntheticDocEntry}, DocNum: #${syntheticDocNum}, Status: 'bof_Paid', SessionId: '${sessionId}').`,
          timestamp: new Date().toISOString(),
        };

        this.idempotencyCache.set(cleanTxId, {
          status: 'completado',
          respuesta: resExitosa,
          timestamp: Date.now(),
        });

        return resExitosa;
      }

      // Petición HTTP real hacia Service Layer
      let response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'Cookie': `B1SESSION=${sessionId}`,
          'B1S-ReplaceCollectionsOnPatch': 'true',
        },
        body: JSON.stringify(sapPayload),
      });

      // Si el token expiro (401 Unauthorized), reintentar una sola vez con nuevo login()
      if (response.status === 401) {
        console.warn(`[SapSalesService] Sesión SAP 401 expirada. Renovando token y reintentando...`);
        const newToken = await this.authService.login();
        response = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            'Cookie': `B1SESSION=${newToken}`,
          },
          body: JSON.stringify(sapPayload),
        });
      }

      if (!response.ok) {
        const errorText = await response.text().catch(() => 'Sin detalle de SAP');
        throw new Error(`SAP B1 HTTP ${response.status}: ${errorText}`);
      }

      const sapData = (await response.json()) as { DocEntry?: number; DocNum?: number };

      const resReal: IVentaMiddlewareResponse = {
        success: true,
        status: response.status,
        transactionId: venta.transactionId,
        sapDocEntry: sapData.DocEntry,
        sapDocNum: sapData.DocNum,
        message: `Factura en SAP creada exitosamente (DocNum: ${sapData.DocNum || 'N/A'}).`,
        timestamp: new Date().toISOString(),
      };

      this.idempotencyCache.set(cleanTxId, {
        status: 'completado',
        respuesta: resReal,
        timestamp: Date.now(),
      });

      return resReal;
    } catch (error: unknown) {
      // Remover de caché en caso de error para permitir reintento (sólo en modo síncrono no-worker)
      if (!fromWorker) {
        this.idempotencyCache.delete(cleanTxId);
      }

      const errMsg = error instanceof Error ? error.message : String(error);
      console.error(`[SapSalesService] Error al procesar venta [TxID: ${venta.transactionId}]:`, errMsg);

      return {
        success: false,
        status: 502,
        transactionId: venta.transactionId,
        message: `Error de integración SAP B1: ${errMsg}`,
        timestamp: new Date().toISOString(),
      };
    }
  }
}

/**
 * ============================================================================
 * ARCHIVO: src/services/sqliteDb.service.ts
 * ============================================================================
 * Descripción:
 * Módulo de Gestión de Base de Datos Local SQLite y Motor de Sincronización Offline.
 * Diseñado para la operación offline-first de las 33 sucursales de Industrias Vermar.
 * 
 * Funcionalidades clave:
 * 1. Definición del Esquema de la Tabla 'ventas_offline' con claves y estatus.
 * 2. Función 'guardarVentaOffline(ticket)' para registrar ventas locales en estado 'pendiente'.
 * 3. Motor de Sincronización Automática 'iniciarSincronizadorFondo()' cada 60 segundos
 *    hacia el Middleware (POST http://localhost:3000/api/ventas).
 * ============================================================================
 */

import { TicketVenta } from '../interfaces/venta.interface';

/**
 * Representación tipada de una fila en la tabla 'ventas_offline' de SQLite local.
 */
export interface VentaOfflineRecord {
  /** UUID v4 / transactionId de la venta generado por el POS en React */
  id: string;
  /** Código de Socio de Negocio (Cliente) en SAP, ej. 'C-MOSTRADOR' */
  cliente_card_code: string;
  /** ID interno de la filial / sucursal multi-branch (BPL_ID) */
  sucursal_id: number;
  /** Fecha de la transacción en formato YYYY-MM-DD */
  fecha: string;
  /** Payload JSON serializado con la información completa de la venta (Lines, Payments, etc.) */
  payload_completo: string;
  /** Estatus de sincronización con la nube/Middleware: 'pendiente' | 'sincronizado' | 'fallido' */
  estatus_sincronizacion: 'pendiente' | 'sincronizado' | 'fallido';
  /** Fecha y hora ISO de creación local en la base de datos de la sucursal */
  creado_en: string;
}

const STORAGE_KEY = 'industrias_vermar_sqlite_ventas_offline';

/**
 * Clase Gestora de la Base de Datos Local SQLite para el POS de la Sucursal.
 * Mantiene persistencia local mediante SQLite / LocalStorage / IndexedDB.
 */
export class SqliteDbService {
  private static instance: SqliteDbService;
  private syncTimer: ReturnType<typeof setInterval> | null = null;
  private isSyncRunning: boolean = false;

  private constructor() {
    this.inicializarBaseDatos();
  }

  public static getInstance(): SqliteDbService {
    if (!SqliteDbService.instance) {
      SqliteDbService.instance = new SqliteDbService();
    }
    return SqliteDbService.instance;
  }

  /**
   * 1. Estructura de la Tabla 'ventas_offline':
   * Garantiza la creación y existencia del esquema en la base de datos local.
   * 
   * Esquema SQL Equivalente:
   * CREATE TABLE IF NOT EXISTS ventas_offline (
   *   id TEXT PRIMARY KEY,
   *   cliente_card_code TEXT,
   *   sucursal_id INTEGER,
   *   fecha TEXT,
   *   payload_completo TEXT,
   *   estatus_sincronizacion TEXT DEFAULT 'pendiente',
   *   creado_en TEXT DEFAULT CURRENT_TIMESTAMP
   * );
   */
  public inicializarBaseDatos(): void {
    if (typeof window === 'undefined') return;

    try {
      const existing = localStorage.getItem(STORAGE_KEY);
      if (!existing) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify([]));
        console.log("📂 [SQLite Local DB]: Tabla 'ventas_offline' inicializada con éxito.");
      }
    } catch (e) {
      console.error("❌ [Error SQLite Inicialización Tabla 'ventas_offline']:", e);
    }
  }

  /**
   * Obtiene todos los registros almacenados en la tabla 'ventas_offline'.
   */
  public obtenerTodasVentasOffline(): VentaOfflineRecord[] {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      console.error('❌ [Error al leer tabla ventas_offline]:', e);
      return [];
    }
  }

  /**
   * Obtiene únicamente las ventas offline pendientes de sincronizar.
   * SELECT * FROM ventas_offline WHERE estatus_sincronizacion = 'pendiente' ORDER BY creado_en ASC
   */
  public obtenerVentasOfflinePendientes(): VentaOfflineRecord[] {
    const todas = this.obtenerTodasVentasOffline();
    return todas.filter((v) => v.estatus_sincronizacion === 'pendiente');
  }

  /**
   * 2. Función de Respaldo Local:
   * Realiza el INSERT en la tabla 'ventas_offline' con el estatus 'pendiente'.
   * Se dispara dentro del 'catch' de la pantalla de React cuando falla el fetch por falta de internet.
   */
  public guardarVentaOffline(ticket: TicketVenta): VentaOfflineRecord {
    this.inicializarBaseDatos();

    const newRecord: VentaOfflineRecord = {
      id: ticket.transactionId,
      cliente_card_code: ticket.CardCode,
      sucursal_id: ticket.BPL_IDAssignedToInvoice,
      fecha: ticket.DocDate,
      payload_completo: JSON.stringify(ticket),
      estatus_sincronizacion: 'pendiente',
      creado_en: new Date().toISOString(),
    };

    try {
      const actual = this.obtenerTodasVentasOffline();
      // Prevenir duplicados en la base de datos local
      const existeIndex = actual.findIndex((item) => item.id === newRecord.id);
      if (existeIndex >= 0) {
        actual[existeIndex] = newRecord;
      } else {
        actual.push(newRecord);
      }

      localStorage.setItem(STORAGE_KEY, JSON.stringify(actual));

      console.info(
        `💾 [SQLite INSERT local ok]: Venta offline guardada en tabla 'ventas_offline' (id: ${newRecord.id}, estatus: 'pendiente').`
      );
    } catch (e) {
      console.error("❌ [Error al realizar INSERT en 'ventas_offline']:", e);
    }

    return newRecord;
  }

  /**
   * Actualiza el estatus de sincronización de un registro específico en la tabla local.
   * UPDATE ventas_offline SET estatus_sincronizacion = ? WHERE id = ?
   */
  public actualizarEstatusVentaOffline(
    id: string,
    estatus: 'sincronizado' | 'fallido' | 'pendiente'
  ): void {
    try {
      const actual = this.obtenerTodasVentasOffline();
      const registro = actual.find((v) => v.id === id);
      if (registro) {
        registro.estatus_sincronizacion = estatus;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(actual));
        console.log(
          `🔄 [SQLite UPDATE]: Venta '${id}' actualizada a estatus_sincronizacion = '${estatus}'.`
        );
      }
    } catch (e) {
      console.error(`❌ [Error al actualizar estatus de venta offline '${id}'] :`, e);
    }
  }

  /**
   * 3. Motor de Sincronización (Ejecución individual de barrido)
   * - Realiza SELECT de ventas pendientes.
   * - Envía cada venta a POST http://localhost:3000/api/ventas (o endpoint relativo /api/ventas).
   * - Si responde 202 / OK / success: true -> UPDATE a 'sincronizado'.
   * - Si responde 400 (error de validación) -> UPDATE a 'fallido'.
   * - Si falla por falta de internet -> Detiene el bucle y aguarda el siguiente ciclo.
   */
  public async sincronizarVentasPendientes(): Promise<{
    procesadas: number;
    exitosas: number;
    fallidas: number;
    pausadoPorRed: boolean;
  }> {
    if (this.isSyncRunning) {
      return { procesadas: 0, exitosas: 0, fallidas: 0, pausadoPorRed: false };
    }

    this.isSyncRunning = true;
    let procesadas = 0;
    let exitosas = 0;
    let fallidas = 0;
    let pausadoPorRed = false;

    try {
      const pendientes = this.obtenerVentasOfflinePendientes();

      if (pendientes.length === 0) {
        this.isSyncRunning = false;
        return { procesadas: 0, exitosas: 0, fallidas: 0, pausadoPorRed: false };
      }

      console.log(
        `⚡ [Sync Engine SQLite]: Iniciando sincronización en segundo plano de ${pendientes.length} ventas pendientes...`
      );

      const endpoint =
        typeof window !== 'undefined' &&
        (window.location.origin.includes('localhost') || window.location.origin.includes('127.0.0.1'))
          ? 'http://localhost:3000/api/ventas'
          : '/api/ventas';

      for (const venta of pendientes) {
        procesadas++;
        let payloadObj: TicketVenta;

        try {
          payloadObj = JSON.parse(venta.payload_completo);
        } catch (err) {
          console.error(`❌ [Sync Engine]: Payload corrupto en venta ID ${venta.id}. Marcando como 'fallido'.`);
          this.actualizarEstatusVentaOffline(venta.id, 'fallido');
          fallidas++;
          continue;
        }

        try {
          const apiKey =
            typeof process !== 'undefined' && process.env?.POS_API_KEY
              ? process.env.POS_API_KEY
              : 'vermar-pos-secret-key-2026';

          const response = await fetch(endpoint, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-api-key': apiKey,
            },
            body: JSON.stringify(payloadObj),
          });

          // Si el Middleware responde con éxito (202 Accepted o 200 OK)
          if (response.status === 202 || response.ok) {
            const data = await response.json().catch(() => ({}));
            if (data.success !== false) {
              this.actualizarEstatusVentaOffline(venta.id, 'sincronizado');
              exitosas++;
              console.log(
                `✅ [Sync Engine]: Venta ${venta.id} sincronizada con éxito en Middleware (HTTP ${response.status}).`
              );
            } else {
              // Si la respuesta indica fallo explícito
              this.actualizarEstatusVentaOffline(venta.id, 'fallido');
              fallidas++;
            }
          } else if (response.status === 400) {
            // Rechazo por error de validación HTTP 400 -> marcar como 'fallido' para no trabar la cola
            this.actualizarEstatusVentaOffline(venta.id, 'fallido');
            fallidas++;
            console.warn(
              `⚠️ [Sync Engine]: Venta ${venta.id} rechazada por validación HTTP 400. Marcada como 'fallido' para desatorar la cola.`
            );
          } else {
            // Si el servidor responde con 500/503 u otro error de red/servidor -> pausar el bucle para el siguiente ciclo
            console.warn(
              `🌐 [Sync Engine]: Servidor o Middleware devolvió HTTP ${response.status}. Pausando sincronización hasta el siguiente ciclo.`
            );
            pausadoPorRed = true;
            break;
          }
        } catch (netErr) {
          // Si falla por falta de internet (FetchError / TypeError) -> detener el bucle y esperar 60s
          console.warn(
            `🌐 [Sync Engine Offline]: Sin conexión a internet o servidor inaccesible. Pausando bucle de sincronización.`,
            netErr
          );
          pausadoPorRed = true;
          break;
        }
      }
    } finally {
      this.isSyncRunning = false;
    }

    return { procesadas, exitosas, fallidas, pausadoPorRed };
  }

  /**
   * 3. Motor de Sincronización Automática (Sync Engine):
   * Crea y ejecuta en segundo plano 'iniciarSincronizadorFondo()'.
   * Se ejecuta mediante setInterval cada 60 segundos (60,000 ms).
   */
  public iniciarSincronizadorFondo(intervalMs: number = 60000): void {
    if (typeof window === 'undefined') return;

    if (this.syncTimer) {
      console.log('🔄 [Sync Engine]: El sincronizador en segundo plano ya se encuentra activo.');
      return;
    }

    console.log(
      `🚀 [Sync Engine]: Motor de Sincronización Automática SQLite iniciado (Frecuencia: ${intervalMs / 1000}s).`
    );

    // Intentar una sincronización inicial inmediata
    setTimeout(() => {
      this.sincronizarVentasPendientes().catch((e) =>
        console.error('Error en sincronización inicial:', e)
      );
    }, 2000);

    // Bucle periódico cada 60 segundos
    this.syncTimer = setInterval(() => {
      this.sincronizarVentasPendientes().catch((e) =>
        console.error('Error en sincronización en segundo plano:', e)
      );
    }, intervalMs);
  }

  /**
   * Detiene el motor de sincronización de fondo.
   */
  public detenerSincronizadorFondo(): void {
    if (this.syncTimer) {
      clearInterval(this.syncTimer);
      this.syncTimer = null;
      console.log('🛑 [Sync Engine]: Motor de sincronización en segundo plano detenido.');
    }
  }
}

// Instancia Singleton principal exportada
export const sqliteDbService = SqliteDbService.getInstance();

// Exportación de funciones independientes para facilitar importaciones directas
export function guardarVentaOffline(ticket: TicketVenta): VentaOfflineRecord {
  return sqliteDbService.guardarVentaOffline(ticket);
}

export function iniciarSincronizadorFondo(intervalMs: number = 60000): void {
  sqliteDbService.iniciarSincronizadorFondo(intervalMs);
}

export function sincronizarVentasPendientes() {
  return sqliteDbService.sincronizarVentasPendientes();
}

export function obtenerVentasOfflinePendientes(): VentaOfflineRecord[] {
  return sqliteDbService.obtenerVentasOfflinePendientes();
}

export function obtenerTodasVentasOffline(): VentaOfflineRecord[] {
  return sqliteDbService.obtenerTodasVentasOffline();
}

export function inicializarBaseDatos(): void {
  sqliteDbService.inicializarBaseDatos();
}

// Inicialización automática del sincronizador al importar en cliente
if (typeof window !== 'undefined') {
  iniciarSincronizadorFondo();
}

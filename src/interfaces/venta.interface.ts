/**
 * ============================================================================
 * ARCHIVO: src/interfaces/venta.interface.ts
 * ============================================================================
 * Descripción:
 * Contrato de datos y tipado estricto para las ventas recibidas por el Middleware
 * POS de Industrias Vermar (33 sucursales con React Web y Python/SQLite en Escritorio)
 * para su envío transaccional y seguro hacia SAP Business One (Service Layer).
 * 
 * Cumple al 100% con los requerimientos corporativos de SAP B1 Multi-Branch (BPL_ID).
 * ============================================================================
 */

/**
 * Interfaz para cada línea o partida de artículo dentro del documento de venta de SAP B1.
 * Mapea a 'DocumentLines' en el Service Layer (/b1s/v1/Invoices o /b1s/v1/Orders).
 */
export interface VentaLineItem {
  /** Código único del artículo en el catálogo de SAP B1 (ej. 'PAR-001', 'CAM-015') */
  ItemCode: string;
  /** Cantidad vendida del artículo en la transacción (debe ser mayor a 0) */
  Quantity: number;
  /** Precio unitario de venta (sin impuestos incluidos, según listas de precios SAP) */
  Price: number;
  /** Código del almacén o sucursal de SAP donde se efectúa la salida (ej. 'VER-GDL-01') */
  WarehouseCode: string;
  /** Código de impuesto aplicable en SAP B1 (ej. 'IVA_16', 'EXENTO', 'IVA_0') */
  TaxCode: string;
}

/**
 * Interfaz para la representación del pago o múltiples métodos de pago del cliente.
 */
export interface VentaPaymentItem {
  /** 
   * Método de pago o código contable de SAP B1
   * (ej. 'EFECTIVO', 'TARJETA_DEBITO', 'TRANSFERENCIA', o código contable '101-01-001')
   */
  PaymentMethod: string;
  /** Monto abonado a la transacción usando dicho método de pago (debe ser > 0) */
  Amount: number;
}

/**
 * Contrato principal del Payload JSON emitido por cualquier POS de las 33 Sucursales.
 * Diseñado para garantizar idempotencia, trazabilidad de sucursal (BPL) y validación previa.
 */
export interface IVentaPOS {
  /**
   * UUID v4 único generado localmente en el POS (React / Python SQLite) por transacción.
   * Utilizado por el Middleware para evitar duplicidad o cobros dobles al ERP (Idempotencia).
   */
  transactionId: string;

  /**
   * Código de Socio de Negocio (Cliente) en SAP Business One.
   * Ejemplos: 'C-MOSTRADOR', 'C20000', 'C-VERMAR-GDL'
   */
  CardCode: string;

  /**
   * ID interno de la filial / sucursal multi-branch (Business Place ID) en SAP B1.
   * Corresponde a la sucursal emisora entre las 33 sucursales operativas.
   */
  BPL_IDAssignedToInvoice: number;

  /**
   * Fecha de emisión del documento en formato estándar ISO 8601 (YYYY-MM-DD).
   * Ejemplo: '2026-08-03'
   */
  DocDate: string;

  /**
   * Arreglo de partidas o artículos incluidos en la transacción de venta.
   */
  Lines: VentaLineItem[];

  /**
   * Arreglo de pagos y montos aplicados para liquidar el documento.
   */
  Payments: VentaPaymentItem[];
}

/**
 * Alias corporativo 'TicketVenta' para el contrato de venta emitido por las tiendas POS.
 */
export type TicketVenta = IVentaPOS;

/**
 * Respuesta del Middleware al POS tras recibir, validar y procesar una venta en SAP B1.
 */
export interface IVentaMiddlewareResponse {
  /** Indica si la venta fue procesada exitosamente en SAP B1 */
  success: boolean;
  /** Código de estado HTTP equivalente (ej. 200, 201, 400, 409, 502) */
  status: number;
  /** UUID transaccional de idempotencia recibido */
  transactionId: string;
  /** Número de documento interno (DocEntry / DocNum) asignado por SAP B1 al generarse */
  sapDocEntry?: number;
  sapDocNum?: number;
  /** Estado del documento SAP (ej. 'bof_Paid' devuelto por Mock Server) */
  sapStatus?: string;
  /** Mensaje descriptivo o error del Service Layer */
  message: string;
  /** Marca de tiempo ISO de la respuesta */
  timestamp: string;
}

/**
 * Validador estricto de TypeScript en tiempo de ejecución para el Middleware.
 * Permite filtrar en la capa Node.js cargas malformadas antes de contactar al ERP.
 */
export function validateVentaPayload(data: unknown): {
  valid: boolean;
  errors: string[];
  payload?: IVentaPOS;
} {
  const errors: string[] = [];

  if (!data || typeof data !== 'object') {
    return { valid: false, errors: ['El payload de venta debe ser un objeto JSON válido.'] };
  }

  const obj = data as Record<string, unknown>;

  // 1. Validar transactionId (string, UUID de idempotencia)
  if (!obj.transactionId || typeof obj.transactionId !== 'string' || obj.transactionId.trim() === '') {
    errors.push('Campo requerido "transactionId": debe ser un string no vacío (UUID para control de idempotencia).');
  }

  // 2. Validar CardCode (string, Código de Cliente en SAP)
  if (!obj.CardCode || typeof obj.CardCode !== 'string' || obj.CardCode.trim() === '') {
    errors.push('Campo requerido "CardCode": debe ser un string con el código del cliente en SAP.');
  }

  // 3. Validar BPL_IDAssignedToInvoice (number, ID de Sucursal en SAP)
  if (obj.BPL_IDAssignedToInvoice === undefined || typeof obj.BPL_IDAssignedToInvoice !== 'number' || isNaN(obj.BPL_IDAssignedToInvoice)) {
    errors.push('Campo requerido "BPL_IDAssignedToInvoice": debe ser un número entero válido (ID de la sucursal/filial en SAP B1).');
  }

  // 4. Validar DocDate (string, Formato YYYY-MM-DD)
  if (!obj.DocDate || typeof obj.DocDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(obj.DocDate)) {
    errors.push('Campo requerido "DocDate": debe ser una cadena con fecha en formato YYYY-MM-DD (ej. 2026-08-03).');
  }

  // 5. Validar Lines (Arreglo de artículos)
  if (!Array.isArray(obj.Lines) || obj.Lines.length === 0) {
    errors.push('Campo requerido "Lines": debe ser un arreglo que contenga al menos un artículo (VentaLineItem).');
  } else {
    obj.Lines.forEach((line: unknown, index: number) => {
      if (!line || typeof line !== 'object') {
        errors.push(`Lines[${index}]: debe ser un objeto.`);
        return;
      }
      const l = line as Record<string, unknown>;
      if (!l.ItemCode || typeof l.ItemCode !== 'string') {
        errors.push(`Lines[${index}].ItemCode es requerido (string, código de artículo).`);
      }
      if (typeof l.Quantity !== 'number' || l.Quantity <= 0) {
        errors.push(`Lines[${index}].Quantity debe ser un número mayor a 0.`);
      }
      if (typeof l.Price !== 'number' || l.Price < 0) {
        errors.push(`Lines[${index}].Price debe ser un número mayor o igual a 0.`);
      }
      if (!l.WarehouseCode || typeof l.WarehouseCode !== 'string') {
        errors.push(`Lines[${index}].WarehouseCode es requerido (string, código de almacén SAP).`);
      }
      if (!l.TaxCode || typeof l.TaxCode !== 'string') {
        errors.push(`Lines[${index}].TaxCode es requerido (string, código de impuesto SAP).`);
      }
    });
  }

  // 6. Validar Payments (Arreglo de pagos)
  if (!Array.isArray(obj.Payments) || obj.Payments.length === 0) {
    errors.push('Campo requerido "Payments": debe ser un arreglo que contenga al menos un método de pago.');
  } else {
    obj.Payments.forEach((pay: unknown, index: number) => {
      if (!pay || typeof pay !== 'object') {
        errors.push(`Payments[${index}]: debe ser un objeto.`);
        return;
      }
      const p = pay as Record<string, unknown>;
      if (!p.PaymentMethod || typeof p.PaymentMethod !== 'string') {
        errors.push(`Payments[${index}].PaymentMethod es requerido (string, método de pago o cuenta contable).`);
      }
      if (typeof p.Amount !== 'number' || p.Amount <= 0) {
        errors.push(`Payments[${index}].Amount debe ser un número mayor a 0.`);
      }
    });
  }

  return {
    valid: errors.length === 0,
    errors,
    payload: errors.length === 0 ? (obj as unknown as IVentaPOS) : undefined,
  };
}

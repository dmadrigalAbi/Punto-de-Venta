export interface Producto {
  codigo: string;
  nombre: string;
  categoria: string;
  precio: number;
  stock: number;
  stock_minimo: number;
}

export interface ConsoleLog {
  id: string;
  timestamp: string;
  type: 'sql' | 'info' | 'quick_access' | 'cart' | 'error';
  message: string;
}

export interface CartItem {
  producto: Producto;
  cantidad: number;
  subtotal: number;
}

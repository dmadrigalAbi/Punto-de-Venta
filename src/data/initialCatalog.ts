import { Producto } from '../types';

export const INITIAL_PRODUCTS: Producto[] = [
  {
    codigo: 'P001',
    nombre: 'Parche Camión Frío R-22',
    categoria: 'Parches',
    precio: 45.0,
    stock: 50,
    stock_minimo: 10,
  },
  {
    codigo: 'P002',
    nombre: 'Parche Rápido Tipo Taco (Auto)',
    categoria: 'Parches',
    precio: 15.0,
    stock: 120,
    stock_minimo: 15,
  },
  {
    codigo: 'C001',
    nombre: 'Cámara Llanta Moto 90-90-18',
    categoria: 'Cámaras',
    precio: 120.0,
    stock: 20,
    stock_minimo: 5,
  },
  {
    codigo: 'C002',
    nombre: 'Cámara Llanta Tractor 18.4-34',
    categoria: 'Cámaras',
    precio: 850.0,
    stock: 5,
    stock_minimo: 2,
  },
  {
    codigo: 'I001',
    nombre: 'Cemento Químico p/Parches 250ml',
    categoria: 'Insumos',
    precio: 95.0,
    stock: 15,
    stock_minimo: 3,
  },
];

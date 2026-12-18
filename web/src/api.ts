// Talks to the backend in ../backend. See ../API_GUIDE.md, section "Shop app".

export interface Category {
  id: number;
  slug: string;
  nameUz: string;
  nameRu: string;
  nameEn: string;
  sortOrder: number;
  productCount?: number;
}

export interface Product {
  id: number;
  sku: string;
  name: string;
  brand: string;
  size: string;
  price: number;
  oldPrice: number | null;
  unit: 'pc' | 'kg';
  imageUrl: string | null;
  stock: number;
  isActive: boolean;
  categoryId: number;
  category?: Category;
}

export interface Customer {
  id: number;
  fullName: string;
  phone: string;
  email: string | null;
  address: string | null;
}

export interface OrderItem {
  productId: number | null;
  productName: string;
  price: number;
  quantity: number;
  lineTotal: number;
}

export interface Order {
  id: number;
  customerId: number;
  status: string;
  total: number;
  deliveryAddress: string;
  note: string | null;
  items: OrderItem[];
  createdAt?: string;
}

interface Page<T> {
  data: T[];
  meta: { total: number; page: number; limit: number; totalPages: number };
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

const fromEnv = import.meta.env.VITE_API_URL as string | undefined;
export const API_URL = (fromEnv || 'http://localhost:3000').replace(/\/+$/, '');

async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(API_URL + path, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...init.headers },
    });
  } catch {
    throw new ApiError(0, `${API_URL}: network error`);
  }
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const msg = body?.message;
    throw new ApiError(res.status, Array.isArray(msg) ? msg.join('\n') : msg || `HTTP ${res.status}`);
  }
  return body as T;
}

async function all<T>(path: string): Promise<T[]> {
  const sep = path.includes('?') ? '&' : '?';
  const first = await api<Page<T>>(`${path}${sep}limit=100&page=1`);
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, first.meta.totalPages - 1) }, (_, i) =>
      api<Page<T>>(`${path}${sep}limit=100&page=${i + 2}`),
    ),
  );
  return [first, ...rest].flatMap((p) => p.data);
}

export async function loadCatalog(): Promise<{ categories: Category[]; products: Product[] }> {
  const [categories, products] = await Promise.all([
    all<Category>('/categories'),
    all<Product>('/products?sort=name'),
  ]);
  categories.sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
  return { categories, products: products.filter((p) => p.isActive !== false) };
}

export function createCustomer(body: { fullName: string; phone: string; address?: string }) {
  return api<Customer>('/customers', { method: 'POST', body: JSON.stringify(body) });
}

export function placeOrder(body: {
  customerId: number;
  items: { productId: number; quantity: number }[];
  deliveryAddress?: string;
  note?: string;
}) {
  return api<Order>('/orders', { method: 'POST', body: JSON.stringify(body) });
}

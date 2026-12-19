import { ProductUnit } from '../products/product.entity.js';

export const SEED_CATEGORIES = [
  { slug: 'fruits-vegetables', nameTg: 'Меваю сабзавот', nameRu: 'Фрукты и овощи', nameEn: 'Fruits & vegetables', sortOrder: 1 },
  { slug: 'dairy', nameTg: 'Маҳсулоти ширӣ', nameRu: 'Молочные продукты', nameEn: 'Dairy', sortOrder: 2 },
  { slug: 'bread', nameTg: 'Нон ва нонпазӣ', nameRu: 'Хлеб и выпечка', nameEn: 'Bread & bakery', sortOrder: 3 },
  { slug: 'meat', nameTg: 'Гӯшт', nameRu: 'Мясо', nameEn: 'Meat', sortOrder: 4 },
  { slug: 'drinks', nameTg: 'Нӯшокиҳо', nameRu: 'Напитки', nameEn: 'Drinks', sortOrder: 5 },
  { slug: 'sweets', nameTg: 'Шириниҳо', nameRu: 'Сладости', nameEn: 'Sweets', sortOrder: 6 },
  { slug: 'grocery', nameTg: 'Маводи хӯрокворӣ', nameRu: 'Бакалея', nameEn: 'Grocery', sortOrder: 7 },
  { slug: 'household', nameTg: 'Молҳои рӯзгор', nameRu: 'Бытовые товары', nameEn: 'Household', sortOrder: 8 },
];

type SeedProduct = {
  cat: string;
  sku: string;
  name: string;
  brand?: string;
  size?: string;
  /** Whole somoni (TJS). */
  price: number;
  oldPrice?: number;
  unit?: ProductUnit;
  stock: number;
};

const KG = ProductUnit.KILOGRAM;

export const SEED_PRODUCTS: SeedProduct[] = [
  { cat: 'fruits-vegetables', sku: 'apple-red', name: 'Себи сурх', price: 12, unit: KG, stock: 120 },
  { cat: 'fruits-vegetables', sku: 'banana', name: 'Банан', price: 18, oldPrice: 20, unit: KG, stock: 80 },
  { cat: 'fruits-vegetables', sku: 'tomato', name: 'Помидор', price: 10, unit: KG, stock: 150 },
  { cat: 'fruits-vegetables', sku: 'cucumber', name: 'Бодиринг', price: 8, unit: KG, stock: 140 },
  { cat: 'fruits-vegetables', sku: 'potato', name: 'Картошка', price: 4, unit: KG, stock: 300 },
  { cat: 'dairy', sku: 'milk-32-1l', name: 'Шир 3,2%', size: '1 л', price: 11, stock: 60 },
  { cat: 'dairy', sku: 'kefir-25-1l', name: 'Кефир 2,5%', size: '1 л', price: 10, stock: 45 },
  { cat: 'dairy', sku: 'yogurt-500', name: 'Ҷурғот', brand: 'Lactel', size: '500 г', price: 8, oldPrice: 9, stock: 40 },
  { cat: 'dairy', sku: 'butter-82-200', name: 'Равғани маска 82%', brand: 'Президент', size: '200 г', price: 25, stock: 30 },
  { cat: 'bread', sku: 'non-fatir', name: 'Нони фатир', size: '1 дона', price: 4, stock: 100 },
  { cat: 'bread', sku: 'baton-white', name: 'Батони сафед', size: '400 г', price: 3, stock: 90 },
  { cat: 'bread', sku: 'sambusa-beef', name: 'Самбӯсаи гӯштӣ', size: '1 дона', price: 6, stock: 50 },
  { cat: 'meat', sku: 'beef-fillet', name: 'Гӯшти гов (беустухон)', price: 85, unit: KG, stock: 40 },
  { cat: 'meat', sku: 'chicken-whole', name: 'Мурғи пурра', price: 28, oldPrice: 32, unit: KG, stock: 60 },
  { cat: 'drinks', sku: 'water-1-5', name: 'Оби нӯшокӣ', size: '1,5 л', price: 3, stock: 200 },
  { cat: 'drinks', sku: 'cola-1-5', name: 'Coca-Cola', brand: 'Coca-Cola', size: '1,5 л', price: 10, stock: 120 },
  { cat: 'drinks', sku: 'juice-apple-1l', name: 'Шарбати себ', size: '1 л', price: 12, oldPrice: 14, stock: 70 },
  { cat: 'drinks', sku: 'tea-green-100', name: 'Чойи кабуд', brand: 'Ahmad Tea', size: '100 г', price: 15, stock: 50 },
  { cat: 'sweets', sku: 'chocolate-milk-90', name: 'Шоколади ширӣ', brand: 'Alpen Gold', size: '90 г', price: 11, stock: 80 },
  { cat: 'sweets', sku: 'halva-sunflower-350', name: 'Ҳалвои офтобпараст', size: '350 г', price: 13, stock: 35 },
  { cat: 'grocery', sku: 'rice-devzira-1kg', name: 'Биринҷи девзира', size: '1 кг', price: 20, stock: 90 },
  { cat: 'grocery', sku: 'oil-sunflower-1l', name: 'Равғани офтобпараст', size: '1 л', price: 18, stock: 75 },
  { cat: 'grocery', sku: 'sugar-1kg', name: 'Шакар', size: '1 кг', price: 11, stock: 110 },
  { cat: 'grocery', sku: 'pasta-500', name: 'Макарон', brand: 'Makfa', size: '500 г', price: 8, oldPrice: 9, stock: 85 },
  { cat: 'household', sku: 'dish-soap-500', name: 'Воситаи зарфшӯӣ', brand: 'Fairy', size: '500 мл', price: 20, stock: 40 },
  { cat: 'household', sku: 'napkins-100', name: 'Дастмоли коғазӣ', size: '100 дона', price: 6, stock: 60 },
];

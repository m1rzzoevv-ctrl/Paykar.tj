import { ProductUnit } from '../products/product.entity.js';

export const SEED_CATEGORIES = [
  { slug: 'fruits-vegetables', nameUz: 'Meva va sabzavotlar', nameRu: 'Фрукты и овощи', nameEn: 'Fruits & vegetables', sortOrder: 1 },
  { slug: 'dairy', nameUz: 'Sut mahsulotlari', nameRu: 'Молочные продукты', nameEn: 'Dairy', sortOrder: 2 },
  { slug: 'bread', nameUz: 'Non va pishiriqlar', nameRu: 'Хлеб и выпечка', nameEn: 'Bread & bakery', sortOrder: 3 },
  { slug: 'meat', nameUz: "Go'sht", nameRu: 'Мясо', nameEn: 'Meat', sortOrder: 4 },
  { slug: 'drinks', nameUz: 'Ichimliklar', nameRu: 'Напитки', nameEn: 'Drinks', sortOrder: 5 },
  { slug: 'sweets', nameUz: 'Shirinliklar', nameRu: 'Сладости', nameEn: 'Sweets', sortOrder: 6 },
  { slug: 'grocery', nameUz: 'Bakaleya', nameRu: 'Бакалея', nameEn: 'Grocery', sortOrder: 7 },
  { slug: 'household', nameUz: "Ro'zg'or buyumlari", nameRu: 'Бытовые товары', nameEn: 'Household', sortOrder: 8 },
];

type SeedProduct = {
  cat: string;
  sku: string;
  name: string;
  brand?: string;
  size?: string;
  price: number;
  oldPrice?: number;
  unit?: ProductUnit;
  stock: number;
};

const KG = ProductUnit.KILOGRAM;

export const SEED_PRODUCTS: SeedProduct[] = [
  { cat: 'fruits-vegetables', sku: 'apple-red', name: 'Olma qizil', price: 18900, unit: KG, stock: 120 },
  { cat: 'fruits-vegetables', sku: 'banana', name: 'Banan', price: 24900, oldPrice: 27900, unit: KG, stock: 80 },
  { cat: 'fruits-vegetables', sku: 'tomato', name: 'Pomidor', price: 15900, unit: KG, stock: 150 },
  { cat: 'fruits-vegetables', sku: 'cucumber', name: 'Bodring', price: 12900, unit: KG, stock: 140 },
  { cat: 'fruits-vegetables', sku: 'potato', name: 'Kartoshka', price: 6900, unit: KG, stock: 300 },
  { cat: 'dairy', sku: 'milk-32-1l', name: 'Sut 3.2%', brand: 'Musaffo', size: '1 L', price: 14990, stock: 60 },
  { cat: 'dairy', sku: 'kefir-25-1l', name: 'Kefir 2.5%', brand: 'Musaffo', size: '1 L', price: 13490, stock: 45 },
  { cat: 'dairy', sku: 'qatiq-500', name: 'Qatiq', brand: 'Lactel', size: '500 g', price: 9990, oldPrice: 11490, stock: 40 },
  { cat: 'dairy', sku: 'butter-82-200', name: "Sariyog' 82%", brand: 'Президент', size: '200 g', price: 32990, stock: 30 },
  { cat: 'bread', sku: 'non-patir', name: 'Patir non', size: '1 dona', price: 5000, stock: 100 },
  { cat: 'bread', sku: 'baton-white', name: 'Oq baton', size: '400 g', price: 4500, stock: 90 },
  { cat: 'bread', sku: 'samsa-beef', name: "Go'shtli somsa", size: '1 dona', price: 9000, stock: 50 },
  { cat: 'meat', sku: 'beef-fillet', name: "Mol go'shti (lahm)", price: 119000, unit: KG, stock: 40 },
  { cat: 'meat', sku: 'chicken-whole', name: 'Tovuq butun', price: 39900, oldPrice: 44900, unit: KG, stock: 60 },
  { cat: 'drinks', sku: 'water-hydrolife-1-5', name: 'Ichimlik suvi', brand: 'Hydrolife', size: '1.5 L', price: 3990, stock: 200 },
  { cat: 'drinks', sku: 'cola-1-5', name: 'Coca-Cola', brand: 'Coca-Cola', size: '1.5 L', price: 12990, stock: 120 },
  { cat: 'drinks', sku: 'juice-apple-1l', name: 'Olma sharbati', brand: 'Bliss', size: '1 L', price: 15990, oldPrice: 17990, stock: 70 },
  { cat: 'drinks', sku: 'tea-green-100', name: "Ko'k choy", brand: 'Ahmad Tea', size: '100 g', price: 21990, stock: 50 },
  { cat: 'sweets', sku: 'chocolate-milk-90', name: 'Sutli shokolad', brand: 'Alpen Gold', size: '90 g', price: 14990, stock: 80 },
  { cat: 'sweets', sku: 'halva-sunflower-350', name: 'Kungaboqar holvasi', size: '350 g', price: 18990, stock: 35 },
  { cat: 'grocery', sku: 'rice-devzira-1kg', name: 'Guruch Devzira', size: '1 kg', price: 29900, stock: 90 },
  { cat: 'grocery', sku: 'oil-sunflower-1l', name: "Kungaboqar yog'i", brand: 'Oltin Kuz', size: '1 L', price: 22990, stock: 75 },
  { cat: 'grocery', sku: 'sugar-1kg', name: 'Shakar', size: '1 kg', price: 13990, stock: 110 },
  { cat: 'grocery', sku: 'pasta-500', name: 'Makaron', brand: 'Makfa', size: '500 g', price: 10990, oldPrice: 12490, stock: 85 },
  { cat: 'household', sku: 'dish-soap-500', name: 'Idish yuvish vositasi', brand: 'Fairy', size: '500 ml', price: 24990, stock: 40 },
  { cat: 'household', sku: 'napkins-100', name: "Qog'oz salfetka", size: '100 dona', price: 7990, stock: 60 },
];

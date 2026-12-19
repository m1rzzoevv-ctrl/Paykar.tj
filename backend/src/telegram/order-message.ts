import type { Order } from '../orders/order.entity.js';

/** Telegram cuts messages at 4096 characters; a long order lists only its first goods. */
const MAX_ITEMS = 30;

/** Customers write their own name, address and note: none of it may become markup. */
const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const grouped = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');

/** The message a super admin gets about a new order (Telegram HTML, in Tajik). */
export function orderMessage(order: Order): string {
  const { customer, items, note } = order;
  const goods = items
    .slice(0, MAX_ITEMS)
    .map((i) => `• ${escape(i.productName)} × ${i.quantity} = ${grouped(i.lineTotal)}`);
  if (items.length > MAX_ITEMS) goods.push(`• ва боз ${items.length - MAX_ITEMS} мол`);

  return [
    `🛒 <b>Фармоиши нав №${order.id}</b>`,
    '',
    `👤 ${escape(customer?.fullName ?? `Мизоҷ ${order.customerId}`)}`,
    ...(customer ? [`📞 ${escape(customer.phone)}`] : []),
    `📍 ${escape(order.deliveryAddress)}`,
    ...(note ? [`💬 ${escape(note)}`] : []),
    '',
    ...goods,
    '',
    `<b>Ҳамагӣ: ${grouped(order.total)} сомонӣ</b>`,
  ].join('\n');
}

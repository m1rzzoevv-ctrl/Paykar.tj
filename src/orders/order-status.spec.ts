import { OrderStatus } from './order.entity.js';
import { canMove, mergeItems } from './order-status.js';

describe('order status rules', () => {
  it('allows the normal path', () => {
    expect(canMove(OrderStatus.NEW, OrderStatus.CONFIRMED)).toBe(true);
    expect(canMove(OrderStatus.CONFIRMED, OrderStatus.DELIVERING)).toBe(true);
    expect(canMove(OrderStatus.DELIVERING, OrderStatus.DELIVERED)).toBe(true);
  });

  it('allows cancelling only before delivery starts', () => {
    expect(canMove(OrderStatus.NEW, OrderStatus.CANCELLED)).toBe(true);
    expect(canMove(OrderStatus.CONFIRMED, OrderStatus.CANCELLED)).toBe(true);
    expect(canMove(OrderStatus.DELIVERING, OrderStatus.CANCELLED)).toBe(false);
  });

  it('never leaves a finished order', () => {
    for (const to of Object.values(OrderStatus)) {
      expect(canMove(OrderStatus.DELIVERED, to)).toBe(false);
      expect(canMove(OrderStatus.CANCELLED, to)).toBe(false);
    }
  });

  it('does not skip steps', () => {
    expect(canMove(OrderStatus.NEW, OrderStatus.DELIVERED)).toBe(false);
  });
});

describe('mergeItems', () => {
  it('adds up repeated products', () => {
    const merged = mergeItems([
      { productId: 1, quantity: 2 },
      { productId: 2, quantity: 1 },
      { productId: 1, quantity: 3 },
    ]);
    expect([...merged]).toEqual([
      [1, 5],
      [2, 1],
    ]);
  });
});

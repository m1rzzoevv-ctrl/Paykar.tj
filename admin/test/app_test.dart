import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:paykar_admin/main.dart';
import 'package:paykar_admin/models.dart';
import 'package:paykar_admin/session.dart';
import 'package:paykar_admin/widgets.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  test('money is in somoni and groups thousands', () {
    expect(money(0), '0 сомонӣ');
    expect(money(11), '11 сомонӣ');
    expect(money(12500), '12\u202F500 сомонӣ');
    expect(money(1250000), '1\u202F250\u202F000 сомонӣ');
    expect(grouped(-3500), '-3\u202F500');
  });

  test('order status moves follow the server rules', () {
    expect(OrderStatus.new_.next, [OrderStatus.confirmed, OrderStatus.cancelled]);
    expect(OrderStatus.confirmed.next, [OrderStatus.delivering, OrderStatus.cancelled]);
    expect(OrderStatus.delivering.next, [OrderStatus.delivered]);
    expect(OrderStatus.delivered.next, isEmpty);
    expect(OrderStatus.cancelled.next, isEmpty);
    expect(OrderStatus.new_.deletable && OrderStatus.cancelled.deletable, isTrue);
    expect(OrderStatus.confirmed.deletable, isFalse);
  });

  test('roles decide what an admin may do', () {
    Admin as(String role) => Admin.fromJson({
          'id': 1,
          'createdAt': '2026-12-16T10:00:00.000Z',
          'updatedAt': '2026-12-16T10:00:00.000Z',
          'username': 'u',
          'fullName': 'U',
          'role': role,
          'isActive': true,
        });
    expect(as('super_admin').canManageAdmins, isTrue);
    expect(as('admin').canManageAdmins, isFalse);
    expect(as('admin').canEditCatalog, isTrue);
    expect(as('manager').canEditCatalog, isFalse);
    expect(as('manager').canDeleteOrders, isFalse);
  });

  test('a list page parses into PageResult', () {
    final r = CategoryListDto.fromJson({
      'data': [
        {
          'id': 2,
          'createdAt': '2026-12-16T10:00:00.000Z',
          'updatedAt': '2026-12-16T10:00:00.000Z',
          'slug': 'dairy',
          'nameTg': 'Маҳсулоти ширӣ',
          'nameRu': 'Молочные продукты',
          'nameEn': 'Dairy',
          'sortOrder': 2,
          'productCount': 4,
        },
      ],
      'meta': {'total': 8, 'page': 1, 'limit': 20, 'totalPages': 1},
    });
    final page = PageResult(r.data, r.meta);
    expect(page.items.single.productCount, 4);
    expect(page.items.single.title, 'Маҳсулоти ширӣ');
    expect(page.total, 8);
  });

  test('a category without a Tajik name shows its Russian one', () {
    final c = Category.fromJson({
      'id': 1,
      'createdAt': '2026-12-16T10:00:00.000Z',
      'updatedAt': '2026-12-16T10:00:00.000Z',
      'slug': 'meat',
      'nameTg': '',
      'nameRu': 'Мясо',
      'nameEn': 'Meat',
      'sortOrder': 4,
    });
    expect(c.title, 'Мясо');
  });

  testWidgets('without a saved token the sign-in page shows', (tester) async {
    SharedPreferences.setMockInitialValues({});
    final session = Session();
    await tester.pumpWidget(PaykarAdminApp(session: session));
    await tester.runAsync(session.restore);
    await tester.pumpAndSettle();
    expect(find.text('Панели админ'), findsOneWidget);
    expect(find.widgetWithText(FilledButton, 'Даромадан'), findsOneWidget);

    // Empty form: both fields complain, nothing is sent.
    await tester.tap(find.widgetWithText(FilledButton, 'Даромадан'));
    await tester.pump();
    expect(find.text('Пур кунед'), findsNWidgets(2));
  });
}

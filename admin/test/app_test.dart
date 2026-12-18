import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:paykar_admin/main.dart';
import 'package:paykar_admin/models.dart';
import 'package:paykar_admin/session.dart';
import 'package:paykar_admin/widgets.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  test('money groups thousands', () {
    expect(money(0), '0 сўм');
    expect(money(14990), '14\u202F990 сўм');
    expect(money(1250000), '1\u202F250\u202F000 сўм');
    expect(grouped(-3500), '-3\u202F500');
  });

  test('order status moves follow the server rules', () {
    expect(OrderStatus.newOrder.next, [OrderStatus.confirmed, OrderStatus.cancelled]);
    expect(OrderStatus.confirmed.next, [OrderStatus.delivering, OrderStatus.cancelled]);
    expect(OrderStatus.delivering.next, [OrderStatus.delivered]);
    expect(OrderStatus.delivered.next, isEmpty);
    expect(OrderStatus.cancelled.next, isEmpty);
    expect(OrderStatus.newOrder.deletable && OrderStatus.cancelled.deletable, isTrue);
    expect(OrderStatus.confirmed.deletable, isFalse);
  });

  test('roles decide what an admin may do', () {
    Admin as(String role) =>
        Admin.fromJson({'id': 1, 'username': 'u', 'fullName': 'U', 'role': role, 'isActive': true});
    expect(as('super_admin').canManageAdmins, isTrue);
    expect(as('admin').canManageAdmins, isFalse);
    expect(as('admin').canEditCatalog, isTrue);
    expect(as('manager').canEditCatalog, isFalse);
    expect(as('manager').canDeleteOrders, isFalse);
  });

  test('a list page parses', () {
    final page = PageResult.fromJson({
      'data': [
        {'id': 2, 'slug': 'dairy', 'nameUz': 'Sut', 'nameRu': 'Молоко', 'nameEn': 'Dairy', 'sortOrder': 2, 'productCount': 4},
      ],
      'meta': {'total': 8, 'page': 1, 'limit': 20, 'totalPages': 1},
    }, Category.fromJson);
    expect(page.items.single.productCount, 4);
    expect(page.total, 8);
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

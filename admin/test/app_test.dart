import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:paykar_admin/api/api_client.dart';
import 'package:paykar_admin/departments.dart';
import 'package:paykar_admin/main.dart';
import 'package:paykar_admin/models.dart';
import 'package:paykar_admin/session.dart';
import 'package:paykar_admin/theme.dart';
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

  test('dates read like people say them', () {
    final now = DateTime(2026, 12, 19, 18);
    expect(dateTime(DateTime(2026, 12, 19, 9, 5), now: now), 'имрӯз, 09:05');
    expect(dateTime(DateTime(2026, 12, 18, 23, 59), now: now), 'дирӯз, 23:59');
    expect(dateTime(DateTime(2026, 12, 1, 7), now: now), '01.12.2026, 07:00');
    expect(dateTime(null), '—');
  });

  test('waiting time reads in whole minutes, hours or days', () {
    final now = DateTime(2026, 12, 19, 12);
    expect(waited(now.subtract(const Duration(seconds: 30)), now: now), 'ҳозир');
    expect(waited(now.subtract(const Duration(minutes: 12)), now: now), '12 дақиқа');
    expect(waited(now.subtract(const Duration(hours: 3, minutes: 59)), now: now), '3 соат');
    expect(waited(now.subtract(const Duration(days: 2, hours: 5)), now: now), '2 рӯз');
  });

  test('a code is made from a Tajik name', () {
    expect(slugify('Шир 3,2% 1 л'), 'shir-3-2-1-l');
    expect(slugify('Ҳалвои офтобпараст'), 'halvoi-oftobparast');
    expect(slugify('  Ҷурғот, қаймоқ ӯ ӣ '), 'jurghot-qaymoq-u-i');
    expect(slugRule(slugify('Нӯшокиҳо & чой')), isNull);
  });

  test('server errors are shown in Tajik', () {
    expect(inTajik('Not enough "Шир 3,2%": 3 left, 5 wanted'), 'Моли «Шир 3,2%» намерасад: 3 мондааст, 5 лозим аст.');
    expect(inTajik('Category has 4 products. Move or delete them first.'), contains('4 мол'));
    expect(inTajik('Order 7 not found'), contains('ёфт нашуд'));
    expect(inTajik('Something new'), 'Something new');
  });

  test('a category has the colour of its place in the shop', () {
    CategoryWithCountDto category(int id, int order) => CategoryWithCountDto(
        id: id, createdAt: DateTime(2026), updatedAt: DateTime(2026), slug: 'c$id', nameTg: 'C$id', nameRu: '', nameEn: '', sortOrder: order, productCount: 0);
    final d = Departments([category(9, 2), category(4, 1), category(3, 2)]);
    expect(d.all.map((c) => c.id), [4, 3, 9]);
    expect(d.color(4), Shop.departments[0]);
    expect(d.color(9), Shop.departments[2]);
    expect(d.color(77), Shop.dim);
    expect(d.byId(null), isNull);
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
    expect(find.text('Панели кормандон'), findsOneWidget);
    expect(find.widgetWithText(FilledButton, 'Даромадан'), findsOneWidget);

    // Empty form: both fields complain, nothing is sent.
    await tester.tap(find.widgetWithText(FilledButton, 'Даромадан'));
    await tester.pump();
    expect(find.text('Инро пур кунед'), findsNWidgets(2));
  });
}

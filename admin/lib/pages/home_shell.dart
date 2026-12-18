import 'package:flutter/material.dart';

import '../models.dart';
import '../session.dart';
import '../widgets.dart';
import 'admins_page.dart';
import 'categories_page.dart';
import 'customers_page.dart';
import 'dashboard_page.dart';
import 'orders_page.dart';
import 'products_page.dart';
import 'profile_page.dart';

class _Section {
  const _Section(this.title, this.icon, this.build);

  final String title;
  final IconData icon;
  final Widget Function() build;
}

/// The frame around every page: a side menu on wide screens, a drawer on phones.
/// The menu shows only what the signed-in admin's role may open.
class HomeShell extends StatefulWidget {
  const HomeShell({super.key});

  @override
  State<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends State<HomeShell> {
  int _index = 0;

  List<_Section> _sections(Admin me) => [
        _Section('Асосӣ', Icons.dashboard, () => const DashboardPage()),
        _Section('Фармоишҳо', Icons.receipt_long, () => const OrdersPage()),
        _Section('Маҳсулот', Icons.inventory_2, () => const ProductsPage()),
        if (me.canEditCatalog) _Section('Категорияҳо', Icons.category, () => const CategoriesPage()),
        _Section('Мизоҷон', Icons.people, () => const CustomersPage()),
        if (me.canManageAdmins) _Section('Админҳо', Icons.admin_panel_settings, () => const AdminsPage()),
        _Section('Профил', Icons.account_circle, () => const ProfilePage()),
      ];

  Future<void> _logout() async {
    if (await confirm(context, 'Аз панел баромадан?', yes: 'Баромадан')) {
      if (mounted) await context.session.logout();
    }
  }

  @override
  Widget build(BuildContext context) {
    final me = context.me;
    final sections = _sections(me);
    if (_index >= sections.length) _index = 0;
    final current = sections[_index];
    final narrow = isNarrow(context);
    final wide = MediaQuery.sizeOf(context).width >= 1100;

    final appBar = AppBar(
      title: Text(current.title),
      actions: [
        if (!narrow)
          Padding(
            padding: const EdgeInsets.only(right: 8),
            child: Center(child: Text('${me.fullName} · ${me.role.label}')),
          ),
        IconButton(onPressed: _logout, icon: const Icon(Icons.logout), tooltip: 'Баромадан'),
      ],
    );
    final body = KeyedSubtree(key: ValueKey(_index), child: current.build());

    if (narrow) {
      return Scaffold(
        appBar: appBar,
        drawer: NavigationDrawer(
          selectedIndex: _index,
          onDestinationSelected: (i) {
            setState(() => _index = i);
            Navigator.pop(context);
          },
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(28, 20, 16, 12),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text('Paykar.tj', style: Theme.of(context).textTheme.titleLarge),
                Text('${me.fullName} · ${me.role.label}'),
              ]),
            ),
            for (final s in sections) NavigationDrawerDestination(icon: Icon(s.icon), label: Text(s.title)),
          ],
        ),
        body: body,
      );
    }

    return Scaffold(
      appBar: appBar,
      body: Row(children: [
        NavigationRail(
          extended: wide,
          selectedIndex: _index,
          onDestinationSelected: (i) => setState(() => _index = i),
          labelType: wide ? NavigationRailLabelType.none : NavigationRailLabelType.all,
          leading: Padding(
            padding: const EdgeInsets.symmetric(vertical: 8),
            child: Icon(Icons.storefront, color: Theme.of(context).colorScheme.primary),
          ),
          destinations: [
            for (final s in sections) NavigationRailDestination(icon: Icon(s.icon), label: Text(s.title)),
          ],
        ),
        const VerticalDivider(width: 1),
        Expanded(child: body),
      ]),
    );
  }
}

import 'dart:async';

import 'package:flutter/material.dart';

import '../festive.dart';
import '../models.dart';
import '../nav.dart';
import '../session.dart';
import '../theme.dart';
import '../widgets.dart';
import 'admins_page.dart';
import 'categories_page.dart';
import 'customers_page.dart';
import 'dashboard_page.dart';
import 'orders_page.dart';
import 'products_page.dart';
import 'profile_page.dart';
import 'reports_page.dart';

class _Place {
  const _Place(this.section, this.title, this.about, this.icon, this.page);

  final AppSection section;
  final String title;

  /// One short line under the name, so nobody has to guess.
  final String about;
  final IconData icon;
  final Widget page;
}

const _daily = [
  _Place(AppSection.home, 'Асосӣ', 'Чӣ кор кардан лозим', Icons.home_outlined, DashboardPage()),
  _Place(AppSection.orders, 'Фармоишҳо', 'Қабул ва расонидан', Icons.receipt_long_outlined, OrdersPage()),
  _Place(AppSection.products, 'Маҳсулот', 'Нарх, сурат ва захира', Icons.shopping_basket_outlined, ProductsPage()),
  _Place(AppSection.customers, 'Мизоҷон', 'Телефон ва суроға', Icons.people_outline, CustomersPage()),
];

/// Every sale counted. In the daily list on wide screens, under «Дигар» on phones.
const _reports =
    _Place(AppSection.reports, 'Ҳисобот', 'Ҳамаи фурӯшҳо ҳисоб', Icons.assessment_outlined, ReportsPage());

const _categories =
    _Place(AppSection.categories, 'Категорияҳо', 'Бахшҳои мағоза', Icons.grid_view_outlined, CategoriesPage());
const _staff = _Place(AppSection.staff, 'Кормандон', 'Кӣ ба панел медарояд', Icons.badge_outlined, AdminsPage());
const _bossProfile =
    _Place(AppSection.profile, 'Профил', 'Telegram ва пароли ман', Icons.account_circle_outlined, ProfilePage());
const _profile = _Place(AppSection.profile, 'Профил', 'Пароли ман ва сервер', Icons.account_circle_outlined, ProfilePage());

/// The frame around every page. Wide screens: an indigo menu on the left with
/// the shop's atlas edge under the name. Phones: the shop's indigo bar on top,
/// buttons at the bottom. The menu shows only what the person's role may open.
class HomeShell extends StatefulWidget {
  const HomeShell({super.key});

  @override
  State<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends State<HomeShell> {
  final _nav = HomeNav();
  // The page follows the menu; the snow follows its switch in the session.
  late final _changes = Listenable.merge([_nav, context.session]);
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _checkOrders();
    _timer = Timer.periodic(const Duration(minutes: 1), (_) => _checkOrders());
  }

  @override
  void dispose() {
    _timer?.cancel();
    _nav.dispose();
    super.dispose();
  }

  Future<void> _checkOrders() async {
    final more = await _nav.refreshCounts(context.api);
    if (mounted && more > 0) showMessage(context, more == 1 ? 'Фармоиши нав омад' : '$more фармоиши нав омад');
  }

  Future<void> _logout() async {
    if (await confirm(context, 'Аз панел мебароед?', yes: 'Баромадан')) {
      if (mounted) await context.session.logout();
    }
  }

  @override
  Widget build(BuildContext context) {
    final me = context.me;
    final setup = [if (me.canEditCatalog) _categories, if (me.canManageAdmins) _staff, me.isSuper ? _bossProfile : _profile];

    return HomeNavScope(
      nav: _nav,
      child: ListenableBuilder(
        listenable: _changes,
        builder: (context, _) {
          final places = [..._daily, _reports, ...setup];
          final current = places.firstWhere((p) => p.section == _nav.section, orElse: () => _daily.first);
          final body = KeyedSubtree(key: ValueKey(current.section), child: current.page);
          return isNarrow(context) ? _phone(current, setup, body) : _wide(current, setup, body);
        },
      ),
    );
  }

  bool get _festive => newYearSeason();
  bool get _snowing => _festive && context.session.snow;

  /// The snow switch, in the New Year weeks only.
  Widget? _snowButton() => !_festive
      ? null
      : IconButton(
          onPressed: () => context.session.setSnow(!context.session.snow),
          isSelected: context.session.snow,
          icon: const Icon(Icons.ac_unit, color: Shop.onIndigoDim),
          selectedIcon: const Icon(Icons.ac_unit, color: Shop.saffron),
          tooltip: context.session.snow ? 'Барфро қатъ кардан' : 'Барф борад',
        );

  Widget _wide(_Place current, List<_Place> setup, Widget body) => Scaffold(
        body: Row(children: [
          Stack(children: [
            _SideMenu(
              current: current,
              setup: setup,
              nav: _nav,
              onLogout: _logout,
              festive: _festive,
              snowButton: _snowButton(),
            ),
            if (_snowing) const Positioned.fill(child: Snowfall(seed: 3)),
          ]),
          Expanded(
            child: Stack(children: [
              Positioned.fill(child: body),
              if (_snowing) const Positioned.fill(child: Snowfall(color: frost, heart: true, density: 0.7)),
            ]),
          ),
        ]),
      );

  Widget _phone(_Place current, List<_Place> setup, Widget body) {
    final index = _daily.indexOf(current);
    final fresh = _nav.count(OrderStatus.new_);
    return Scaffold(
      appBar: AppBar(
        title: current.section == AppSection.home ? const ShopName(size: 24) : Text(current.title),
        actions: [
          ?_snowButton(),
          IconButton(
            onPressed: _logout,
            icon: const Icon(Icons.logout, color: Shop.onIndigo),
            tooltip: 'Баромадан',
          ),
        ],
        bottom: const PreferredSize(preferredSize: Size.fromHeight(6), child: AtlasBand(height: 6)),
      ),
      body: Stack(children: [
        Positioned.fill(child: body),
        // The lights hang from the bar's atlas edge.
        // Only over the home poster's margin: on other pages it would cover the first line.
        if (_festive && current.section == AppSection.home)
          const Positioned(top: 0, left: 0, right: 0, child: Garland(onDark: false)),
        if (_snowing) const Positioned.fill(child: Snowfall(color: frost, heart: true, density: 0.9)),
      ]),
      bottomNavigationBar: NavigationBar(
        selectedIndex: index < 0 ? _daily.length : index,
        onDestinationSelected: (i) => i < _daily.length ? _nav.go(_daily[i].section) : _more([_reports, ...setup]),
        destinations: [
          for (final p in _daily)
            NavigationDestination(
              label: p.title,
              icon: p.section == AppSection.orders && fresh > 0
                  ? Badge(
                      backgroundColor: Shop.magenta,
                      textColor: Colors.white,
                      label: Text('$fresh', style: const TextStyle(fontWeight: FontWeight.w700)),
                      child: Icon(p.icon),
                    )
                  : Icon(p.icon),
            ),
          const NavigationDestination(label: 'Дигар', icon: Icon(Icons.menu)),
        ],
      ),
    );
  }

  /// The less used places, on phones.
  void _more(List<_Place> setup) {
    showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      builder: (sheet) => SafeArea(
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          for (final p in setup)
            ListTile(
              leading: Icon(p.icon, color: Shop.indigo),
              title: Text(p.title, style: Shop.title(17)),
              subtitle: Text(p.about),
              trailing: const Icon(Icons.chevron_right),
              onTap: () {
                Navigator.pop(sheet);
                _nav.go(p.section);
              },
            ),
          const SizedBox(height: 12),
        ]),
      ),
    );
  }
}

class _SideMenu extends StatelessWidget {
  const _SideMenu({
    required this.current,
    required this.setup,
    required this.nav,
    required this.onLogout,
    required this.festive,
    this.snowButton,
  });

  final _Place current;
  final List<_Place> setup;
  final HomeNav nav;
  final VoidCallback onLogout;
  final bool festive;
  final Widget? snowButton;

  @override
  Widget build(BuildContext context) {
    final me = context.me;
    Widget heading(String text) => Padding(
          padding: const EdgeInsets.fromLTRB(14, 20, 14, 6),
          child: Text(text, style: const TextStyle(color: Shop.onIndigoDim, fontSize: 13, fontWeight: FontWeight.w600)),
        );
    Widget item(_Place p) => _MenuItem(
          place: p,
          selected: p == current,
          count: p.section == AppSection.orders ? nav.count(OrderStatus.new_) : 0,
          onTap: () => nav.go(p.section),
        );

    return Container(
      width: 264,
      color: Shop.indigo,
      child: SafeArea(
        right: false,
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          const Padding(
            padding: EdgeInsets.fromLTRB(20, 22, 16, 18),
            child: Row(children: [
              ShopLogo(size: 40),
              SizedBox(width: 12),
              Expanded(child: ShopName(size: 26)),
            ]),
          ),
          const AtlasBand(height: 8),
          Expanded(
            child: Stack(children: [
              Positioned.fill(
                child: ListView(padding: const EdgeInsets.symmetric(horizontal: 12), children: [
                  heading('Ҳар рӯз'),
                  for (final p in [..._daily, _reports]) item(p),
                  heading('Танзимот'),
                  for (final p in setup) item(p),
                ]),
              ),
              // The lights hang from the atlas edge, over the gap above the list.
              if (festive) const Positioned(top: 0, left: 0, right: 0, child: Garland()),
            ]),
          ),
          Container(
            margin: const EdgeInsets.all(12),
            padding: const EdgeInsets.fromLTRB(12, 10, 4, 10),
            decoration: BoxDecoration(color: Shop.indigoRaised, borderRadius: BorderRadius.circular(Shop.plate)),
            child: Row(children: [
              CircleAvatar(
                radius: 18,
                backgroundColor: Shop.saffron,
                child: Text(
                  me.fullName.trim().isEmpty ? '?' : me.fullName.trim()[0].toUpperCase(),
                  style: Shop.title(16),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(
                    me.fullName,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w700),
                  ),
                  Text(me.role.label, style: const TextStyle(color: Shop.onIndigoDim, fontSize: 13)),
                ]),
              ),
              ?snowButton,
              IconButton(
                onPressed: onLogout,
                icon: const Icon(Icons.logout, color: Shop.onIndigo),
                tooltip: 'Аз панел баромадан',
              ),
            ]),
          ),
        ]),
      ),
    );
  }
}

class _MenuItem extends StatelessWidget {
  const _MenuItem({required this.place, required this.selected, required this.count, required this.onTap});

  final _Place place;
  final bool selected;
  final int count;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final shape = RoundedRectangleBorder(borderRadius: BorderRadius.circular(Shop.plate));
    return Padding(
      padding: const EdgeInsets.only(bottom: 4),
      child: Semantics(
        selected: selected,
        child: Material(
          // "You are here" is the light plate: it cannot be missed on indigo.
          color: selected ? Shop.silk : Colors.transparent,
          shape: shape,
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: onTap,
            // One see-through hover for both states: an ink highlight keeps the
            // alpha it was made with, so switching it to transparent on
            // selection painted the item black.
            hoverColor: const Color(0x1FFFFFFF),
            splashColor: const Color(0x29FFFFFF),
            child: Padding(
              padding: const EdgeInsets.fromLTRB(14, 9, 12, 9),
              child: Row(children: [
                Icon(place.icon, size: 24, color: selected ? Shop.indigo : Shop.onIndigoDim),
                const SizedBox(width: 13),
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(
                      place.title,
                      style: TextStyle(
                        fontSize: 16,
                        height: 1.25,
                        fontWeight: FontWeight.w700,
                        color: selected ? Shop.indigo : Colors.white,
                      ),
                    ),
                    Text(
                      place.about,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontSize: 12.5,
                        height: 1.3,
                        color: selected ? Shop.dim : Shop.onIndigoDim,
                      ),
                    ),
                  ]),
                ),
                if (count > 0) CountDot(count),
              ]),
            ),
          ),
        ),
      ),
    );
  }
}

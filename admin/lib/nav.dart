import 'package:flutter/widgets.dart';

import 'models.dart';

/// The places of the panel, in menu order.
enum AppSection { home, orders, products, customers, reports, categories, staff, profile }

/// Where the admin is, and how many orders wait in each status. Any page can
/// send the admin to another one: `context.nav.go(AppSection.orders, status: ...)`.
class HomeNav extends ChangeNotifier {
  AppSection section = AppSection.home;

  /// The open tab of the orders page; null is "all".
  OrderStatus? orderStatus = OrderStatus.new_;

  /// The category open on the products page; null is "all".
  int? productCategory;

  Map<OrderStatus, int> orders = const {};

  int count(OrderStatus status) => orders[status] ?? 0;

  void go(AppSection to, {OrderStatus? status, int? category}) {
    section = to;
    if (status != null) orderStatus = status;
    if (category != null) productCategory = category;
    notifyListeners();
  }

  void showOrders(OrderStatus? status) {
    orderStatus = status;
    notifyListeners();
  }

  void showCategory(int? id) {
    productCategory = id;
    notifyListeners();
  }

  void setCounts(List<StatusCountDto> counts) {
    orders = {for (final c in counts) c.status: c.count};
    notifyListeners();
  }

  /// Asks the server how many orders there are. Returns how many new ones
  /// have come since the last time.
  Future<int> refreshCounts(KorzinkaApi api) async {
    final known = orders.isNotEmpty;
    final before = count(OrderStatus.new_);
    try {
      setCounts((await api.dashboard.get(days: 1, lowStock: 0)).ordersByStatus);
    } on ApiException {
      return 0; // The open page shows the problem; the numbers just stay old.
    }
    final more = count(OrderStatus.new_) - before;
    return known && more > 0 ? more : 0;
  }
}

class HomeNavScope extends InheritedNotifier<HomeNav> {
  const HomeNavScope({super.key, required HomeNav nav, required super.child}) : super(notifier: nav);
}

extension HomeNavOf on BuildContext {
  /// Rebuilds the widget when the place or the numbers change.
  HomeNav get watchNav => dependOnInheritedWidgetOfExactType<HomeNavScope>()!.notifier!;
  HomeNav get nav => getInheritedWidgetOfExactType<HomeNavScope>()!.notifier!;
}

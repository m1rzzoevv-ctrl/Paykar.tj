// The data types come from Swagger (api/korzinka_api.g.dart, generated).
// This file adds only what the screens need on top: labels, role rights,
// order status rules, and one shape for every paged list.

import 'api/korzinka_api.g.dart';

export 'api/api_client.dart' show ApiException, Json;
export 'api/korzinka_api.g.dart';

/// One page of any list the API returns as `{ data: [...], meta: {...} }`.
class PageResult<T> {
  PageResult(this.items, PageMetaDto meta)
      : total = meta.total,
        page = meta.page,
        totalPages = meta.totalPages;

  final List<T> items;
  final int total;
  final int page;
  final int totalPages;
}

extension AdminRoleLabel on AdminRole {
  String get label => switch (this) {
        AdminRole.superAdmin => 'Супер-админ',
        AdminRole.admin => 'Админ',
        AdminRole.manager => 'Менеҷер',
      };

  /// What this person may do, in plain words.
  String get about => switch (this) {
        AdminRole.superAdmin => 'Ҳама чиз, ҳамчунин илова кардани кормандон',
        AdminRole.admin => 'Маҳсулот, категорияҳо, мизоҷон ва фармоишҳо',
        AdminRole.manager => 'Фармоишҳо, захираи мол ва дидани мизоҷон',
      };
}

/// What each role may do. Same rules as the server's @AdminOnly(...).
extension AdminRights on Admin {
  bool get isSuper => role == AdminRole.superAdmin;

  /// Categories and products: create, edit, delete.
  bool get canEditCatalog => role != AdminRole.manager;

  /// Customers: edit and delete. Orders: delete.
  bool get canEditCustomers => role != AdminRole.manager;
  bool get canDeleteOrders => role != AdminRole.manager;

  bool get canManageAdmins => isSuper;
}

extension OrderStatusRules on OrderStatus {
  String get label => switch (this) {
        OrderStatus.new_ => 'Нав',
        OrderStatus.confirmed => 'Тасдиқшуда',
        OrderStatus.delivering => 'Дар роҳ',
        OrderStatus.delivered => 'Супорида шуд',
        OrderStatus.cancelled => 'Бекоршуда',
      };

  /// Where an order may go from here. Same rules as the server.
  List<OrderStatus> get next => switch (this) {
        OrderStatus.new_ => const [OrderStatus.confirmed, OrderStatus.cancelled],
        OrderStatus.confirmed => const [OrderStatus.delivering, OrderStatus.cancelled],
        OrderStatus.delivering => const [OrderStatus.delivered],
        OrderStatus.delivered || OrderStatus.cancelled => const [],
      };

  /// Text for the button that moves an order to this status.
  String get actionLabel => switch (this) {
        OrderStatus.confirmed => 'Тасдиқ кардан',
        OrderStatus.delivering => 'Ба роҳ фиристодан',
        OrderStatus.delivered => 'Мизоҷ гирифт',
        OrderStatus.cancelled => 'Бекор кардан',
        OrderStatus.new_ => 'Нав',
      };

  /// What to do with an order in this status.
  String get todo => switch (this) {
        OrderStatus.new_ => 'Ба мизоҷ занг занед ва фармоишро тасдиқ кунед.',
        OrderStatus.confirmed => 'Молро ҷамъ кунед, ба курер диҳед ва ба роҳ фиристед.',
        OrderStatus.delivering => 'Курер дар роҳ аст. Вақте мизоҷ молро гирифт, қайд кунед.',
        OrderStatus.delivered => 'Тамом: мизоҷ молро гирифт.',
        OrderStatus.cancelled => 'Бекор шуд, мол ба захира баргашт.',
      };

  /// Address and note can be changed only while the order is new.
  bool get editable => this == OrderStatus.new_;

  /// Only new or cancelled orders can be deleted.
  bool get deletable => this == OrderStatus.new_ || this == OrderStatus.cancelled;
}

/// The name to show: Tajik, or Russian while the Tajik one is still empty.
extension CategoryTitle on Category {
  String get title => nameTg.isNotEmpty ? nameTg : nameRu;
}

extension CategoryWithCountTitle on CategoryWithCountDto {
  String get title => nameTg.isNotEmpty ? nameTg : nameRu;
}

extension ProductUnitLabel on ProductUnit {
  String get label => switch (this) {
        ProductUnit.pc => 'дона',
        ProductUnit.kg => 'кг',
      };
}

extension ProductPrice on Product {
  bool get onSale => oldPrice != null && oldPrice! > price;
}

import 'package:flutter/material.dart';

import 'models.dart';
import 'theme.dart';

/// The categories in shop order, each with its colour from the shop's signs.
class Departments {
  Departments(List<CategoryWithCountDto> categories)
      : all = [...categories]..sort((a, b) {
          final byOrder = a.sortOrder.compareTo(b.sortOrder);
          return byOrder != 0 ? byOrder : a.id.compareTo(b.id);
        });

  final List<CategoryWithCountDto> all;

  CategoryWithCountDto? byId(int? id) => all.where((c) => c.id == id).firstOrNull;

  Color color(int categoryId) {
    final i = all.indexWhere((c) => c.id == categoryId);
    return i < 0 ? Shop.dim : Shop.departments[i % Shop.departments.length];
  }
}

/// A picture for a category, found by its code; a basket for unknown ones.
IconData departmentIcon(String? slug) {
  const icons = {
    'fruit': Icons.eco_outlined,
    'vegetable': Icons.eco_outlined,
    'dairy': Icons.local_drink_outlined,
    'bread': Icons.bakery_dining_outlined,
    'cake': Icons.cake_outlined,
    'meat': Icons.kebab_dining_outlined,
    'fish': Icons.set_meal_outlined,
    'drink': Icons.local_cafe_outlined,
    'sweet': Icons.icecream_outlined,
    'nut': Icons.spa_outlined,
    'grocery': Icons.rice_bowl_outlined,
    'household': Icons.cleaning_services_outlined,
    'frozen': Icons.ac_unit,
    'baby': Icons.child_care_outlined,
  };
  final s = slug ?? '';
  for (final e in icons.entries) {
    if (s.contains(e.key)) return e.value;
  }
  return Icons.shopping_basket_outlined;
}

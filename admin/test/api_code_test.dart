import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:paykar_admin/models.dart';

import '../tool/openapi_codegen.dart';

/// Ignores what `dart format` changes: spaces, line breaks and trailing commas.
String _normalize(String code) => code.replaceAll(RegExp(r'\s+'), '').replaceAll(RegExp(r',(?=[)\]}])'), '');

void main() {
  test('lib/api/korzinka_api.g.dart matches ../openapi.json', () {
    final spec = jsonDecode(File('../openapi.json').readAsStringSync()) as Map<String, dynamic>;
    final fresh = generateApi(spec).code;
    final onDisk = File('lib/api/korzinka_api.g.dart').readAsStringSync();
    expect(_normalize(onDisk) == _normalize(fresh), isTrue,
        reason: 'openapi.json changed. Run: dart run tool/generate_api.dart');
  });

  group('generator rules', () {
    final spec = {
      'openapi': '3.0.0',
      'info': {'title': 'Shop API', 'version': '1'},
      'paths': {
        '/things/{id}': {
          'get': {
            'operationId': 'ThingsController_findOne',
            'parameters': [
              {'name': 'id', 'in': 'path', 'required': true, 'schema': {'type': 'number'}},
            ],
            'responses': {
              '200': {
                'content': {
                  'application/json': {
                    'schema': {r'$ref': '#/components/schemas/Thing'},
                  },
                },
              },
            },
            'security': [
              {'bearer': []},
            ],
          },
          'delete': {
            'operationId': 'ThingsController_remove',
            'parameters': [
              {'name': 'id', 'in': 'path', 'required': true, 'schema': {'type': 'number'}},
            ],
            'responses': {'204': {'description': ''}},
          },
        },
        '/things': {
          'get': {
            'operationId': 'ThingsController_findAll',
            'parameters': [
              {
                'name': 'state',
                'in': 'query',
                'required': false,
                'schema': {'type': 'string', 'enum': ['new', 'old']},
              },
            ],
            'responses': {
              '200': {
                'content': {
                  'application/json': {
                    'schema': {
                      'type': 'array',
                      'items': {r'$ref': '#/components/schemas/Thing'},
                    },
                  },
                },
              },
            },
          },
        },
      },
      'components': {
        'schemas': {
          'Thing': {
            'type': 'object',
            'required': ['id', 'state', 'weight'],
            'properties': {
              'id': {'type': 'number'},
              'state': {'type': 'string', 'enum': ['new', 'old']},
              'weight': {'type': 'number', 'format': 'double'},
              'seenAt': {'type': 'object', 'nullable': true, 'example': '2026-01-01T10:00:00.000Z'},
              'label': {'type': 'string'},
              'price': {'type': 'object', 'nullable': true, 'example': 100},
            },
          },
          'UpdateThingDto': {
            'type': 'object',
            'properties': {
              'state': {'type': 'string', 'enum': ['new', 'old']},
            },
          },
        },
      },
    };
    final result = generateApi(spec);
    final code = result.code;

    test('number is int unless it says double', () {
      expect(code, contains('final int id;'));
      expect(code, contains('final double weight;'));
    });

    test('"object" fields take their type from the example, and say so', () {
      expect(code, contains('final DateTime? seenAt;'));
      expect(code, contains('final int? price;'));
      expect(result.notes, hasLength(2));
    });

    test('one enum per set of values, named after the shortest owner', () {
      expect(RegExp(r'enum \w+ \{').allMatches(code), hasLength(1));
      expect(code, contains('enum ThingState {'));
      expect(code, contains("new_('new')"));
      expect(code, contains('final ThingState? state;'));
    });

    test('toJson sends nullable fields as null and leaves out unset optional ones', () {
      expect(code, contains("'price': price,"));
      expect(code, contains("'label': ?label,"));
      expect(code, contains("'state': state.value,"));
    });

    test('operations become typed methods, grouped by controller', () {
      expect(code, contains('class ShopApi {'));
      expect(code, contains('late final things = ThingsApi(client);'));
      expect(code, contains('Future<Thing> findOne(int id) async {'));
      expect(code, contains(r"'/things/${id}'"));
      expect(code, contains('Future<void> remove(int id) async {'));
      expect(code, contains('Future<List<Thing>> findAll({ThingState? state}) async {'));
      expect(code, contains("'state': state?.value"));
      expect(code, contains('needs the admin token'));
    });
  });

  group('generated models', () {
    test('read nulls and dates', () {
      final p = Product.fromJson({
        'id': 6,
        'createdAt': '2026-12-16T10:00:00.000Z',
        'updatedAt': '2026-12-16T10:00:00.000Z',
        'sku': 'milk-1l',
        'name': 'Sut',
        'price': 14990,
        'oldPrice': null,
        'unit': 'pc',
        'imageUrl': null,
        'stock': 60,
        'isActive': true,
        'categoryId': 2,
      });
      expect(p.price, 14990);
      expect(p.oldPrice, isNull);
      expect(p.unit, ProductUnit.pc);
      expect(p.createdAt.toUtc(), DateTime.utc(2026, 12, 16, 10));
      expect(p.onSale, isFalse);
    });

    test('an update sends what was given, and null for fields the API may clear', () {
      expect(const UpdateProductDto(name: 'Sut').toJson(), {'name': 'Sut', 'oldPrice': null, 'imageUrl': null});
      expect(const UpdateAdminDto(fullName: 'A').toJson(), {'fullName': 'A'});
    });

    test('an unknown enum value is an error, not a silent default', () {
      expect(OrderStatus.fromJson('new'), OrderStatus.new_);
      expect(() => OrderStatus.fromJson('lost'), throwsFormatException);
    });
  });
}

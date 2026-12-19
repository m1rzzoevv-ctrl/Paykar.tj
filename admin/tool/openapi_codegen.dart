/// Makes Dart code from an OpenAPI 3 document: the backend's Swagger file.
///
/// * every object schema becomes a class with `fromJson` and `toJson`;
/// * every distinct string enum becomes one Dart enum;
/// * every operation becomes a method, grouped by controller:
///   `ProductsController_findAll` becomes `api.products.findAll(...)`.
///
/// Swagger made by NestJS loses some types, so a few rules fill the gaps.
/// Each guess is listed in [GeneratedApi.notes], so the backend can fix it:
///
/// * `number` is `int`: the API sends whole numbers only (prices are whole
///   somoni). `format: double` or `float`, or a fractional example, makes it `double`.
/// * A property typed `object` with no properties (what NestJS writes for
///   `string | null` and the like) takes its type from its example.
library;

import 'dart:convert';

typedef _Json = Map<String, dynamic>;

class GeneratedApi {
  GeneratedApi(this.code, this.notes, {required this.models, required this.enums, required this.operations});

  final String code;

  /// Places where the Swagger file had no exact type and one was guessed.
  final List<String> notes;
  final int models;
  final int enums;
  final int operations;
}

GeneratedApi generateApi(Map<String, dynamic> spec) => _Generator(spec).run();

const _methods = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'];

/// Dart's reserved words: never a name.
const _reservedWords = {
  'assert', 'break', 'case', 'catch', 'class', 'const', 'continue', 'default', 'do', 'else', 'enum', //
  'extends', 'false', 'final', 'finally', 'for', 'if', 'in', 'is', 'new', 'null', 'rethrow', 'return',
  'super', 'switch', 'this', 'throw', 'true', 'try', 'var', 'void', 'while', 'with',
};

/// Also kept out of field, parameter and enum value names. A method may use them (`get`).
const _reserved = {
  ..._reservedWords,
  'abstract', 'as', 'async', 'await', 'base', 'covariant', 'deferred', 'dynamic', 'export', 'extension',
  'external', 'factory', 'Function', 'get', 'implements', 'import', 'interface', 'late', 'library',
  'mixin', 'operator', 'part', 'required', 'sealed', 'set', 'static', 'typedef', 'when', 'yield',
};

/// Names already taken inside every class or enum.
const _fieldClash = {'hashCode', 'runtimeType', 'noSuchMethod', 'toString', 'toJson'};
const _enumClash = {..._fieldClash, 'values', 'index', 'value', 'fromJson'};

final _isoDate = RegExp(r'^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}');

class _Type {
  const _Type(this.dart, this.read, this.write, {this.isEnum = false});

  /// The Dart type, without `?`.
  final String dart;

  /// JSON value expression -> Dart value expression.
  final String Function(String v, bool nullable) read;

  /// Dart value expression -> JSON value expression.
  final String Function(String v, bool nullable) write;

  final bool isEnum;
}

class _Param {
  _Param(this.name, this.location, this.required, this.schema, this.description);

  final String name;
  final String location;
  final bool required;
  final _Json schema;
  final String? description;
}

class _Op {
  _Op(this.method, this.path, this.group, this.name, this.op, this.params);

  final String method;
  final String path;
  final String group;
  final String name;
  final _Json op;
  final List<_Param> params;

  String get where => '${method.toUpperCase()} $path';
}

class _Field {
  _Field(this.json, this.dart, this.type, this.schema, {required this.required, required this.nullable});

  final String json;
  final String dart;
  final _Type type;
  final _Json schema;
  final bool required;

  /// The API allows null here (`nullable: true`), so null is sent as null.
  final bool nullable;
}

class _Generator {
  _Generator(this.spec);

  final _Json spec;
  final notes = <String>[];
  final _usedHelpers = <String>{};
  final _enumValues = <String, List<String>>{};
  final _enumCandidates = <String, List<String>>{};
  final _enumNames = <String, String>{};
  int _modelCount = 0;

  late final _Json _schemas = ((spec['components'] as _Json?)?['schemas'] as _Json?) ?? {};
  late final List<_Op> _ops = _collectOps();

  GeneratedApi run() {
    final version = '${spec['openapi'] ?? spec['swagger'] ?? '?'}';
    if (!version.startsWith('3.')) {
      throw FormatException('Only OpenAPI 3 is supported; this file is version $version');
    }
    _collectEnums();
    final enums = _emitEnums();
    final models = _emitModels();
    final endpoints = _emitEndpoints();
    final info = (spec['info'] as _Json?) ?? const {};

    final b = StringBuffer()
      ..writeln('// GENERATED CODE. Do not edit by hand.')
      ..writeln('//')
      ..writeln('// Made by tool/generate_api.dart from the Swagger file of ${info['title'] ?? 'the API'} '
          '${info['version'] ?? ''}.')
      ..writeln('// When the API changes, run: dart run tool/generate_api.dart')
      ..writeln('//')
      ..writeln('// toJson() sends every required field, and every field the API allows to be')
      ..writeln('// null (null clears it). Other fields are left out while they are null.')
      ..writeln()
      ..writeln('// ignore_for_file: type=lint')
      ..writeln()
      ..writeln("import 'api_client.dart';")
      ..writeln()
      ..write(_emitHelpers())
      ..write(enums)
      ..write(models)
      ..write(endpoints);
    return GeneratedApi(b.toString(), notes,
        models: _modelCount, enums: _enumNames.length, operations: _ops.length);
  }

  // ---------- Operations ----------

  List<_Op> _collectOps() {
    final ops = <_Op>[];
    final paths = (spec['paths'] as _Json?) ?? const {};
    paths.forEach((path, rawItem) {
      final item = rawItem as _Json;
      final shared = (item['parameters'] as List?) ?? const [];
      for (final method in _methods) {
        final op = item[method] as _Json?;
        if (op == null) continue;
        final id = op['operationId'] as String?;
        final match = id == null ? null : RegExp(r'^(\w+?)Controller_(\w+)$').firstMatch(id);
        final String group;
        final String name;
        if (match != null) {
          group = match[1]!;
          name = match[2]!;
        } else {
          final tags = ((op['tags'] as List?) ?? const []).cast<String>();
          final segment = path.split('/').where((s) => s.isNotEmpty && !s.startsWith('{')).firstOrNull;
          group = tags.firstOrNull ?? segment ?? 'Default';
          name = id ?? '$method ${path.replaceAll(RegExp(r'[{}]'), '')}';
        }
        final params = <_Param>[];
        for (final raw in [...shared, ...?(op['parameters'] as List?)]) {
          final p = raw as _Json;
          final where = '${method.toUpperCase()} $path ${p['name']}';
          final location = p['in'] as String;
          if (location != 'path' && location != 'query') {
            notes.add('$where: $location parameters are not supported; left out');
            continue;
          }
          final schema = p['schema'] as _Json?;
          if (schema == null) throw FormatException('$where: parameter without a schema');
          params.add(_Param(p['name'] as String, location, location == 'path' || p['required'] == true, schema,
              p['description'] as String?));
        }
        final methodName = _identifier(name);
        ops.add(_Op(method, path, _pascal(group),
            _reservedWords.contains(methodName) ? '${methodName}_' : methodName, op, params));
      }
    });
    return ops;
  }

  // ---------- Enums ----------

  void _collectEnums() {
    // A schema that is an enum itself (NestJS `enumName`) keeps its own name.
    _schemas.forEach((name, s) {
      if ((s as _Json)['enum'] != null) _addEnum(s, name, fixed: true);
    });
    _schemas.forEach((name, s) {
      final owner = name.endsWith('Dto') ? name.substring(0, name.length - 3) : name;
      (((s as _Json)['properties'] as _Json?) ?? const {}).forEach((prop, p) {
        _visitEnum(p as _Json, owner + _pascal(prop));
      });
    });
    for (final op in _ops) {
      for (final p in op.params) {
        _visitEnum(p.schema, _singular(op.group) + _pascal(p.name));
      }
    }

    final taken = {
      for (final e in _schemas.entries)
        if ((e.value as _Json)['enum'] == null) e.key,
    };
    _enumCandidates.forEach((key, candidates) {
      final fixed = candidates.where((c) => c.startsWith('!'));
      // The shortest owner name reads best: Admin.role -> AdminRole, not UpdateAdminRole.
      final name = fixed.isNotEmpty
          ? fixed.first.substring(1)
          : candidates.reduce((a, b) => b.length < a.length ? b : a);
      var unique = name;
      for (var i = 2; taken.contains(unique); i++) {
        unique = '$name$i';
      }
      taken.add(unique);
      _enumNames[key] = unique;
    });
  }

  void _visitEnum(_Json s, String candidate) {
    if (s['enum'] != null) _addEnum(s, candidate);
    final items = s['items'];
    if (items is Map) _visitEnum(items as _Json, candidate);
  }

  String _enumKey(_Json s) => (s['enum'] as List).map((e) => '$e').join('\u0001');

  void _addEnum(_Json s, String candidate, {bool fixed = false}) {
    if (s['type'] != null && s['type'] != 'string') {
      throw UnsupportedError('$candidate: only string enums are supported');
    }
    final key = _enumKey(s);
    _enumValues.putIfAbsent(key, () => [for (final e in s['enum'] as List) '$e']);
    final list = _enumCandidates.putIfAbsent(key, () => []);
    if (fixed) {
      list.insert(0, '!$candidate');
    } else {
      list.add(candidate);
    }
  }

  String _emitEnums() {
    final b = StringBuffer();
    for (final key in _enumCandidates.keys) {
      final name = _enumNames[key]!;
      final values = _enumValues[key]!;
      final members = _unique(values, _enumClash);
      b.writeln('/// ${values.map((v) => '`$v`').join(', ')}');
      b.writeln('enum $name {');
      for (var i = 0; i < values.length; i++) {
        b.writeln('  ${members[i]}(${_str(values[i])})${i == values.length - 1 ? ';' : ','}');
      }
      b
        ..writeln()
        ..writeln('  const $name(this.value);')
        ..writeln()
        ..writeln('  /// What the API sends and expects.')
        ..writeln('  final String value;')
        ..writeln()
        ..writeln('  static $name fromJson(Object? json) => values.firstWhere(')
        ..writeln('        (e) => e.value == json,')
        ..writeln("        orElse: () => throw FormatException('Unknown $name: \$json'),")
        ..writeln('      );')
        ..writeln()
        ..writeln('  String toJson() => value;')
        ..writeln('}')
        ..writeln();
    }
    return b.toString();
  }

  // ---------- Models ----------

  String _emitModels() {
    final b = StringBuffer();
    _schemas.forEach((name, raw) {
      final s = raw as _Json;
      if (s['enum'] != null) return;
      if (s['allOf'] != null || s['oneOf'] != null || s['anyOf'] != null) {
        throw UnsupportedError('$name: allOf, oneOf and anyOf schemas are not supported');
      }
      if (s['type'] != null && s['type'] != 'object') {
        notes.add('$name: a ${s['type']} schema, not an object; no class made');
        return;
      }
      _modelCount++;
      final required = {...?(s['required'] as List?)?.cast<String>()};
      final props = (s['properties'] as _Json?) ?? const {};
      final names = _unique(props.keys.toList(), _fieldClash);
      final fields = [
        for (final (i, e) in props.entries.indexed)
          _Field(e.key, names[i], _resolve(e.value as _Json, '$name.${e.key}'), e.value as _Json,
              required: required.contains(e.key), nullable: (e.value as _Json)['nullable'] == true),
      ];

      _doc(b, [s['description'] as String?], '');
      b.writeln('class $name {');
      if (fields.isEmpty) {
        b
          ..writeln('  const $name();')
          ..writeln()
          ..writeln('  factory $name.fromJson(Json json) => const $name();')
          ..writeln()
          ..writeln('  Json toJson() => {};')
          ..writeln('}')
          ..writeln();
        return;
      }

      bool optional(_Field f) => !f.required || f.nullable;

      b.writeln('  const $name({');
      for (final f in fields) {
        b.writeln('    ${f.required ? 'required ' : ''}this.${f.dart},');
      }
      b
        ..writeln('  });')
        ..writeln()
        ..writeln('  factory $name.fromJson(Json json) => $name(');
      for (final f in fields) {
        b.writeln('        ${f.dart}: ${f.type.read('json[${_str(f.json)}]', optional(f))},');
      }
      b.writeln('      );');

      for (final f in fields) {
        b.writeln();
        _doc(b, _fieldDoc(f.schema), '  ');
        b.writeln('  final ${f.type.dart}${optional(f) ? '?' : ''} ${f.dart};');
      }

      b
        ..writeln()
        ..writeln('  Json toJson() => {');
      for (final f in fields) {
        if (f.required || f.nullable) {
          b.writeln('        ${_str(f.json)}: ${f.type.write(f.dart, optional(f))},');
        } else {
          b.writeln('        ${_str(f.json)}: ?${_paren(f.type.write(f.dart, true))},');
        }
      }
      b
        ..writeln('      };')
        ..writeln('}')
        ..writeln();
    });
    return b.toString();
  }

  List<String?> _fieldDoc(_Json p) {
    final example = p['example'];
    return [
      p['description'] as String?,
      [
        if (p['minLength'] != null) 'At least ${p['minLength']} characters.',
        if (p['maxLength'] != null) 'At most ${p['maxLength']} characters.',
        if (p['minimum'] != null) 'Minimum ${p['minimum']}.',
        if (p['maximum'] != null) 'Maximum ${p['maximum']}.',
        if (p['pattern'] != null) 'Pattern: `${p['pattern']}`.',
        if (p['default'] != null) 'Default: `${p['default']}`.',
        if (example != null) 'Example: `${example is String ? example : jsonEncode(example)}`.',
      ].join(' '),
    ];
  }

  // ---------- Endpoints ----------

  String _emitEndpoints() {
    final groups = <String, List<_Op>>{};
    for (final op in _ops) {
      groups.putIfAbsent(op.group, () => []).add(op);
    }
    final title = ((spec['info'] as _Json?)?['title'] as String?) ?? 'Api';
    var root = title
        .split(RegExp(r'[^A-Za-z0-9]+'))
        .where((w) => w.isNotEmpty)
        .map((w) => _capitalize(w.toLowerCase()))
        .join();
    if (!root.endsWith('Api')) root = '${root}Api';

    final b = StringBuffer()
      ..writeln('/// Every call of the API, grouped like the backend\'s controllers.')
      ..writeln('class $root {')
      ..writeln('  $root(this.client);')
      ..writeln()
      ..writeln('  /// Sends the requests: server address, token, errors.')
      ..writeln('  final ApiClient client;');
    for (final e in groups.entries) {
      final tags = {for (final o in e.value) ...((o.op['tags'] as List?) ?? const []).cast<String>()};
      b.writeln();
      _doc(b, [tags.join(', ')], '  ');
      b.writeln('  late final ${_lowerFirst(e.key)} = ${e.key}Api(client);');
    }
    b
      ..writeln('}')
      ..writeln();

    for (final e in groups.entries) {
      b
        ..writeln('class ${e.key}Api {')
        ..writeln('  ${e.key}Api(this._client);')
        ..writeln()
        ..writeln('  final ApiClient _client;');
      final usedNames = <String>{};
      for (final op in e.value) {
        var name = op.name;
        for (var i = 2; !usedNames.add(name); i++) {
          name = '${op.name}$i';
        }
        b.writeln();
        _emitMethod(b, op, name);
      }
      b
        ..writeln('}')
        ..writeln();
    }
    return b.toString();
  }

  void _emitMethod(StringBuffer b, _Op o, String name) {
    final pathParams = [for (final p in o.params) if (p.location == 'path') p];
    final queryParams = [for (final p in o.params) if (p.location == 'query') p];

    _Type? body;
    var bodyRequired = false;
    final requestBody = o.op['requestBody'] as _Json?;
    if (requestBody != null) {
      final content = (requestBody['content'] as _Json?) ?? const {};
      final json = content['application/json'] as _Json?;
      if (json == null) {
        throw UnsupportedError('${o.where}: only JSON bodies are supported, not ${content.keys.join(', ')}');
      }
      body = _resolve(json['schema'] as _Json, '${o.where} body');
      bodyRequired = requestBody['required'] == true;
    }

    _Type? answer;
    final responses = (o.op['responses'] as _Json?) ?? const {};
    final ok = responses.keys.where((k) => RegExp(r'^2\d\d$').hasMatch(k)).firstOrNull;
    if (ok != null) {
      final content = (responses[ok] as _Json)['content'] as _Json?;
      final schema = (content?['application/json'] as _Json?)?['schema'] as _Json?;
      if (schema != null) answer = _resolve(schema, '${o.where} answer');
    }

    final taken = <String>{};
    String nameFor(String raw) {
      var n = _safe(_identifier(raw), _fieldClash);
      while (!taken.add(n)) {
        n = '${n}_';
      }
      return n;
    }

    final pathNames = [for (final p in pathParams) nameFor(p.name)];
    final pathTypes = [for (final p in pathParams) _resolve(p.schema, '${o.where} {${p.name}}')];
    final bodyName = body == null ? null : nameFor('body');
    final queryNames = [for (final p in queryParams) nameFor(p.name)];
    final queryTypes = [for (final p in queryParams) _resolve(p.schema, '${o.where} ?${p.name}')];
    for (final (i, t) in queryTypes.indexed) {
      if (t.dart.startsWith('List<')) {
        throw UnsupportedError('${o.where} ?${queryParams[i].name}: list query parameters are not supported');
      }
    }

    final positional = [
      for (final (i, t) in pathTypes.indexed) '${t.dart} ${pathNames[i]}',
      if (body != null && bodyRequired) '${body.dart} $bodyName',
    ];
    final named = [
      if (body != null && !bodyRequired) '${body.dart}? $bodyName',
      for (final (i, t) in queryTypes.indexed)
        queryParams[i].required ? 'required ${t.dart} ${queryNames[i]}' : '${t.dart}? ${queryNames[i]}',
    ];
    final signature = [
      ...positional,
      if (named.isNotEmpty) '{${named.join(', ')}}',
    ].join(', ');

    // '/products/{id}/stock' -> '/products/${id}/stock'
    final path = StringBuffer();
    var last = 0;
    for (final m in RegExp(r'\{([^}]+)\}').allMatches(o.path)) {
      path.write(_escape(o.path.substring(last, m.start)));
      final i = pathParams.indexWhere((p) => p.name == m[1]);
      if (i < 0) throw FormatException('${o.where}: {${m[1]}} is not a declared parameter');
      final t = pathTypes[i];
      final value = t.dart == 'String'
          ? 'Uri.encodeComponent(${pathNames[i]})'
          : t.isEnum
              ? '${pathNames[i]}.value'
              : pathNames[i];
      path.write('\${$value}');
      last = m.end;
    }
    path.write(_escape(o.path.substring(last)));

    final args = [
      _str(o.method.toUpperCase()),
      "'$path'",
      if (queryParams.isNotEmpty)
        'query: {${[
          for (final (i, p) in queryParams.indexed)
            '${_str(p.name)}: ${queryTypes[i].write(queryNames[i], !p.required)}',
        ].join(', ')}}',
      if (body != null) 'body: ${body.write(bodyName!, !bodyRequired)}',
    ];

    final security = (o.op['security'] ?? spec['security']) as List?;
    // The admin token is the scheme NestJS calls `bearer`; others go by their own name (`customer`).
    final schemes = {for (final s in security ?? const []) ...(s as Map).keys.cast<String>()};
    final tokens = schemes.map((s) => s == 'bearer' ? 'admin' : s).join(' or ');
    _doc(b, [
      o.op['summary'] as String?,
      o.op['description'] as String?,
      '`${o.where}`${tokens.isEmpty ? '' : ' · needs the $tokens token'}',
      [
        for (final p in o.params)
          if (p.description != null && p.description!.trim().isNotEmpty) '* `${p.name}`: ${p.description!.trim()}',
      ].join('\n'),
    ], '  ');

    final call = '_client.send(${args.join(', ')})';
    if (answer == null) {
      b
        ..writeln('  Future<void> $name($signature) async {')
        ..writeln('    await $call;')
        ..writeln('  }');
    } else {
      b
        ..writeln('  Future<${answer.dart}> $name($signature) async {')
        ..writeln('    final json = await $call;')
        ..writeln('    return ${answer.read('json', false)};')
        ..writeln('  }');
    }
  }

  // ---------- Types ----------

  String _use(String helper, String v) {
    _usedHelpers.add(helper);
    return '$helper($v)';
  }

  _Type get _int => _Type('int', (v, n) => _use(n ? '_intOrNull' : '_int', v), (v, n) => v);
  _Type get _double => _Type('double', (v, n) => _use(n ? '_doubleOrNull' : '_double', v), (v, n) => v);
  _Type get _string => _Type('String', (v, n) => n ? '$v as String?' : '$v as String', (v, n) => v);
  _Type get _bool => _Type('bool', (v, n) => n ? '$v as bool?' : '$v as bool', (v, n) => v);
  _Type get _json => _Type('Json', (v, n) => n ? '$v as Json?' : '$v as Json', (v, n) => v);
  _Type get _object => _Type('Object', (v, n) => n ? v : '$v!', (v, n) => v);
  _Type get _date => _Type(
        'DateTime',
        (v, n) => _use(n ? '_dateOrNull' : '_date', v),
        (v, n) => n ? '$v?.toIso8601String()' : '$v.toIso8601String()',
      );

  _Type _enum(String name) => _Type(
        name,
        (v, n) => n ? '$v == null ? null : $name.fromJson($v)' : '$name.fromJson($v)',
        (v, n) => n ? '$v?.value' : '$v.value',
        isEnum: true,
      );

  _Type _model(String name) => _Type(
        name,
        (v, n) => n ? '$v == null ? null : $name.fromJson($v as Json)' : '$name.fromJson($v as Json)',
        (v, n) => n ? '$v?.toJson()' : '$v.toJson()',
      );

  _Type _list(_Type item, int depth) {
    final e = 'e$depth';
    return _Type(
      'List<${item.dart}>',
      (v, n) {
        final list = '[for (final $e in $v as List) ${item.read(e, false)}]';
        return n ? '$v == null ? null : $list' : list;
      },
      (v, n) {
        final w = item.write(e, false);
        if (w == e) return v;
        return n ? '$v == null ? null : [for (final $e in $v!) $w]' : '[for (final $e in $v) $w]';
      },
    );
  }

  _Type _resolve(_Json s, String where, [int depth = 0]) {
    final ref = s[r'$ref'] as String?;
    if (ref != null) {
      final name = ref.split('/').last;
      final target = _schemas[name] as _Json?;
      if (target == null) throw FormatException('$where: unknown \$ref $ref');
      if (target['enum'] != null) return _enum(_enumNames[_enumKey(target)]!);
      return _model(name);
    }
    final allOf = s['allOf'];
    if (allOf is List && allOf.length == 1) return _resolve(allOf.first as _Json, where, depth);
    if (s['enum'] != null) return _enum(_enumNames[_enumKey(s)]!);

    switch (s['type']) {
      case 'integer':
        return _int;
      case 'number':
        final example = s['example'];
        final fractional = example is num && example != example.roundToDouble();
        return s['format'] == 'double' || s['format'] == 'float' || fractional ? _double : _int;
      case 'string':
        return s['format'] == 'date-time' || s['format'] == 'date' ? _date : _string;
      case 'boolean':
        return _bool;
      case 'array':
        final items = s['items'];
        if (items is! Map) throw FormatException('$where: array without items');
        return _list(_resolve(items as _Json, where, depth + 1), depth);
      case 'object' || null:
        if (s['properties'] != null) {
          throw UnsupportedError('$where: inline objects are not supported; give them a named schema');
        }
        if (s['additionalProperties'] != null) return _json;
        return _fromExample(s, where);
      default:
        throw UnsupportedError('$where: type ${s['type']} is not supported');
    }
  }

  _Type _fromExample(_Json s, String where) {
    final example = s['example'];
    final _Type? type = switch (example) {
      bool() => _bool,
      int() => _int,
      double d => d == d.roundToDouble() ? _int : _double,
      String text => _isoDate.hasMatch(text) ? _date : _string,
      Map() => _json,
      _ => null,
    };
    final what = s['type'] == null ? 'has no type' : 'is typed "object"';
    if (type == null) {
      notes.add('$where $what in Swagger and has no example; kept as Object');
      return _object;
    }
    notes.add('$where $what in Swagger; ${type.dart} taken from its example');
    return type;
  }

  String _emitHelpers() {
    const all = {
      '_int': 'int _int(Object? v) => (v as num).toInt();',
      '_intOrNull': 'int? _intOrNull(Object? v) => (v as num?)?.toInt();',
      '_double': 'double _double(Object? v) => (v as num).toDouble();',
      '_doubleOrNull': 'double? _doubleOrNull(Object? v) => (v as num?)?.toDouble();',
      '_date': 'DateTime _date(Object? v) => DateTime.parse(v as String);',
      '_dateOrNull': 'DateTime? _dateOrNull(Object? v) => v == null ? null : DateTime.parse(v as String);',
    };
    final b = StringBuffer();
    for (final e in all.entries) {
      if (_usedHelpers.contains(e.key)) b.writeln(e.value);
    }
    if (b.isNotEmpty) b.writeln();
    return b.toString();
  }
}

// ---------- Names and text ----------

String _capitalize(String s) => s.isEmpty ? s : s[0].toUpperCase() + s.substring(1);
String _lowerFirst(String s) => s.isEmpty ? s : s[0].toLowerCase() + s.substring(1);

/// 'super_admin' -> 'superAdmin', 'createdAt' -> 'createdAt'.
String _identifier(String raw) {
  final parts = raw.split(RegExp(r'[^A-Za-z0-9]+')).where((p) => p.isNotEmpty).toList();
  if (parts.isEmpty) return 'value';
  final s = _lowerFirst(parts.first) + parts.skip(1).map(_capitalize).join();
  return RegExp(r'^[0-9]').hasMatch(s) ? 'v$s' : s;
}

String _pascal(String raw) => _capitalize(_identifier(raw));

/// 'Categories' -> 'Category', 'Orders' -> 'Order'.
String _singular(String s) {
  if (s.endsWith('ies')) return '${s.substring(0, s.length - 3)}y';
  if (s.endsWith('s') && !s.endsWith('ss')) return s.substring(0, s.length - 1);
  return s;
}

String _safe(String name, Set<String> clash) => _reserved.contains(name) || clash.contains(name) ? '${name}_' : name;

List<String> _unique(List<String> raw, Set<String> clash) {
  final seen = <String>{};
  return [
    for (final r in raw)
      () {
        var n = _safe(_identifier(r), clash);
        for (var i = 2; !seen.add(n); i++) {
          n = '${_safe(_identifier(r), clash)}$i';
        }
        return n;
      }(),
  ];
}

String _escape(String s) =>
    s.replaceAll(r'\', r'\\').replaceAll("'", r"\'").replaceAll(r'$', r'\$').replaceAll('\n', r'\n');

String _str(String s) => "'${_escape(s)}'";

/// Wraps an expression that is more than a name or a call chain.
String _paren(String e) => RegExp(r'^[\w.?!()]+$').hasMatch(e) ? e : '($e)';

void _doc(StringBuffer b, List<String?> items, String indent) {
  final paragraphs = [
    for (final i in items)
      if (i != null && i.trim().isNotEmpty) i.trim(),
  ];
  for (final (i, p) in paragraphs.indexed) {
    if (i > 0) b.writeln('$indent///');
    for (final line in p.split('\n')) {
      b.writeln('$indent/// $line'.trimRight());
    }
  }
}

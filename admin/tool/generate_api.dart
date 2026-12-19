// Makes lib/api/korzinka_api.g.dart from the backend's Swagger file.
//
//   dart run tool/generate_api.dart                       # ../openapi.json in this repo
//   dart run tool/generate_api.dart --url http://localhost:3000/docs/json
//   dart run tool/generate_api.dart --input path/to/openapi.json
import 'dart:convert';
import 'dart:io';

import 'openapi_codegen.dart';

const output = 'lib/api/korzinka_api.g.dart';

const usage = '''
Usage: dart run tool/generate_api.dart [--url <swagger json url> | --input <file>]
  default input: ../openapi.json (the copy in this repo)''';

Future<void> main(List<String> args) async {
  String? url;
  var input = '../openapi.json';
  for (var i = 0; i < args.length; i++) {
    switch (args[i]) {
      case '--url' when i + 1 < args.length:
        url = args[++i];
      case '--input' when i + 1 < args.length:
        input = args[++i];
      case '-h' || '--help':
        stdout.writeln(usage);
        return;
      default:
        stderr.writeln('Unknown argument: ${args[i]}\n$usage');
        exitCode = 64;
        return;
    }
  }

  final String text;
  if (url != null) {
    final client = HttpClient();
    try {
      final response = await (await client.getUrl(Uri.parse(url))).close();
      if (response.statusCode != 200) {
        stderr.writeln('$url answered ${response.statusCode}');
        exitCode = 1;
        return;
      }
      text = await response.transform(utf8.decoder).join();
    } on SocketException catch (e) {
      stderr.writeln('Cannot reach $url: ${e.message}');
      exitCode = 1;
      return;
    } finally {
      client.close();
    }
  } else {
    final file = File(input);
    if (!file.existsSync()) {
      stderr.writeln('Not found: $input\n$usage');
      exitCode = 1;
      return;
    }
    text = file.readAsStringSync();
  }

  final result = generateApi(jsonDecode(text) as Map<String, dynamic>);
  File(output)
    ..createSync(recursive: true)
    ..writeAsStringSync(result.code);
  final format = await Process.run('dart', ['format', output], runInShell: true);
  if (format.exitCode != 0) stderr.writeln('dart format failed:\n${format.stderr}');

  stdout.writeln('${result.operations} calls, ${result.models} models, ${result.enums} enums -> $output');
  if (result.notes.isNotEmpty) {
    stdout.writeln('\nNot exact in the Swagger file, so guessed (the backend can fix these in @ApiProperty):');
    for (final note in result.notes) {
      stdout.writeln('  - $note');
    }
  }
}

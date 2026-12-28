import 'dart:io';

import 'package:bostaurus_mobile/core/core.dart';
import 'package:flutter/services.dart';

class ReportResult {
  const ReportResult({
    required this.name,
    required this.value,
    this.unit,
    this.reference,
  });

  final String name;
  final String value;
  final String? unit;
  final String? reference;

  factory ReportResult.fromJson(Object? value) {
    final data = asObject(value);
    final min = optionalString(data['referenceMin']);
    final max = optionalString(data['referenceMax']);
    final text = optionalString(data['referenceText']);
    final reference =
        text ??
        (min != null && max != null
            ? '$min – $max'
            : min != null
            ? 'From $min'
            : max != null
            ? 'Up to $max'
            : null);
    return ReportResult(
      name: stringValue(data['parameterName']),
      value: stringValue(data['displayValue']),
      unit: optionalString(data['unit']),
      reference: reference,
    );
  }
}

class ReportTestResult {
  const ReportTestResult({
    required this.code,
    required this.name,
    required this.completedAt,
    required this.results,
  });

  final String code;
  final String name;
  final DateTime completedAt;
  final List<ReportResult> results;

  factory ReportTestResult.fromJson(Object? value) {
    final data = asObject(value);
    return ReportTestResult(
      code: stringValue(data['testCode']),
      name: stringValue(data['testName']),
      completedAt: DateTime.parse(stringValue(data['completedAt'])),
      results: asList(data['results']).map(ReportResult.fromJson).toList(),
    );
  }
}

class PublishedReportVersion {
  const PublishedReportVersion({
    required this.id,
    required this.versionNumber,
    required this.publishedAt,
    required this.tests,
    required this.customerName,
    required this.bookingNumber,
  });

  final String id;
  final int versionNumber;
  final DateTime publishedAt;
  final List<ReportTestResult> tests;
  final String customerName;
  final String bookingNumber;

  factory PublishedReportVersion.fromJson(Object? value) {
    final data = asObject(value);
    final snapshot = asObject(data['snapshot']);
    return PublishedReportVersion(
      id: stringValue(data['id']),
      versionNumber: intValue(data['versionNumber']) ?? 1,
      publishedAt: DateTime.parse(stringValue(data['publishedAt'])),
      tests: asList(snapshot['tests']).map(ReportTestResult.fromJson).toList(),
      customerName: stringValue(asObject(snapshot['customer'])['fullName']),
      bookingNumber: stringValue(
        asObject(snapshot['booking'])['bookingNumber'],
      ),
    );
  }
}

class CustomerReport {
  const CustomerReport({
    required this.id,
    required this.reportNumber,
    required this.sampleName,
    required this.sampleAccession,
    required this.bookingNumber,
    required this.version,
  });

  final String id;
  final String reportNumber;
  final String sampleName;
  final String? sampleAccession;
  final String bookingNumber;
  final PublishedReportVersion version;

  factory CustomerReport.fromJson(Object? value) {
    final data = asObject(value);
    final sample = asObject(data['sample']);
    final booking = asObject(data['booking']);
    return CustomerReport(
      id: stringValue(data['id']),
      reportNumber: stringValue(data['reportNumber']),
      sampleName: stringValue(sample['sampleTypeName']),
      sampleAccession: optionalString(sample['accessionNumber']),
      bookingNumber: stringValue(booking['bookingNumber']),
      version: PublishedReportVersion.fromJson(data['currentPublishedVersion']),
    );
  }
}

class ReportPage {
  const ReportPage(this.items, this.page, this.pageSize, this.total);

  final List<CustomerReport> items;
  final int page;
  final int pageSize;
  final int total;

  factory ReportPage.fromJson(Object? value) {
    final data = asObject(value);
    final pagination = asObject(data['pagination']);
    return ReportPage(
      asList(data['items']).map(CustomerReport.fromJson).toList(),
      intValue(pagination['page']) ?? 1,
      intValue(pagination['pageSize']) ?? 20,
      intValue(pagination['total']) ?? 0,
    );
  }
}

abstract interface class ReportRepository {
  Future<ReportPage> list({int page = 1});
  Future<CustomerReport> detail(String id);
  Future<String> downloadAndOpen(String id, String reportNumber, int version);
  Future<String> downloadOnly(String id, String reportNumber, int version);
}

class ApiReportRepository implements ReportRepository {
  ApiReportRepository(this.api);

  final ApiClient api;
  static const _channel = MethodChannel('bostaurus/reports');

  @override
  Future<ReportPage> list({int page = 1}) async => ReportPage.fromJson(
    await api.get('/reports', auth: true, query: {'page': page}),
  );

  @override
  Future<CustomerReport> detail(String id) async => CustomerReport.fromJson(
    await api.get('/reports/${Uri.encodeComponent(id)}', auth: true),
  );

  Future<File> _fetchToCache(
    String id,
    String reportNumber,
    int version,
  ) async {
    final bytes = await api.download(
      '/reports/${Uri.encodeComponent(id)}/download',
      auth: true,
    );
    final directory = Directory(
      '${Directory.systemTemp.path}${Platform.pathSeparator}bostaurus_reports',
    );
    await directory.create(recursive: true);
    final safeNumber = reportNumber.replaceAll(RegExp(r'[^A-Za-z0-9._-]'), '_');
    final file = File(
      '${directory.path}${Platform.pathSeparator}$safeNumber-v$version.pdf',
    );
    await file.writeAsBytes(bytes, flush: true);
    return file;
  }

  @override
  Future<String> downloadAndOpen(
    String id,
    String reportNumber,
    int version,
  ) async {
    final file = await _fetchToCache(id, reportNumber, version);
    try {
      await _channel.invokeMethod<void>('openPdf', {'path': file.path});
    } on PlatformException catch (error) {
      throw ApiException(
        ApiErrorKind.other,
        error.message ?? 'No PDF viewer is available on this device.',
        code: error.code,
      );
    } on MissingPluginException {
      throw const ApiException(
        ApiErrorKind.other,
        'PDF opening is unavailable on this device.',
      );
    }
    return file.path;
  }

  @override
  Future<String> downloadOnly(
    String id,
    String reportNumber,
    int version,
  ) async {
    final file = await _fetchToCache(id, reportNumber, version);
    final fileName = file.uri.pathSegments.last;
    try {
      final savedLabel = await _channel.invokeMethod<String>('savePdf', {
        'path': file.path,
        'fileName': fileName,
      });
      return savedLabel ?? 'Downloads/$fileName';
    } on PlatformException catch (error) {
      throw ApiException(
        ApiErrorKind.other,
        error.message ?? 'Could not save PDF to Downloads.',
        code: error.code,
      );
    } on MissingPluginException {
      throw const ApiException(
        ApiErrorKind.other,
        'PDF download is unavailable on this device.',
      );
    }
  }
}

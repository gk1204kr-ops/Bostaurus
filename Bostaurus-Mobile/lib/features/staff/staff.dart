import 'dart:io';

import 'package:bostaurus_mobile/core/core.dart';
import 'package:bostaurus_mobile/features/authentication/auth.dart';
import 'package:flutter/services.dart';

class StaffMetric {
  const StaffMetric({
    required this.key,
    required this.label,
    required this.value,
    required this.tone,
  });
  final String key;
  final String label;
  final int value;
  final String tone;

  factory StaffMetric.fromJson(Object? value) {
    final data = asObject(value);
    return StaffMetric(
      key: stringValue(data['key']),
      label: stringValue(data['label']),
      value: intValue(data['value']) ?? 0,
      tone: stringValue(data['tone']),
    );
  }
}

class StaffDashboard {
  const StaffDashboard({required this.scope, required this.metrics});
  final String scope;
  final List<StaffMetric> metrics;

  factory StaffDashboard.fromJson(Object? value) {
    final data = asObject(value);
    return StaffDashboard(
      scope: stringValue(data['scope']),
      metrics: asList(data['metrics']).map(StaffMetric.fromJson).toList(),
    );
  }
}

class StaffModule {
  const StaffModule({
    required this.key,
    required this.label,
    required this.permission,
    required this.apiPath,
  });
  final String key;
  final String label;
  final String permission;
  final String apiPath;
}

const staffModules = [
  StaffModule(
    key: 'bookings',
    label: 'Bookings',
    permission: 'BOOKING:VIEW',
    apiPath: '/admin/bookings',
  ),
  StaffModule(
    key: 'customers',
    label: 'Customers',
    permission: 'BOOKING:VIEW',
    apiPath: '/admin/customers',
  ),
  StaffModule(
    key: 'payments',
    label: 'Payments',
    permission: 'PAYMENT:VIEW',
    apiPath: '/admin/payments',
  ),
  StaffModule(
    key: 'shipments',
    label: 'Shipments',
    permission: 'LOGISTICS:VIEW',
    apiPath: '/admin/shipments',
  ),
  StaffModule(
    key: 'samples',
    label: 'Samples & intake',
    permission: 'SAMPLE:INTAKE',
    apiPath: '/admin/samples',
  ),
  StaffModule(
    key: 'laboratory',
    label: 'Laboratory',
    permission: 'LAB_TEST:VIEW',
    apiPath: '/lab-tests',
  ),
  StaffModule(
    key: 'catalogue',
    label: 'Test catalogue',
    permission: 'CATALOGUE:VIEW',
    apiPath: '/admin/catalogue/tests',
  ),
  StaffModule(
    key: 'service-areas',
    label: 'Zones & service areas',
    permission: 'SERVICEABILITY:VIEW',
    apiPath: '/admin/service-areas',
  ),
  StaffModule(
    key: 'staff',
    label: 'Staff & RBAC',
    permission: 'STAFF:VIEW',
    apiPath: '/staff',
  ),
  StaffModule(
    key: 'analytics',
    label: 'Analytics',
    permission: 'ANALYTICS:VIEW',
    apiPath: '/admin/analytics',
  ),
  StaffModule(
    key: 'audit',
    label: 'Audit log',
    permission: 'AUDIT:VIEW',
    apiPath: '/audit',
  ),
];

List<StaffModule> modulesFor(StaffUser staff) =>
    staffModules.where((module) => staff.can(module.permission)).toList();

StaffModule? moduleByKey(String key) {
  for (final module in staffModules) {
    if (module.key == key) return module;
  }
  return null;
}

class StaffWorkspace {
  const StaffWorkspace(
    this.items, {
    this.page = 1,
    this.pageSize = 30,
    this.total = 0,
  });
  final List<Map<String, Object?>> items;
  final int page;
  final int pageSize;
  final int total;

  factory StaffWorkspace.fromJson(Object? value) {
    if (value is List) return StaffWorkspace(value.map(asObject).toList());
    final data = asObject(value);
    final values = data['items'] is List
        ? asList(data['items'])
        : data['metrics'] is List
        ? asList(data['metrics'])
        : <Object?>[];
    final pagination = data['pagination'] is Map
        ? asObject(data['pagination'])
        : data;
    if (values.isNotEmpty || data['items'] is List || data['metrics'] is List) {
      return StaffWorkspace(
        values.map(asObject).toList(),
        page: intValue(pagination['page']) ?? 1,
        pageSize: intValue(pagination['pageSize']) ?? 30,
        total: intValue(pagination['total']) ?? values.length,
      );
    }
    final metrics = <Map<String, Object?>>[];
    void collect(Map<String, Object?> fields, String prefix) {
      for (final entry in fields.entries) {
        if (entry.value is num) {
          metrics.add({
            'label': '$prefix${entry.key}',
            'value': entry.value.toString(),
          });
        }
        if (entry.value is Map) {
          collect(asObject(entry.value), '$prefix${entry.key} · ');
        }
      }
    }

    collect(data, '');
    return StaffWorkspace(metrics);
  }
}

class StaffReportSummary {
  const StaffReportSummary({
    required this.id,
    required this.reportNumber,
    required this.status,
    required this.bookingNumber,
    required this.sampleName,
    required this.zoneName,
    this.versionId,
    this.versionNumber,
  });
  final String id;
  final String reportNumber;
  final String status;
  final String bookingNumber;
  final String sampleName;
  final String zoneName;
  final String? versionId;
  final int? versionNumber;

  factory StaffReportSummary.fromJson(Object? value) {
    final data = asObject(value);
    final booking = asObject(data['booking']);
    final sample = asObject(data['sample']);
    final zone = asObject(data['zone']);
    final current = data['currentVersion'] is Map
        ? asObject(data['currentVersion'])
        : <String, Object?>{};
    return StaffReportSummary(
      id: stringValue(data['id']),
      reportNumber: stringValue(data['reportNumber']),
      status: stringValue(data['status']),
      bookingNumber: stringValue(booking['bookingNumber']),
      sampleName: stringValue(sample['sampleTypeName']),
      zoneName: stringValue(zone['name']),
      versionId: optionalString(current['id']),
      versionNumber: intValue(current['versionNumber']),
    );
  }
}

class StaffReportPage {
  const StaffReportPage(this.items, this.page, this.pageSize, this.total);
  final List<StaffReportSummary> items;
  final int page;
  final int pageSize;
  final int total;

  factory StaffReportPage.fromJson(Object? value) {
    final data = asObject(value);
    final pagination = asObject(data['pagination']);
    return StaffReportPage(
      asList(data['items']).map(StaffReportSummary.fromJson).toList(),
      intValue(pagination['page']) ?? 1,
      intValue(pagination['pageSize']) ?? 30,
      intValue(pagination['total']) ?? 0,
    );
  }
}

class StaffRepository {
  StaffRepository(this.api);
  final ApiClient api;
  static const _channel = MethodChannel('bostaurus/reports');

  Future<StaffDashboard> dashboard() async =>
      StaffDashboard.fromJson(await api.get('/admin/dashboard', auth: true));

  Future<StaffWorkspace> workspace(StaffModule module, {int page = 1}) async =>
      StaffWorkspace.fromJson(
        await api.get(
          module.apiPath,
          auth: true,
          query:
              const {
                'bookings',
                'customers',
                'payments',
                'shipments',
                'samples',
                'laboratory',
                'staff',
                'audit',
              }.contains(module.key)
              ? {'page': page}
              : null,
        ),
      );

  Future<Map<String, Object?>> detail(StaffModule module, String id) async =>
      asObject(
        await api.get(
          '${module.apiPath}/${Uri.encodeComponent(id)}',
          auth: true,
        ),
      );

  Future<void> action(
    StaffModule module,
    String id,
    String action, {
    Map<String, Object?> body = const {},
  }) async {
    await api.post(
      '${module.apiPath}/${Uri.encodeComponent(id)}/$action',
      body: body,
      auth: true,
    );
  }

  Future<void> saveResults(
    String id,
    List<Map<String, Object?>> parameters,
  ) async {
    await api.request(
      'PUT',
      '/lab-tests/${Uri.encodeComponent(id)}/results',
      body: {'parameters': parameters},
      auth: true,
    );
  }

  Future<StaffReportPage> reports({int page = 1}) async =>
      StaffReportPage.fromJson(
        await api.get('/admin/reports', auth: true, query: {'page': page}),
      );

  Future<void> verifyReport(String reportId) async {
    await api.post(
      '/admin/reports/${Uri.encodeComponent(reportId)}/verify',
      auth: true,
    );
  }

  Future<void> publishReport(String reportId) async {
    await api.post(
      '/admin/reports/${Uri.encodeComponent(reportId)}/publish',
      auth: true,
    );
  }

  Future<String> downloadReport(StaffReportSummary report) async {
    final versionId = report.versionId;
    if (versionId == null) {
      throw const ApiException(
        ApiErrorKind.validation,
        'Generate the report PDF before downloading it.',
      );
    }
    final bytes = await api.download(
      '/admin/reports/${Uri.encodeComponent(report.id)}/download?versionId=${Uri.encodeQueryComponent(versionId)}',
      auth: true,
    );
    final directory = Directory(
      '${Directory.systemTemp.path}${Platform.pathSeparator}bostaurus_staff_reports',
    );
    await directory.create(recursive: true);
    final safeNumber = report.reportNumber.replaceAll(
      RegExp(r'[^A-Za-z0-9._-]'),
      '_',
    );
    final file = File(
      '${directory.path}${Platform.pathSeparator}$safeNumber-v${report.versionNumber ?? 1}.pdf',
    );
    await file.writeAsBytes(bytes, flush: true);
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
}

import 'package:bostaurus_mobile/app.dart';
import 'package:bostaurus_mobile/features/bookings/bookings.dart';
import 'package:bostaurus_mobile/features/reports/reports.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'fakes.dart';

final reportJson = <String, Object?>{
  'id': 'report-one',
  'reportNumber': 'BL-RPT-2026-000001',
  'status': 'PUBLISHED',
  'booking': {'id': 'booking-one', 'bookingNumber': 'BST-000001'},
  'sample': {
    'id': 'sample-one',
    'sampleTypeName': 'Soil',
    'accessionNumber': 'BL-ACC-000001',
  },
  'currentPublishedVersion': {
    'id': 'version-one',
    'versionNumber': 1,
    'status': 'PUBLISHED',
    'publishedAt': '2026-09-28T10:00:00.000Z',
    'snapshot': {
      'customer': {'fullName': 'Customer'},
      'booking': {'bookingNumber': 'BST-000001'},
      'tests': [
        {
          'testCode': 'SOIL-PH',
          'testName': 'Soil pH',
          'completedAt': '2026-09-28T09:00:00.000Z',
          'results': [
            {
              'parameterName': 'pH value',
              'displayValue': '<6.50',
              'unit': null,
              'referenceMin': '6.00',
              'referenceMax': '7.50',
              'referenceText': null,
            },
          ],
        },
      ],
    },
  },
};

final report = CustomerReport.fromJson(reportJson);

class FakeReportRepository implements ReportRepository {
  int downloads = 0;

  @override
  Future<ReportPage> list({int page = 1}) async =>
      ReportPage([report], page, 20, 1);

  @override
  Future<CustomerReport> detail(String id) async => report;

  @override
  Future<String> downloadAndOpen(
    String id,
    String reportNumber,
    int version,
  ) async {
    downloads++;
    return '/private/$reportNumber-v$version.pdf';
  }

  @override
  Future<String> downloadOnly(
    String id,
    String reportNumber,
    int version,
  ) async {
    downloads++;
    return 'Downloads/$reportNumber-v$version.pdf';
  }
}

ProviderContainer reportContainer(FakeReportRepository reports) =>
    ProviderContainer(
      overrides: [
        authRepositoryProvider.overrideWithValue(
          FakeAuthRepository()..session = true,
        ),
        catalogueRepositoryProvider.overrideWithValue(
          FakeCatalogueRepository(),
        ),
        accountRepositoryProvider.overrideWithValue(FakeAccountRepository()),
        reportRepositoryProvider.overrideWithValue(reports),
        tokenStoreProvider.overrideWithValue(MemoryTokenStore()),
      ],
    );

void main() {
  test('published report response parses result and reference snapshots', () {
    expect(report.reportNumber, 'BL-RPT-2026-000001');
    expect(report.version.versionNumber, 1);
    expect(report.version.tests.single.results.single.value, '<6.50');
    expect(report.version.tests.single.results.single.reference, '6.00 – 7.50');
  });

  test('booking report summary parses published version metadata', () {
    final summary = BookingReportSummary.fromJson({
      'id': 'report-one',
      'reportNumber': 'BL-RPT-2026-000001',
      'version': 2,
      'publishedAt': '2026-09-28T10:00:00.000Z',
      'sampleAccession': 'BL-ACC-000001',
    });
    expect(summary.version, 2);
    expect(summary.sampleAccession, 'BL-ACC-000001');
  });

  testWidgets('customer opens a published report and downloads its PDF', (
    tester,
  ) async {
    final repository = FakeReportRepository();
    final container = reportContainer(repository);
    addTearDown(container.dispose);
    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: container,
        child: const BostaurusApp(),
      ),
    );
    await tester.pumpAndSettle();
    container.read(routerProvider).go('/reports');
    await tester.pumpAndSettle();
    expect(find.text('BL-RPT-2026-000001'), findsOneWidget);
    await tester.tap(find.text('BL-RPT-2026-000001'));
    await tester.pumpAndSettle();
    expect(find.text('pH value'), findsOneWidget);
    expect(find.text('<6.50'), findsOneWidget);
    await tester.tap(find.text('Download and open PDF'));
    await tester.pumpAndSettle();
    expect(repository.downloads, 1);
  });
}

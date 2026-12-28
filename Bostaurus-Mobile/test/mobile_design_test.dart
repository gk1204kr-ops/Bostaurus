import 'dart:io';
import 'dart:ui' as ui;
import 'package:bostaurus_mobile/app.dart';
import 'package:bostaurus_mobile/features/authentication/auth.dart';
import 'package:bostaurus_mobile/features/catalogue/catalogue.dart';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'booking_test.dart' as fixtures;
import 'fakes.dart';
import 'report_test.dart' as report_fixtures;

class VisualCatalogue extends fixtures.BookingCatalogue {
  @override
  Future<List<Category>> categories() async => const [
    Category(code: 'GRAIN', name: 'Grain'),
    Category(code: 'WATER', name: 'Water'),
    Category(code: 'SOIL', name: 'Soil'),
    Category(code: 'FEED', name: 'Feed'),
    Category(code: 'OTHER', name: 'Other'),
  ];
  @override
  Future<List<LabTest>> tests({
    String? search,
    String? category,
    String? sampleType,
  }) async => [fixtures.soil, fixtures.water];
  @override
  Future<List<LabPackage>> packages() async => [fixtures.bundle];
}

void main() {
  testWidgets(
    'mobile redesign renders real widgets at phone and tablet sizes without overflow',
    (tester) async {
      await tester.runAsync(() async {
        final loader = FontLoader('Roboto')
          ..addFont(
            Future.value(
              ByteData.sublistView(
                File('test/fonts/roboto-regular.ttf').readAsBytesSync(),
              ),
            ),
          );
        await loader.load();
        final icons = FontLoader('MaterialIcons')
          ..addFont(
            Future.value(
              ByteData.sublistView(
                File('test/fonts/materialicons-regular.otf').readAsBytesSync(),
              ),
            ),
          );
        await icons.load();
      });
      tester.view.devicePixelRatio = 1;
      tester.view.physicalSize = const Size(390, 844);
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      final container = ProviderContainer(
        overrides: [
          authRepositoryProvider.overrideWithValue(
            FakeAuthRepository()..session = true,
          ),
          catalogueRepositoryProvider.overrideWithValue(VisualCatalogue()),
          accountRepositoryProvider.overrideWithValue(
            fixtures.BookingAccount(),
          ),
          bookingRepositoryProvider.overrideWithValue(
            fixtures.FakeBookingRepository(),
          ),
          paymentRepositoryProvider.overrideWithValue(
            fixtures.FakePaymentRepository(),
          ),
          logisticsRepositoryProvider.overrideWithValue(
            fixtures.FakeLogisticsRepository(),
          ),
          reportRepositoryProvider.overrideWithValue(
            report_fixtures.FakeReportRepository(),
          ),
          tokenStoreProvider.overrideWithValue(MemoryTokenStore()),
          profileProvider.overrideWith(
            (ref) async => const Customer(
              id: 'visual-fixture',
              phone: '+919876543210',
              fullName: 'Demo Customer',
            ),
          ),
        ],
      );
      addTearDown(container.dispose);
      const captureKey = ValueKey('visual-capture');
      await tester.pumpWidget(
        UncontrolledProviderScope(
          container: container,
          child: const RepaintBoundary(key: captureKey, child: BostaurusApp()),
        ),
      );
      await tester.pumpAndSettle();
      Future<void> capture(String name) async {
        await tester.runAsync(() async {
          for (final element in find.byType(Image).evaluate()) {
            await precacheImage((element.widget as Image).image, element);
          }
        });
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull, reason: name);
        if (const bool.fromEnvironment('CAPTURE_UI')) {
          final boundary = tester.renderObject<RenderRepaintBoundary>(
            find.byKey(captureKey),
          );
          await tester.runAsync(() async {
            final image = await boundary.toImage();
            final bytes = await image.toByteData(
              format: ui.ImageByteFormat.png,
            );
            final output = AppDemoScope.phase1Only
                ? 'output/phase1-demo'
                : 'output/mobile-ui';
            await Directory(output).create(recursive: true);
            await File(
              '$output/$name.png',
            ).writeAsBytes(bytes!.buffer.asUint8List());
            image.dispose();
          });
        }
      }

      expect(find.text('Hi, Demo'), findsOneWidget);
      expect(find.text('Pune · 411001'), findsOneWidget);
      await capture('home-phone');
      for (final entry in {
        'test-detail': '/tests/SOIL',
        'my-bookings': '/bookings',
        'booking-detail': '/bookings/booking-one',
        'reports': '/reports',
        'report-detail': '/reports/report-one',
        'profile': '/profile',
        'addresses': '/addresses',
        'packages': '/packages',
        'package-detail': '/packages/FARM',
      }.entries) {
        container.read(routerProvider).go(entry.value);
        await tester.pumpAndSettle();
        await capture(entry.key);
      }
      container.read(routerProvider).go('/home');
      await tester.pumpAndSettle();
      tester.view.physicalSize = const Size(430, 1630);
      await tester.pumpAndSettle();
      await capture('home-full');
      tester.view.physicalSize = const Size(320, 740);
      await tester.pumpAndSettle();
      await capture('home-small');
      tester.platformDispatcher.textScaleFactorTestValue = 1.6;
      await tester.pumpAndSettle();
      await capture('home-scaled');
      tester.platformDispatcher.clearTextScaleFactorTestValue();
      await tester.pumpAndSettle();
      await tester.drag(find.byType(ListView).first, const Offset(0, -550));
      await tester.pumpAndSettle();
      await capture('home-small-scrolled');
      tester.view.physicalSize = const Size(768, 1024);
      await tester.pumpAndSettle();
      await capture('home-tablet');
      // Existing selection state survives navigation through the new center action.
      await tester.tap(find.text('Book Test'));
      await tester.pumpAndSettle();
      expect(
        container.read(routerProvider).routeInformationProvider.value.uri.path,
        '/tests',
      );
      expect(tester.takeException(), isNull);
    },
  );
}

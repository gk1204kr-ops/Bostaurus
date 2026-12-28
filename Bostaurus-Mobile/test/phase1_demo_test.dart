import 'package:bostaurus_mobile/app.dart';
import 'package:bostaurus_mobile/features/bookings/bookings.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'booking_test.dart' as fixtures;

void main() {
  testWidgets(
    'Phase 1 shows core booking journey and hides later operations',
    (tester) async {
      final repository = fixtures.FakeBookingRepository();
      final container = fixtures.bookingContainer(repository);
      addTearDown(container.dispose);
      await tester.pumpWidget(
        UncontrolledProviderScope(
          container: container,
          child: const BostaurusApp(),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('Reports'), findsNothing);
      expect(find.byTooltip('Notifications'), findsNothing);
      expect(find.text('Book Test'), findsOneWidget);
      await tester.drag(find.byType(ListView).first, const Offset(0, -1000));
      await tester.pumpAndSettle();
      expect(find.text('Request Sample Pickup'), findsNothing);
      expect(find.text('View Reports'), findsNothing);
      await tester.tap(find.text('Book Test'));
      await tester.pumpAndSettle();
      expect(find.text('Search published tests'), findsOneWidget);
      container.read(routerProvider).go('/tests/SOIL');
      await tester.pumpAndSettle();
      await tester.scrollUntilVisible(find.text('Add test to basket'), 150);
      await tester.pumpAndSettle();
      await tester.tap(find.text('Add test to basket'));
      await tester.pumpAndSettle();
      expect(container.read(basketProvider).single.kind, BasketKind.test);
      container.read(routerProvider).go('/booking/review');
      await tester.pumpAndSettle();
      await tester.scrollUntilVisible(find.text('Create booking'), 250);
      await tester.pumpAndSettle();
      expect(find.textContaining('Customer-arranged courier:'), findsNothing);
      expect(find.textContaining('Bostaurus-arranged pickup:'), findsNothing);
      await tester.tap(find.text('Create booking'));
      await tester.pumpAndSettle();
      expect(repository.creates, 1);
      expect(find.text('BOS-000001'), findsOneWidget);
      await tester.drag(find.byType(ListView).first, const Offset(0, -1000));
      await tester.pumpAndSettle();
      for (final text in [
        'Pay Now',
        'Payment Status',
        'Sample logistics',
        'Laboratory report',
        'Download report',
      ]) {
        expect(find.text(text), findsNothing);
      }
      container.read(routerProvider).go('/profile');
      await tester.pumpAndSettle();
      expect(find.text('Notifications'), findsNothing);
      expect(find.text('Addresses'), findsOneWidget);
      expect(tester.takeException(), isNull);
    },
    skip: !AppDemoScope.phase1Only,
  );
}

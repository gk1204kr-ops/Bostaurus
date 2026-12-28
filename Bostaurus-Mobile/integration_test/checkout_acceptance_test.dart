import 'package:bostaurus_mobile/app.dart';
import 'package:bostaurus_mobile/core/core.dart';
import 'package:bostaurus_mobile/features/authentication/auth.dart';
import 'package:bostaurus_mobile/features/bookings/bookings.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';

class _TokenStore implements TokenStore {
  TokenSession? session;
  @override
  Future<TokenSession?> read() async => session;
  @override
  Future<void> write(TokenSession value) async => session = value;
  @override
  Future<void> clear() async => session = null;
}

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();
  const email = String.fromEnvironment('QA_CUSTOMER');
  const password = String.fromEnvironment('QA_PASSWORD');
  testWidgets(
    'live customer booking button and Razorpay TEST checkout order',
    (tester) async {
      final container = ProviderContainer(
        overrides: [tokenStoreProvider.overrideWithValue(_TokenStore())],
      );
      addTearDown(container.dispose);
      await tester.pumpWidget(
        UncontrolledProviderScope(
          container: container,
          child: const BostaurusApp(),
        ),
      );
      await tester.pumpAndSettle();
      await container
          .read(authControllerProvider)
          .login(email, password, accountKind: AccountKind.customer);
      await tester.pumpAndSettle();
      final tests = await container.read(testsProvider.future);
      container
          .read(basketProvider.notifier)
          .add(BasketSelection.fromTest(tests.first));
      container.read(routerProvider).go('/booking/review');
      await tester.pumpAndSettle(
        const Duration(milliseconds: 200),
        EnginePhase.sendSemanticsUpdate,
        const Duration(seconds: 70),
      );
      final buttonText = find.text('Create booking');
      await tester.scrollUntilVisible(
        buttonText,
        450,
        scrollable: find.byType(Scrollable).last,
      );
      await tester.ensureVisible(buttonText);
      await tester.pumpAndSettle();
      final button = tester.widget<FilledButton>(
        find.ancestor(of: buttonText, matching: find.byType(FilledButton)),
      );
      expect(
        button.onPressed,
        isNotNull,
        reason:
            'Booking requires a serviceable saved address and priced tests.',
      );
      await tester.tap(buttonText);
      await tester.pump();
      final deadline = DateTime.now().add(const Duration(seconds: 60));
      while (container
                  .read(routerProvider)
                  .routeInformationProvider
                  .value
                  .uri
                  .path ==
              '/booking/review' &&
          DateTime.now().isBefore(deadline)) {
        await tester.pump(const Duration(milliseconds: 200));
      }
      await tester.pumpAndSettle(
        const Duration(milliseconds: 200),
        EnginePhase.sendSemanticsUpdate,
        const Duration(seconds: 70),
      );
      final route = container
          .read(routerProvider)
          .routeInformationProvider
          .value
          .uri
          .path;
      if (route == '/booking/review') {
        final messages = tester
            .widgetList<Text>(
              find.descendant(
                of: find.byType(SnackBar),
                matching: find.byType(Text),
              ),
            )
            .map((widget) => widget.data)
            .join(' ');
        fail('Booking did not complete: $messages');
      }
      expect(route, startsWith('/bookings/'));
      final booking = await container.read(
        bookingDetailProvider(route.split('/').last).future,
      );
      expect(booking.status, 'AWAITING_PAYMENT');
      final order = await container
          .read(paymentRepositoryProvider)
          .createOrder(
            booking.id,
            'qa-checkout-${DateTime.now().microsecondsSinceEpoch}',
          );
      expect(order.payment.provider, 'RAZORPAY');
      expect(order.checkout?.key, startsWith('rzp_test_'));
      expect(order.checkout?.amountMinor, greaterThan(0));
      debugPrint(
        'CHECKOUT PASS: real booking created; Razorpay TEST order returned; no charge made.',
      );
      await container.read(authControllerProvider).logout();
      await tester.pumpAndSettle();
    },
    skip: email.isEmpty || password.isEmpty,
    timeout: const Timeout(Duration(minutes: 8)),
  );

  testWidgets(
    'live analytics screens for all staff roles',
    (tester) async {
      final container = ProviderContainer(
        overrides: [tokenStoreProvider.overrideWithValue(_TokenStore())],
      );
      addTearDown(container.dispose);
      await tester.pumpWidget(
        UncontrolledProviderScope(
          container: container,
          child: const BostaurusApp(),
        ),
      );
      await tester.pumpAndSettle();
      for (final account in [
        ('LAB_ASSISTANT', const String.fromEnvironment('QA_LAB')),
        ('ADMIN', const String.fromEnvironment('QA_ADMIN')),
        ('SUPER_ADMIN', const String.fromEnvironment('QA_SUPER_ADMIN')),
      ]) {
        await container
            .read(authControllerProvider)
            .login(account.$2, password, accountKind: AccountKind.staff);
        await tester.pumpAndSettle();
        container.read(routerProvider).go('/staff/workspace/analytics');
        await tester.pump();
        final data = await container.read(
          staffWorkspaceProvider(('analytics', 1)).future,
        );
        expect(data.items, isNotEmpty);
        await tester.pumpAndSettle(
          const Duration(milliseconds: 200),
          EnginePhase.sendSemanticsUpdate,
          const Duration(seconds: 70),
        );
        expect(find.text('Could not load this page'), findsNothing);
        expect(find.text('Connection problem'), findsNothing);
        expect(tester.takeException(), isNull);
        debugPrint('ANALYTICS PASS ${account.$1}');
        await container.read(authControllerProvider).logout();
        await tester.pumpAndSettle();
      }
    },
    skip: password.isEmpty,
    timeout: const Timeout(Duration(minutes: 10)),
  );
}

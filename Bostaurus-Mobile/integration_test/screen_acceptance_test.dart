import 'package:bostaurus_mobile/app.dart';
import 'package:bostaurus_mobile/core/core.dart';
import 'package:bostaurus_mobile/features/authentication/auth.dart';
import 'package:bostaurus_mobile/features/bookings/bookings.dart';
import 'package:bostaurus_mobile/features/staff/staff.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';

class _QaTokenStore implements TokenStore {
  TokenSession? value;
  @override
  Future<TokenSession?> read() async => value;
  @override
  Future<void> write(TokenSession session) async => value = session;
  @override
  Future<void> clear() async => value = null;
}

void main() {
  final binding = IntegrationTestWidgetsFlutterBinding.ensureInitialized();
  const password = String.fromEnvironment('QA_PASSWORD');
  const customer = String.fromEnvironment('QA_CUSTOMER');
  const lab = String.fromEnvironment('QA_LAB');
  const admin = String.fromEnvironment('QA_ADMIN');
  const superAdmin = String.fromEnvironment('QA_SUPER_ADMIN');
  testWidgets(
    'each customer and staff screen with the deployed API',
    (tester) async {
      final container = ProviderContainer(
        overrides: [tokenStoreProvider.overrideWithValue(_QaTokenStore())],
      );
      addTearDown(container.dispose);
      final checks = <String>[];
      final failures = <String>[];
      await tester.pumpWidget(
        UncontrolledProviderScope(
          container: container,
          child: const BostaurusApp(),
        ),
      );
      await tester.pumpAndSettle();

      Future<void> visit(String role, String route) async {
        try {
          container.read(routerProvider).go(route);
          await tester.pump();
          if (route == '/staff/workspace/analytics') {
            await container.read(staffWorkspaceProvider(('analytics', 1)).future);
          }
          await tester.pumpAndSettle(
            const Duration(milliseconds: 200),
            EnginePhase.sendSemanticsUpdate,
            const Duration(seconds: 70),
          );
          expect(find.text('Could not load this page'), findsNothing);
          expect(find.text('Connection problem'), findsNothing);
          expect(find.text('Could not load notifications'), findsNothing);
          expect(tester.takeException(), isNull);
          checks.add('$role $route');
          debugPrint('SCREEN PASS $role $route');
        } catch (error) {
          failures.add('$role $route');
          debugPrint('SCREEN FAIL $role $route: $error');
        }
      }

      for (final route in [
        '/login',
        '/register',
        '/forgot-password',
        '/verify-email',
        '/reset-password',
      ]) {
        await visit('PUBLIC', route);
      }
      for (final account in [
        ('CUSTOMER', customer),
        ('LAB_ASSISTANT', lab),
        ('ADMIN', admin),
        ('SUPER_ADMIN', superAdmin),
      ]) {
        final role = account.$1;
        try {
          await visit(role, '/login');
          if (role != 'CUSTOMER') {
            await tester.tap(find.text('Unified staff'));
            await tester.pumpAndSettle();
            expect(find.text('Create customer account'), findsNothing);
            expect(find.text('Forgot password?'), findsNothing);
          }
          await tester.enterText(find.byType(TextFormField).at(0), account.$2);
          await tester.enterText(find.byType(TextFormField).at(1), password);
          await tester.ensureVisible(find.text('Sign in'));
          await tester.tap(find.text('Sign in'));
          // A text-only busy button does not schedule continuous frames.
          // Wait for the actual HTTP login, not only Flutter animations.
          final loginDeadline = DateTime.now().add(const Duration(seconds: 60));
          while (container.read(authControllerProvider).busy &&
              DateTime.now().isBefore(loginDeadline)) {
            await tester.pump(const Duration(milliseconds: 200));
          }
          await tester.pumpAndSettle(
            const Duration(milliseconds: 200),
            EnginePhase.sendSemanticsUpdate,
            const Duration(seconds: 70),
          );
          final auth = container.read(authControllerProvider);
          expect(auth.status, AuthStatus.authenticated);
          expect(auth.isStaff, role != 'CUSTOMER');
          checks.add('$role login');
          debugPrint('SCREEN PASS $role login');
          if (role == 'CUSTOMER') {
            for (final route in [
              '/home',
              '/tests',
              '/packages',
              '/basket',
              '/bookings',
              '/reports',
              '/profile',
              '/profile/edit',
              '/addresses',
              '/addresses/new',
              '/serviceability',
              '/notifications',
            ]) {
              await visit(role, route);
            }
            final tests = await container.read(testsProvider.future);
            expect(tests, isNotEmpty);
            for (final test in tests) {
              expect(test.price, isNotNull, reason: test.code);
              await visit(role, '/tests/${test.code}');
            }
            final packages = await container.read(packagesProvider.future);
            for (final package in packages) {
              await visit(role, '/packages/${package.code}');
            }
            final addresses = await container.read(addressesProvider.future);
            for (final address in addresses) {
              await visit(role, '/addresses/${address.id}/edit');
            }
            final bookings = await container.read(bookingsProvider(1).future);
            for (final booking in bookings.items) {
              await visit(role, '/bookings/${booking.id}');
            }
            final reports = await container.read(reportsProvider(1).future);
            for (final report in reports.items) {
              await visit(role, '/reports/${report.id}');
              final bytes = await container
                  .read(apiProvider)
                  .download('/reports/${report.id}/download', auth: true);
              expect(String.fromCharCodes(bytes.take(5)), '%PDF-');
              checks.add('$role PDF download');
              debugPrint('SCREEN PASS $role PDF download');
            }
            container
                .read(basketProvider.notifier)
                .add(BasketSelection.fromTest(tests.first));
            await visit(role, '/basket');
            await visit(role, '/booking/review');
            final reviewButton = find.text('Create booking');
            await tester.scrollUntilVisible(
              reviewButton,
              450,
              scrollable: find.byType(Scrollable).last,
            );
            await tester.tap(reviewButton);
            await tester.pump();
            final bookingDeadline = DateTime.now().add(
              const Duration(seconds: 60),
            );
            while (container
                        .read(routerProvider)
                        .routeInformationProvider
                        .value
                        .uri
                        .path ==
                    '/booking/review' &&
                DateTime.now().isBefore(bookingDeadline)) {
              await tester.pump(const Duration(milliseconds: 200));
            }
            await tester.pumpAndSettle(
              const Duration(milliseconds: 200),
              EnginePhase.sendSemanticsUpdate,
              const Duration(seconds: 70),
            );
            final path = container
                .read(routerProvider)
                .routeInformationProvider
                .value
                .uri
                .path;
            expect(path, startsWith('/bookings/'));
            final bookingId = path.split('/').last;
            final booking = await container.read(
              bookingDetailProvider(bookingId).future,
            );
            expect(booking.status, 'AWAITING_PAYMENT');
            final order = await container
                .read(paymentRepositoryProvider)
                .createOrder(
                  bookingId,
                  'qa-payment-${DateTime.now().microsecondsSinceEpoch}',
                );
            expect(order.payment.provider, 'RAZORPAY');
            expect(order.checkout?.key, startsWith('rzp_test_'));
            expect(order.checkout?.amountMinor, greaterThan(0));
            checks.add('$role create booking and Razorpay TEST order');
            debugPrint(
              'SCREEN PASS $role create booking and Razorpay TEST order',
            );
          } else {
            await visit(role, '/staff');
            await visit(role, '/staff/workspaces');
            await visit(role, '/staff/profile');
            await visit(role, '/staff/notifications');
            await visit(role, '/staff/reports');
            for (final module in modulesFor(auth.staff!)) {
              await visit(role, '/staff/workspace/${module.key}');
              final data = await container.read(
                staffWorkspaceProvider((module.key, 1)).future,
              );
              if (![
                'analytics',
                'audit',
                'service-areas',
              ].contains(module.key)) {
                for (final item in data.items.take(2)) {
                  final id = item['id'];
                  if (id is String) {
                    await visit(role, '/staff/workspace/${module.key}/$id');
                  }
                }
              }
            }
          }
        } catch (error) {
          failures.add('$role flow (${error.runtimeType})');
          debugPrint('SCREEN FAIL $role flow (${error.runtimeType}): $error');
        } finally {
          if (container.read(authControllerProvider).status ==
              AuthStatus.authenticated) {
            await container.read(authControllerProvider).logout();
            await tester.pumpAndSettle();
          }
        }
      }
      binding.reportData = {'passedScreens': checks, 'failedScreens': failures};
      debugPrint(
        'SCREEN SUMMARY ${checks.length} passed, ${failures.length} failed',
      );
      expect(failures, isEmpty, reason: failures.join('\n'));
    },
    skip: password.isEmpty || customer.isEmpty,
    timeout: const Timeout(Duration(minutes: 30)),
  );
}

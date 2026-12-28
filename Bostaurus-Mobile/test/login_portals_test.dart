import 'package:bostaurus_mobile/app.dart';
import 'package:bostaurus_mobile/features/authentication/auth.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'fakes.dart';
import 'widget_test.dart' show testContainer;

class _StaffAuth extends FakeAuthRepository {
  @override
  Future<AuthIdentity> login(
    String identifier,
    String password, {
    AccountKind? accountKind,
  }) async => const AuthIdentity.staff(
    StaffUser(
      id: 'staff1',
      name: 'Lab Assistant',
      roles: ['LAB_ASSISTANT'],
      permissions: [],
      zones: [],
    ),
  );
}

void main() {
  testWidgets('only Customer offers registration and password recovery', (
    tester,
  ) async {
    final container = testContainer(FakeAuthRepository());
    addTearDown(container.dispose);
    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: container,
        child: const BostaurusApp(),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Create customer account'), findsOneWidget);
    expect(find.text('Forgot password?'), findsOneWidget);
    expect(find.text('Verify customer email'), findsOneWidget);
    await tester.tap(find.text('Unified staff'));
    await tester.pumpAndSettle();
    expect(find.text('Welcome back, staff'), findsOneWidget);
    expect(find.text('Create customer account'), findsNothing);
    expect(find.text('Forgot password?'), findsNothing);
    expect(find.text('Verify customer email'), findsNothing);
    await tester.tap(find.text('Customer'));
    await tester.pumpAndSettle();
    expect(find.text('Create customer account'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  test(
    'Customer portal rejects a staff identity returned by an older server',
    () async {
      final repository = _StaffAuth();
      final controller = AuthController(repository);
      await controller.restore();
      await expectLater(
        controller.login(
          'staff@example.test',
          'Password2026!',
          accountKind: AccountKind.customer,
        ),
        throwsA(isA<Exception>()),
      );
      expect(controller.identity, isNull);
      expect(repository.loggedOut, isTrue);
      expect(controller.status, AuthStatus.unauthenticated);
      controller.dispose();
    },
  );
}

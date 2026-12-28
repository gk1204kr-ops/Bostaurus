import 'package:bostaurus_mobile/core/core.dart';
import 'package:bostaurus_mobile/features/authentication/auth.dart';
import 'package:flutter_test/flutter_test.dart';

import 'fakes.dart';

void main() {
  group('phone validation', () {
    test('accepts common customer numbers', () {
      expect(isValidPhone('9876543210'), isTrue);
      expect(isValidPhone('+91 98765 43210'), isTrue);
    });

    test('rejects malformed numbers', () {
      expect(isValidPhone('12345'), isFalse);
      expect(isValidPhone('not a phone'), isFalse);
    });

    test(
      'formats an Indian subscriber number with a separate country code',
      () {
        expect(isValidIndianSubscriberNumber('9876543210'), isTrue);
        expect(isValidIndianSubscriberNumber('5876543210'), isFalse);
        expect(indianSubscriberNumberToE164('9876543210'), '+919876543210');
      },
    );
  });

  test('token store abstraction writes, reads, and clears', () async {
    final store = MemoryTokenStore();
    expect(await store.read(), isNull);
    await store.write(const TokenSession('access', 'refresh'));
    expect((await store.read())?.accessToken, 'access');
    await store.clear();
    expect(await store.read(), isNull);
  });

  test('restore authenticates a stored session', () async {
    final repo = FakeAuthRepository()..session = true;
    final controller = AuthController(repo);
    await controller.restore();
    expect(controller.status, AuthStatus.authenticated);
    expect(controller.customer?.id, 'c1');
    controller.dispose();
  });

  test('restore without a session goes to login state', () async {
    final controller = AuthController(FakeAuthRepository());
    await controller.restore();
    expect(controller.status, AuthStatus.unauthenticated);
    controller.dispose();
  });

  test('credential login stores the authenticated identity', () async {
    final repo = FakeAuthRepository();
    final controller = AuthController(repo);
    await controller.login('customer.id', 'LongPassword123!');
    expect(repo.loginIdentifier, 'customer.id');
    expect(controller.customer?.id, 'c1');
    expect(controller.status, AuthStatus.authenticated);
    controller.dispose();
  });

  test('staff identity exposes roles and permissions', () async {
    final identity = AuthIdentity.fromJson({
      'accountType': 'STAFF',
      'id': 's1',
      'name': 'Lab User',
      'roles': ['LAB_ASSISTANT'],
      'permissions': ['DASHBOARD:VIEW', 'REPORT:VIEW'],
      'zones': [
        {'id': 'z1', 'code': 'LKO', 'name': 'Lucknow'},
      ],
      'globalZoneAccess': false,
    });
    expect(identity.staff?.can('REPORT:VIEW'), isTrue);
    expect(identity.staff?.roles, contains('LAB_ASSISTANT'));
  });

  test('network restore error preserves offline session state', () async {
    final repo = FakeAuthRepository()
      ..session = true
      ..currentError = const ApiException(ApiErrorKind.network, 'offline');
    final controller = AuthController(repo);
    await controller.restore();
    expect(controller.status, AuthStatus.offline);
    expect(repo.session, isTrue);
    controller.dispose();
  });

  test('OTP request and verify update authentication state', () async {
    final repo = FakeAuthRepository();
    final controller = AuthController(repo);
    await controller.restore();
    await controller.requestOtp('+919876543210');
    expect(controller.pendingPhone, '+919876543210');
    expect(repo.requestedPhone, '+919876543210');
    await controller.verifyOtp('123456');
    expect(repo.verifiedCode, '123456');
    expect(controller.status, AuthStatus.authenticated);
    expect(controller.pendingPhone, isNull);
    controller.dispose();
  });

  test('logout clears customer-facing auth state', () async {
    final repo = FakeAuthRepository()..session = true;
    final controller = AuthController(repo);
    await controller.restore();
    await controller.logout();
    expect(repo.loggedOut, isTrue);
    expect(controller.customer, isNull);
    expect(controller.status, AuthStatus.unauthenticated);
    controller.dispose();
  });
}

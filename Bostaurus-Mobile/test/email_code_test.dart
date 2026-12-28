import 'package:bostaurus_mobile/app.dart';
import 'package:bostaurus_mobile/core/core.dart';
import 'package:bostaurus_mobile/features/authentication/auth.dart';
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'api_test.dart' show mockDio, ok;
import 'fakes.dart';
import 'widget_test.dart' show testContainer;

class EmailAuthFake extends FakeAuthRepository {
  String? emailCode;
  String? verifiedEmail;
  bool failDelivery = false;
  @override
  Future<EmailCodeDelivery> register(CustomerRegistration registration) async =>
      EmailCodeDelivery(email: registration.email, emailSent: !failDelivery);
  @override
  Future<void> verifyEmail(String token, {String? email}) async {
    emailCode = token;
    verifiedEmail = email;
  }
}

void main() {
  test(
    'email OTP API bodies preserve leading zeroes and never create a login session',
    () async {
      final store = MemoryTokenStore();
      final requests = <RequestOptions>[];
      final repo = ApiAuthRepository(
        ApiClient(
          baseUrl: 'https://test.invalid',
          tokenStore: store,
          dio: mockDio((options, handler) {
            requests.add(options);
            handler.resolve(
              ok(
                options,
                options.path.endsWith('/register')
                    ? {
                        'email': 'owner@example.com',
                        'verificationEmailSent': false,
                        'otpExpiresInSeconds': 600,
                        'resendAfterSeconds': 60,
                      }
                    : {},
              ),
            );
          }),
        ),
      );
      final registration = await repo.register(
        const CustomerRegistration(
          password: 'A-long-passphrase-2026!',
          fullName: 'Owner',
          email: 'owner@example.com',
        ),
      );
      expect(registration.emailSent, false);
      await repo.verifyEmail('012345', email: 'owner@example.com');
      await repo.resendVerification('owner@example.com');
      await repo.requestPasswordReset('owner@example.com');
      store.session = const TokenSession('old-access', 'old-refresh');
      await repo.resetPassword(
        '001234',
        'Replacement-passphrase-2026!',
        email: 'owner@example.com',
      );
      expect((requests[0].data as Map)['verificationMethod'], 'EMAIL_OTP');
      expect(requests[1].data, {'email': 'owner@example.com', 'otp': '012345'});
      expect(requests[2].data, {
        'email': 'owner@example.com',
        'verificationMethod': 'EMAIL_OTP',
      });
      expect(requests[3].data, {
        'email': 'owner@example.com',
        'verificationMethod': 'EMAIL_OTP',
      });
      expect(requests[4].data, {
        'email': 'owner@example.com',
        'otp': '001234',
        'password': 'Replacement-passphrase-2026!',
      });
      expect(store.session, isNull);
    },
  );

  test(
    'new-password validation bounds UTF-8 bytes and rejects blank/common passwords',
    () {
      expect(customerPasswordError('A-valid-passphrase-2026!'), isNull);
      expect(customerPasswordError('short'), isNotNull);
      expect(customerPasswordError('password1234567'), isNotNull);
      expect(customerPasswordError('                '), isNotNull);
      expect(customerPasswordError('abcde${'🙂' * 18}'), isNotNull);
    },
  );

  testWidgets(
    'verification keeps email, bounds OTP input, requires code and returns to sign in',
    (tester) async {
      final repo = EmailAuthFake();
      final container = testContainer(repo);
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
          .register(
            const CustomerRegistration(
              password: 'A-valid-passphrase-2026!',
              fullName: 'Owner',
              email: 'owner@example.com',
            ),
          );
      container.read(routerProvider).go('/verify-email');
      await tester.pumpAndSettle();
      expect(find.text('owner@example.com'), findsOneWidget);
      await tester.scrollUntilVisible(
        find.textContaining('Resend code'),
        150,
        scrollable: find.byType(Scrollable).first,
      );
      expect(find.textContaining('Resend code'), findsOneWidget);
      expect(container.read(authControllerProvider).emailResendAt, isNotNull);
      await tester.ensureVisible(find.text('Verify email'));
      await tester.tap(find.text('Verify email'));
      await tester.pumpAndSettle();
      expect(
        find.text('Enter the six-digit code from your email.'),
        findsOneWidget,
      );
      final code = find.widgetWithText(TextFormField, 'Six-digit email code');
      await tester.enterText(code, '012345');
      await tester.ensureVisible(find.text('Verify email'));
      await tester.tap(find.text('Verify email'));
      await tester.pumpAndSettle();
      expect(repo.emailCode, '012345');
      expect(repo.verifiedEmail, 'owner@example.com');
      expect(
        container.read(authControllerProvider).status,
        AuthStatus.unauthenticated,
      );
      expect(find.text('Email verified'), findsOneWidget);
      await tester.tap(find.text('Go to sign in'));
      await tester.pumpAndSettle();
      expect(find.text('Welcome back, customer'), findsOneWidget);
      expect(find.text('owner@example.com'), findsOneWidget);
      expect(tester.takeException(), isNull);
      await tester.pumpWidget(const SizedBox.shrink());
    },
  );

  testWidgets(
    'initial email delivery failure is visible without repeating registration',
    (tester) async {
      final repo = EmailAuthFake()..failDelivery = true;
      final container = testContainer(repo);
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
          .register(
            const CustomerRegistration(
              password: 'A-valid-passphrase-2026!',
              fullName: 'Owner',
              email: 'owner@example.com',
            ),
          );
      container.read(routerProvider).go('/verify-email');
      await tester.pumpAndSettle();
      expect(
        find.textContaining(
          'Account created, but the verification email could not be sent',
        ),
        findsOneWidget,
      );
      expect(find.text('Create customer account'), findsNothing);
      await tester.pumpWidget(const SizedBox.shrink());
    },
  );
}

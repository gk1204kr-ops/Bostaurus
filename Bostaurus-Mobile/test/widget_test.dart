import 'package:bostaurus_mobile/app.dart';
import 'package:bostaurus_mobile/core/core.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'fakes.dart';

ProviderContainer testContainer(FakeAuthRepository auth) => ProviderContainer(
  overrides: [
    authRepositoryProvider.overrideWithValue(auth),
    catalogueRepositoryProvider.overrideWithValue(FakeCatalogueRepository()),
    accountRepositoryProvider.overrideWithValue(FakeAccountRepository()),
    tokenStoreProvider.overrideWithValue(MemoryTokenStore()),
  ],
);

void main() {
  testWidgets(
    'unauthenticated protected route redirects to login and preserves destination',
    (tester) async {
      final container = testContainer(FakeAuthRepository());
      addTearDown(container.dispose);
      await tester.pumpWidget(
        UncontrolledProviderScope(
          container: container,
          child: const BostaurusApp(),
        ),
      );
      await tester.pumpAndSettle();
      container.read(routerProvider).go('/addresses');
      await tester.pumpAndSettle();
      expect(find.text('Welcome back, customer'), findsOneWidget);
      expect(
        container
            .read(routerProvider)
            .routeInformationProvider
            .value
            .uri
            .queryParameters['from'],
        '/addresses',
      );
    },
  );

  testWidgets('authenticated customer cannot remain on login', (tester) async {
    final auth = FakeAuthRepository()..session = true;
    final container = testContainer(auth);
    addTearDown(container.dispose);
    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: container,
        child: const BostaurusApp(),
      ),
    );
    await tester.pumpAndSettle();
    container.read(routerProvider).go('/login');
    await tester.pumpAndSettle();
    expect(find.text('Hi, there'), findsOneWidget);
  });

  testWidgets('customer profile exposes owned address navigation', (
    tester,
  ) async {
    final auth = FakeAuthRepository()..session = true;
    final container = testContainer(auth);
    addTearDown(container.dispose);
    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: container,
        child: const BostaurusApp(),
      ),
    );
    await tester.pumpAndSettle();
    container.read(routerProvider).go('/profile');
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(find.text('Addresses'), 200);
    expect(find.text('Addresses'), findsOneWidget);
    expect(find.text('c1'), findsNothing);
    container.read(routerProvider).go('/addresses');
    await tester.pumpAndSettle();
    expect(find.text('No addresses yet'), findsOneWidget);
  });

  testWidgets('reusable loading, error and empty states render', (
    tester,
  ) async {
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: AsyncPanel<String>(
            value: const AsyncLoading<String>(),
            retry: () {},
            data: Text.new,
          ),
        ),
      ),
    );
    expect(find.byType(CircularProgressIndicator), findsOneWidget);

    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: AsyncPanel<String>(
            value: AsyncError<String>(
              const ApiException(ApiErrorKind.network, 'Connection problem'),
              StackTrace.empty,
            ),
            retry: () {},
            data: Text.new,
          ),
        ),
      ),
    );
    expect(find.text('Connection problem'), findsWidgets);
    expect(find.text('Retry'), findsOneWidget);

    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(
          body: StateMessage(
            icon: Icons.inbox_outlined,
            title: 'Nothing here',
            message: 'No published records.',
          ),
        ),
      ),
    );
    expect(find.text('Nothing here'), findsOneWidget);
  });
}

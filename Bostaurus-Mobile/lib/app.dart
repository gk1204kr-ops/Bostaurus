import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import 'core/core.dart';
import 'core/design.dart';
import 'features/account/account.dart';
import 'features/account/profile_photo.dart';
import 'features/account/screens_account.dart';
import 'features/authentication/auth.dart';
import 'features/authentication/screens_auth.dart';
import 'features/authentication/screens_email_code.dart';
import 'features/bookings/bookings.dart';
import 'features/bookings/screens_bookings.dart';
import 'features/catalogue/catalogue.dart';
import 'features/catalogue/screens_catalogue.dart';
import 'features/catalogue/screens_home.dart';
import 'features/cms/cms.dart';
import 'features/logistics/logistics.dart';
import 'features/notifications/notifications.dart';
import 'features/notifications/push_notifications.dart';
import 'features/notifications/screens_notifications.dart';
import 'features/payments/payments.dart';
import 'features/reports/reports.dart';
import 'features/reports/screens_reports.dart';
import 'features/staff/screens_staff.dart';
import 'features/staff/screens_staff_details.dart';
import 'features/staff/staff.dart';

export 'core/demo_scope.dart';
export 'core/design.dart';

final configProvider = Provider<AppConfig>(
  (ref) => AppConfig.fromEnvironment(),
);
final tokenStoreProvider = Provider<TokenStore>((ref) => SecureTokenStore());
final apiProvider = Provider<ApiClient>(
  (ref) => ApiClient(
    baseUrl: ref.watch(configProvider).baseUrl,
    tokenStore: ref.watch(tokenStoreProvider),
  ),
);
final authRepositoryProvider = Provider<AuthRepository>(
  (ref) => ApiAuthRepository(ref.watch(apiProvider)),
);
final authControllerProvider = ChangeNotifierProvider<AuthController>((ref) {
  final controller = AuthController(ref.watch(authRepositoryProvider));
  ref.watch(apiProvider).onSessionInvalid = controller.sessionInvalid;
  controller.addListener(() {
    if (controller.status == AuthStatus.unauthenticated) {
      ref.invalidate(profileProvider);
      ref.invalidate(addressesProvider);
      ref.read(basketProvider.notifier).clear();
      ref.invalidate(bookingsProvider);
      ref.invalidate(bookingDetailProvider);
      ref.invalidate(bookingPaymentsProvider);
      ref.invalidate(bookingLogisticsProvider);
      ref.invalidate(reportsProvider);
      ref.invalidate(reportDetailProvider);
      ref.invalidate(notificationsProvider);
      ref.invalidate(staffDashboardProvider);
      ref.invalidate(staffWorkspaceProvider);
      ref.invalidate(staffReportsProvider);
      ref.invalidate(staffDetailProvider);
    }
  });
  return controller;
});
final catalogueRepositoryProvider = Provider<CatalogueRepository>(
  (ref) => ApiCatalogueRepository(ref.watch(apiProvider)),
);
final cmsRepositoryProvider = Provider<CmsRepository>(
  (ref) => CmsRepository(ref.watch(apiProvider)),
);
final mobileCmsProvider = FutureProvider<MobileCmsBundle>(
  (ref) => ref.watch(cmsRepositoryProvider).fetchMobileBundle(),
);
final accountRepositoryProvider = Provider<AccountRepository>(
  (ref) => ApiAccountRepository(ref.watch(apiProvider)),
);
final profilePhotoPickerProvider = Provider<ProfilePhotoPicker>(
  (ref) => GalleryProfilePhotoPicker(),
);
final profilePhotoRepositoryProvider = Provider<ProfilePhotoRepository>(
  (ref) => ApiProfilePhotoRepository(ref.watch(apiProvider)),
);
final notificationRepositoryProvider = Provider<NotificationRepository>(
  (ref) => ApiNotificationRepository(ref.watch(apiProvider)),
);
final notificationsProvider = FutureProvider.family<NotificationPage, int>(
  (ref, page) => ref.watch(notificationRepositoryProvider).list(page: page),
);
final pushCoordinatorProvider = Provider<PushCoordinator>((ref) {
  final coordinator = PushCoordinator(
    config: ref.watch(configProvider),
    notifications: ref.watch(notificationRepositoryProvider),
    onOpen: (path) => ref.read(routerProvider).go(path),
    onForeground: () => ref.invalidate(notificationsProvider),
  );
  ref.onDispose(coordinator.dispose);
  return coordinator;
});

final categoriesProvider = FutureProvider<List<Category>>(
  (ref) => ref.watch(catalogueRepositoryProvider).categories(),
);
final testQueryProvider = StateProvider<TestQuery>((ref) => const TestQuery());
final testsProvider = FutureProvider<List<LabTest>>((ref) {
  final query = ref.watch(testQueryProvider);
  return ref
      .watch(catalogueRepositoryProvider)
      .tests(
        search: query.search,
        category: query.category,
        sampleType: query.sampleType,
      );
});
final featuredTestsProvider = FutureProvider<List<LabTest>>(
  (ref) => ref.watch(catalogueRepositoryProvider).tests(),
);
final testDetailProvider = FutureProvider.family<LabTest, String>(
  (ref, code) => ref.watch(catalogueRepositoryProvider).test(code),
);
final packagesProvider = FutureProvider<List<LabPackage>>(
  (ref) => ref.watch(catalogueRepositoryProvider).packages(),
);
final packageDetailProvider = FutureProvider.family<LabPackage, String>(
  (ref, code) => ref.watch(catalogueRepositoryProvider).package(code),
);
final profileProvider = FutureProvider<Customer>(
  (ref) => ref.watch(accountRepositoryProvider).profile(),
);
final addressesProvider = FutureProvider<List<Address>>(
  (ref) => ref.watch(accountRepositoryProvider).addresses(),
);
final basketProvider =
    StateNotifierProvider<BasketController, List<BasketSelection>>(
      (ref) => BasketController(),
    );
final bookingRepositoryProvider = Provider<BookingRepository>(
  (ref) => ApiBookingRepository(ref.watch(apiProvider)),
);
final bookingsProvider = FutureProvider.family<BookingPage, int>(
  (ref, page) => ref.watch(bookingRepositoryProvider).list(page: page),
);
final bookingDetailProvider = FutureProvider.family<Booking, String>(
  (ref, id) => ref.watch(bookingRepositoryProvider).detail(id),
);
final reportRepositoryProvider = Provider<ReportRepository>(
  (ref) => ApiReportRepository(ref.watch(apiProvider)),
);
final reportsProvider = FutureProvider.family<ReportPage, int>(
  (ref, page) => ref.watch(reportRepositoryProvider).list(page: page),
);
final reportDetailProvider = FutureProvider.family<CustomerReport, String>(
  (ref, id) => ref.watch(reportRepositoryProvider).detail(id),
);
final staffRepositoryProvider = Provider<StaffRepository>(
  (ref) => StaffRepository(ref.watch(apiProvider)),
);
final staffDashboardProvider = FutureProvider<StaffDashboard>(
  (ref) => ref.watch(staffRepositoryProvider).dashboard(),
);
final staffWorkspaceProvider =
    FutureProvider.family<StaffWorkspace, (String, int)>((ref, key) {
      final module = moduleByKey(key.$1);
      if (module == null) {
        throw const ApiException(
          ApiErrorKind.validation,
          'Unknown staff workspace.',
        );
      }
      return ref.watch(staffRepositoryProvider).workspace(module, page: key.$2);
    });
final staffDetailProvider =
    FutureProvider.family<Map<String, Object?>, (String, String)>((ref, key) {
      final module = moduleByKey(key.$1);
      if (module == null) throw StateError('Workspace not found.');
      return ref.watch(staffRepositoryProvider).detail(module, key.$2);
    });
final staffReportsProvider = FutureProvider.family<StaffReportPage, int>(
  (ref, page) => ref.watch(staffRepositoryProvider).reports(page: page),
);
final paymentRepositoryProvider = Provider<PaymentRepository>(
  (ref) => ApiPaymentRepository(ref.watch(apiProvider)),
);
final checkoutGatewayProvider = Provider<CheckoutGateway>(
  (ref) => RazorpayCheckoutGateway(),
);
final bookingPaymentsProvider =
    FutureProvider.family<List<PaymentAttempt>, String>(
      (ref, bookingId) => ref.watch(paymentRepositoryProvider).list(bookingId),
    );
final logisticsRepositoryProvider = Provider<LogisticsRepository>(
  (ref) => ApiLogisticsRepository(ref.watch(apiProvider)),
);
final bookingLogisticsProvider =
    FutureProvider.family<BookingLogistics, String>(
      (ref, bookingId) => ref.watch(logisticsRepositoryProvider).get(bookingId),
    );
final serviceabilityProvider = FutureProvider.family<Serviceability, String>(
  (ref, postalCode) =>
      ref.watch(accountRepositoryProvider).serviceability(postalCode),
);
final bookingReviewProvider = FutureProvider<List<ReviewSelection>>((
  ref,
) async {
  final selections = ref.watch(basketProvider);
  final catalogue = ref.watch(catalogueRepositoryProvider);
  final review = await Future.wait(
    selections.map((selection) async {
      if (selection.kind == BasketKind.test) {
        final test = await catalogue.test(selection.code);
        if (test.id != selection.id ||
            test.price == null ||
            test.version == null) {
          throw const ApiException(
            ApiErrorKind.validation,
            'A selected test is no longer available.',
          );
        }
        return ReviewSelection(selection, test.price!, [test]);
      }
      final package = await catalogue.package(selection.code);
      if (package.id != selection.id ||
          package.price == null ||
          package.tests.isEmpty) {
        throw const ApiException(
          ApiErrorKind.validation,
          'A selected package is no longer available.',
        );
      }
      final tests = await Future.wait(
        package.tests.map((item) => catalogue.test(item.code)),
      );
      return ReviewSelection(selection, package.price!, tests);
    }),
  );
  final seen = <String>{};
  for (final selection in review) {
    for (final test in selection.tests) {
      if (!seen.add(test.code)) {
        throw const ApiException(
          ApiErrorKind.validation,
          'Selected packages and tests now overlap. Remove one selection.',
        );
      }
    }
  }
  return review;
});

final routerProvider = Provider<GoRouter>((ref) {
  final auth = ref.read(authControllerProvider);
  final router = GoRouter(
    initialLocation: '/',
    refreshListenable: auth,
    redirect: (context, state) {
      final path = state.uri.path;
      final onAuth =
          path == '/login' ||
          path == '/register' ||
          path == '/verify-email' ||
          path == '/forgot-password' ||
          path == '/reset-password';
      if (auth.status == AuthStatus.loading ||
          auth.status == AuthStatus.offline) {
        return path == '/' ? null : '/';
      }
      if (auth.status == AuthStatus.unauthenticated) {
        if (onAuth) {
          return null;
        }
        final destination = Uri.encodeComponent(state.uri.toString());
        return '/login?from=$destination';
      }
      if (auth.isStaff) {
        if (!path.startsWith('/staff')) return '/staff';
        return null;
      }
      if (path.startsWith('/staff')) return '/home';
      if (path == '/' || onAuth) {
        final destination = state.uri.queryParameters['from'];
        if (destination != null &&
            destination.startsWith('/') &&
            !destination.startsWith('//') &&
            !destination.startsWith('/login') &&
            !destination.startsWith('/verify-email') &&
            !destination.startsWith('/reset-password')) {
          return destination;
        }
        return '/home';
      }
      return null;
    },
    routes: [
      GoRoute(path: '/', builder: (context, state) => const StartupScreen()),
      GoRoute(path: '/login', builder: (context, state) => const LoginScreen()),
      GoRoute(
        path: '/register',
        builder: (context, state) => const RegisterScreen(),
      ),
      GoRoute(
        path: '/verify-email',
        builder: (context, state) => state.uri.queryParameters['token'] != null
            ? VerifyEmailScreen(token: state.uri.queryParameters['token'])
            : const CustomerEmailCodeScreen(),
      ),
      GoRoute(
        path: '/forgot-password',
        builder: (context, state) => const ForgotPasswordScreen(),
      ),
      GoRoute(
        path: '/reset-password',
        builder: (context, state) => state.uri.queryParameters['token'] == null
            ? const CustomerEmailCodeScreen(resetPassword: true)
            : ResetPasswordScreen(
                token: state.uri.queryParameters['token'] ?? '',
              ),
      ),
      ShellRoute(
        builder: (context, state, child) =>
            CustomerShell(location: state.uri.path, child: child),
        routes: [
          GoRoute(
            path: '/home',
            builder: (context, state) => const HomeScreen(),
          ),
          GoRoute(
            path: '/tests',
            builder: (context, state) => const TestsScreen(),
          ),
          GoRoute(
            path: '/tests/:code',
            builder: (context, state) =>
                TestDetailScreen(code: state.pathParameters['code']!),
          ),
          GoRoute(
            path: '/packages',
            builder: (context, state) => const PackagesScreen(),
          ),
          GoRoute(
            path: '/packages/:code',
            builder: (context, state) =>
                PackageDetailScreen(code: state.pathParameters['code']!),
          ),
          GoRoute(
            path: '/basket',
            builder: (context, state) => const BasketScreen(),
          ),
          GoRoute(
            path: '/booking/review',
            builder: (context, state) => const BookingReviewScreen(),
          ),
          GoRoute(
            path: '/bookings',
            builder: (context, state) => const MyBookingsScreen(),
          ),
          GoRoute(
            path: '/bookings/:id',
            builder: (context, state) =>
                BookingDetailScreen(id: state.pathParameters['id']!),
          ),
          GoRoute(
            path: '/reports',
            builder: (context, state) => const ReportsScreen(),
          ),
          GoRoute(
            path: '/reports/:id',
            builder: (context, state) =>
                ReportDetailScreen(id: state.pathParameters['id']!),
          ),
          GoRoute(
            path: '/notifications',
            builder: (context, state) => const NotificationsScreen(),
          ),
          GoRoute(
            path: '/serviceability',
            builder: (context, state) => ServiceabilityScreen(
              initialPin: state.uri.queryParameters['pin'],
            ),
          ),
          GoRoute(
            path: '/profile',
            builder: (context, state) => const ProfileScreen(),
          ),
          GoRoute(
            path: '/profile/edit',
            builder: (context, state) => const EditProfileScreen(),
          ),
          GoRoute(
            path: '/addresses',
            builder: (context, state) => const AddressesScreen(),
          ),
          GoRoute(
            path: '/addresses/new',
            builder: (context, state) => const AddressFormScreen(),
          ),
          GoRoute(
            path: '/addresses/:id/edit',
            builder: (context, state) =>
                AddressFormScreen(id: state.pathParameters['id']),
          ),
        ],
      ),
      ShellRoute(
        builder: (context, state, child) =>
            StaffShell(location: state.uri.path, child: child),
        routes: [
          GoRoute(
            path: '/staff',
            builder: (context, state) => const StaffDashboardScreen(),
          ),
          GoRoute(
            path: '/staff/workspaces',
            builder: (context, state) => const StaffWorkspacesScreen(),
          ),
          GoRoute(
            path: '/staff/workspace/:key',
            builder: (context, state) =>
                StaffWorkspaceScreen(moduleKey: state.pathParameters['key']!),
          ),
          GoRoute(
            path: '/staff/reports',
            builder: (context, state) => const StaffReportsScreen(),
          ),
          GoRoute(
            path: '/staff/workspace/:key/:id',
            builder: (context, state) => StaffItemScreen(
              moduleKey: state.pathParameters['key']!,
              id: state.pathParameters['id']!,
            ),
          ),
          GoRoute(
            path: '/staff/profile',
            builder: (context, state) => const StaffProfileScreen(),
          ),
          GoRoute(
            path: '/staff/notifications',
            builder: (context, state) => const NotificationsScreen(),
          ),
        ],
      ),
    ],
  );
  ref.onDispose(router.dispose);
  return router;
});

class BostaurusApp extends ConsumerStatefulWidget {
  const BostaurusApp({super.key});

  @override
  ConsumerState<BostaurusApp> createState() => _BostaurusAppState();
}

class _BostaurusAppState extends ConsumerState<BostaurusApp> {
  late final AuthController _auth;

  @override
  void initState() {
    super.initState();
    _auth = ref.read(authControllerProvider);
    _auth.beforeLogout = () => _auth.isStaff
        ? Future<void>.value()
        : ref.read(pushCoordinatorProvider).revokeCurrent();
    _auth.addListener(_onAuthChanged);
    Future.microtask(_auth.restore);
  }

  void _onAuthChanged() {
    if (_auth.status == AuthStatus.authenticated && !_auth.isStaff) {
      ref.read(pushCoordinatorProvider).sync().catchError((_) {});
    }
  }

  @override
  void dispose() {
    _auth.removeListener(_onAuthChanged);
    _auth.beforeLogout = null;
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => MaterialApp.router(
    title: 'Bostaurus Lab',
    debugShowCheckedModeBanner: false,
    theme: BostaurusTheme.light,
    routerConfig: ref.watch(routerProvider),
  );
}

class CustomerShell extends ConsumerWidget {
  const CustomerShell({required this.location, required this.child, super.key});
  final String location;
  final Widget child;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    const paths = ['/home', '/bookings', '/tests', '/reports', '/profile'];
    const labels = ['Home', 'My Bookings', 'Book Test', 'Reports', 'Profile'];
    const icons = [
      Icons.home_outlined,
      Icons.shopping_bag_outlined,
      Icons.add_rounded,
      Icons.description_outlined,
      Icons.person_outline_rounded,
    ];
    const activeIcons = [
      Icons.home_rounded,
      Icons.shopping_bag_rounded,
      Icons.add_rounded,
      Icons.description_rounded,
      Icons.person_rounded,
    ];
    final index = location.startsWith('/bookings')
        ? 1
        : location.startsWith('/tests') ||
              location.startsWith('/packages') ||
              location.startsWith('/basket') ||
              location.startsWith('/booking/')
        ? 2
        : location.startsWith('/reports')
        ? 3
        : location.startsWith('/profile') || location.startsWith('/addresses')
        ? paths.length - 1
        : 0;

    final basket = ref.watch(basketProvider);
    final showStickyBasket =
        basket.isNotEmpty &&
        !location.startsWith('/basket') &&
        !location.startsWith('/booking/review');
    final estimate = estimatedTotal(basket);

    return Scaffold(
      body: Column(
        children: [
          Expanded(child: child),
          if (showStickyBasket)
            Container(
              width: double.infinity,
              color: BostaurusTheme.canvas,
              padding: const EdgeInsets.fromLTRB(14, 6, 14, 8),
              child: Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: BostaurusTheme.pageWidth),
                  child: Material(
                    color: BostaurusTheme.navy,
                    borderRadius: BorderRadius.circular(16),
                    elevation: 6,
                    shadowColor: BostaurusTheme.navy.withValues(alpha: 0.35),
                    child: InkWell(
                      borderRadius: BorderRadius.circular(16),
                      onTap: () => context.push('/basket'),
                      child: Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                        child: Row(
                          children: [
                            Container(
                              padding: const EdgeInsets.all(8),
                              decoration: BoxDecoration(
                                color: Colors.white.withValues(alpha: 0.14),
                                borderRadius: BorderRadius.circular(10),
                              ),
                              child: const Icon(
                                Icons.shopping_bag_rounded,
                                color: Colors.white,
                                size: 20,
                              ),
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Text(
                                    '${basket.length} ${basket.length == 1 ? 'item' : 'items'} in basket',
                                    style: const TextStyle(
                                      color: Colors.white,
                                      fontWeight: FontWeight.w700,
                                      fontSize: 13.5,
                                    ),
                                  ),
                                  Text(
                                    estimate != null
                                        ? 'Est. ${estimate.display}'
                                        : 'Tap to review selection',
                                    style: const TextStyle(
                                      color: Colors.white70,
                                      fontSize: 12,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 14,
                                vertical: 8,
                              ),
                              decoration: BoxDecoration(
                                color: BostaurusTheme.cyan,
                                borderRadius: BorderRadius.circular(12),
                              ),
                              child: const Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Text(
                                    'View Cart',
                                    style: TextStyle(
                                      color: Colors.white,
                                      fontWeight: FontWeight.w800,
                                      fontSize: 13,
                                    ),
                                  ),
                                  SizedBox(width: 4),
                                  Icon(
                                    Icons.arrow_forward_rounded,
                                    color: Colors.white,
                                    size: 16,
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
      bottomNavigationBar: DecoratedBox(
        decoration: const BoxDecoration(
          color: Colors.white,
          border: Border(top: BorderSide(color: BostaurusTheme.border)),
          boxShadow: [BostaurusTheme.shadow],
        ),
        child: SafeArea(
          top: false,
          child: Center(
            heightFactor: 1,
            child: ConstrainedBox(
              constraints: const BoxConstraints(
                maxWidth: BostaurusTheme.pageWidth,
              ),
              child: Padding(
                padding: const EdgeInsets.fromLTRB(4, 6, 4, 6),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: List.generate(paths.length, (i) {
                    final selected = index == i;
                    return Expanded(
                      child: Semantics(
                        selected: selected,
                        button: true,
                        child: InkWell(
                          borderRadius: BorderRadius.circular(16),
                          onTap: () {
                            if (location != paths[i]) context.go(paths[i]);
                          },
                          child: Padding(
                            padding: const EdgeInsets.symmetric(vertical: 4),
                            child: Column(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                if (i == 2)
                                  Transform.translate(
                                    offset: const Offset(0, -10),
                                    child: Container(
                                      width: 56,
                                      height: 56,
                                      decoration: BoxDecoration(
                                        gradient: const LinearGradient(
                                          colors: [
                                            Color(0xFF133466),
                                            BostaurusTheme.navy,
                                          ],
                                          begin: Alignment.topLeft,
                                          end: Alignment.bottomRight,
                                        ),
                                        shape: BoxShape.circle,
                                        border: Border.all(
                                          color: Colors.white,
                                          width: 3,
                                        ),
                                        boxShadow: const [BostaurusTheme.floatingShadow],
                                      ),
                                      child: const Icon(
                                        Icons.add_rounded,
                                        color: Colors.white,
                                        size: 32,
                                      ),
                                    ),
                                  )
                                else
                                  Container(
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 14,
                                      vertical: 6,
                                    ),
                                    decoration: BoxDecoration(
                                      color: selected
                                          ? BostaurusTheme.pale
                                          : Colors.transparent,
                                      borderRadius: BorderRadius.circular(12),
                                    ),
                                    child: Icon(
                                      selected ? activeIcons[i] : icons[i],
                                      size: 25,
                                      color: selected
                                          ? BostaurusTheme.navy
                                          : BostaurusTheme.muted,
                                    ),
                                  ),
                                const SizedBox(height: 4),
                                Text(
                                  labels[i],
                                  textAlign: TextAlign.center,
                                  style: TextStyle(
                                    fontSize:
                                        MediaQuery.sizeOf(context).width < 360
                                        ? 10
                                        : 11,
                                    fontWeight: selected
                                        ? FontWeight.w800
                                        : FontWeight.w600,
                                    color: selected
                                        ? BostaurusTheme.navy
                                        : BostaurusTheme.muted,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                    );
                  }),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class StaffShell extends StatelessWidget {
  const StaffShell({required this.location, required this.child, super.key});
  final String location;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    const paths = [
      '/staff',
      '/staff/workspaces',
      '/staff/reports',
      '/staff/profile',
    ];
    const labels = ['Dashboard', 'Workspaces', 'Reports', 'Account'];
    const icons = [
      Icons.dashboard_outlined,
      Icons.apps_outlined,
      Icons.picture_as_pdf_outlined,
      Icons.badge_outlined,
    ];
    final index = location.startsWith('/staff/workspace')
        ? 1
        : location.startsWith('/staff/reports')
        ? 2
        : location.startsWith('/staff/profile')
        ? 3
        : 0;
    return Scaffold(
      body: child,
      bottomNavigationBar: NavigationBar(
        selectedIndex: index,
        onDestinationSelected: (value) => context.go(paths[value]),
        destinations: List.generate(
          paths.length,
          (i) => NavigationDestination(icon: Icon(icons[i]), label: labels[i]),
        ),
      ),
    );
  }
}

class PageFrame extends StatelessWidget {
  const PageFrame({
    required this.child,
    this.padding = const EdgeInsets.all(16),
    super.key,
  });
  final Widget child;
  final EdgeInsets padding;

  @override
  Widget build(BuildContext context) => Center(
    child: ConstrainedBox(
      constraints: const BoxConstraints(maxWidth: BostaurusTheme.pageWidth),
      child: Padding(padding: padding, child: child),
    ),
  );
}

class AsyncPanel<T> extends StatelessWidget {
  const AsyncPanel({
    required this.value,
    required this.data,
    required this.retry,
    super.key,
  });
  final AsyncValue<T> value;
  final Widget Function(T) data;
  final VoidCallback retry;

  @override
  Widget build(BuildContext context) => value.when(
    data: data,
    error: (error, stack) => StateMessage(
      icon: error is ApiException && error.kind == ApiErrorKind.network
          ? Icons.wifi_off_outlined
          : Icons.error_outline,
      title: error is ApiException && error.kind == ApiErrorKind.network
          ? 'Connection problem'
          : 'Could not load this page',
      message: error is ApiException ? error.message : 'Please try again.',
      action: 'Retry',
      onAction: retry,
    ),
    loading: () => const Center(child: CircularProgressIndicator()),
  );
}

class StateMessage extends StatelessWidget {
  const StateMessage({
    required this.icon,
    required this.title,
    required this.message,
    this.action,
    this.onAction,
    super.key,
  });
  final IconData icon;
  final String title;
  final String message;
  final String? action;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) => Center(
    child: Padding(
      padding: const EdgeInsets.all(24),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 48, color: BostaurusTheme.forest),
          const SizedBox(height: 16),
          Text(
            title,
            style: Theme.of(context).textTheme.titleLarge,
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: 8),
          Text(message, textAlign: TextAlign.center),
          if (action != null) ...[
            const SizedBox(height: 16),
            OutlinedButton(onPressed: onAction, child: Text(action!)),
          ],
        ],
      ),
    ),
  );
}

String errorMessage(Object error) => error is ApiException
    ? error.message
    : 'Something went wrong. Please try again.';

void showError(BuildContext context, Object error) {
  ScaffoldMessenger.of(context).showSnackBar(
    SnackBar(content: Text(errorMessage(error))),
  );
}

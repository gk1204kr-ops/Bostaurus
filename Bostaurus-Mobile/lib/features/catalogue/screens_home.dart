import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../app.dart';
import '../account/profile_photo.dart';
import '../bookings/bookings.dart';
import '../cms/cms.dart';
import '../notifications/notifications.dart';
import 'catalogue.dart';

class HomeScreen extends ConsumerStatefulWidget {
  const HomeScreen({super.key});

  @override
  ConsumerState<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends ConsumerState<HomeScreen> {
  final PageController _bannerController = PageController(viewportFraction: 0.94);
  int _bannerPage = 0;

  @override
  void dispose() {
    _bannerController.dispose();
    super.dispose();
  }

  void _openQuickServiceabilitySheet() {
    final pinController = TextEditingController();
    final sheetFormKey = GlobalKey<FormState>();
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      builder: (ctx) => Padding(
        padding: EdgeInsets.fromLTRB(
          20,
          20,
          20,
          MediaQuery.viewInsetsOf(ctx).bottom + 24,
        ),
        child: Form(
          key: sheetFormKey,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  Container(
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(
                      color: BostaurusTheme.pale,
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: const Icon(Icons.location_on_rounded, color: BostaurusTheme.navy),
                  ),
                  const SizedBox(width: 12),
                  const Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Check Sample Pickup Availability',
                          style: TextStyle(fontSize: 16.5, fontWeight: FontWeight.w800),
                        ),
                        Text(
                          'Enter your 6-digit PIN code or manage saved addresses',
                          style: TextStyle(fontSize: 12, color: BostaurusTheme.muted),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 16),
              TextFormField(
                controller: pinController,
                keyboardType: TextInputType.number,
                inputFormatters: [
                  FilteringTextInputFormatter.digitsOnly,
                  LengthLimitingTextInputFormatter(6),
                ],
                maxLength: 6,
                decoration: const InputDecoration(
                  labelText: 'Postal PIN code',
                  hintText: 'e.g. 226001',
                  prefixIcon: Icon(Icons.pin_drop_outlined),
                ),
                validator: (value) =>
                    RegExp(r'^\d{6}$').hasMatch((value ?? '').trim())
                    ? null
                    : 'Enter a valid 6-digit PIN code.',
              ),
              const SizedBox(height: 8),
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton.icon(
                      onPressed: () {
                        Navigator.pop(ctx);
                        context.push('/addresses');
                      },
                      icon: const Icon(Icons.home_work_outlined, size: 18),
                      label: const Text('Saved Addresses'),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: FilledButton.icon(
                      onPressed: () {
                        if (sheetFormKey.currentState?.validate() != true) {
                          return;
                        }
                        final pin = pinController.text.trim();
                        Navigator.pop(ctx);
                        context.push('/serviceability?pin=$pin');
                      },
                      icon: const Icon(Icons.search_rounded, size: 18),
                      label: const Text('Check PIN'),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    ).whenComplete(pinController.dispose);
  }

  @override
  Widget build(BuildContext context) {
    final customer = ref.watch(profileProvider).valueOrNull;
    final addresses = ref.watch(addressesProvider).valueOrNull ?? [];
    final defaults = addresses.where((item) => item.isDefault);
    final address = defaults.isNotEmpty ? defaults.first : addresses.firstOrNull;
    final cms = ref.watch(mobileCmsProvider).valueOrNull ?? MobileCmsBundle.fallback;
    final bookingsPage = ref.watch(bookingsProvider(1)).valueOrNull;
    final activeBooking = bookingsPage?.items
        .where((b) => !['CANCELLED', 'EXPIRED'].contains(b.status))
        .firstOrNull;
    final unreadCount =
        ref.watch(notificationsProvider(1)).valueOrNull?.unread ?? 0;
    final basket = ref.watch(basketProvider);

    final name = customer?.fullName?.trim() ?? '';
    final firstName = name.isEmpty ? 'there' : name.split(RegExp(r'\s+')).first;

    return Scaffold(
      backgroundColor: BostaurusTheme.canvas,
      body: SafeArea(
        bottom: false,
        child: RefreshIndicator(
          onRefresh: () async {
            ref.invalidate(mobileCmsProvider);
            ref.invalidate(categoriesProvider);
            ref.invalidate(featuredTestsProvider);
            ref.invalidate(packagesProvider);
            ref.invalidate(profileProvider);
            ref.invalidate(addressesProvider);
            ref.invalidate(bookingsProvider(1));
          },
          child: ListView(
            key: const PageStorageKey('customer-home'),
            padding: const EdgeInsets.only(bottom: 24),
            children: [
              // Top Gradient Redcliffe-style Hero Header
              Container(
                decoration: const BoxDecoration(
                  gradient: LinearGradient(
                    colors: [Color(0xFF0E2F63), Color(0xFF15579C), Color(0xFF007DAA)],
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                  ),
                  borderRadius: BorderRadius.vertical(bottom: Radius.circular(28)),
                  boxShadow: [BostaurusTheme.floatingShadow],
                ),
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 20),
                child: Center(
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: BostaurusTheme.pageWidth),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Row(
                          children: [
                            Container(
                              padding: const EdgeInsets.all(5),
                              decoration: BoxDecoration(
                                color: Colors.white,
                                borderRadius: BorderRadius.circular(12),
                              ),
                              child: const BostaurusLogo(size: 38),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    'Hi, $firstName 👋',
                                    style: const TextStyle(
                                      color: Colors.white,
                                      fontWeight: FontWeight.w800,
                                      fontSize: 19,
                                    ),
                                  ),
                                  InkWell(
                                    onTap: _openQuickServiceabilitySheet,
                                    borderRadius: BorderRadius.circular(20),
                                    child: Padding(
                                      padding: const EdgeInsets.symmetric(vertical: 2),
                                      child: Row(
                                        mainAxisSize: MainAxisSize.min,
                                        children: [
                                          const Icon(
                                            Icons.location_on_rounded,
                                            size: 15,
                                            color: Color(0xFF9DE6FF),
                                          ),
                                          const SizedBox(width: 4),
                                          Flexible(
                                            child: Text(
                                              address == null
                                                  ? 'Select pickup location'
                                                  : '${address.city} · ${address.postalCode}',
                                              overflow: TextOverflow.ellipsis,
                                              style: const TextStyle(
                                                color: Color(0xFFE1F3FF),
                                                fontSize: 12.5,
                                                fontWeight: FontWeight.w600,
                                              ),
                                            ),
                                          ),
                                          const Icon(
                                            Icons.keyboard_arrow_down_rounded,
                                            color: Color(0xFF9DE6FF),
                                            size: 18,
                                          ),
                                        ],
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            IconButton(
                              tooltip: 'Basket',
                              style: IconButton.styleFrom(
                                backgroundColor: Colors.white.withValues(alpha: 0.14),
                                foregroundColor: Colors.white,
                              ),
                              onPressed: () => context.push('/basket'),
                              icon: basket.isNotEmpty
                                  ? Badge.count(
                                      count: basket.length,
                                      child: const Icon(Icons.shopping_bag_outlined),
                                    )
                                  : const Icon(Icons.shopping_bag_outlined),
                            ),
                            const SizedBox(width: 6),
                            IconButton(
                              tooltip: 'Notifications',
                              style: IconButton.styleFrom(
                                backgroundColor: Colors.white.withValues(alpha: 0.14),
                                foregroundColor: Colors.white,
                              ),
                              onPressed: () => context.push('/notifications'),
                              icon: unreadCount > 0
                                  ? Badge.count(
                                      count: unreadCount,
                                      child: const Icon(Icons.notifications_rounded),
                                    )
                                  : const Icon(Icons.notifications_outlined),
                            ),
                            const SizedBox(width: 6),
                            GestureDetector(
                              onTap: () => context.go('/profile'),
                              child: CustomerAvatar(
                                radius: 20,
                                photoUrl: customer?.photoUrl,
                                initials: name.isEmpty
                                    ? 'B'
                                    : name.substring(0, 1).toUpperCase(),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 16),
                        // Floating Search Pill
                        Material(
                          color: Colors.white,
                          borderRadius: BorderRadius.circular(16),
                          elevation: 4,
                          shadowColor: Colors.black26,
                          child: InkWell(
                            borderRadius: BorderRadius.circular(16),
                            onTap: () {
                              ref.read(testQueryProvider.notifier).state = const TestQuery();
                              context.go('/tests');
                            },
                            child: Padding(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 14,
                                vertical: 13,
                              ),
                              child: Row(
                                children: [
                                  const Icon(
                                    Icons.search_rounded,
                                    color: BostaurusTheme.navy,
                                    size: 22,
                                  ),
                                  const SizedBox(width: 10),
                                  const Expanded(
                                    child: Text(
                                      'Search soil, feed, water tests & packages…',
                                      style: TextStyle(
                                        color: BostaurusTheme.muted,
                                        fontSize: 13.5,
                                        fontWeight: FontWeight.w500,
                                      ),
                                    ),
                                  ),
                                  Container(
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 10,
                                      vertical: 5,
                                    ),
                                    decoration: BoxDecoration(
                                      color: BostaurusTheme.pale,
                                      borderRadius: BorderRadius.circular(10),
                                    ),
                                    child: const Row(
                                      mainAxisSize: MainAxisSize.min,
                                      children: [
                                        Icon(
                                          Icons.tune_rounded,
                                          size: 15,
                                          color: BostaurusTheme.navy,
                                        ),
                                        SizedBox(width: 4),
                                        Text(
                                          'Filter',
                                          style: TextStyle(
                                            fontSize: 11.5,
                                            fontWeight: FontWeight.w700,
                                            color: BostaurusTheme.navy,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),

              PageFrame(
                padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    // 4-Tile Interactive Quick Actions Bento
                    GridView.count(
                      crossAxisCount: MediaQuery.sizeOf(context).width >= 540 ? 4 : 2,
                      shrinkWrap: true,
                      physics: const NeverScrollableScrollPhysics(),
                      crossAxisSpacing: 12,
                      mainAxisSpacing: 12,
                      childAspectRatio: MediaQuery.sizeOf(context).width >= 540 ? 1.05 : 1.78,
                      children: [
                        _QuickTile(
                          title: 'Book Lab Test',
                          subtitle: 'Soil, Feed & Water',
                          icon: Icons.biotech_rounded,
                          color: BostaurusTheme.blue,
                          onTap: () {
                            ref.read(testQueryProvider.notifier).state = const TestQuery();
                            context.go('/tests');
                          },
                        ),
                        _QuickTile(
                          title: 'Health Packages',
                          subtitle: 'Bundled Savings',
                          icon: Icons.inventory_2_rounded,
                          color: BostaurusTheme.emerald,
                          onTap: () => context.push('/packages'),
                        ),
                        _QuickTile(
                          title: 'Track Sample',
                          subtitle: 'Pickup & Lab Status',
                          icon: Icons.local_shipping_rounded,
                          color: BostaurusTheme.accent,
                          onTap: () => context.go('/bookings'),
                        ),
                        _QuickTile(
                          title: 'Smart Reports',
                          subtitle: 'Download Verified PDF',
                          icon: Icons.assignment_turned_in_rounded,
                          color: BostaurusTheme.review,
                          onTap: () => context.go('/reports'),
                        ),
                      ],
                    ),

                    const SizedBox(height: 18),

                    // Dynamic CMS Promotional Banner Carousel
                    if (cms.banners.isNotEmpty) ...[
                      SizedBox(
                        height: 158,
                        child: PageView.builder(
                          controller: _bannerController,
                          itemCount: cms.banners.length,
                          onPageChanged: (idx) => setState(() => _bannerPage = idx),
                          itemBuilder: (_, idx) {
                            final banner = cms.banners[idx];
                            return Padding(
                              padding: const EdgeInsets.only(right: 10),
                              child: _PromoBannerCard(
                                banner: banner,
                                onTap: () {
                                  if (banner.ctaHref == '/packages') {
                                    context.push('/packages');
                                  } else if (banner.ctaHref == '/contact') {
                                    context.push('/serviceability');
                                  } else {
                                    context.go('/tests');
                                  }
                                },
                              ),
                            );
                          },
                        ),
                      ),
                      const SizedBox(height: 8),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: List.generate(
                          cms.banners.length,
                          (i) => AnimatedContainer(
                            duration: const Duration(milliseconds: 220),
                            margin: const EdgeInsets.symmetric(horizontal: 3),
                            width: _bannerPage == i ? 20 : 7,
                            height: 7,
                            decoration: BoxDecoration(
                              color: _bannerPage == i
                                  ? BostaurusTheme.navy
                                  : BostaurusTheme.border,
                              borderRadius: BorderRadius.circular(99),
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(height: 14),
                    ],

                    // Active Booking Live Stepper Card
                    if (activeBooking != null) ...[
                      InteractiveScaleCard(
                        padding: const EdgeInsets.all(16),
                        borderColor: BostaurusTheme.accent.withValues(alpha: 0.4),
                        onTap: () => context.push(
                          '/bookings/${Uri.encodeComponent(activeBooking.id)}',
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                const Icon(
                                  Icons.track_changes_rounded,
                                  color: BostaurusTheme.accent,
                                  size: 20,
                                ),
                                const SizedBox(width: 8),
                                Expanded(
                                  child: Text(
                                    'Active Sample · ${activeBooking.bookingNumber}',
                                    style: const TextStyle(
                                      fontWeight: FontWeight.w800,
                                      fontSize: 14,
                                    ),
                                  ),
                                ),
                                BostaurusStatusBadge(
                                  activeBooking.status,
                                  label: activeBooking.statusLabel,
                                ),
                              ],
                            ),
                            const SizedBox(height: 14),
                            LiveBookingStepper(
                              status: activeBooking.status,
                              reportAvailable:
                                  activeBooking.reportStatus == 'REPORT_AVAILABLE',
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 14),
                    ],

                    // Visual Categories Grid
                    SectionHeading(
                      'Browse by Category',
                      onTap: () {
                        ref.read(testQueryProvider.notifier).state = const TestQuery();
                        context.go('/tests');
                      },
                    ),
                    AsyncPanel<List<Category>>(
                      value: ref.watch(categoriesProvider),
                      retry: () => ref.invalidate(categoriesProvider),
                      data: (items) => items.isEmpty
                          ? const HomeEmpty('No categories are published yet.')
                          : HomeStrip(
                              height: 132,
                              children: items
                                  .map(
                                    (item) => SizedBox(
                                      width: 112,
                                      child: InteractiveScaleCard(
                                        onTap: () {
                                          ref
                                              .read(testQueryProvider.notifier)
                                              .state = TestQuery(category: item.code);
                                          context.go('/tests');
                                        },
                                        child: Column(
                                          crossAxisAlignment: CrossAxisAlignment.stretch,
                                          children: [
                                            Expanded(
                                              child: CategoryVisual(
                                                name: item.name,
                                                height: 76,
                                              ),
                                            ),
                                            Padding(
                                              padding: const EdgeInsets.all(8),
                                              child: Text(
                                                item.name,
                                                maxLines: 2,
                                                overflow: TextOverflow.ellipsis,
                                                textAlign: TextAlign.center,
                                                style: const TextStyle(
                                                  fontSize: 11.5,
                                                  fontWeight: FontWeight.w700,
                                                ),
                                              ),
                                            ),
                                          ],
                                        ),
                                      ),
                                    ),
                                  )
                                  .toList(),
                            ),
                    ),

                    // Featured Tests with 1-Tap Add to Cart
                    SectionHeading(
                      'Popular Diagnostic Tests',
                      onTap: () => context.go('/tests'),
                    ),
                    AsyncPanel<List<LabTest>>(
                      value: ref.watch(featuredTestsProvider),
                      retry: () => ref.invalidate(featuredTestsProvider),
                      data: (items) => items.isEmpty
                          ? const HomeEmpty('No tests are published yet.')
                          : HomeStrip(
                              height: 274,
                              children: items.take(8).map((test) {
                                final inBasket = basket.any(
                                  (b) => b.kind == BasketKind.test && b.id == test.id,
                                );
                                return SizedBox(
                                  width: 196,
                                  child: InteractiveScaleCard(
                                    onTap: () => context.push(
                                      '/tests/${Uri.encodeComponent(test.code)}',
                                    ),
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Stack(
                                          children: [
                                            CategoryVisual(
                                              name:
                                                  test.category?.name ??
                                                  test.version?.sampleType,
                                              imageUrl: test.imageUrl,
                                              height: 102,
                                            ),
                                            if (test.version?.turnaroundHours != null)
                                              Positioned(
                                                top: 8,
                                                left: 8,
                                                child: Container(
                                                  padding: const EdgeInsets.symmetric(
                                                    horizontal: 8,
                                                    vertical: 4,
                                                  ),
                                                  decoration: BoxDecoration(
                                                    color: Colors.white.withValues(alpha: 0.94),
                                                    borderRadius: BorderRadius.circular(999),
                                                  ),
                                                  child: Row(
                                                    mainAxisSize: MainAxisSize.min,
                                                    children: [
                                                      const Icon(
                                                        Icons.schedule_rounded,
                                                        size: 12,
                                                        color: BostaurusTheme.navy,
                                                      ),
                                                      const SizedBox(width: 4),
                                                      Text(
                                                        '${test.version!.turnaroundHours}h TAT',
                                                        style: const TextStyle(
                                                          fontSize: 10.5,
                                                          fontWeight: FontWeight.w800,
                                                          color: BostaurusTheme.navy,
                                                        ),
                                                      ),
                                                    ],
                                                  ),
                                                ),
                                              ),
                                          ],
                                        ),
                                        Expanded(
                                          child: Padding(
                                            padding: const EdgeInsets.all(12),
                                            child: Column(
                                              crossAxisAlignment: CrossAxisAlignment.start,
                                              children: [
                                                Text(
                                                  test.name,
                                                  maxLines: 2,
                                                  overflow: TextOverflow.ellipsis,
                                                  style: Theme.of(context).textTheme.titleMedium,
                                                ),
                                                const SizedBox(height: 4),
                                                Text(
                                                  test.version?.sampleType ??
                                                      test.category?.name ??
                                                      'Laboratory test',
                                                  maxLines: 1,
                                                  overflow: TextOverflow.ellipsis,
                                                  style: Theme.of(context).textTheme.bodySmall,
                                                ),
                                                const Spacer(),
                                                Row(
                                                  children: [
                                                    Expanded(
                                                      child: Text(
                                                        test.price?.display ?? 'Details',
                                                        style: const TextStyle(
                                                          fontSize: 17,
                                                          fontWeight: FontWeight.w800,
                                                          color: BostaurusTheme.navy,
                                                        ),
                                                      ),
                                                    ),
                                                    if (test.price != null)
                                                      _AddPillButton(
                                                        added: inBasket,
                                                        onTap: () {
                                                          try {
                                                            if (inBasket) {
                                                              ref
                                                                  .read(basketProvider.notifier)
                                                                  .remove(BasketKind.test, test.id);
                                                            } else {
                                                              ref
                                                                  .read(basketProvider.notifier)
                                                                  .add(BasketSelection.fromTest(test));
                                                            }
                                                          } catch (err) {
                                                            showError(context, err);
                                                          }
                                                        },
                                                      ),
                                                  ],
                                                ),
                                              ],
                                            ),
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                );
                              }).toList(),
                            ),
                    ),

                    // Popular Packages
                    SectionHeading(
                      'Comprehensive Packages',
                      onTap: () => context.push('/packages'),
                    ),
                    AsyncPanel<List<LabPackage>>(
                      value: ref.watch(packagesProvider),
                      retry: () => ref.invalidate(packagesProvider),
                      data: (items) => items.isEmpty
                          ? const HomeEmpty('No packages are published yet.')
                          : HomeStrip(
                              height: 154,
                              children: items.take(8).map((item) {
                                final inBasket = basket.any(
                                  (b) => b.kind == BasketKind.package && b.id == item.id,
                                );
                                return SizedBox(
                                  width: 256,
                                  child: InteractiveScaleCard(
                                    color: Colors.white,
                                    padding: const EdgeInsets.all(14),
                                    onTap: () => context.push(
                                      '/packages/${Uri.encodeComponent(item.code)}',
                                    ),
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Row(
                                          children: [
                                            Container(
                                              padding: const EdgeInsets.all(8),
                                              decoration: BoxDecoration(
                                                color: BostaurusTheme.pale,
                                                borderRadius: BorderRadius.circular(12),
                                              ),
                                              child: const Icon(
                                                Icons.inventory_2_rounded,
                                                color: BostaurusTheme.navy,
                                                size: 20,
                                              ),
                                            ),
                                            const SizedBox(width: 10),
                                            Expanded(
                                              child: Text(
                                                item.name,
                                                maxLines: 2,
                                                overflow: TextOverflow.ellipsis,
                                                style: Theme.of(context).textTheme.titleMedium,
                                              ),
                                            ),
                                          ],
                                        ),
                                        const SizedBox(height: 8),
                                        Text(
                                          'Includes ${item.tests.length} tests',
                                          style: Theme.of(context).textTheme.bodySmall,
                                        ),
                                        const Spacer(),
                                        Row(
                                          children: [
                                            Text(
                                              item.price?.display ?? 'View',
                                              style: const TextStyle(
                                                fontSize: 16.5,
                                                fontWeight: FontWeight.w800,
                                                color: BostaurusTheme.navy,
                                              ),
                                            ),
                                            const Spacer(),
                                            if (item.price != null && item.tests.isNotEmpty)
                                              _AddPillButton(
                                                added: inBasket,
                                                onTap: () {
                                                  try {
                                                    if (inBasket) {
                                                      ref
                                                          .read(basketProvider.notifier)
                                                          .remove(BasketKind.package, item.id);
                                                    } else {
                                                      ref
                                                          .read(basketProvider.notifier)
                                                          .add(BasketSelection.fromPackage(item));
                                                    }
                                                  } catch (err) {
                                                    showError(context, err);
                                                  }
                                                },
                                              ),
                                          ],
                                        ),
                                      ],
                                    ),
                                  ),
                                );
                              }).toList(),
                            ),
                    ),

                    const SizedBox(height: 20),

                    // Why Choose Bostaurus Trust Strip (from CMS)
                    Container(
                      padding: const EdgeInsets.all(18),
                      decoration: BoxDecoration(
                        gradient: const LinearGradient(
                          colors: [BostaurusTheme.navy, Color(0xFF1A4F96)],
                        ),
                        borderRadius: BorderRadius.circular(20),
                        boxShadow: const [BostaurusTheme.shadow],
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text(
                            'WHY BOSTAURUS LAB',
                            style: TextStyle(
                              color: Color(0xFF9DE6FF),
                              fontSize: 11,
                              fontWeight: FontWeight.w800,
                              letterSpacing: 1.1,
                            ),
                          ),
                          const SizedBox(height: 6),
                          const Text(
                            'Precision Diagnostics You Can Trust',
                            style: TextStyle(
                              color: Colors.white,
                              fontSize: 18,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                          const SizedBox(height: 14),
                          ...cms.benefits.take(3).map(
                            (b) => Padding(
                              padding: const EdgeInsets.only(bottom: 10),
                              child: Row(
                                children: [
                                  Container(
                                    padding: const EdgeInsets.all(8),
                                    decoration: BoxDecoration(
                                      color: Colors.white.withValues(alpha: 0.14),
                                      borderRadius: BorderRadius.circular(10),
                                    ),
                                    child: const Icon(
                                      Icons.verified_rounded,
                                      color: Color(0xFF9DE6FF),
                                      size: 18,
                                    ),
                                  ),
                                  const SizedBox(width: 12),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          b.title,
                                          style: const TextStyle(
                                            color: Colors.white,
                                            fontWeight: FontWeight.w700,
                                            fontSize: 13.5,
                                          ),
                                        ),
                                        if (b.subtitle != null)
                                          Text(
                                            b.subtitle!,
                                            style: const TextStyle(
                                              color: Colors.white70,
                                              fontSize: 12,
                                            ),
                                          ),
                                      ],
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _QuickTile extends StatelessWidget {
  const _QuickTile({
    required this.title,
    required this.subtitle,
    required this.icon,
    required this.color,
    required this.onTap,
  });

  final String title;
  final String subtitle;
  final IconData icon;
  final Color color;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => InteractiveScaleCard(
    padding: const EdgeInsets.all(12),
    onTap: onTap,
    child: Row(
      children: [
        Container(
          width: 42,
          height: 42,
          decoration: BoxDecoration(
            gradient: LinearGradient(
              colors: [color.withValues(alpha: 0.16), color.withValues(alpha: 0.06)],
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
            ),
            borderRadius: BorderRadius.circular(13),
          ),
          child: Icon(icon, color: color, size: 22),
        ),
        const SizedBox(width: 10),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Text(
                title,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w800),
              ),
              const SizedBox(height: 2),
              Text(
                subtitle,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(fontSize: 11, color: BostaurusTheme.muted),
              ),
            ],
          ),
        ),
      ],
    ),
  );
}

class _PromoBannerCard extends StatelessWidget {
  const _PromoBannerCard({required this.banner, required this.onTap});
  final MobileCmsBanner banner;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => InteractiveScaleCard(
    borderRadius: 20,
    onTap: onTap,
    child: Stack(
      fit: StackFit.expand,
      children: [
        if (banner.imageUrl.startsWith('http'))
          Image.network(
            banner.imageUrl,
            fit: BoxFit.cover,
            errorBuilder: (_, _, _) => Image.asset('assets/images/hero_lab_banner.jpg', fit: BoxFit.cover),
          )
        else if (banner.imageUrl == 'asset:feed' || banner.imageUrl.contains('feed'))
          Image.asset('assets/images/cat_feed.jpg', fit: BoxFit.cover)
        else
          Image.asset('assets/images/hero_lab_banner.jpg', fit: BoxFit.cover),
        Container(
          decoration: BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.centerLeft,
              end: Alignment.centerRight,
              colors: [
                BostaurusTheme.navy.withValues(alpha: 0.92),
                BostaurusTheme.navy.withValues(alpha: 0.65),
                Colors.transparent,
              ],
            ),
          ),
        ),
        Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              if (banner.badge != null)
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                  decoration: BoxDecoration(
                    color: BostaurusTheme.cyan,
                    borderRadius: BorderRadius.circular(999),
                  ),
                  child: Text(
                    banner.badge!,
                    style: const TextStyle(
                      color: Colors.white,
                      fontSize: 10,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                ),
              const SizedBox(height: 6),
              SizedBox(
                width: 220,
                child: Text(
                  banner.title,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 15.5,
                    fontWeight: FontWeight.w800,
                    height: 1.2,
                  ),
                ),
              ),
              const SizedBox(height: 4),
              SizedBox(
                width: 215,
                child: Text(
                  banner.subtitle,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(color: Color(0xFFDCEFFF), fontSize: 11.5),
                ),
              ),
              const Spacer(),
              Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    banner.ctaLabel ?? 'Book Now',
                    style: const TextStyle(
                      color: Color(0xFF9DE6FF),
                      fontWeight: FontWeight.w800,
                      fontSize: 12.5,
                    ),
                  ),
                  const SizedBox(width: 4),
                  const Icon(Icons.arrow_forward_rounded, color: Color(0xFF9DE6FF), size: 15),
                ],
              ),
            ],
          ),
        ),
      ],
    ),
  );
}

class _AddPillButton extends StatelessWidget {
  const _AddPillButton({required this.added, required this.onTap});
  final bool added;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => InkWell(
    onTap: onTap,
    borderRadius: BorderRadius.circular(12),
    child: AnimatedContainer(
      duration: const Duration(milliseconds: 160),
      padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 7),
      decoration: BoxDecoration(
        color: added ? BostaurusTheme.emerald : BostaurusTheme.pale,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: added ? BostaurusTheme.emerald : BostaurusTheme.blue.withValues(alpha: 0.3),
        ),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(
            added ? Icons.check_rounded : Icons.add_rounded,
            size: 15,
            color: added ? Colors.white : BostaurusTheme.navy,
          ),
          const SizedBox(width: 3),
          Text(
            added ? 'Added' : 'Add',
            style: TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w800,
              color: added ? Colors.white : BostaurusTheme.navy,
            ),
          ),
        ],
      ),
    ),
  );
}

class SectionHeading extends StatelessWidget {
  const SectionHeading(this.title, {required this.onTap, super.key});
  final String title;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: 14, bottom: 10),
    child: Row(
      children: [
        Expanded(
          child: Text(title, style: Theme.of(context).textTheme.titleLarge),
        ),
        TextButton(onPressed: onTap, child: const Text('View All ›')),
      ],
    ),
  );
}

class HomeStrip extends StatelessWidget {
  const HomeStrip({required this.height, required this.children, super.key});
  final double height;
  final List<Widget> children;
  @override
  Widget build(BuildContext context) => SizedBox(
    height: height * MediaQuery.textScalerOf(context).scale(1).clamp(1.0, 2.0),
    child: ListView.separated(
      scrollDirection: Axis.horizontal,
      itemCount: children.length,
      separatorBuilder: (_, _) => const SizedBox(width: 12),
      itemBuilder: (_, i) => children[i],
    ),
  );
}

class HomeEmpty extends StatelessWidget {
  const HomeEmpty(this.message, {super.key});
  final String message;
  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.all(20),
    decoration: BoxDecoration(
      color: BostaurusTheme.soft,
      borderRadius: BorderRadius.circular(18),
    ),
    child: Text(message),
  );
}

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../app.dart';
import '../account/profile_photo.dart';
import '../cms/cms.dart';
import 'catalogue.dart';

class HomeScreen extends ConsumerStatefulWidget {
  const HomeScreen({super.key});

  @override
  ConsumerState<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends ConsumerState<HomeScreen> {
  void _openQuickMenuSheet() {
    showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 4, 16, 20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  const BostaurusLogo(size: 36),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Bostaurus Lab',
                          style: Theme.of(context).textTheme.titleMedium,
                        ),
                        const Text(
                          'Quick Navigation & Laboratory Support',
                          style: TextStyle(fontSize: 12, color: BostaurusTheme.muted),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 14),
              Wrap(
                spacing: 10,
                runSpacing: 10,
                children: [
                  _DrawerShortcut(
                    icon: Icons.science_rounded,
                    color: BostaurusTheme.blue,
                    label: 'All Tests',
                    onTap: () {
                      Navigator.pop(ctx);
                      ref.read(testQueryProvider.notifier).state = const TestQuery();
                      context.go('/tests');
                    },
                  ),
                  _DrawerShortcut(
                    icon: Icons.inventory_2_rounded,
                    color: BostaurusTheme.emerald,
                    label: 'Packages',
                    onTap: () {
                      Navigator.pop(ctx);
                      context.push('/packages');
                    },
                  ),
                  _DrawerShortcut(
                    icon: Icons.shopping_basket_rounded,
                    color: BostaurusTheme.accent,
                    label: 'My Basket',
                    onTap: () {
                      Navigator.pop(ctx);
                      context.push('/basket');
                    },
                  ),
                  _DrawerShortcut(
                    icon: Icons.pin_drop_rounded,
                    color: const Color(0xFF0284C7),
                    label: 'Check PIN',
                    onTap: () {
                      Navigator.pop(ctx);
                      _openQuickServiceabilitySheet();
                    },
                  ),
                  _DrawerShortcut(
                    icon: Icons.local_shipping_rounded,
                    color: BostaurusTheme.warning,
                    label: 'My Bookings',
                    onTap: () {
                      Navigator.pop(ctx);
                      context.go('/bookings');
                    },
                  ),
                  _DrawerShortcut(
                    icon: Icons.picture_as_pdf_rounded,
                    color: BostaurusTheme.review,
                    label: 'Reports',
                    onTap: () {
                      Navigator.pop(ctx);
                      context.go('/reports');
                    },
                  ),
                ],
              ),
              const SizedBox(height: 16),
              FilledButton.icon(
                onPressed: () {
                  Navigator.pop(ctx);
                  _openSupportSheet(isWhatsApp: false);
                },
                icon: const Icon(Icons.support_agent_rounded, size: 18),
                label: const Text('Contact Laboratory Support'),
              ),
            ],
          ),
        ),
      ),
    );
  }

  void _openSupportSheet({required bool isWhatsApp}) {
    final cms = ref.read(mobileCmsProvider).valueOrNull ?? MobileCmsBundle.fallback;
    final subjectCtrl = TextEditingController(
      text: isWhatsApp ? 'WhatsApp Callback Request' : 'Sample Pickup & Lab Support',
    );
    final msgCtrl = TextEditingController();
    final formKey = GlobalKey<FormState>();
    bool sending = false;

    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheetState) => Padding(
          padding: EdgeInsets.fromLTRB(
            20,
            6,
            20,
            MediaQuery.viewInsetsOf(ctx).bottom + 24,
          ),
          child: Form(
            key: formKey,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  children: [
                    LivelyIconBadge(
                      icon: isWhatsApp ? Icons.chat_rounded : Icons.call_rounded,
                      color: isWhatsApp ? const Color(0xFF16A34A) : BostaurusTheme.navy,
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            isWhatsApp ? 'Quick Chat & Callback' : 'Call Bostaurus Lab Desk',
                            style: const TextStyle(fontSize: 16.5, fontWeight: FontWeight.w800),
                          ),
                          Text(
                            '${cms.settings.phone} · ${cms.settings.email}',
                            style: const TextStyle(fontSize: 12, color: BostaurusTheme.muted),
                          ),
                        ],
                      ),
                    ),
                    IconButton(
                      tooltip: 'Copy phone number',
                      onPressed: () {
                        Clipboard.setData(ClipboardData(text: cms.settings.phone));
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(content: Text('Copied ${cms.settings.phone}')),
                        );
                      },
                      icon: const Icon(Icons.copy_rounded, size: 20),
                    ),
                  ],
                ),
                const SizedBox(height: 14),
                TextFormField(
                  controller: subjectCtrl,
                  maxLength: 120,
                  decoration: const InputDecoration(
                    labelText: 'Topic',
                    prefixIcon: Icon(Icons.topic_outlined),
                  ),
                  validator: (v) =>
                      (v ?? '').trim().length < 2 ? 'Enter a short topic.' : null,
                ),
                const SizedBox(height: 10),
                TextFormField(
                  controller: msgCtrl,
                  maxLines: 3,
                  maxLength: 800,
                  decoration: const InputDecoration(
                    labelText: 'How can our laboratory team help you?',
                    hintText: 'Share test query, sample question, or callback timing…',
                  ),
                  validator: (v) => (v ?? '').trim().length < 10
                      ? 'Please write at least 10 characters.'
                      : null,
                ),
                const SizedBox(height: 10),
                FilledButton.icon(
                  onPressed: sending
                      ? null
                      : () async {
                          if (formKey.currentState?.validate() != true) return;
                          setSheetState(() => sending = true);
                          try {
                            final profile = ref.read(profileProvider).valueOrNull;
                            await ref.read(apiProvider).post(
                              '/api/v1/public/enquiries',
                              body: {
                                'name': (profile?.fullName?.trim().isNotEmpty == true)
                                    ? profile!.fullName!.trim()
                                    : 'Mobile App Customer',
                                'email': profile?.email?.trim().isNotEmpty == true
                                    ? profile!.email!.trim()
                                    : 'app-support@bostauruslab.com',
                                if (profile?.phone?.trim().isNotEmpty == true)
                                  'phone': profile!.phone!.trim(),
                                'subject': subjectCtrl.text.trim(),
                                'message': msgCtrl.text.trim(),
                                'source': 'MOBILE',
                              },
                            );
                            if (ctx.mounted) Navigator.pop(ctx);
                            if (mounted) {
                              ScaffoldMessenger.of(context).showSnackBar(
                                const SnackBar(
                                  content: Text('Request sent! Our lab desk will reach out shortly.'),
                                ),
                              );
                            }
                          } catch (err) {
                            setSheetState(() => sending = false);
                            if (mounted) showError(context, err);
                          }
                        },
                  icon: const Icon(Icons.send_rounded, size: 18),
                  label: Text(sending ? 'Sending Request…' : 'Request Lab Callback'),
                ),
              ],
            ),
          ),
        ),
      ),
    ).whenComplete(() {
      subjectCtrl.dispose();
      msgCtrl.dispose();
    });
  }

  void _openQuickServiceabilitySheet() {
    final pinController = TextEditingController();
    final sheetFormKey = GlobalKey<FormState>();
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (ctx) => Padding(
        padding: EdgeInsets.fromLTRB(
          20,
          6,
          20,
          MediaQuery.viewInsetsOf(ctx).bottom + 24,
        ),
        child: Form(
          key: sheetFormKey,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Row(
                children: [
                  LivelyIconBadge(
                    icon: Icons.location_on_rounded,
                    color: BostaurusTheme.navy,
                  ),
                  SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Check Sample Pickup Location',
                          style: TextStyle(fontSize: 16.5, fontWeight: FontWeight.w800),
                        ),
                        Text(
                          'Enter a 6-digit PIN code or manage saved pickup addresses',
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
                        if (sheetFormKey.currentState?.validate() != true) return;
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
    final unreadCount = ref.watch(notificationsProvider(1)).valueOrNull?.unread ?? 0;

    final name = customer?.fullName?.trim() ?? '';
    final firstName = name.isEmpty ? 'there' : name.split(RegExp(r'\s+')).first;
    final locationLabel =
        address == null ? 'Select Location' : '${address.city} · ${address.postalCode}';

    return Scaffold(
      backgroundColor: const Color(0xFFF6F8FC),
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
            padding: const EdgeInsets.only(bottom: 28),
            children: [
              // 1. Clean White Brand App Bar (Exact match to reference screenshot)
              Container(
                color: Colors.white,
                padding: const EdgeInsets.fromLTRB(16, 10, 14, 12),
                child: Center(
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: BostaurusTheme.pageWidth),
                    child: Row(
                      children: [
                        const BostaurusLogo(size: 38),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                cms.settings.brandName.toUpperCase(),
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  color: Color(0xFF0E2F5A),
                                  fontWeight: FontWeight.w900,
                                  fontSize: 15.5,
                                  letterSpacing: 0.4,
                                ),
                              ),
                              Text(
                                cms.settings.brandTagline,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  color: BostaurusTheme.muted,
                                  fontSize: 10,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                            ],
                          ),
                        ),
                        IconButton(
                          tooltip: 'Notifications',
                          onPressed: () => context.push('/notifications'),
                          icon: unreadCount > 0
                              ? Badge.count(
                                  count: unreadCount,
                                  child: const Icon(
                                    Icons.notifications_rounded,
                                    color: Color(0xFF15223E),
                                    size: 25,
                                  ),
                                )
                              : const Icon(
                                  Icons.notifications_rounded,
                                  color: Color(0xFF15223E),
                                  size: 25,
                                ),
                        ),
                        const SizedBox(width: 4),
                        GestureDetector(
                          onTap: () => context.go('/profile'),
                          child: CustomerAvatar(
                            radius: 19,
                            photoUrl: customer?.photoUrl,
                            initials: name.isEmpty ? 'B' : name.substring(0, 1).toUpperCase(),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),

              const SizedBox(height: 12),

              // 2. Dark Navy Greeting & Floating Search Card
              PageFrame(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Container(
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(
                        color: const Color(0xFF0D2D58),
                        borderRadius: BorderRadius.circular(20),
                        boxShadow: const [BostaurusTheme.floatingShadow],
                      ),
                      child: Column(
                        children: [
                          Row(
                            children: [
                              _WhiteCircleIcon(
                                icon: Icons.menu_rounded,
                                iconColor: const Color(0xFF0D2D58),
                                tooltip: 'Quick menu',
                                onTap: _openQuickMenuSheet,
                              ),
                              const SizedBox(width: 12),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      'Hi, $firstName',
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: const TextStyle(
                                        color: Colors.white,
                                        fontWeight: FontWeight.w800,
                                        fontSize: 15.5,
                                      ),
                                    ),
                                    const SizedBox(height: 2),
                                    InkWell(
                                      onTap: _openQuickServiceabilitySheet,
                                      borderRadius: BorderRadius.circular(12),
                                      child: Row(
                                        mainAxisSize: MainAxisSize.min,
                                        children: [
                                          const Icon(
                                            Icons.location_on_outlined,
                                            color: Colors.white70,
                                            size: 14,
                                          ),
                                          const SizedBox(width: 4),
                                          Flexible(
                                            child: Text(
                                              locationLabel,
                                              maxLines: 1,
                                              overflow: TextOverflow.ellipsis,
                                              style: const TextStyle(
                                                color: Colors.white,
                                                fontSize: 12.5,
                                                fontWeight: FontWeight.w600,
                                              ),
                                            ),
                                          ),
                                          const SizedBox(width: 2),
                                          const Icon(
                                            Icons.keyboard_arrow_down_rounded,
                                            color: Colors.white70,
                                            size: 17,
                                          ),
                                        ],
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              _WhiteCircleIcon(
                                icon: Icons.chat_rounded,
                                iconColor: const Color(0xFF22C55E),
                                tooltip: 'Chat & callback',
                                onTap: () => _openSupportSheet(isWhatsApp: true),
                              ),
                              const SizedBox(width: 8),
                              _WhiteCircleIcon(
                                icon: Icons.call_rounded,
                                iconColor: const Color(0xFF0D2D58),
                                tooltip: 'Call laboratory desk',
                                onTap: () => _openSupportSheet(isWhatsApp: false),
                              ),
                            ],
                          ),
                          const SizedBox(height: 14),
                          Material(
                            color: Colors.white,
                            borderRadius: BorderRadius.circular(999),
                            child: InkWell(
                              borderRadius: BorderRadius.circular(999),
                              onTap: () {
                                ref.read(testQueryProvider.notifier).state = const TestQuery();
                                context.go('/tests');
                              },
                              child: const Padding(
                                padding: EdgeInsets.symmetric(horizontal: 14, vertical: 11),
                                child: Row(
                                  children: [
                                    Icon(
                                      Icons.search_rounded,
                                      color: Color(0xFF0D2D58),
                                      size: 21,
                                    ),
                                    SizedBox(width: 10),
                                    Expanded(
                                      child: Text(
                                        'Search Tests, Categories or Packages....',
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                        style: TextStyle(
                                          color: BostaurusTheme.muted,
                                          fontSize: 13,
                                          fontWeight: FontWeight.w500,
                                        ),
                                      ),
                                    ),
                                    SizedBox(width: 8),
                                    Icon(
                                      Icons.filter_list_rounded,
                                      color: Color(0xFF0D2D58),
                                      size: 20,
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),

                    const SizedBox(height: 18),

                    // 3. Test Categories Strip (Exact square tiles + Other Test tile)
                    SectionHeading(
                      'Test Categories',
                      onTap: () {
                        ref.read(testQueryProvider.notifier).state = const TestQuery();
                        context.go('/tests');
                      },
                    ),
                    AsyncPanel<List<Category>>(
                      value: ref.watch(categoriesProvider),
                      retry: () => ref.invalidate(categoriesProvider),
                      data: (items) {
                        if (items.isEmpty) {
                          return const HomeEmpty('No categories are published yet.');
                        }
                        final displayCats = items.take(4).toList();
                        final catStripHeight =
                            74 + (38 * MediaQuery.textScalerOf(context).scale(1).clamp(1.0, 1.6));
                        return SizedBox(
                          height: catStripHeight,
                          child: ListView(
                            scrollDirection: Axis.horizontal,
                            children: [
                              ...displayCats.map(
                                (cat) => Padding(
                                  padding: const EdgeInsets.only(right: 11),
                                  child: _CategorySquareTile(
                                    label: cat.name,
                                    child: CategoryTileBadge(name: cat.name, size: 46),
                                    onTap: () {
                                      ref.read(testQueryProvider.notifier).state =
                                          TestQuery(category: cat.code);
                                      context.go('/tests');
                                    },
                                  ),
                                ),
                              ),
                              _CategorySquareTile(
                                label: 'Other Test',
                                child: const Icon(
                                  Icons.more_horiz_rounded,
                                  size: 32,
                                  color: Colors.black87,
                                ),
                                onTap: () {
                                  ref.read(testQueryProvider.notifier).state = const TestQuery();
                                  context.go('/tests');
                                },
                              ),
                            ],
                          ),
                        );
                      },
                    ),

                    const SizedBox(height: 16),

                    // 4. Agriculture Testing Services Banner Card (Exact gradient + photo split)
                    _HeroServicesCard(
                      banner: cms.banners.firstOrNull,
                      onBookTap: () {
                        ref.read(testQueryProvider.notifier).state = const TestQuery();
                        context.go('/tests');
                      },
                    ),

                    const SizedBox(height: 10),

                    // 5. Popular Test Section (Clean photo cards + ₹ Price + circular →)
                    SectionHeading(
                      'Popular Test',
                      onTap: () => context.go('/tests'),
                    ),
                    AsyncPanel<List<LabTest>>(
                      value: ref.watch(featuredTestsProvider),
                      retry: () => ref.invalidate(featuredTestsProvider),
                      data: (items) => items.isEmpty
                          ? const HomeEmpty('No tests are published yet.')
                          : HomeStrip(
                              height: 204,
                              children: items.take(8).map((test) {
                                final subtitle = _buildTestSummary(test);
                                return SizedBox(
                                  width: 156,
                                  child: InteractiveScaleCard(
                                    borderRadius: 16,
                                    color: Colors.white,
                                    onTap: () => context.push(
                                      '/tests/${Uri.encodeComponent(test.code)}',
                                    ),
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.stretch,
                                      children: [
                                        CategoryVisual(
                                          name: test.category?.name ?? test.version?.sampleType,
                                          imageUrl: test.imageUrl,
                                          height: 82,
                                        ),
                                        Expanded(
                                          child: Padding(
                                            padding: const EdgeInsets.fromLTRB(10, 9, 10, 10),
                                            child: Column(
                                              crossAxisAlignment: CrossAxisAlignment.start,
                                              children: [
                                                Text(
                                                  test.name,
                                                  maxLines: 1,
                                                  overflow: TextOverflow.ellipsis,
                                                  style: const TextStyle(
                                                    fontSize: 13.5,
                                                    fontWeight: FontWeight.w800,
                                                    color: BostaurusTheme.ink,
                                                  ),
                                                ),
                                                const SizedBox(height: 3),
                                                Text(
                                                  subtitle,
                                                  maxLines: 2,
                                                  overflow: TextOverflow.ellipsis,
                                                  style: const TextStyle(
                                                    fontSize: 10.5,
                                                    height: 1.3,
                                                    color: BostaurusTheme.muted,
                                                  ),
                                                ),
                                                const Spacer(),
                                                Row(
                                                  children: [
                                                    Expanded(
                                                      child: Text(
                                                        test.price?.display ?? 'View',
                                                        maxLines: 1,
                                                        overflow: TextOverflow.ellipsis,
                                                        style: const TextStyle(
                                                          fontSize: 14.5,
                                                          fontWeight: FontWeight.w900,
                                                          color: BostaurusTheme.ink,
                                                        ),
                                                      ),
                                                    ),
                                                    Container(
                                                      width: 28,
                                                      height: 28,
                                                      decoration: BoxDecoration(
                                                        shape: BoxShape.circle,
                                                        border: Border.all(
                                                          color: BostaurusTheme.border,
                                                        ),
                                                      ),
                                                      child: const Icon(
                                                        Icons.arrow_forward_rounded,
                                                        size: 14,
                                                        color: BostaurusTheme.navy,
                                                      ),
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

                    const SizedBox(height: 8),

                    // 6. Our Packages Section (Soft ice-blue cards matching reference)
                    SectionHeading(
                      'Our Packages',
                      onTap: () => context.push('/packages'),
                    ),
                    AsyncPanel<List<LabPackage>>(
                      value: ref.watch(packagesProvider),
                      retry: () => ref.invalidate(packagesProvider),
                      data: (items) => items.isEmpty
                          ? const HomeEmpty('No packages are published yet.')
                          : HomeStrip(
                              height: 100,
                              children: items.take(8).map((item) {
                                final hint = item.price != null
                                    ? '${item.price!.display} · ${item.tests.length} Tests →'
                                    : '${item.tests.length} Tests Included →';
                                return SizedBox(
                                  width: 224,
                                  child: InteractiveScaleCard(
                                    borderRadius: 16,
                                    color: const Color(0xFFEAF2FC),
                                    borderColor: const Color(0xFFDCE8F6),
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 12,
                                      vertical: 12,
                                    ),
                                    onTap: () => context.push(
                                      '/packages/${Uri.encodeComponent(item.code)}',
                                    ),
                                    child: Row(
                                      children: [
                                        Container(
                                          width: 44,
                                          height: 44,
                                          padding: const EdgeInsets.all(6),
                                          decoration: const BoxDecoration(
                                            color: Colors.white,
                                            shape: BoxShape.circle,
                                            boxShadow: [BostaurusTheme.shadow],
                                          ),
                                          child: CategoryTileBadge(
                                            name: item.name,
                                            size: 32,
                                          ),
                                        ),
                                        const SizedBox(width: 10),
                                        Expanded(
                                          child: Column(
                                            crossAxisAlignment: CrossAxisAlignment.start,
                                            mainAxisAlignment: MainAxisAlignment.center,
                                            children: [
                                              Text(
                                                item.name,
                                                maxLines: 2,
                                                overflow: TextOverflow.ellipsis,
                                                style: const TextStyle(
                                                  fontSize: 13,
                                                  fontWeight: FontWeight.w800,
                                                  color: BostaurusTheme.ink,
                                                  height: 1.2,
                                                ),
                                              ),
                                              const SizedBox(height: 4),
                                              Text(
                                                hint,
                                                maxLines: 1,
                                                overflow: TextOverflow.ellipsis,
                                                style: const TextStyle(
                                                  fontSize: 11,
                                                  fontWeight: FontWeight.w700,
                                                  color: BostaurusTheme.blue,
                                                ),
                                              ),
                                            ],
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                );
                              }).toList(),
                            ),
                    ),

                    const SizedBox(height: 18),

                    // 7. Request Sample Collection & View Reports Dual Action Row
                    Row(
                      children: [
                        Expanded(
                          child: _BottomQuickActionCard(
                            icon: Icons.local_shipping_rounded,
                            title: 'Request Sample Collection',
                            subtitle: 'We pick up your samples',
                            onTap: () {
                              if (activeBooking != null) {
                                context.push('/bookings/${Uri.encodeComponent(activeBooking.id)}');
                              } else {
                                context.go('/bookings');
                              }
                            },
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: _BottomQuickActionCard(
                            icon: Icons.assignment_rounded,
                            title: 'View Reports',
                            subtitle: 'Access your test reports',
                            onTap: () => context.go('/reports'),
                          ),
                        ),
                      ],
                    ),

                    // Optional Active Sample Progress Banner when booking is active
                    if (activeBooking != null) ...[
                      const SizedBox(height: 16),
                      InteractiveScaleCard(
                        padding: const EdgeInsets.all(14),
                        borderColor: BostaurusTheme.accent.withValues(alpha: 0.35),
                        onTap: () => context.push(
                          '/bookings/${Uri.encodeComponent(activeBooking.id)}',
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                const LivelyIconBadge(
                                  icon: Icons.track_changes_rounded,
                                  color: BostaurusTheme.accent,
                                  size: 32,
                                  iconSize: 18,
                                  radius: 10,
                                ),
                                const SizedBox(width: 10),
                                Expanded(
                                  child: Text(
                                    'Active Sample · ${activeBooking.bookingNumber}',
                                    style: const TextStyle(
                                      fontWeight: FontWeight.w800,
                                      fontSize: 13.5,
                                    ),
                                  ),
                                ),
                                BostaurusStatusBadge(
                                  activeBooking.status,
                                  label: activeBooking.statusLabel,
                                ),
                              ],
                            ),
                            const SizedBox(height: 12),
                            LiveBookingStepper(
                              status: activeBooking.status,
                              reportAvailable:
                                  activeBooking.reportStatus == 'REPORT_AVAILABLE',
                            ),
                          ],
                        ),
                      ),
                    ],
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  static String _buildTestSummary(LabTest test) {
    final paramNames = test.version?.parameters.map((p) => p.name).take(3).toList() ?? [];
    if (paramNames.isNotEmpty) {
      return '${paramNames.join(', ')} & more';
    }
    final parts = [
      if (test.version?.sampleType != null) test.version!.sampleType!,
      if (test.version?.turnaroundHours != null) '${test.version!.turnaroundHours}h TAT',
      if (test.category?.name != null) test.category!.name,
    ];
    return parts.isEmpty ? 'Comprehensive lab panel' : parts.join(' · ');
  }
}

class _WhiteCircleIcon extends StatelessWidget {
  const _WhiteCircleIcon({
    required this.icon,
    required this.iconColor,
    required this.tooltip,
    required this.onTap,
  });

  final IconData icon;
  final Color iconColor;
  final String tooltip;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Material(
    color: Colors.white,
    shape: const CircleBorder(),
    child: InkWell(
      customBorder: const CircleBorder(),
      onTap: onTap,
      child: Tooltip(
        message: tooltip,
        child: SizedBox(
          width: 36,
          height: 36,
          child: Icon(icon, color: iconColor, size: 19),
        ),
      ),
    ),
  );
}

class _CategorySquareTile extends StatelessWidget {
  const _CategorySquareTile({
    required this.label,
    required this.child,
    required this.onTap,
  });

  final String label;
  final Widget child;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => GestureDetector(
    onTap: onTap,
    child: SizedBox(
      width: 68,
      child: Column(
        children: [
          InteractiveScaleCard(
            borderRadius: 14,
            color: const Color(0xFFF9FBFD),
            borderColor: const Color(0xFFE7EEF6),
            onTap: onTap,
            child: SizedBox(
              width: 66,
              height: 66,
              child: Center(child: child),
            ),
          ),
          const SizedBox(height: 6),
          Text(
            label,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            textAlign: TextAlign.center,
            style: const TextStyle(
              fontSize: 11,
              fontWeight: FontWeight.w700,
              color: BostaurusTheme.ink,
              height: 1.15,
            ),
          ),
        ],
      ),
    ),
  );
}

class _HeroServicesCard extends StatelessWidget {
  const _HeroServicesCard({required this.banner, required this.onBookTap});

  final MobileCmsBanner? banner;
  final VoidCallback onBookTap;

  @override
  Widget build(BuildContext context) {
    final imageUrl = banner?.imageUrl ?? '';
    return Container(
      constraints: const BoxConstraints(minHeight: 184),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: const Color(0xFFE1EAF5)),
        boxShadow: const [BostaurusTheme.shadow],
      ),
      clipBehavior: Clip.antiAlias,
      child: Stack(
        children: [
          Positioned(
            right: -8,
            top: 0,
            bottom: 0,
            width: 215,
            child: imageUrl.startsWith('http')
                ? Image.network(
                    imageUrl,
                    fit: BoxFit.cover,
                    errorBuilder: (_, _, _) => Image.asset(
                      'assets/images/hero_lab_banner.jpg',
                      fit: BoxFit.cover,
                    ),
                  )
                : Image.asset(
                    'assets/images/hero_lab_banner.jpg',
                    fit: BoxFit.cover,
                  ),
          ),
          Positioned.fill(
            child: DecoratedBox(
              decoration: const BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.centerLeft,
                  end: Alignment.centerRight,
                  stops: [0.0, 0.56, 0.85, 1.0],
                  colors: [
                    Color(0xFFF6FAFF),
                    Color(0xFFF3F8FF),
                    Color(0x99F3F8FF),
                    Color(0x11F3F8FF),
                  ],
                ),
              ),
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 15, 14, 15),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                const Wrap(
                  spacing: 6,
                  runSpacing: 4,
                  children: [
                    _TinyFeatureTag('Trusted'),
                    _TinyFeatureTag('Accurate'),
                    _TinyFeatureTag('Reliable'),
                  ],
                ),
                const SizedBox(height: 8),
                SizedBox(
                  width: 195,
                  child: Text(
                    banner?.title.isNotEmpty == true
                        ? banner!.title
                        : 'Agriculture\nTesting Services',
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.w900,
                      color: Color(0xFF0E2F5A),
                      height: 1.15,
                    ),
                  ),
                ),
                const SizedBox(height: 5),
                SizedBox(
                  width: 195,
                  child: Text(
                    banner?.subtitle.isNotEmpty == true
                        ? banner!.subtitle
                        : 'From soil to livestock - we help you make better decisions with accurate lab results.',
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontSize: 10.5,
                      color: BostaurusTheme.muted,
                      height: 1.35,
                    ),
                  ),
                ),
                const SizedBox(height: 12),
                ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: const Color(0xFF0D2D58),
                    foregroundColor: Colors.white,
                    elevation: 0,
                    minimumSize: const Size(0, 34),
                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 7),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(999),
                    ),
                  ),
                  onPressed: onBookTap,
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        banner?.ctaLabel?.isNotEmpty == true
                            ? banner!.ctaLabel!
                            : 'Book a Test',
                        style: const TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                      const SizedBox(width: 6),
                      const Icon(Icons.arrow_forward_rounded, size: 14),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _TinyFeatureTag extends StatelessWidget {
  const _TinyFeatureTag(this.label);
  final String label;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 3),
    decoration: BoxDecoration(
      color: const Color(0xFFE5EFFA),
      borderRadius: BorderRadius.circular(999),
    ),
    child: Text(
      label,
      style: const TextStyle(
        fontSize: 9.5,
        fontWeight: FontWeight.w800,
        color: Color(0xFF0D2D58),
      ),
    ),
  );
}

class _BottomQuickActionCard extends StatelessWidget {
  const _BottomQuickActionCard({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.onTap,
  });

  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => InteractiveScaleCard(
    borderRadius: 16,
    color: Colors.white,
    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 12),
    onTap: onTap,
    child: Row(
      children: [
        Container(
          width: 36,
          height: 36,
          decoration: const BoxDecoration(
            color: Color(0xFF0D2D58),
            shape: BoxShape.circle,
          ),
          child: Icon(icon, color: Colors.white, size: 18),
        ),
        const SizedBox(width: 8),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                title,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                  fontSize: 11.5,
                  fontWeight: FontWeight.w800,
                  color: BostaurusTheme.ink,
                ),
              ),
              const SizedBox(height: 2),
              Text(
                subtitle,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                  fontSize: 10,
                  color: BostaurusTheme.muted,
                ),
              ),
            ],
          ),
        ),
        const Icon(Icons.arrow_forward_rounded, size: 14, color: BostaurusTheme.muted),
      ],
    ),
  );
}

class _DrawerShortcut extends StatelessWidget {
  const _DrawerShortcut({
    required this.icon,
    required this.color,
    required this.label,
    required this.onTap,
  });

  final IconData icon;
  final Color color;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => InkWell(
    onTap: onTap,
    borderRadius: BorderRadius.circular(14),
    child: Container(
      width: 102,
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 12),
      decoration: BoxDecoration(
        color: BostaurusTheme.canvas,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: BostaurusTheme.border),
      ),
      child: Column(
        children: [
          LivelyIconBadge(icon: icon, color: color, size: 38, iconSize: 20),
          const SizedBox(height: 6),
          Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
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
    padding: const EdgeInsets.only(top: 6, bottom: 8),
    child: Row(
      children: [
        Expanded(
          child: Text(
            title,
            style: const TextStyle(
              fontSize: 16.5,
              fontWeight: FontWeight.w800,
              color: BostaurusTheme.ink,
            ),
          ),
        ),
        InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(8),
          child: const Padding(
            padding: EdgeInsets.symmetric(horizontal: 4, vertical: 4),
            child: Text(
              'View All >',
              style: TextStyle(
                fontSize: 12.5,
                fontWeight: FontWeight.w800,
                color: Color(0xFF0077CC),
              ),
            ),
          ),
        ),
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
    height: height * MediaQuery.textScalerOf(context).scale(1).clamp(1.0, 1.65),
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
    padding: const EdgeInsets.all(18),
    decoration: BoxDecoration(
      color: BostaurusTheme.soft,
      borderRadius: BorderRadius.circular(16),
      border: Border.all(color: BostaurusTheme.border),
    ),
    child: Text(message),
  );
}

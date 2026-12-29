import 'package:bostaurus_mobile/app.dart';
import 'package:bostaurus_mobile/features/account/account.dart';
import 'package:bostaurus_mobile/features/bookings/bookings.dart';
import 'package:bostaurus_mobile/features/logistics/logistics.dart';
import 'package:bostaurus_mobile/features/payments/payments.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'booking_details_ui.dart';

class BasketButton extends ConsumerWidget {
  const BasketButton({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final count = ref.watch(basketProvider).length;
    return IconButton(
      tooltip: 'Booking basket',
      onPressed: () => context.push('/basket'),
      icon: count == 0
          ? const Icon(Icons.shopping_basket_outlined)
          : Badge.count(
              count: count,
              child: const Icon(Icons.shopping_basket_outlined),
            ),
    );
  }
}

class BasketScreen extends ConsumerWidget {
  const BasketScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final selections = ref.watch(basketProvider);
    final estimate = estimatedTotal(selections);
    return Scaffold(
      appBar: AppBar(title: const Text('Booking basket')),
      body: PageFrame(
        child: selections.isEmpty
            ? StateMessage(
                icon: Icons.shopping_basket_outlined,
                title: 'Your basket is empty',
                message:
                    'Select a published test or package to start a booking.',
                action: 'Browse tests',
                onAction: () => context.go('/tests'),
              )
            : ListView(
                children: [
                  Text(
                    'Selected for booking',
                    style: Theme.of(context).textTheme.headlineSmall,
                  ),
                  const SizedBox(height: 8),
                  const Text(
                    'Each package will expand into its individual tests when booked.',
                  ),
                  const SizedBox(height: 16),
                  ...selections.map(
                    (selection) => Padding(
                      padding: const EdgeInsets.only(bottom: 10),
                      child: InteractiveScaleCard(
                        padding: const EdgeInsets.all(14),
                        child: Row(
                          children: [
                            LivelyIconBadge(
                              icon: selection.kind == BasketKind.package
                                  ? Icons.inventory_2_rounded
                                  : Icons.biotech_rounded,
                              color: selection.kind == BasketKind.package
                                  ? BostaurusTheme.emerald
                                  : BostaurusTheme.blue,
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    selection.name,
                                    style: Theme.of(context).textTheme.titleMedium,
                                  ),
                                  const SizedBox(height: 3),
                                  Text(
                                    [
                                      selection.kind == BasketKind.package
                                          ? 'Package · ${selection.coveredTestCodes.length} tests'
                                          : 'Individual test',
                                      if (selection.price != null) selection.price!.display,
                                    ].join('  •  '),
                                    style: Theme.of(context).textTheme.bodySmall,
                                  ),
                                ],
                              ),
                            ),
                            IconButton(
                              tooltip: 'Remove selection',
                              onPressed: () => ref
                                  .read(basketProvider.notifier)
                                  .remove(selection.kind, selection.id),
                              icon: const Icon(Icons.delete_outline_rounded, color: BostaurusTheme.danger),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(height: 20),
                  Text(
                    estimate == null
                        ? 'Current estimate unavailable'
                        : 'Estimated total: ${estimate.display}',
                    style: Theme.of(context).textTheme.titleLarge,
                  ),
                  const Text(
                    'Display estimate only. The server calculates the final booked total.',
                  ),
                  const SizedBox(height: 20),
                  FilledButton(
                    onPressed: () => context.push('/booking/review'),
                    child: const Text('Continue to booking review'),
                  ),
                  TextButton(
                    onPressed: () => context.go('/tests'),
                    child: const Text('Add more tests'),
                  ),
                  TextButton(
                    onPressed: () => context.push('/packages'),
                    child: const Text('Browse packages'),
                  ),
                ],
              ),
      ),
    );
  }
}

class BookingReviewScreen extends ConsumerStatefulWidget {
  const BookingReviewScreen({super.key});

  @override
  ConsumerState<BookingReviewScreen> createState() =>
      _BookingReviewScreenState();
}

class _BookingReviewScreenState extends ConsumerState<BookingReviewScreen> {
  String? _selectedAddressId;
  String? _requestSignature;
  String? _idempotencyKey;
  bool _submitting = false;

  Future<void> _create(
    List<BasketSelection> selections,
    Address address,
  ) async {
    if (_submitting) return;
    final testIds = selections
        .where((item) => item.kind == BasketKind.test)
        .map((item) => item.id)
        .toList();
    final packageIds = selections
        .where((item) => item.kind == BasketKind.package)
        .map((item) => item.id)
        .toList();
    final signature = [
      address.id,
      ...testIds..sort(),
      '|',
      ...packageIds..sort(),
    ].join(':');
    if (_requestSignature != signature) {
      _requestSignature = signature;
      _idempotencyKey = newIdempotencyKey();
    }
    setState(() => _submitting = true);
    try {
      final booking = await ref
          .read(bookingRepositoryProvider)
          .create(
            addressId: address.id,
            testIds: testIds,
            packageIds: packageIds,
            idempotencyKey: _idempotencyKey!,
          );
      ref.read(basketProvider.notifier).clear();
      ref.invalidate(bookingsProvider);
      if (mounted) context.go('/bookings/${Uri.encodeComponent(booking.id)}');
    } catch (error) {
      if (mounted) showError(context, error);
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final selections = ref.watch(basketProvider);
    final review = ref.watch(bookingReviewProvider);
    final addresses = ref.watch(addressesProvider);
    return Scaffold(
      appBar: AppBar(title: const Text('Review booking')),
      body: PageFrame(
        child: selections.isEmpty
            ? StateMessage(
                icon: Icons.shopping_basket_outlined,
                title: 'Select a test first',
                message: 'Your basket has no tests or packages.',
                action: 'Browse tests',
                onAction: () => context.go('/tests'),
              )
            : AsyncPanel<List<ReviewSelection>>(
                value: review,
                retry: () => ref.invalidate(bookingReviewProvider),
                data: (current) => AsyncPanel<List<Address>>(
                  value: addresses,
                  retry: () => ref.invalidate(addressesProvider),
                  data: (saved) => _body(context, selections, current, saved),
                ),
              ),
      ),
    );
  }

  Widget _body(
    BuildContext context,
    List<BasketSelection> selections,
    List<ReviewSelection> current,
    List<Address> saved,
  ) {
    final estimate = reviewTotal(current);
    if (saved.isEmpty) {
      return StateMessage(
        icon: Icons.location_on_outlined,
        title: 'Add a booking address',
        message: 'Bookings use one of your saved addresses.',
        action: 'Add address',
        onAction: () => context.push('/addresses/new'),
      );
    }
    final address =
        saved.where((item) => item.id == _selectedAddressId).firstOrNull ??
        saved.where((item) => item.isDefault).firstOrNull ??
        saved.first;
    final availability = ref.watch(serviceabilityProvider(address.postalCode));
    return ListView(
      children: [
        Text(
          'Confirm your selection',
          style: Theme.of(context).textTheme.headlineSmall,
        ),
        const SizedBox(height: 8),
        const Text(
          'Current catalogue details are shown below. Booking creation snapshots the final server values.',
        ),
        const SizedBox(height: 16),
        ...current.map(
          (entry) => Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    entry.selection.name,
                    style: Theme.of(context).textTheme.titleMedium,
                  ),
                  Text(
                    entry.selection.kind == BasketKind.package
                        ? 'Package'
                        : 'Individual test',
                  ),
                  const SizedBox(height: 6),
                  Text('Current displayed price: ${entry.price.display}'),
                  const SizedBox(height: 8),
                  ...entry.tests.map(
                    (test) => Padding(
                      padding: const EdgeInsets.symmetric(vertical: 4),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            test.name,
                            style: Theme.of(context).textTheme.labelLarge,
                          ),
                          Text(
                            [
                              if (test.version?.sampleType != null)
                                'Sample: ${test.version!.sampleType!}',
                              if (test.version?.quantity != null)
                                'Quantity: ${test.version!.quantity!}',
                              if (test.version?.turnaround != null)
                                'Turnaround: ${test.version!.turnaround!}',
                            ].join('  •  '),
                          ),
                          if (test.version?.customerInstructions != null)
                            Text(test.version!.customerInstructions!),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
        const SizedBox(height: 24),
        Text('Booking address', style: Theme.of(context).textTheme.titleLarge),
        const SizedBox(height: 10),
        DropdownButtonFormField<String>(
          key: ValueKey(address.id),
          initialValue: address.id,
          decoration: const InputDecoration(labelText: 'Use saved address'),
          items: saved
              .map(
                (item) => DropdownMenuItem(
                  value: item.id,
                  child: Text(
                    '${item.label ?? item.recipientName} · ${item.postalCode}',
                  ),
                ),
              )
              .toList(),
          onChanged: _submitting
              ? null
              : (value) => setState(() {
                  _selectedAddressId = value;
                  _requestSignature = null;
                }),
        ),
        const SizedBox(height: 8),
        Text(
          '${address.addressLine1}, ${address.city}, ${address.state} ${address.postalCode}',
        ),
        const SizedBox(height: 16),
        availability.when(
          loading: () => const LinearProgressIndicator(),
          error: (error, stack) => TextButton(
            onPressed: () =>
                ref.invalidate(serviceabilityProvider(address.postalCode)),
            child: const Text('Could not check serviceability. Retry'),
          ),
          data: (service) => Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    service.serviceable
                        ? 'Service available'
                        : 'Address not serviceable',
                    style: Theme.of(context).textTheme.titleMedium,
                  ),
                  if (service.serviceable) ...[
                    Text(
                      'Customer-arranged courier: ${service.customerArrangedCourier ? 'Available' : 'Unavailable'}',
                    ),
                    Text(
                      'Bostaurus-arranged pickup: ${service.bostaurusPickup ? 'Available' : 'Unavailable'}',
                    ),
                  ],
                ],
              ),
            ),
          ),
        ),
        const SizedBox(height: 20),
        Text(
          estimate == null
              ? 'Estimate unavailable'
              : 'Current display estimate: ${estimate.display}',
          style: Theme.of(context).textTheme.titleLarge,
        ),
        const Text(
          'The booking response contains the authoritative total. No payment is taken now.',
        ),
        const SizedBox(height: 16),
        FilledButton(
          onPressed:
              _submitting ||
                  estimate == null ||
                  availability.valueOrNull?.serviceable != true
              ? null
              : () => _create(selections, address),
          child: Text(_submitting ? 'Creating booking…' : 'Create booking'),
        ),
      ],
    );
  }
}

class MyBookingsScreen extends ConsumerStatefulWidget {
  const MyBookingsScreen({super.key});

  @override
  ConsumerState<MyBookingsScreen> createState() => _MyBookingsScreenState();
}

class _MyBookingsScreenState extends ConsumerState<MyBookingsScreen> {
  int _page = 1;

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      title: const Text('My Bookings'),
      actions: const [BasketButton()],
    ),
    body: PageFrame(
      child: AsyncPanel<BookingPage>(
        value: ref.watch(bookingsProvider(_page)),
        retry: () => ref.invalidate(bookingsProvider(_page)),
        data: (result) => result.items.isEmpty && _page == 1
            ? StateMessage(
                icon: Icons.receipt_long_outlined,
                title: 'No bookings yet',
                message: 'Select a test or package to make your first booking.',
                action: 'Browse tests',
                onAction: () => context.go('/tests'),
              )
            : ListView(
                children: [
                  ...result.items.map(
                    (booking) => Padding(
                      padding: const EdgeInsets.only(bottom: 12),
                      child: InteractiveScaleCard(
                        padding: const EdgeInsets.all(16),
                        onTap: () => context.push(
                          '/bookings/${Uri.encodeComponent(booking.id)}',
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                LivelyIconBadge(
                                  icon: Icons.science_rounded,
                                  color: booking.reportStatus == 'REPORT_AVAILABLE'
                                      ? BostaurusTheme.emerald
                                      : BostaurusTheme.blue,
                                ),
                                const SizedBox(width: 12),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        booking.bookingNumber,
                                        style: Theme.of(context).textTheme.titleMedium,
                                      ),
                                      const SizedBox(height: 2),
                                      Text(
                                        '${booking.items.length} tests · ${booking.zoneName}',
                                        style: Theme.of(context).textTheme.bodySmall,
                                      ),
                                    ],
                                  ),
                                ),
                                BostaurusStatusBadge(
                                  booking.status,
                                  label: booking.statusLabel,
                                ),
                              ],
                            ),
                            const SizedBox(height: 14),
                            LiveBookingStepper(
                              status: booking.status,
                              reportAvailable: booking.reportStatus == 'REPORT_AVAILABLE',
                            ),
                            const SizedBox(height: 12),
                            Row(
                              children: [
                                Text(
                                  MaterialLocalizations.of(
                                    context,
                                  ).formatMediumDate(booking.createdAt.toLocal()),
                                  style: Theme.of(context).textTheme.bodySmall,
                                ),
                                const Spacer(),
                                Text(
                                  booking.total.display,
                                  style: const TextStyle(
                                    fontSize: 16,
                                    fontWeight: FontWeight.w800,
                                    color: BostaurusTheme.navy,
                                  ),
                                ),
                                const SizedBox(width: 6),
                                const Icon(
                                  Icons.arrow_forward_ios_rounded,
                                  size: 14,
                                  color: BostaurusTheme.muted,
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(height: 12),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      TextButton(
                        onPressed: _page <= 1
                            ? null
                            : () => setState(() => _page--),
                        child: const Text('Previous'),
                      ),
                      Text('Page $_page'),
                      TextButton(
                        onPressed: _page * result.pageSize >= result.total
                            ? null
                            : () => setState(() => _page++),
                        child: const Text('Next'),
                      ),
                    ],
                  ),
                ],
              ),
      ),
    ),
  );
}

class BookingDetailScreen extends ConsumerStatefulWidget {
  const BookingDetailScreen({required this.id, super.key});
  final String id;

  @override
  ConsumerState<BookingDetailScreen> createState() =>
      _BookingDetailScreenState();
}

class _BookingDetailScreenState extends ConsumerState<BookingDetailScreen> {
  bool _cancelling = false;
  bool _paying = false;
  bool _logisticsBusy = false;
  String? _downloadingReportId;
  String? _paymentKey;
  String? _paymentMessage;
  String? _logisticsMessage;

  Future<void> _openReport(BookingReportSummary report) async {
    if (_downloadingReportId != null) return;
    setState(() => _downloadingReportId = report.id);
    try {
      await ref
          .read(reportRepositoryProvider)
          .downloadAndOpen(report.id, report.reportNumber, report.version);
    } catch (error) {
      if (mounted) showError(context, error);
    } finally {
      if (mounted) setState(() => _downloadingReportId = null);
    }
  }

  Widget _reportSection(Booking booking) {
    final label = switch (booking.reportStatus) {
      'REPORT_AVAILABLE' => 'Report available',
      'REPORT_BEING_PREPARED' => 'Report being prepared',
      _ => 'Laboratory testing',
    };
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Laboratory Report',
          style: Theme.of(context).textTheme.titleLarge,
        ),
        const SizedBox(height: 8),
        Text(label),
        if (booking.reports.isEmpty)
          const Text(
            'A verified report will appear here after laboratory review and publication.',
          )
        else
          ...booking.reports.map(
            (report) => ListTile(
              contentPadding: EdgeInsets.zero,
              leading: const Icon(Icons.picture_as_pdf_outlined),
              title: Text(report.reportNumber),
              subtitle: Text(
                'Version ${report.version} · Published ${MaterialLocalizations.of(context).formatMediumDate(report.publishedAt.toLocal())}',
              ),
              onTap: () =>
                  context.push('/reports/${Uri.encodeComponent(report.id)}'),
              trailing: IconButton(
                tooltip: 'Download report',
                onPressed: _downloadingReportId == null
                    ? () => _openReport(report)
                    : null,
                icon: _downloadingReportId == report.id
                    ? const SizedBox.square(
                        dimension: 20,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : const Icon(Icons.download_outlined),
              ),
            ),
          ),
      ],
    );
  }

  Future<void> _pay(Booking booking) async {
    if (_paying) return;
    setState(() {
      _paying = true;
      _paymentMessage = null;
      _paymentKey ??= newIdempotencyKey();
    });
    try {
      final repository = ref.read(paymentRepositoryProvider);
      final order = await repository.createOrder(booking.id, _paymentKey!);
      if (order.payment.status == 'PAID') {
        _paymentKey = null;
        ref.invalidate(bookingDetailProvider(widget.id));
        ref.invalidate(bookingPaymentsProvider(widget.id));
        ref.invalidate(bookingLogisticsProvider(widget.id));
        ref.invalidate(bookingsProvider);
        if (mounted) {
          setState(
            () => _paymentMessage = 'Payment verified. Booking confirmed.',
          );
        }
        return;
      }
      final checkout = order.checkout;
      if (checkout == null) {
        if (mounted) {
          setState(
            () => _paymentMessage =
                'The payment order is pending. Refresh its status before retrying.',
          );
        }
        ref.invalidate(bookingPaymentsProvider(widget.id));
        return;
      }
      if (order.payment.provider != 'RAZORPAY') {
        if (mounted) {
          setState(
            () => _paymentMessage =
                'Test-provider checkout is verified by backend tests; Razorpay test credentials are needed for app checkout.',
          );
        }
        return;
      }
      final outcome = await ref
          .read(checkoutGatewayProvider)
          .open(checkout, booking);
      if (!mounted) return;
      if (outcome.kind == CheckoutOutcomeKind.success &&
          outcome.orderId != null &&
          outcome.paymentId != null &&
          outcome.signature != null) {
        final verified = await repository.verify(
          order.payment.id,
          outcome.orderId!,
          outcome.paymentId!,
          outcome.signature!,
        );
        if (verified.status == 'PAID') {
          _paymentKey = null;
          setState(
            () => _paymentMessage = 'Payment verified. Booking confirmed.',
          );
        } else {
          setState(
            () => _paymentMessage =
                'Checkout finished. Server verification is pending; refresh payment status.',
          );
        }
      } else {
        _paymentKey = null;
        setState(
          () => _paymentMessage = switch (outcome.kind) {
            CheckoutOutcomeKind.cancelled =>
              'Checkout cancelled. You may retry.',
            CheckoutOutcomeKind.failed => 'Checkout failed. You may retry.',
            _ => 'Payment verification is pending. Refresh payment status.',
          },
        );
      }
      ref.invalidate(bookingDetailProvider(widget.id));
      ref.invalidate(bookingPaymentsProvider(widget.id));
      ref.invalidate(bookingLogisticsProvider(widget.id));
      ref.invalidate(bookingsProvider);
    } catch (error) {
      if (mounted) showError(context, error);
    } finally {
      if (mounted) setState(() => _paying = false);
    }
  }

  Widget _paymentSection(Booking booking) => AsyncPanel<List<PaymentAttempt>>(
    value: ref.watch(bookingPaymentsProvider(widget.id)),
    retry: () => ref.invalidate(bookingPaymentsProvider(widget.id)),
    data: (payments) {
      final paid =
          ['CONFIRMED', 'IN_PROGRESS', 'COMPLETED'].contains(booking.status) ||
          payments.any((item) => item.status == 'PAID');
      final exception = payments.any((item) => item.exception);
      final preparing = payments.any((item) => item.status == 'CREATED');
      final active = payments.any(
        (item) => item.status == 'PENDING' || item.status == 'CREATED',
      );
      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('Payment Status', style: Theme.of(context).textTheme.titleLarge),
          const SizedBox(height: 8),
          BostaurusStatusBadge(
            paid
                ? 'PAID'
                : payments.isEmpty
                ? 'PENDING'
                : payments.first.status,
            label: paid
                ? 'Paid'
                : payments.isEmpty
                ? 'Pending payment'
                : payments.first.statusLabel,
          ),
          if (exception)
            const Text(
              'A payment exception needs staff review. Do not make another payment.',
            ),
          ...payments.map(
            (item) => ListTile(
              contentPadding: EdgeInsets.zero,
              leading: Icon(
                item.status == 'PAID'
                    ? Icons.receipt_long_outlined
                    : Icons.history,
              ),
              title: Text(
                item.provider == 'RAZORPAY'
                    ? 'Razorpay transaction'
                    : '${item.provider} transaction',
              ),
              trailing: Text(item.amount.display),
              subtitle: Text(
                [
                  MaterialLocalizations.of(
                    context,
                  ).formatMediumDate(item.createdAt.toLocal()),
                  if (item.providerPaymentId != null)
                    'Reference: ${item.providerPaymentId}',
                  if (item.status != 'PAID')
                    item.statusLabel,
                ].join('\n'),
              ),
            ),
          ),
          if (_paymentMessage != null) Text(_paymentMessage!),
          if (booking.status == 'AWAITING_PAYMENT' && !paid && !exception) ...[
            const SizedBox(height: 8),
            FilledButton(
              onPressed: _paying || preparing ? null : () => _pay(booking),
              child: Text(
                _paying
                    ? 'Opening checkout…'
                    : active
                    ? 'Retry checkout'
                    : 'Pay Now',
              ),
            ),
          ],
        ],
      );
    },
  );

  Future<void> _submitOwnCourier(Booking booking) async {
    final provider = TextEditingController();
    final tracking = TextEditingController();
    final dispatched = TextEditingController(
      text: DateTime.now().toLocal().toIso8601String(),
    );
    final remarks = TextEditingController();
    final formKey = GlobalKey<FormState>();
    final values = await showDialog<Map<String, String>>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Customer-arranged courier'),
        content: Form(
          key: formKey,
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                TextFormField(
                  controller: provider,
                  maxLength: 120,
                  decoration: const InputDecoration(
                    labelText: 'Courier provider',
                  ),
                  validator: (value) => (value?.trim().length ?? 0) < 2
                      ? 'Enter the courier provider.'
                      : null,
                ),
                const SizedBox(height: 12),
                TextFormField(
                  controller: tracking,
                  maxLength: 80,
                  decoration: const InputDecoration(
                    labelText: 'Tracking / AWB',
                  ),
                  validator: (value) =>
                      RegExp(
                        r'^[A-Za-z0-9][A-Za-z0-9._/-]{4,79}$',
                      ).hasMatch(value?.trim() ?? '')
                      ? null
                      : 'Enter a valid tracking number (5–80 characters).',
                ),
                const SizedBox(height: 12),
                TextFormField(
                  controller: dispatched,
                  maxLength: 40,
                  decoration: const InputDecoration(
                    labelText: 'Dispatched at (ISO date/time)',
                  ),
                  validator: (value) =>
                      DateTime.tryParse(value?.trim() ?? '') == null
                      ? 'Enter a valid date and time.'
                      : null,
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: remarks,
                  maxLength: 500,
                  decoration: const InputDecoration(
                    labelText: 'Remarks (optional)',
                  ),
                ),
              ],
            ),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () {
              if (formKey.currentState?.validate() != true) return;
              Navigator.pop(dialogContext, {
                'provider': provider.text.trim(),
                'tracking': tracking.text.trim(),
                'dispatched': dispatched.text.trim(),
                'remarks': remarks.text.trim(),
              });
            },
            child: const Text('Submit shipment'),
          ),
        ],
      ),
    );
    provider.dispose();
    tracking.dispose();
    dispatched.dispose();
    remarks.dispose();
    if (values == null) return;
    setState(() {
      _logisticsBusy = true;
      _logisticsMessage = null;
    });
    try {
      await ref
          .read(logisticsRepositoryProvider)
          .submitOwnCourier(
            bookingId: booking.id,
            courierProvider: values['provider']!,
            trackingNumber: values['tracking']!,
            dispatchedAt: DateTime.parse(values['dispatched']!),
            remarks: values['remarks'],
          );
      ref.invalidate(bookingLogisticsProvider(widget.id));
      if (mounted) {
        setState(() => _logisticsMessage = 'Courier details submitted.');
      }
    } catch (error) {
      if (mounted) showError(context, error);
    } finally {
      if (mounted) setState(() => _logisticsBusy = false);
    }
  }

  Future<void> _requestPickup(Booking booking) async {
    final remarks = TextEditingController();
    final approved = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Request Bostaurus pickup?'),
        content: TextField(
          controller: remarks,
          maxLength: 500,
          decoration: const InputDecoration(
            labelText: 'Pickup remarks (optional)',
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext, false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(dialogContext, true),
            child: const Text('Request pickup'),
          ),
        ],
      ),
    );
    final note = remarks.text.trim();
    remarks.dispose();
    if (approved != true) return;
    setState(() {
      _logisticsBusy = true;
      _logisticsMessage = null;
    });
    try {
      await ref
          .read(logisticsRepositoryProvider)
          .requestPickup(booking.id, remarks: note);
      ref.invalidate(bookingLogisticsProvider(widget.id));
      if (mounted) setState(() => _logisticsMessage = 'Pickup requested.');
    } catch (error) {
      if (mounted) showError(context, error);
    } finally {
      if (mounted) setState(() => _logisticsBusy = false);
    }
  }

  Widget _logisticsSection(Booking booking) => AsyncPanel<BookingLogistics>(
    value: ref.watch(bookingLogisticsProvider(widget.id)),
    retry: () => ref.invalidate(bookingLogisticsProvider(widget.id)),
    data: (logistics) {
      final shipment = logistics.shipment;
      final samples = shipment?.samples ?? logistics.samples;
      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Sample logistics',
            style: Theme.of(context).textTheme.titleLarge,
          ),
          const SizedBox(height: 8),
          if (!logistics.available)
            const Text(
              'Courier options become available after verified payment confirms this booking.',
            )
          else if (shipment == null) ...[
            const Text(
              'Choose one courier path for all samples in this booking.',
            ),
            const SizedBox(height: 12),
            if (logistics.customerCourierAvailable)
              FilledButton.tonal(
                onPressed: _logisticsBusy
                    ? null
                    : () => _submitOwnCourier(booking),
                child: const Text('I arranged a courier'),
              ),
            if (logistics.pickupAvailable) ...[
              const SizedBox(height: 8),
              OutlinedButton(
                onPressed: _logisticsBusy
                    ? null
                    : () => _requestPickup(booking),
                child: const Text('Request Bostaurus pickup'),
              ),
            ],
            if (!logistics.customerCourierAvailable &&
                !logistics.pickupAvailable)
              const Text(
                'No courier flow is currently available for this address.',
              ),
          ] else ...[
            Text(shipment.flowLabel),
            BostaurusStatusBadge(shipment.status, label: shipment.statusLabel),
            if (shipment.courierProvider != null)
              Text('Courier: ${shipment.courierProvider}'),
            if (shipment.trackingNumber != null)
              Text('Tracking / AWB: ${shipment.trackingNumber}'),
            if (shipment.pickupReference != null)
              Text('Pickup reference: ${shipment.pickupReference}'),
            if (shipment.scheduledPickupAt != null)
              Text('Scheduled: ${shipment.scheduledPickupAt!.toLocal()}'),
          ],
          if (_logisticsMessage != null) Text(_logisticsMessage!),
          if (samples.isNotEmpty) ...[
            const SizedBox(height: 12),
            ...samples.map(
              (sample) => ListTile(
                contentPadding: EdgeInsets.zero,
                title: Text(sample.testName),
                subtitle: Text(
                  '${sample.sampleType} · ${sample.statusLabel}'
                  '${sample.rejectionReason == null ? '' : ' · ${sample.rejectionReason}'}',
                ),
                trailing: sample.accessionNumber == null
                    ? null
                    : Text(sample.accessionNumber!),
              ),
            ),
          ],
        ],
      );
    },
  );

  Future<void> _cancel() async {
    if (_cancelling) return;
    final approved = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Cancel booking?'),
        content: const Text(
          'Unpaid bookings can be cancelled. A payment in progress must be resolved first.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext, false),
            child: const Text('Keep booking'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(dialogContext, true),
            child: const Text('Cancel booking'),
          ),
        ],
      ),
    );
    if (approved != true) return;
    setState(() => _cancelling = true);
    try {
      await ref.read(bookingRepositoryProvider).cancel(widget.id);
      ref.invalidate(bookingDetailProvider(widget.id));
      ref.invalidate(bookingsProvider);
    } catch (error) {
      if (mounted) showError(context, error);
    } finally {
      if (mounted) setState(() => _cancelling = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Booking details')),
    body: PageFrame(
      child: AsyncPanel<Booking>(
        value: ref.watch(bookingDetailProvider(widget.id)),
        retry: () => ref.invalidate(bookingDetailProvider(widget.id)),
        data: (booking) {
          final groups = <String, List<BookedTest>>{};
          for (final item in booking.items) {
            final key = item.sourcePackageId ?? item.id;
            groups.putIfAbsent(key, () => []).add(item);
          }
          return ListView(
            children: [
              BookingSummaryCard(booking: booking),
              const SizedBox(height: 20),
              Text(
                'Booked tests',
                style: Theme.of(context).textTheme.titleLarge,
              ),
              const SizedBox(height: 8),
              ...groups.values.map(
                (items) => Card(
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          items.first.sourcePackageName ?? 'Individual test',
                          style: Theme.of(context).textTheme.titleMedium,
                        ),
                        if (items.first.sourcePackagePrice != null)
                          Text(
                            'Package price at booking: ${booking.total.currency} ${items.first.sourcePackagePrice}',
                          ),
                        ...items.map((item) => BookedTestCard(item: item)),
                      ],
                    ),
                  ),
                ),
              ),
              const SizedBox(height: 20),
              BookingSectionCard(
                icon: Icons.location_on_outlined,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Booked address',
                      style: Theme.of(context).textTheme.titleLarge,
                    ),
                    const SizedBox(height: 10),
                    Text(
                      booking.address.recipientName,
                      style: const TextStyle(fontWeight: FontWeight.w600),
                    ),
                    const SizedBox(height: 6),
                    Text(booking.address.display),
                    if (booking.address.landmark?.isNotEmpty == true)
                      Text('Landmark: ${booking.address.landmark}'),
                    if (booking.address.phone?.isNotEmpty == true)
                      Text('Contact: ${booking.address.phone}'),
                    const SizedBox(height: 10),
                    Text('Service zone: ${booking.zoneName}'),
                  ],
                ),
              ),
              BookingSectionCard(
                icon: Icons.receipt_long_outlined,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Booked total: ${booking.total.display}',
                      style: Theme.of(context).textTheme.titleLarge,
                    ),
                    const SizedBox(height: 8),
                    const Text(
                      'Price and test details above are preserved from booking creation.',
                    ),
                  ],
                ),
              ),
              BookingSectionCard(
                icon: Icons.payment_outlined,
                child: _paymentSection(booking),
              ),
              BookingSectionCard(
                icon: Icons.local_shipping_outlined,
                child: _logisticsSection(booking),
              ),
              BookingSectionCard(
                icon: Icons.picture_as_pdf_outlined,
                child: _reportSection(booking),
              ),
              if (booking.cancellable) ...[
                const SizedBox(height: 24),
                OutlinedButton(
                  onPressed: _cancelling || _paying ? null : _cancel,
                  child: Text(_cancelling ? 'Cancelling…' : 'Cancel booking'),
                ),
              ],
            ],
          );
        },
      ),
    ),
  );
}

import 'dart:async';

import 'package:bostaurus_mobile/app.dart';
import 'package:bostaurus_mobile/core/core.dart';
import 'package:bostaurus_mobile/features/account/account.dart';
import 'package:bostaurus_mobile/features/bookings/bookings.dart';
import 'package:bostaurus_mobile/features/catalogue/catalogue.dart';
import 'package:bostaurus_mobile/features/logistics/logistics.dart';
import 'package:bostaurus_mobile/features/payments/payments.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'fakes.dart';

const soil = LabTest(
  id: 'test-soil',
  code: 'SOIL',
  name: 'Soil health',
  price: Price('100.00', 'INR'),
  version: TestVersion(
    sampleType: 'Soil',
    sampleQuantity: '500',
    sampleQuantityUnit: 'g',
    turnaroundHours: 48,
    parameters: [],
  ),
);
const water = LabTest(
  id: 'test-water',
  code: 'WATER',
  name: 'Water quality',
  price: Price('80.00', 'INR'),
  version: TestVersion(sampleType: 'Water', parameters: []),
);
const bundle = LabPackage(
  id: 'package-farm',
  code: 'FARM',
  name: 'Farm package',
  price: Price('150.00', 'INR'),
  tests: [soil, water],
);

class BookingCatalogue extends FakeCatalogueRepository {
  @override
  Future<LabTest> test(String code) async => code == soil.code ? soil : water;

  @override
  Future<LabPackage> package(String code) async => bundle;
}

class BookingAccount extends FakeAccountRepository {
  @override
  Future<List<Address>> addresses() async => const [
    Address(
      id: 'address-one',
      recipientName: 'Farmer',
      addressLine1: 'Farm Road',
      city: 'Pune',
      state: 'Maharashtra',
      postalCode: '411001',
      isDefault: true,
    ),
    Address(
      id: 'address-two',
      recipientName: 'Farmer',
      addressLine1: 'North Field',
      city: 'Pune',
      state: 'Maharashtra',
      postalCode: '411002',
    ),
  ];

  @override
  Future<Serviceability> serviceability(String postalCode) async =>
      const Serviceability(serviceable: true, zoneName: 'Pune');
}

final booked = Booking.fromJson({
  'id': 'booking-one',
  'bookingNumber': 'BOS-000001',
  'status': 'AWAITING_PAYMENT',
  'address': {
    'recipientName': 'Farmer',
    'addressLine1': 'North Field',
    'city': 'Pune',
    'state': 'Maharashtra',
    'postalCode': '411002',
  },
  'zone': {'name': 'Pune'},
  'total': '150.00',
  'currency': 'INR',
  'createdAt': '2026-09-23T10:00:00.000Z',
  'items': [
    {
      'id': 'item-one',
      'testCode': 'SOIL',
      'testName': 'Soil health',
      'definition': {
        'sampleType': {'name': 'Soil'},
        'sampleQuantity': '500',
        'sampleQuantityUnit': 'g',
        'turnaroundHours': 48,
      },
      'unitPrice': '75.00',
      'currency': 'INR',
      'sourcePackageId': 'package-farm',
      'sourcePackageName': 'Farm package',
      'sourcePackagePrice': '150.00',
    },
    {
      'id': 'item-two',
      'testCode': 'WATER',
      'testName': 'Water quality',
      'definition': {
        'sampleType': {'name': 'Water'},
      },
      'unitPrice': '75.00',
      'currency': 'INR',
      'sourcePackageId': 'package-farm',
      'sourcePackageName': 'Farm package',
      'sourcePackagePrice': '150.00',
    },
  ],
});

class FakeBookingRepository implements BookingRepository {
  int creates = 0;
  String? addressId;
  List<String>? packageIds;
  String? key;
  Completer<Booking>? pending;
  Booking current = booked;

  @override
  Future<Booking> create({
    required String addressId,
    required List<String> testIds,
    required List<String> packageIds,
    required String idempotencyKey,
  }) {
    creates++;
    this.addressId = addressId;
    this.packageIds = packageIds;
    key = idempotencyKey;
    return pending?.future ?? Future.value(booked);
  }

  @override
  Future<BookingPage> list({int page = 1}) async =>
      BookingPage([current], page, 20, 1);

  @override
  Future<Booking> detail(String id) async => current;

  @override
  Future<Booking> cancel(String id) async => booked;
}

final pendingPayment = PaymentAttempt(
  id: 'payment-one',
  bookingId: booked.id,
  status: 'PENDING',
  provider: 'RAZORPAY',
  amount: const Price('150.00', 'INR'),
  createdAt: DateTime.utc(2026, 9, 23),
  providerOrderId: 'order-one',
);

class FakePaymentRepository implements PaymentRepository {
  int creates = 0;
  int verifies = 0;
  List<PaymentAttempt> attempts = [];
  PaymentAttempt verificationResult = pendingPayment;
  Completer<PaymentOrderResult>? pendingOrder;
  FakeBookingRepository? bookings;

  @override
  Future<PaymentOrderResult> createOrder(String bookingId, String key) {
    creates++;
    attempts = [pendingPayment];
    return pendingOrder?.future ??
        Future.value(
          PaymentOrderResult(
            pendingPayment,
            const CheckoutOrder(
              key: 'rzp_test_public',
              orderId: 'order-one',
              amountMinor: 15000,
              currency: 'INR',
            ),
          ),
        );
  }

  @override
  Future<List<PaymentAttempt>> list(String bookingId) async => attempts;

  @override
  Future<PaymentAttempt> verify(
    String paymentId,
    String providerOrderId,
    String providerPaymentId,
    String signature,
  ) async {
    verifies++;
    attempts = [verificationResult];
    if (verificationResult.status == 'PAID') {
      bookings?.current = Booking(
        id: booked.id,
        bookingNumber: booked.bookingNumber,
        status: 'CONFIRMED',
        address: booked.address,
        zoneName: booked.zoneName,
        total: booked.total,
        createdAt: booked.createdAt,
        items: booked.items,
      );
    }
    return verificationResult;
  }
}

class FakeCheckoutGateway implements CheckoutGateway {
  CheckoutOutcome outcome = const CheckoutOutcome(CheckoutOutcomeKind.pending);
  int opens = 0;

  @override
  Future<CheckoutOutcome> open(CheckoutOrder order, Booking booking) async {
    opens++;
    return outcome;
  }
}

class FakeLogisticsRepository implements LogisticsRepository {
  FakeBookingRepository? bookings;
  int pickupRequests = 0;
  int ownCourierSubmissions = 0;
  BookingLogistics state = const BookingLogistics(
    available: false,
    customerCourierAvailable: false,
    pickupAvailable: false,
    samples: [],
  );

  @override
  Future<BookingLogistics> get(String bookingId) async => bookings == null
      ? state
      : BookingLogistics(
          available: bookings!.current.status == 'CONFIRMED',
          customerCourierAvailable: bookings!.current.status == 'CONFIRMED',
          pickupAvailable: bookings!.current.status == 'CONFIRMED',
          samples: const [],
        );

  @override
  Future<Shipment> requestPickup(String bookingId, {String? remarks}) async {
    pickupRequests++;
    return const Shipment(
      id: 'shipment-pickup',
      flow: 'BOSTAURUS_PICKUP',
      status: 'PICKUP_REQUESTED',
      samples: [],
    );
  }

  @override
  Future<Shipment> submitOwnCourier({
    required String bookingId,
    required String courierProvider,
    required String trackingNumber,
    required DateTime dispatchedAt,
    String? remarks,
  }) async {
    ownCourierSubmissions++;
    return Shipment(
      id: 'shipment-courier',
      flow: 'CUSTOMER_COURIER',
      status: 'IN_TRANSIT',
      courierProvider: courierProvider,
      trackingNumber: trackingNumber,
      samples: const [],
    );
  }
}

ProviderContainer bookingContainer(
  FakeBookingRepository repository, {
  FakePaymentRepository? payments,
  FakeCheckoutGateway? checkout,
  FakeLogisticsRepository? logistics,
}) => ProviderContainer(
  overrides: [
    authRepositoryProvider.overrideWithValue(
      FakeAuthRepository()..session = true,
    ),
    catalogueRepositoryProvider.overrideWithValue(BookingCatalogue()),
    accountRepositoryProvider.overrideWithValue(BookingAccount()),
    bookingRepositoryProvider.overrideWithValue(repository),
    paymentRepositoryProvider.overrideWithValue(
      payments ?? FakePaymentRepository(),
    ),
    checkoutGatewayProvider.overrideWithValue(
      checkout ?? FakeCheckoutGateway(),
    ),
    logisticsRepositoryProvider.overrideWithValue(
      logistics ?? FakeLogisticsRepository(),
    ),
    tokenStoreProvider.overrideWithValue(MemoryTokenStore()),
  ],
);

void main() {
  test('basket adds/removes selections and rejects package overlap', () {
    final basket = BasketController();
    addTearDown(basket.dispose);
    basket.add(BasketSelection.fromTest(soil));
    basket.add(BasketSelection.fromTest(soil));
    expect(basket.state.length, 1);
    expect(
      () => basket.add(BasketSelection.fromPackage(bundle)),
      throwsA(isA<ApiException>()),
    );
    basket.remove(BasketKind.test, soil.id);
    basket.add(BasketSelection.fromPackage(bundle));
    expect(basket.state.single.coveredTestCodes, ['SOIL', 'WATER']);
    expect(estimatedTotal(basket.state)?.amount, '150.00');
    basket.clear();
    expect(basket.state, isEmpty);
  });

  test('booking page and detail parse frozen package items', () {
    final page = BookingPage.fromJson({
      'items': [
        {
          'id': booked.id,
          'bookingNumber': booked.bookingNumber,
          'status': booked.status,
          'address': {
            'recipientName': 'Farmer',
            'addressLine1': 'North Field',
            'city': 'Pune',
            'state': 'Maharashtra',
            'postalCode': '411002',
          },
          'zone': {'name': 'Pune'},
          'total': '150.00',
          'currency': 'INR',
          'createdAt': '2026-09-23T10:00:00.000Z',
          'items': [],
        },
      ],
      'pagination': {'page': 2, 'pageSize': 20, 'total': 21},
    });
    expect(page.page, 2);
    expect(page.total, 21);
    expect(page.items.single.bookingNumber, 'BOS-000001');
    expect(booked.items.length, 2);
    expect(booked.items.first.definition.quantity, '500 g');
    expect(booked.items.first.sourcePackageName, 'Farm package');
  });

  testWidgets('review selects address and blocks duplicate submissions', (
    tester,
  ) async {
    final repository = FakeBookingRepository()..pending = Completer<Booking>();
    final container = bookingContainer(repository);
    addTearDown(container.dispose);
    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: container,
        child: const BostaurusApp(),
      ),
    );
    await tester.pumpAndSettle();
    container
        .read(basketProvider.notifier)
        .add(BasketSelection.fromPackage(bundle));
    container.read(routerProvider).go('/booking/review');
    await tester.pumpAndSettle();
    expect(find.text('Farm package'), findsOneWidget);
    await tester.scrollUntilVisible(
      find.byType(DropdownButtonFormField<String>),
      250,
    );
    await tester.tap(find.byType(DropdownButtonFormField<String>));
    await tester.pumpAndSettle();
    await tester.tap(find.textContaining('411002').last);
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(find.text('Create booking'), 250);
    expect(find.text('Current display estimate: ₹150.00'), findsOneWidget);
    await tester.tap(find.text('Create booking'));
    await tester.pump();
    expect(repository.creates, 1);
    expect(repository.addressId, 'address-two');
    expect(repository.packageIds, ['package-farm']);
    expect(repository.key, isNotEmpty);
    expect(find.text('Creating booking…'), findsOneWidget);
    expect(
      tester
          .widget<FilledButton>(
            find.ancestor(
              of: find.text('Creating booking…'),
              matching: find.byType(FilledButton),
            ),
          )
          .onPressed,
      isNull,
    );
    repository.pending!.complete(booked);
    await tester.pumpAndSettle();
    expect(repository.creates, 1);
    expect(find.text('BOS-000001'), findsOneWidget);
  });

  testWidgets('My Bookings opens snapshot detail', (tester) async {
    final container = bookingContainer(FakeBookingRepository());
    addTearDown(container.dispose);
    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: container,
        child: const BostaurusApp(),
      ),
    );
    await tester.pumpAndSettle();
    container.read(routerProvider).go('/bookings');
    await tester.pumpAndSettle();
    expect(find.text('BOS-000001'), findsOneWidget);
    await tester.tap(find.text('BOS-000001'));
    await tester.pumpAndSettle();
    expect(find.text('Farm package'), findsOneWidget);
    await tester.scrollUntilVisible(
      find.text('North Field, Pune, Maharashtra, 411002'),
      250,
    );
    await tester.pumpAndSettle();
    expect(find.text('North Field, Pune, Maharashtra, 411002'), findsOneWidget);
    await tester.scrollUntilVisible(find.text('Booked total: ₹150.00'), 250);
    expect(find.text('Booked total: ₹150.00'), findsOneWidget);
  });

  group('Full UI payment and logistics', () {
    testWidgets('Pay Now waits for order and verified server result', (
      tester,
    ) async {
      final bookings = FakeBookingRepository();
      final logistics = FakeLogisticsRepository()..bookings = bookings;
      final payments = FakePaymentRepository()
        ..bookings = bookings
        ..pendingOrder = Completer<PaymentOrderResult>()
        ..verificationResult = PaymentAttempt(
          id: pendingPayment.id,
          bookingId: booked.id,
          status: 'PAID',
          provider: 'RAZORPAY',
          amount: const Price('150.00', 'INR'),
          createdAt: pendingPayment.createdAt,
          providerOrderId: 'order-one',
          providerPaymentId: 'pay-one',
        );
      final checkout = FakeCheckoutGateway()
        ..outcome = const CheckoutOutcome(
          CheckoutOutcomeKind.success,
          orderId: 'order-one',
          paymentId: 'pay-one',
          signature: 'server-verified-signature',
        );
      final container = bookingContainer(
        bookings,
        payments: payments,
        checkout: checkout,
        logistics: logistics,
      );
      addTearDown(container.dispose);
      await tester.pumpWidget(
        UncontrolledProviderScope(
          container: container,
          child: const BostaurusApp(),
        ),
      );
      await tester.pumpAndSettle();
      container.read(routerProvider).go('/bookings/${booked.id}');
      await tester.pumpAndSettle();
      expect(
        (await container.read(
          bookingLogisticsProvider(booked.id).future,
        )).available,
        isFalse,
      );
      await tester.scrollUntilVisible(find.text('Pay Now'), 250);
      await tester.pumpAndSettle();
      await tester.tap(find.text('Pay Now'));
      await tester.pump();
      expect(payments.creates, 1);
      expect(find.text('Opening checkout…'), findsOneWidget);
      expect(
        tester
            .widget<FilledButton>(
              find.ancestor(
                of: find.text('Opening checkout…'),
                matching: find.byType(FilledButton),
              ),
            )
            .onPressed,
        isNull,
      );
      payments.pendingOrder!.complete(
        PaymentOrderResult(
          pendingPayment,
          const CheckoutOrder(
            key: 'rzp_test_public',
            orderId: 'order-one',
            amountMinor: 15000,
            currency: 'INR',
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(checkout.opens, 1);
      expect(payments.verifies, 1);
      expect(bookings.current.status, 'CONFIRMED');
      expect(find.text('Pay Now'), findsNothing);
      await tester.scrollUntilVisible(find.text('I arranged a courier'), 250);
      expect(find.text('I arranged a courier'), findsOneWidget);
      expect(find.text('Request Bostaurus pickup'), findsOneWidget);
    });

    testWidgets(
      'failed checkout permits retry and pending verification remains unpaid',
      (tester) async {
        final payments = FakePaymentRepository();
        final checkout = FakeCheckoutGateway()
          ..outcome = const CheckoutOutcome(CheckoutOutcomeKind.failed);
        final bookings = FakeBookingRepository();
        final container = bookingContainer(
          bookings,
          payments: payments,
          checkout: checkout,
        );
        addTearDown(container.dispose);
        await tester.pumpWidget(
          UncontrolledProviderScope(
            container: container,
            child: const BostaurusApp(),
          ),
        );
        await tester.pumpAndSettle();
        container.read(routerProvider).go('/bookings/${booked.id}');
        await tester.pumpAndSettle();
        await tester.scrollUntilVisible(find.text('Pay Now'), 250);
        await tester.pumpAndSettle();
        await tester.tap(find.text('Pay Now'));
        await tester.pumpAndSettle();
        expect(find.text('Checkout failed. You may retry.'), findsOneWidget);
        expect(payments.verifies, 0);
        await tester.scrollUntilVisible(find.text('Retry checkout'), 250);
        await tester.pumpAndSettle();
        checkout.outcome = const CheckoutOutcome(CheckoutOutcomeKind.pending);
        await tester.tap(find.text('Retry checkout'));
        await tester.pumpAndSettle();
        expect(payments.creates, 2);
        expect(
          find.textContaining('Payment verification is pending'),
          findsOneWidget,
        );
        expect(bookings.current.status, 'AWAITING_PAYMENT');
      },
    );

    testWidgets('already-paid attempt hides Pay Now', (tester) async {
      final payments = FakePaymentRepository()
        ..attempts = [
          PaymentAttempt(
            id: pendingPayment.id,
            bookingId: booked.id,
            status: 'PAID',
            provider: 'RAZORPAY',
            amount: const Price('150.00', 'INR'),
            createdAt: pendingPayment.createdAt,
          ),
        ];
      final container = bookingContainer(
        FakeBookingRepository(),
        payments: payments,
      );
      addTearDown(container.dispose);
      await tester.pumpWidget(
        UncontrolledProviderScope(
          container: container,
          child: const BostaurusApp(),
        ),
      );
      await tester.pumpAndSettle();
      container.read(routerProvider).go('/bookings/${booked.id}');
      await tester.pumpAndSettle();
      await tester.scrollUntilVisible(find.text('Payment Status'), 250);
      expect(find.text('Paid'), findsOneWidget);
      expect(find.text('Pay Now'), findsNothing);
    });

    testWidgets('cancelled checkout leaves booking unpaid and permits retry', (
      tester,
    ) async {
      final bookings = FakeBookingRepository();
      final payments = FakePaymentRepository();
      final checkout = FakeCheckoutGateway()
        ..outcome = const CheckoutOutcome(CheckoutOutcomeKind.cancelled);
      final container = bookingContainer(
        bookings,
        payments: payments,
        checkout: checkout,
      );
      addTearDown(container.dispose);
      await tester.pumpWidget(
        UncontrolledProviderScope(
          container: container,
          child: const BostaurusApp(),
        ),
      );
      await tester.pumpAndSettle();
      container.read(routerProvider).go('/bookings/${booked.id}');
      await tester.pumpAndSettle();
      await tester.scrollUntilVisible(find.text('Pay Now'), 250);
      await tester.pumpAndSettle();
      await tester.tap(find.text('Pay Now'));
      await tester.pumpAndSettle();
      expect(find.text('Checkout cancelled. You may retry.'), findsOneWidget);
      expect(find.text('Retry checkout'), findsOneWidget);
      expect(payments.verifies, 0);
      expect(bookings.current.status, 'AWAITING_PAYMENT');
    });

    testWidgets(
      'confirmed booking offers both courier paths and requests pickup',
      (tester) async {
        final bookings = FakeBookingRepository()
          ..current = Booking(
            id: booked.id,
            bookingNumber: booked.bookingNumber,
            status: 'CONFIRMED',
            address: booked.address,
            zoneName: booked.zoneName,
            total: booked.total,
            createdAt: booked.createdAt,
            items: booked.items,
          );
        final logistics = FakeLogisticsRepository()
          ..state = const BookingLogistics(
            available: true,
            customerCourierAvailable: true,
            pickupAvailable: true,
            samples: [],
          );
        final container = bookingContainer(bookings, logistics: logistics);
        addTearDown(container.dispose);
        await tester.pumpWidget(
          UncontrolledProviderScope(
            container: container,
            child: const BostaurusApp(),
          ),
        );
        await tester.pumpAndSettle();
        container.read(routerProvider).go('/bookings/${booked.id}');
        await tester.pumpAndSettle();
        await tester.scrollUntilVisible(find.text('I arranged a courier'), 250);
        expect(find.text('I arranged a courier'), findsOneWidget);
        expect(find.text('Request Bostaurus pickup'), findsOneWidget);
        await tester.drag(find.byType(ListView), const Offset(0, -350));
        await tester.pumpAndSettle();
        await tester.tap(find.text('Request Bostaurus pickup'));
        await tester.pumpAndSettle();
        await tester.tap(find.text('Request pickup').last);
        await tester.pumpAndSettle();
        expect(logistics.pickupRequests, 1);
        expect(find.text('Pickup requested.'), findsOneWidget);
      },
    );
  }, skip: AppDemoScope.phase1Only);

  test(
    'logistics response exposes shipment and customer-safe sample status',
    () {
      final logistics = BookingLogistics.fromJson({
        'available': true,
        'customerArrangedCourierAvailable': true,
        'bostaurusPickupAvailable': false,
        'shipment': {
          'id': 'shipment-one',
          'flow': 'CUSTOMER_COURIER',
          'status': 'IN_TRANSIT',
          'courierProvider': 'Courier One',
          'trackingNumber': 'AWB12345',
          'samples': [
            {
              'id': 'sample-one',
              'sampleIdentifier': 'BST-SMP-1',
              'testName': 'Soil health',
              'sampleType': {'name': 'Soil'},
              'status': 'EXPECTED',
            },
          ],
        },
        'samples': [],
      });
      expect(logistics.shipment?.flowLabel, 'Customer-arranged courier');
      expect(logistics.shipment?.trackingNumber, 'AWB12345');
      expect(logistics.shipment?.samples.single.statusLabel, 'EXPECTED');
    },
  );
}

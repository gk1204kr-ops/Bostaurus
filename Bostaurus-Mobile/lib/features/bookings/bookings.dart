import 'dart:convert';
import 'dart:math';

import 'package:bostaurus_mobile/core/core.dart';
import 'package:bostaurus_mobile/features/catalogue/catalogue.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

enum BasketKind { test, package }

class BasketSelection {
  const BasketSelection({
    required this.kind,
    required this.id,
    required this.code,
    required this.name,
    required this.coveredTestCodes,
    this.price,
  });

  final BasketKind kind;
  final String id;
  final String code;
  final String name;
  final List<String> coveredTestCodes;
  final Price? price;

  factory BasketSelection.fromTest(LabTest test) => BasketSelection(
    kind: BasketKind.test,
    id: test.id,
    code: test.code,
    name: test.name,
    coveredTestCodes: [test.code],
    price: test.price,
  );

  factory BasketSelection.fromPackage(LabPackage package) => BasketSelection(
    kind: BasketKind.package,
    id: package.id,
    code: package.code,
    name: package.name,
    coveredTestCodes: package.tests.map((test) => test.code).toList(),
    price: package.price,
  );
}

class ReviewSelection {
  const ReviewSelection(this.selection, this.price, this.tests);
  final BasketSelection selection;
  final Price price;
  final List<LabTest> tests;
}

Price? reviewTotal(Iterable<ReviewSelection> selections) {
  String? currency;
  var cents = 0;
  var count = 0;
  for (final item in selections) {
    count++;
    final amount = amountCents(item.price.amount);
    if (amount == null ||
        (currency != null && currency != item.price.currency)) {
      return null;
    }
    currency = item.price.currency;
    cents += amount;
  }
  if (count == 0 || currency == null) return null;
  return Price(
    '${cents ~/ 100}.${(cents % 100).toString().padLeft(2, '0')}',
    currency,
  );
}

class BasketController extends StateNotifier<List<BasketSelection>> {
  BasketController() : super(const []);

  bool contains(BasketKind kind, String id) =>
      state.any((item) => item.kind == kind && item.id == id);

  void add(BasketSelection selection) {
    if (selection.id.isEmpty || selection.coveredTestCodes.isEmpty) {
      throw const ApiException(
        ApiErrorKind.validation,
        'This selection is not currently available.',
      );
    }
    if (contains(selection.kind, selection.id)) return;
    final covered = state.expand((item) => item.coveredTestCodes).toSet();
    if (selection.coveredTestCodes.any(covered.contains)) {
      throw const ApiException(
        ApiErrorKind.validation,
        'A selected package or test already includes one of these tests.',
      );
    }
    state = [...state, selection];
  }

  void remove(BasketKind kind, String id) {
    state = state.where((item) => item.kind != kind || item.id != id).toList();
  }

  void clear() => state = const [];
}

int? amountCents(String amount) {
  final match = RegExp(r'^([0-9]+)(?:\.([0-9]{1,2}))?$').firstMatch(amount);
  if (match == null) return null;
  final whole = int.tryParse(match.group(1)!);
  final decimals = match.group(2);
  final fraction = decimals == null
      ? 0
      : int.tryParse(decimals.padRight(2, '0'));
  if (whole == null || fraction == null) return null;
  return whole * 100 + fraction;
}

Price? estimatedTotal(Iterable<BasketSelection> selections) {
  String? currency;
  var cents = 0;
  var count = 0;
  for (final item in selections) {
    count++;
    final price = item.price;
    final amount = price == null ? null : amountCents(price.amount);
    if (price == null ||
        amount == null ||
        (currency != null && currency != price.currency)) {
      return null;
    }
    currency = price.currency;
    cents += amount;
  }
  if (count == 0 || currency == null) return null;
  return Price(
    '${cents ~/ 100}.${(cents % 100).toString().padLeft(2, '0')}',
    currency,
  );
}

String newIdempotencyKey() {
  final random = Random.secure();
  return base64Url.encode(List<int>.generate(24, (_) => random.nextInt(256)));
}

class BookingAddress {
  const BookingAddress({
    required this.recipientName,
    required this.addressLine1,
    required this.city,
    required this.state,
    required this.postalCode,
    this.addressLine2,
    this.phone,
    this.landmark,
    this.country,
  });
  final String recipientName;
  final String addressLine1;
  final String? addressLine2;
  final String city;
  final String state;
  final String postalCode;
  final String? phone;
  final String? landmark;
  final String? country;

  factory BookingAddress.fromJson(Object? value) {
    final data = asObject(value);
    return BookingAddress(
      recipientName: stringValue(data['recipientName']),
      addressLine1: stringValue(data['addressLine1']),
      addressLine2: optionalString(data['addressLine2']),
      city: stringValue(data['city']),
      state: stringValue(data['state']),
      postalCode: stringValue(data['postalCode']),
      phone: optionalString(data['phone']),
      landmark: optionalString(data['landmark']),
      country: optionalString(data['country']),
    );
  }

  String get display => [
    addressLine1,
    if (addressLine2 != null) addressLine2,
    city,
    state,
    postalCode,
  ].whereType<String>().where((part) => part.isNotEmpty).join(', ');
}

class BookedTest {
  const BookedTest({
    required this.id,
    required this.testName,
    required this.testCode,
    required this.definition,
    required this.unitPrice,
    this.sourcePackageId,
    this.sourcePackageName,
    this.sourcePackagePrice,
  });
  final String id;
  final String testName;
  final String testCode;
  final TestVersion definition;
  final Price unitPrice;
  final String? sourcePackageId;
  final String? sourcePackageName;
  final String? sourcePackagePrice;

  factory BookedTest.fromJson(Object? value) {
    final data = asObject(value);
    return BookedTest(
      id: stringValue(data['id']),
      testName: stringValue(data['testName']),
      testCode: stringValue(data['testCode']),
      definition: TestVersion.fromJson(data['definition']),
      unitPrice: Price(
        stringValue(data['unitPrice']),
        stringValue(data['currency']),
      ),
      sourcePackageId: optionalString(data['sourcePackageId']),
      sourcePackageName: optionalString(data['sourcePackageName']),
      sourcePackagePrice: optionalString(data['sourcePackagePrice']),
    );
  }
}

class Booking {
  const Booking({
    required this.id,
    required this.bookingNumber,
    required this.status,
    required this.address,
    required this.zoneName,
    required this.total,
    required this.createdAt,
    required this.items,
    this.reportStatus = 'LABORATORY_TESTING',
    this.reports = const [],
  });
  final String id;
  final String bookingNumber;
  final String status;
  final BookingAddress address;
  final String zoneName;
  final Price total;
  final DateTime createdAt;
  final List<BookedTest> items;
  final String reportStatus;
  final List<BookingReportSummary> reports;

  bool get cancellable => status == 'DRAFT' || status == 'AWAITING_PAYMENT';
  String get statusLabel => status.replaceAll('_', ' ');

  factory Booking.fromJson(Object? value) {
    final data = asObject(value);
    final zone = asObject(data['zone']);
    return Booking(
      id: stringValue(data['id']),
      bookingNumber: stringValue(data['bookingNumber']),
      status: stringValue(data['status']),
      address: BookingAddress.fromJson(data['address']),
      zoneName: stringValue(zone['name']),
      total: Price(stringValue(data['total']), stringValue(data['currency'])),
      createdAt: DateTime.parse(stringValue(data['createdAt'])),
      items: asList(data['items']).map(BookedTest.fromJson).toList(),
      reportStatus:
          optionalString(data['reportStatus']) ?? 'LABORATORY_TESTING',
      reports: data['reports'] is List
          ? asList(data['reports']).map(BookingReportSummary.fromJson).toList()
          : const [],
    );
  }
}

class BookingReportSummary {
  const BookingReportSummary({
    required this.id,
    required this.reportNumber,
    required this.version,
    required this.publishedAt,
    this.sampleAccession,
  });

  final String id;
  final String reportNumber;
  final int version;
  final DateTime publishedAt;
  final String? sampleAccession;

  factory BookingReportSummary.fromJson(Object? value) {
    final data = asObject(value);
    return BookingReportSummary(
      id: stringValue(data['id']),
      reportNumber: stringValue(data['reportNumber']),
      version: intValue(data['version']) ?? 1,
      publishedAt: DateTime.parse(stringValue(data['publishedAt'])),
      sampleAccession: optionalString(data['sampleAccession']),
    );
  }
}

class BookingPage {
  const BookingPage(this.items, this.page, this.pageSize, this.total);
  final List<Booking> items;
  final int page;
  final int pageSize;
  final int total;

  factory BookingPage.fromJson(Object? value) {
    final data = asObject(value);
    final pagination = asObject(data['pagination']);
    return BookingPage(
      asList(data['items']).map(Booking.fromJson).toList(),
      intValue(pagination['page']) ?? 1,
      intValue(pagination['pageSize']) ?? 20,
      intValue(pagination['total']) ?? 0,
    );
  }
}

abstract interface class BookingRepository {
  Future<Booking> create({
    required String addressId,
    required List<String> testIds,
    required List<String> packageIds,
    required String idempotencyKey,
  });
  Future<BookingPage> list({int page = 1});
  Future<Booking> detail(String id);
  Future<Booking> cancel(String id);
}

class ApiBookingRepository implements BookingRepository {
  ApiBookingRepository(this.api);
  final ApiClient api;

  @override
  Future<Booking> create({
    required String addressId,
    required List<String> testIds,
    required List<String> packageIds,
    required String idempotencyKey,
  }) async => Booking.fromJson(
    await api.post(
      '/bookings',
      auth: true,
      headers: {'Idempotency-Key': idempotencyKey},
      body: {
        'addressId': addressId,
        'testIds': testIds,
        'packageIds': packageIds,
      },
    ),
  );

  @override
  Future<BookingPage> list({int page = 1}) async => BookingPage.fromJson(
    await api.get('/bookings', auth: true, query: {'page': page}),
  );

  @override
  Future<Booking> detail(String id) async => Booking.fromJson(
    await api.get('/bookings/${Uri.encodeComponent(id)}', auth: true),
  );

  @override
  Future<Booking> cancel(String id) async => Booking.fromJson(
    await api.post('/bookings/${Uri.encodeComponent(id)}/cancel', auth: true),
  );
}

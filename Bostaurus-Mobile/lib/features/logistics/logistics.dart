import 'package:bostaurus_mobile/core/core.dart';

class LogisticsSample {
  const LogisticsSample({
    required this.id,
    required this.identifier,
    required this.testName,
    required this.sampleType,
    required this.status,
    this.requiredQuantity,
    this.quantityUnit,
    this.collectionRequirements,
    this.receivedAt,
    this.rejectionReason,
    this.accessionNumber,
  });

  final String id;
  final String identifier;
  final String testName;
  final String sampleType;
  final String status;
  final String? requiredQuantity;
  final String? quantityUnit;
  final String? collectionRequirements;
  final DateTime? receivedAt;
  final String? rejectionReason;
  final String? accessionNumber;

  factory LogisticsSample.fromJson(Object? value) {
    final data = asObject(value);
    final type = asObject(data['sampleType']);
    return LogisticsSample(
      id: stringValue(data['id']),
      identifier: stringValue(data['sampleIdentifier']),
      testName: stringValue(data['testName']),
      sampleType: stringValue(type['name']),
      status: stringValue(data['status']),
      requiredQuantity: optionalString(data['requiredQuantity']),
      quantityUnit: optionalString(data['quantityUnit']),
      collectionRequirements: optionalString(data['collectionRequirements']),
      receivedAt: optionalString(data['receivedAt']) == null
          ? null
          : DateTime.parse(stringValue(data['receivedAt'])),
      rejectionReason: optionalString(data['rejectionReason']),
      accessionNumber: optionalString(data['accessionNumber']),
    );
  }

  String get statusLabel => status.replaceAll('_', ' ');
}

class Shipment {
  const Shipment({
    required this.id,
    required this.flow,
    required this.status,
    required this.samples,
    this.courierProvider,
    this.trackingNumber,
    this.pickupReference,
    this.scheduledPickupAt,
    this.dispatchedAt,
  });

  final String id;
  final String flow;
  final String status;
  final String? courierProvider;
  final String? trackingNumber;
  final String? pickupReference;
  final DateTime? scheduledPickupAt;
  final DateTime? dispatchedAt;
  final List<LogisticsSample> samples;

  factory Shipment.fromJson(Object? value) {
    final data = asObject(value);
    DateTime? date(String key) => optionalString(data[key]) == null
        ? null
        : DateTime.parse(stringValue(data[key]));
    return Shipment(
      id: stringValue(data['id']),
      flow: stringValue(data['flow']),
      status: stringValue(data['status']),
      courierProvider: optionalString(data['courierProvider']),
      trackingNumber: optionalString(data['trackingNumber']),
      pickupReference: optionalString(data['pickupReference']),
      scheduledPickupAt: date('scheduledPickupAt'),
      dispatchedAt: date('dispatchedAt'),
      samples: asList(data['samples']).map(LogisticsSample.fromJson).toList(),
    );
  }

  String get statusLabel => status.replaceAll('_', ' ');
  String get flowLabel => flow == 'CUSTOMER_COURIER'
      ? 'Customer-arranged courier'
      : 'Bostaurus-arranged pickup';
}

class BookingLogistics {
  const BookingLogistics({
    required this.available,
    required this.customerCourierAvailable,
    required this.pickupAvailable,
    required this.samples,
    this.shipment,
  });

  final bool available;
  final bool customerCourierAvailable;
  final bool pickupAvailable;
  final Shipment? shipment;
  final List<LogisticsSample> samples;

  factory BookingLogistics.fromJson(Object? value) {
    final data = asObject(value);
    return BookingLogistics(
      available: data['available'] == true,
      customerCourierAvailable:
          data['customerArrangedCourierAvailable'] == true,
      pickupAvailable: data['bostaurusPickupAvailable'] == true,
      shipment: data['shipment'] == null
          ? null
          : Shipment.fromJson(data['shipment']),
      samples: asList(data['samples']).map(LogisticsSample.fromJson).toList(),
    );
  }
}

abstract interface class LogisticsRepository {
  Future<BookingLogistics> get(String bookingId);
  Future<Shipment> submitOwnCourier({
    required String bookingId,
    required String courierProvider,
    required String trackingNumber,
    required DateTime dispatchedAt,
    String? remarks,
  });
  Future<Shipment> requestPickup(String bookingId, {String? remarks});
}

class ApiLogisticsRepository implements LogisticsRepository {
  ApiLogisticsRepository(this.api);
  final ApiClient api;

  @override
  Future<BookingLogistics> get(String bookingId) async =>
      BookingLogistics.fromJson(
        await api.get(
          '/bookings/${Uri.encodeComponent(bookingId)}/logistics',
          auth: true,
        ),
      );

  @override
  Future<Shipment> submitOwnCourier({
    required String bookingId,
    required String courierProvider,
    required String trackingNumber,
    required DateTime dispatchedAt,
    String? remarks,
  }) async => Shipment.fromJson(
    await api.post(
      '/bookings/${Uri.encodeComponent(bookingId)}/logistics/own-courier',
      auth: true,
      body: {
        'courierProvider': courierProvider,
        'trackingNumber': trackingNumber,
        'dispatchedAt': dispatchedAt.toUtc().toIso8601String(),
        if (remarks?.trim().isNotEmpty == true) 'remarks': remarks!.trim(),
      },
    ),
  );

  @override
  Future<Shipment> requestPickup(String bookingId, {String? remarks}) async =>
      Shipment.fromJson(
        await api.post(
          '/bookings/${Uri.encodeComponent(bookingId)}/logistics/pickup',
          auth: true,
          body: {
            if (remarks?.trim().isNotEmpty == true) 'remarks': remarks!.trim(),
          },
        ),
      );
}

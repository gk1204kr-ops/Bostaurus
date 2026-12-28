import 'dart:async';

import 'package:bostaurus_mobile/core/core.dart';
import 'package:bostaurus_mobile/features/bookings/bookings.dart';
import 'package:bostaurus_mobile/features/catalogue/catalogue.dart';
import 'package:razorpay_flutter/razorpay_flutter.dart';

class PaymentAttempt {
  const PaymentAttempt({
    required this.id,
    required this.bookingId,
    required this.status,
    required this.provider,
    required this.amount,
    required this.createdAt,
    this.providerOrderId,
    this.providerPaymentId,
    this.failureCode,
    this.exception = false,
    this.verifiedAt,
  });
  final String id;
  final String bookingId;
  final String status;
  final String provider;
  final Price amount;
  final DateTime createdAt;
  final String? providerOrderId;
  final String? providerPaymentId;
  final String? failureCode;
  final bool exception;
  final DateTime? verifiedAt;

  String get statusLabel => switch (status) {
    'PAID' => 'Paid',
    'FAILED' => 'Failed',
    'CREATED' => 'Preparing order',
    _ => 'Pending',
  };

  factory PaymentAttempt.fromJson(Object? value) {
    final data = asObject(value);
    return PaymentAttempt(
      id: stringValue(data['id']),
      bookingId: stringValue(data['bookingId']),
      status: stringValue(data['status']),
      provider: stringValue(data['provider']),
      amount: Price(stringValue(data['amount']), stringValue(data['currency'])),
      createdAt: DateTime.parse(stringValue(data['createdAt'])),
      providerOrderId: optionalString(data['providerOrderId']),
      providerPaymentId: optionalString(data['providerPaymentId']),
      failureCode: optionalString(data['failureCode']),
      exception: boolValue(data['exception']),
      verifiedAt: data['verifiedAt'] == null
          ? null
          : DateTime.parse(stringValue(data['verifiedAt'])),
    );
  }
}

class CheckoutOrder {
  const CheckoutOrder({
    required this.key,
    required this.orderId,
    required this.amountMinor,
    required this.currency,
  });
  final String key;
  final String orderId;
  final int amountMinor;
  final String currency;

  factory CheckoutOrder.fromJson(Object? value) {
    final data = asObject(value);
    return CheckoutOrder(
      key: stringValue(data['key']),
      orderId: stringValue(data['orderId']),
      amountMinor: intValue(data['amountMinor']) ?? 0,
      currency: stringValue(data['currency']),
    );
  }
}

class PaymentOrderResult {
  const PaymentOrderResult(this.payment, this.checkout);
  final PaymentAttempt payment;
  final CheckoutOrder? checkout;

  factory PaymentOrderResult.fromJson(Object? value) {
    final data = asObject(value);
    return PaymentOrderResult(
      PaymentAttempt.fromJson(data['payment']),
      data['checkout'] == null
          ? null
          : CheckoutOrder.fromJson(data['checkout']),
    );
  }
}

abstract interface class PaymentRepository {
  Future<PaymentOrderResult> createOrder(
    String bookingId,
    String idempotencyKey,
  );
  Future<List<PaymentAttempt>> list(String bookingId);
  Future<PaymentAttempt> verify(
    String paymentId,
    String providerOrderId,
    String providerPaymentId,
    String signature,
  );
}

class ApiPaymentRepository implements PaymentRepository {
  ApiPaymentRepository(this.api);
  final ApiClient api;

  @override
  Future<PaymentOrderResult> createOrder(String bookingId, String key) async =>
      PaymentOrderResult.fromJson(
        await api.post(
          '/bookings/${Uri.encodeComponent(bookingId)}/payments',
          auth: true,
          body: <String, Object?>{},
          headers: {'Idempotency-Key': key},
        ),
      );

  @override
  Future<List<PaymentAttempt>> list(String bookingId) async => asList(
    await api.get(
      '/bookings/${Uri.encodeComponent(bookingId)}/payments',
      auth: true,
    ),
  ).map(PaymentAttempt.fromJson).toList();

  @override
  Future<PaymentAttempt> verify(
    String paymentId,
    String providerOrderId,
    String providerPaymentId,
    String signature,
  ) async => PaymentAttempt.fromJson(
    await api.post(
      '/payments/${Uri.encodeComponent(paymentId)}/verify',
      auth: true,
      body: {
        'providerOrderId': providerOrderId,
        'providerPaymentId': providerPaymentId,
        'signature': signature,
      },
    ),
  );
}

enum CheckoutOutcomeKind { success, failed, cancelled, pending }

class CheckoutOutcome {
  const CheckoutOutcome(
    this.kind, {
    this.orderId,
    this.paymentId,
    this.signature,
  });
  final CheckoutOutcomeKind kind;
  final String? orderId;
  final String? paymentId;
  final String? signature;
}

abstract interface class CheckoutGateway {
  Future<CheckoutOutcome> open(CheckoutOrder order, Booking booking);
}

class RazorpayCheckoutGateway implements CheckoutGateway {
  @override
  Future<CheckoutOutcome> open(CheckoutOrder order, Booking booking) async {
    final razorpay = Razorpay();
    final result = Completer<CheckoutOutcome>();
    void complete(CheckoutOutcome value) {
      if (!result.isCompleted) result.complete(value);
    }

    razorpay.on(Razorpay.EVENT_PAYMENT_SUCCESS, (
      PaymentSuccessResponse response,
    ) {
      if (response.paymentId == null ||
          response.orderId == null ||
          response.signature == null) {
        complete(const CheckoutOutcome(CheckoutOutcomeKind.pending));
      } else {
        complete(
          CheckoutOutcome(
            CheckoutOutcomeKind.success,
            orderId: response.orderId,
            paymentId: response.paymentId,
            signature: response.signature,
          ),
        );
      }
    });
    razorpay.on(Razorpay.EVENT_PAYMENT_ERROR, (
      PaymentFailureResponse response,
    ) {
      complete(
        CheckoutOutcome(
          response.code == Razorpay.PAYMENT_CANCELLED
              ? CheckoutOutcomeKind.cancelled
              : CheckoutOutcomeKind.failed,
        ),
      );
    });
    razorpay.on(Razorpay.EVENT_EXTERNAL_WALLET, (
      ExternalWalletResponse response,
    ) {
      complete(const CheckoutOutcome(CheckoutOutcomeKind.pending));
    });
    try {
      razorpay.open({
        'key': order.key,
        'order_id': order.orderId,
        'amount': order.amountMinor,
        'currency': order.currency,
        'name': 'Bostaurus Lab',
        'description': booking.bookingNumber,
      });
      return await result.future.timeout(
        const Duration(minutes: 10),
        onTimeout: () => const CheckoutOutcome(CheckoutOutcomeKind.pending),
      );
    } finally {
      razorpay.clear();
    }
  }
}

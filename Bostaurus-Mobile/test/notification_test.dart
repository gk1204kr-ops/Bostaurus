import 'package:bostaurus_mobile/features/notifications/notifications.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('notification parser retains unread state and safe deep link', () {
    final notification = CustomerNotification.fromJson({
      'id': 'notification-one',
      'type': 'REPORT_PUBLISHED',
      'title': 'Report ready',
      'body': 'Your report is available.',
      'metadata': {'path': '/reports/report-one'},
      'readAt': null,
      'createdAt': '2026-09-28T12:00:00.000Z',
    });
    expect(notification.unread, isTrue);
    expect(safeNotificationPath(notification.path), '/reports/report-one');
  });

  test('notification deep links reject external and unsupported paths', () {
    expect(safeNotificationPath('https://attacker.test/bookings/one'), isNull);
    expect(safeNotificationPath('//attacker.test/reports/one'), isNull);
    expect(safeNotificationPath('/admin/reports/one'), isNull);
    expect(safeNotificationPath('/bookings/one?token=secret'), isNull);
    expect(
      safeNotificationPath('/bookings/booking_one-2'),
      '/bookings/booking_one-2',
    );
  });
}

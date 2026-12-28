import 'package:bostaurus_mobile/core/core.dart';

class CustomerNotification {
  const CustomerNotification({
    required this.id,
    required this.type,
    required this.title,
    required this.body,
    required this.createdAt,
    this.path,
    this.readAt,
  });
  final String id;
  final String type;
  final String title;
  final String body;
  final String? path;
  final DateTime createdAt;
  final DateTime? readAt;
  bool get unread => readAt == null;

  factory CustomerNotification.fromJson(Object? value) {
    final data = asObject(value);
    final metadata = data['metadata'] == null
        ? <String, Object?>{}
        : asObject(data['metadata']);
    final rawCreated = optionalString(data['createdAt']);
    return CustomerNotification(
      id: stringValue(data['id']),
      type: stringValue(data['type']),
      title: stringValue(data['title']),
      body: stringValue(data['body']),
      path: optionalString(metadata['path']),
      createdAt:
          DateTime.tryParse(rawCreated ?? '') ??
          DateTime.fromMillisecondsSinceEpoch(0),
      readAt: DateTime.tryParse(optionalString(data['readAt']) ?? ''),
    );
  }
}

class NotificationPage {
  const NotificationPage(
    this.items,
    this.page,
    this.pageSize,
    this.total,
    this.unread,
  );
  final List<CustomerNotification> items;
  final int page;
  final int pageSize;
  final int total;
  final int unread;
}

abstract interface class NotificationRepository {
  Future<NotificationPage> list({int page = 1});
  Future<CustomerNotification> markRead(String id);
  Future<int> markAllRead();
  Future<String> registerDevice(String token, String platform);
  Future<void> revokeDevice(String id);
}

class ApiNotificationRepository implements NotificationRepository {
  ApiNotificationRepository(this.api);
  final ApiClient api;

  @override
  Future<NotificationPage> list({int page = 1}) async {
    final data = asObject(
      await api.get(
        '/notifications',
        query: {'page': page, 'pageSize': 20},
        auth: true,
      ),
    );
    return NotificationPage(
      asList(
        data['items'],
      ).map(CustomerNotification.fromJson).toList(growable: false),
      intValue(data['page']) ?? page,
      intValue(data['pageSize']) ?? 20,
      intValue(data['total']) ?? 0,
      intValue(data['unread']) ?? 0,
    );
  }

  @override
  Future<CustomerNotification> markRead(String id) async =>
      CustomerNotification.fromJson(
        await api.patch('/notifications/$id/read', auth: true),
      );

  @override
  Future<int> markAllRead() async =>
      intValue(
        asObject(
          await api.post('/notifications/read-all', auth: true),
        )['updated'],
      ) ??
      0;

  @override
  Future<String> registerDevice(String token, String platform) async =>
      stringValue(
        asObject(
          await api.post(
            '/notifications/devices',
            body: {'token': token, 'platform': platform},
            auth: true,
          ),
        )['id'],
      );

  @override
  Future<void> revokeDevice(String id) async {
    await api.delete('/notifications/devices/$id', auth: true);
  }
}

String? safeNotificationPath(String? value) {
  if (value == null) return null;
  final uri = Uri.tryParse(value);
  if (uri == null ||
      uri.hasAuthority ||
      uri.hasScheme ||
      uri.query.isNotEmpty ||
      uri.fragment.isNotEmpty) {
    return null;
  }
  return RegExp(r'^/(bookings|reports)/[A-Za-z0-9_-]+$').hasMatch(uri.path)
      ? uri.path
      : null;
}

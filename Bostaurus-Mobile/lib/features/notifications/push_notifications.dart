import 'dart:async';
import 'dart:io';

import 'package:bostaurus_mobile/core/core.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import 'notifications.dart';

FirebaseOptions firebaseOptions(AppConfig config) => FirebaseOptions(
  apiKey: config.firebaseApiKey,
  appId: config.firebaseAppId,
  messagingSenderId: config.firebaseSenderId,
  projectId: config.firebaseProjectId,
);

@pragma('vm:entry-point')
Future<void> firebaseMessagingBackgroundHandler(RemoteMessage message) async {
  final config = AppConfig.fromEnvironment();
  if (!config.fcmEnabled) return;
  if (Firebase.apps.isEmpty) {
    await Firebase.initializeApp(options: firebaseOptions(config));
  }
}

void configurePushBackgroundHandler() {
  const enabled = bool.fromEnvironment('FCM_ENABLED');
  if (enabled) {
    FirebaseMessaging.onBackgroundMessage(firebaseMessagingBackgroundHandler);
  }
}

class PushCoordinator {
  PushCoordinator({
    required this.config,
    required this.notifications,
    required this.onOpen,
    required this.onForeground,
  });
  final AppConfig config;
  final NotificationRepository notifications;
  final void Function(String path) onOpen;
  final VoidCallback onForeground;
  final _storage = const FlutterSecureStorage();
  static const _deviceIdKey = 'notification_device_registration_id';
  StreamSubscription<String>? _tokenSubscription;
  StreamSubscription<RemoteMessage>? _messageSubscription;
  StreamSubscription<RemoteMessage>? _openSubscription;
  bool _initialized = false;
  bool _authenticated = false;

  Future<void> sync() async {
    _authenticated = true;
    if (!config.fcmEnabled ||
        kIsWeb ||
        (!Platform.isAndroid && !Platform.isIOS)) {
      return;
    }
    if (!_initialized) {
      if (Firebase.apps.isEmpty) {
        await Firebase.initializeApp(options: firebaseOptions(config));
      }
      final messaging = FirebaseMessaging.instance;
      await messaging.requestPermission(alert: true, badge: true, sound: true);
      _tokenSubscription = messaging.onTokenRefresh.listen((token) {
        if (_authenticated) unawaited(_register(token));
      });
      _messageSubscription = FirebaseMessaging.onMessage.listen(
        (_) => onForeground(),
      );
      _openSubscription = FirebaseMessaging.onMessageOpenedApp.listen(_open);
      final initial = await messaging.getInitialMessage();
      if (initial != null) _open(initial);
      _initialized = true;
    }
    final token = await FirebaseMessaging.instance.getToken();
    if (token != null && token.isNotEmpty) await _register(token);
  }

  Future<void> _register(String token) async {
    final platform = Platform.isIOS ? 'IOS' : 'ANDROID';
    final id = await notifications.registerDevice(token, platform);
    if (id.isNotEmpty) await _storage.write(key: _deviceIdKey, value: id);
  }

  void _open(RemoteMessage message) {
    final path = safeNotificationPath(message.data['path']);
    if (path != null) onOpen(path);
  }

  Future<void> revokeCurrent() async {
    _authenticated = false;
    final id = await _storage.read(key: _deviceIdKey);
    if (id == null) return;
    try {
      await notifications.revokeDevice(id);
    } finally {
      await _storage.delete(key: _deviceIdKey);
    }
  }

  void dispose() {
    _tokenSubscription?.cancel();
    _messageSubscription?.cancel();
    _openSubscription?.cancel();
  }
}

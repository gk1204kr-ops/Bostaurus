import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'app.dart';
import 'features/notifications/push_notifications.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  configurePushBackgroundHandler();
  runApp(const ProviderScope(child: BostaurusApp()));
}

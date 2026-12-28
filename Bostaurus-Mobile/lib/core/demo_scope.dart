/// Legacy presentation flag retained for compatibility with old demo tests.
abstract final class AppDemoScope {
  static const phase = int.fromEnvironment(
    'CLIENT_DEMO_PHASE',
    defaultValue: 0,
  );
  static const phase1Only = phase == 1;
}

import 'dart:async';
import 'dart:typed_data';

import 'package:bostaurus_mobile/core/core.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import 'fakes.dart';

Response<Object?> ok(RequestOptions options, Object? data) => Response<Object?>(
  requestOptions: options,
  statusCode: 200,
  data: {'success': true, 'data': data},
);

void unauthorized(RequestOptions options, RequestInterceptorHandler handler) {
  handler.reject(
    DioException(
      requestOptions: options,
      response: Response<Object?>(
        requestOptions: options,
        statusCode: 401,
        data: {
          'success': false,
          'error': {
            'code': 'AUTHENTICATION_REQUIRED',
            'message': 'Unauthorized',
          },
        },
      ),
    ),
  );
}

Dio mockDio(void Function(RequestOptions, RequestInterceptorHandler) action) {
  final dio = Dio(BaseOptions(baseUrl: 'https://test.invalid/api/v1'));
  dio.interceptors.add(InterceptorsWrapper(onRequest: action));
  return dio;
}

void main() {
  test('authenticated PDF download returns raw bytes', () async {
    final store = MemoryTokenStore()
      ..session = const TokenSession('access', 'refresh');
    final dio = mockDio((options, handler) {
      expect(options.headers['Authorization'], 'Bearer access');
      expect(options.responseType, ResponseType.bytes);
      handler.resolve(
        Response<List<int>>(
          requestOptions: options,
          statusCode: 200,
          data: <int>[37, 80, 68, 70, 45],
        ),
      );
    });
    final api = ApiClient(
      baseUrl: 'https://test.invalid',
      tokenStore: store,
      dio: dio,
    );
    expect(
      await api.download('/reports/report-one/download', auth: true),
      Uint8List.fromList([37, 80, 68, 70, 45]),
    );
  });

  test(
    'expired access token refreshes once and retries authenticated request',
    () async {
      final store = MemoryTokenStore()
        ..session = const TokenSession('old', 'refresh-old');
      var refreshCount = 0;
      var resourceCount = 0;
      final dio = mockDio((options, handler) {
        if (options.path == '/auth/mobile/refresh') {
          refreshCount++;
          handler.resolve(
            ok(options, {'accessToken': 'new', 'refreshToken': 'refresh-new'}),
          );
        } else {
          resourceCount++;
          if (options.headers['Authorization'] == 'Bearer old') {
            unauthorized(options, handler);
          } else {
            handler.resolve(ok(options, {'id': 'c1'}));
          }
        }
      });
      final api = ApiClient(
        baseUrl: 'https://test.invalid',
        tokenStore: store,
        dio: dio,
      );
      final data = asObject(await api.get('/auth/customer/me', auth: true));
      expect(data['id'], 'c1');
      expect(refreshCount, 1);
      expect(resourceCount, 2);
      expect((await store.read())?.refreshToken, 'refresh-new');
    },
  );

  test('simultaneous 401 responses share one refresh', () async {
    final store = MemoryTokenStore()
      ..session = const TokenSession('old', 'refresh-old');
    final releaseRefresh = Completer<void>();
    var refreshCount = 0;
    final dio = mockDio((options, handler) {
      if (options.path == '/auth/mobile/refresh') {
        refreshCount++;
        releaseRefresh.future.then(
          (_) => handler.resolve(
            ok(options, {'accessToken': 'new', 'refreshToken': 'refresh-new'}),
          ),
        );
      } else if (options.headers['Authorization'] == 'Bearer old') {
        unauthorized(options, handler);
      } else {
        handler.resolve(ok(options, {'id': options.path}));
      }
    });
    final api = ApiClient(
      baseUrl: 'https://test.invalid',
      tokenStore: store,
      dio: dio,
    );
    final first = api.get('/a', auth: true);
    final second = api.get('/b', auth: true);
    await Future<void>.delayed(const Duration(milliseconds: 20));
    releaseRefresh.complete();
    await Future.wait([first, second]);
    expect(refreshCount, 1);
  });

  test('invalid refresh clears local tokens', () async {
    final store = MemoryTokenStore()
      ..session = const TokenSession('old', 'refresh-old');
    final dio = mockDio((options, handler) => unauthorized(options, handler));
    final api = ApiClient(
      baseUrl: 'https://test.invalid',
      tokenStore: store,
      dio: dio,
    );
    await expectLater(
      api.get('/auth/customer/me', auth: true),
      throwsA(
        isA<ApiException>().having(
          (e) => e.kind,
          'kind',
          ApiErrorKind.invalidSession,
        ),
      ),
    );
    expect(await store.read(), isNull);
    expect(store.clearCount, 1);
  });

  test('network failure during refresh retains credentials', () async {
    final store = MemoryTokenStore()
      ..session = const TokenSession('old', 'refresh-old');
    final dio = mockDio((options, handler) {
      if (options.path == '/auth/mobile/refresh') {
        handler.reject(
          DioException(
            requestOptions: options,
            type: DioExceptionType.connectionError,
          ),
        );
      } else {
        unauthorized(options, handler);
      }
    });
    final api = ApiClient(
      baseUrl: 'https://test.invalid',
      tokenStore: store,
      dio: dio,
    );
    await expectLater(
      api.get('/auth/customer/me', auth: true),
      throwsA(
        isA<ApiException>().having((e) => e.kind, 'kind', ApiErrorKind.network),
      ),
    );
    expect((await store.read())?.accessToken, 'old');
  });

  test('logout during refresh cannot restore stale tokens', () async {
    final store = MemoryTokenStore()
      ..session = const TokenSession('old', 'refresh-old');
    final release = Completer<void>();
    final dio = mockDio((options, handler) {
      if (options.path == '/auth/mobile/refresh') {
        release.future.then(
          (_) => handler.resolve(
            ok(options, {'accessToken': 'new', 'refreshToken': 'refresh-new'}),
          ),
        );
      } else {
        unauthorized(options, handler);
      }
    });
    final api = ApiClient(
      baseUrl: 'https://test.invalid',
      tokenStore: store,
      dio: dio,
    );
    final request = api.get('/auth/customer/me', auth: true);
    await Future<void>.delayed(const Duration(milliseconds: 20));
    await api.clearSession();
    release.complete();
    await expectLater(request, throwsA(isA<ApiException>()));
    expect(await store.read(), isNull);
  });
}

import 'dart:async';
import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

class AppConfig {
  const AppConfig._(
    this.environment,
    this.baseUrl,
    this.fcmEnabled,
    this.firebaseApiKey,
    this.firebaseAppId,
    this.firebaseSenderId,
    this.firebaseProjectId,
  );

  final String environment;
  final String baseUrl;
  final bool fcmEnabled;
  final String firebaseApiKey;
  final String firebaseAppId;
  final String firebaseSenderId;
  final String firebaseProjectId;

  static AppConfig fromEnvironment() {
    const environment = String.fromEnvironment(
      'APP_ENV',
      defaultValue: 'development',
    );
    const supplied = String.fromEnvironment('API_BASE_URL');
    final fallback = !kIsWeb && Platform.isAndroid
        ? 'http://10.0.2.2:3000'
        : 'http://localhost:3000';
    final baseUrl = (supplied.isEmpty ? fallback : supplied).replaceAll(
      RegExp(r'/$'),
      '',
    );
    final uri = Uri.tryParse(baseUrl);
    if (uri == null ||
        !uri.hasAuthority ||
        !['http', 'https'].contains(uri.scheme)) {
      throw StateError('API_BASE_URL must be an absolute HTTP URL.');
    }
    if (environment == 'production' && uri.scheme != 'https') {
      throw StateError('Production API_BASE_URL must use HTTPS.');
    }
    const fcmEnabled = bool.fromEnvironment('FCM_ENABLED');
    const firebaseApiKey = String.fromEnvironment('FIREBASE_API_KEY');
    const firebaseAppId = String.fromEnvironment('FIREBASE_APP_ID');
    const firebaseSenderId = String.fromEnvironment(
      'FIREBASE_MESSAGING_SENDER_ID',
    );
    const firebaseProjectId = String.fromEnvironment('FIREBASE_PROJECT_ID');
    if (fcmEnabled &&
        [
          firebaseApiKey,
          firebaseAppId,
          firebaseSenderId,
          firebaseProjectId,
        ].any((value) => value.isEmpty)) {
      throw StateError(
        'Firebase dart-defines are required when FCM_ENABLED=true.',
      );
    }
    return AppConfig._(
      environment,
      baseUrl,
      fcmEnabled,
      firebaseApiKey,
      firebaseAppId,
      firebaseSenderId,
      firebaseProjectId,
    );
  }
}

class TokenSession {
  const TokenSession(this.accessToken, this.refreshToken);

  final String accessToken;
  final String refreshToken;
}

abstract interface class TokenStore {
  Future<TokenSession?> read();
  Future<void> write(TokenSession session);
  Future<void> clear();
}

class SecureTokenStore implements TokenStore {
  SecureTokenStore([FlutterSecureStorage? storage])
    : _storage = storage ?? const FlutterSecureStorage();

  final FlutterSecureStorage _storage;
  static const _accessKey = 'customer_access_token';
  static const _refreshKey = 'customer_refresh_token';

  @override
  Future<TokenSession?> read() async {
    final access = await _storage.read(key: _accessKey);
    final refresh = await _storage.read(key: _refreshKey);
    if (access == null || refresh == null) return null;
    return TokenSession(access, refresh);
  }

  @override
  Future<void> write(TokenSession session) async {
    await _storage.write(key: _accessKey, value: session.accessToken);
    await _storage.write(key: _refreshKey, value: session.refreshToken);
  }

  @override
  Future<void> clear() async {
    await _storage.delete(key: _accessKey);
    await _storage.delete(key: _refreshKey);
  }
}

enum ApiErrorKind {
  network,
  unauthorized,
  invalidSession,
  rateLimit,
  validation,
  server,
  other,
}

class ApiException implements Exception {
  const ApiException(this.kind, this.message, {this.code});

  final ApiErrorKind kind;
  final String message;
  final String? code;

  @override
  String toString() => message;
}

Map<String, Object?> asObject(Object? value) {
  if (value is Map<String, Object?>) return value;
  if (value is Map) {
    return value.map((key, value) => MapEntry(key.toString(), value));
  }
  throw const FormatException('Expected object');
}

List<Object?> asList(Object? value) {
  if (value is List) return value.cast<Object?>();
  throw const FormatException('Expected list');
}

String stringValue(Object? value) => value is String ? value : '';
String? optionalString(Object? value) => value is String ? value : null;
bool boolValue(Object? value) => value == true;
int? intValue(Object? value) => value is num ? value.toInt() : null;

class ApiClient {
  ApiClient({
    required String baseUrl,
    required TokenStore tokenStore,
    Dio? dio,
    this.onSessionInvalid,
  }) : _store = tokenStore,
       _dio =
           dio ??
           Dio(
             BaseOptions(
               baseUrl: '$baseUrl/api/v1',
               connectTimeout: const Duration(seconds: 12),
               receiveTimeout: const Duration(seconds: 20),
               sendTimeout: const Duration(seconds: 20),
               headers: {'Accept': 'application/json'},
             ),
           );

  final TokenStore _store;
  final Dio _dio;
  VoidCallback? onSessionInvalid;
  Future<TokenSession>? _refreshing;
  int _generation = 0;

  Future<TokenSession?> readSession() => _store.read();

  Future<void> setSession(TokenSession session) async {
    _generation++;
    await _store.write(session);
  }

  Future<void> clearSession() async {
    _generation++;
    await _store.clear();
    onSessionInvalid?.call();
  }

  Future<Object?> get(
    String path, {
    Map<String, Object?>? query,
    bool auth = false,
    CancelToken? cancelToken,
  }) =>
      request('GET', path, query: query, auth: auth, cancelToken: cancelToken);

  Future<Object?> post(
    String path, {
    Object? body,
    bool auth = false,
    Map<String, String>? headers,
  }) => request('POST', path, body: body, auth: auth, headers: headers);

  Future<Object?> patch(String path, {Object? body, bool auth = false}) =>
      request('PATCH', path, body: body, auth: auth);

  Future<Object?> delete(String path, {bool auth = false}) =>
      request('DELETE', path, auth: auth);

  Future<Object?> request(
    String method,
    String path, {
    Object? body,
    Map<String, Object?>? query,
    bool auth = false,
    CancelToken? cancelToken,
    Map<String, String>? headers,
  }) async {
    TokenSession? session;
    if (auth) {
      session = await _store.read();
      if (session == null) {
        throw const ApiException(
          ApiErrorKind.unauthorized,
          'Please sign in to continue.',
        );
      }
    }
    final generation = _generation;
    try {
      return await _send(
        method,
        path,
        body,
        query,
        session?.accessToken,
        cancelToken,
        headers,
      );
    } on ApiException catch (error) {
      if (!auth || error.kind != ApiErrorKind.unauthorized) rethrow;
      final renewed = await _refreshOnce(session!);
      if (_generation != generation) {
        throw const ApiException(
          ApiErrorKind.invalidSession,
          'Your session has ended. Please sign in again.',
        );
      }
      try {
        return await _send(
          method,
          path,
          body,
          query,
          renewed.accessToken,
          cancelToken,
          headers,
        );
      } on ApiException catch (retryError) {
        if (retryError.kind == ApiErrorKind.unauthorized &&
            _generation == generation) {
          await clearSession();
          throw const ApiException(
            ApiErrorKind.invalidSession,
            'Your session has ended. Please sign in again.',
          );
        }
        rethrow;
      }
    }
  }

  Future<Uint8List> download(String path, {bool auth = false}) async {
    TokenSession? session;
    if (auth) {
      session = await _store.read();
      if (session == null) {
        throw const ApiException(
          ApiErrorKind.unauthorized,
          'Please sign in to continue.',
        );
      }
    }
    final generation = _generation;
    try {
      return await _sendBytes(path, session?.accessToken);
    } on ApiException catch (error) {
      if (!auth || error.kind != ApiErrorKind.unauthorized) rethrow;
      final renewed = await _refreshOnce(session!);
      if (_generation != generation) {
        throw const ApiException(
          ApiErrorKind.invalidSession,
          'Your session has ended. Please sign in again.',
        );
      }
      try {
        return await _sendBytes(path, renewed.accessToken);
      } on ApiException catch (retryError) {
        if (retryError.kind == ApiErrorKind.unauthorized &&
            _generation == generation) {
          await clearSession();
          throw const ApiException(
            ApiErrorKind.invalidSession,
            'Your session has ended. Please sign in again.',
          );
        }
        rethrow;
      }
    }
  }

  Future<Uint8List> _sendBytes(String path, String? access) async {
    try {
      final response = await _dio.get<List<int>>(
        path,
        options: Options(
          responseType: ResponseType.bytes,
          headers: {
            'Accept': 'application/pdf',
            if (access != null) 'Authorization': 'Bearer $access',
          },
        ),
      );
      final data = response.data;
      if (data == null || data.isEmpty) {
        throw const ApiException(
          ApiErrorKind.server,
          'The report file was empty.',
        );
      }
      return Uint8List.fromList(data);
    } on DioException catch (error) {
      throw _dioError(error);
    }
  }

  Future<Object?> _send(
    String method,
    String path,
    Object? body,
    Map<String, Object?>? query,
    String? access,
    CancelToken? cancelToken,
    Map<String, String>? headers,
  ) async {
    try {
      final response = await _dio.request<Object?>(
        path,
        data: body is FormData ? body.clone() : body,
        queryParameters: query,
        cancelToken: cancelToken,
        options: Options(
          method: method,
          headers: {
            ...?headers,
            if (access != null) 'Authorization': 'Bearer $access',
          },
        ),
      );
      final envelope = asObject(response.data);
      if (envelope['success'] != true) {
        throw _responseError(response.statusCode, envelope);
      }
      return envelope['data'];
    } on DioException catch (error) {
      throw _dioError(error);
    } on FormatException {
      throw const ApiException(
        ApiErrorKind.server,
        'The server sent an unexpected response.',
      );
    }
  }

  Future<TokenSession> _refreshOnce(TokenSession failedSession) async {
    final existing = _refreshing;
    if (existing != null) return existing;
    final operation = _refresh(failedSession);
    _refreshing = operation;
    try {
      return await operation;
    } finally {
      if (identical(_refreshing, operation)) _refreshing = null;
    }
  }

  Future<TokenSession> _refresh(TokenSession failedSession) async {
    final generation = _generation;
    final current = await _store.read();
    if (current == null) {
      throw const ApiException(
        ApiErrorKind.invalidSession,
        'Your session has ended. Please sign in again.',
      );
    }
    if (current.accessToken != failedSession.accessToken) return current;
    try {
      final data = await _send(
        'POST',
        '/auth/mobile/refresh',
        {'refreshToken': current.refreshToken},
        null,
        null,
        null,
        null,
      );
      if (_generation != generation) {
        throw const ApiException(
          ApiErrorKind.invalidSession,
          'Your session has ended. Please sign in again.',
        );
      }
      final tokens = asObject(data);
      final renewed = TokenSession(
        stringValue(tokens['accessToken']),
        stringValue(tokens['refreshToken']),
      );
      if (renewed.accessToken.isEmpty || renewed.refreshToken.isEmpty) {
        throw const ApiException(
          ApiErrorKind.server,
          'The server sent an unexpected response.',
        );
      }
      await _store.write(renewed);
      if (_generation != generation) {
        await _store.clear();
        throw const ApiException(
          ApiErrorKind.invalidSession,
          'Your session has ended. Please sign in again.',
        );
      }
      return renewed;
    } on ApiException catch (error) {
      if (error.kind == ApiErrorKind.unauthorized ||
          error.kind == ApiErrorKind.invalidSession) {
        if (_generation == generation) await clearSession();
        throw const ApiException(
          ApiErrorKind.invalidSession,
          'Your session has ended. Please sign in again.',
        );
      }
      rethrow;
    }
  }

  ApiException _dioError(DioException error) {
    if (error.type == DioExceptionType.connectionTimeout ||
        error.type == DioExceptionType.receiveTimeout ||
        error.type == DioExceptionType.sendTimeout ||
        error.type == DioExceptionType.connectionError) {
      return const ApiException(
        ApiErrorKind.network,
        'Connection problem. Check your internet and try again.',
      );
    }
    if (error.type == DioExceptionType.cancel) {
      return const ApiException(ApiErrorKind.other, 'Request cancelled.');
    }
    final payload = error.response?.data;
    return _responseError(
      error.response?.statusCode,
      payload is Map ? asObject(payload) : {},
    );
  }

  ApiException _responseError(int? status, Map<String, Object?> envelope) {
    final error = envelope['error'] is Map
        ? asObject(envelope['error'])
        : <String, Object?>{};
    final code = optionalString(error['code']);
    if (status == 401) {
      return ApiException(
        ApiErrorKind.unauthorized,
        code == 'INVALID_CREDENTIALS'
            ? 'Invalid login ID or password.'
            : 'Please sign in again.',
        code: code,
      );
    }
    if (status == 429) {
      return ApiException(
        ApiErrorKind.rateLimit,
        'Too many attempts. Please wait and try again.',
        code: code,
      );
    }
    if (status == 400 || status == 422) {
      final message = switch (code) {
        'OTP_INVALID' ||
        'INVALID_OTP' => 'That code is incorrect. Please try again.',
        'OTP_EXPIRED' => 'That code has expired. Request a new one.',
        _ => stringValue(error['message']),
      };
      return ApiException(
        ApiErrorKind.validation,
        message.isEmpty ? 'Please check your details and try again.' : message,
        code: code,
      );
    }
    if (status == 409) {
      return ApiException(
        ApiErrorKind.validation,
        code == 'CONFLICT'
            ? 'This login ID, email, or phone is already in use.'
            : stringValue(error['message']),
        code: code,
      );
    }
    return ApiException(
      status != null && status >= 500
          ? ApiErrorKind.server
          : ApiErrorKind.other,
      status != null && status >= 500
          ? 'Service is temporarily unavailable. Please try again.'
          : 'Something went wrong. Please try again.',
      code: code,
    );
  }
}

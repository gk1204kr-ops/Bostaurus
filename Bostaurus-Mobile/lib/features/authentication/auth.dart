import 'dart:convert';
import 'package:bostaurus_mobile/core/core.dart';
import 'package:flutter/foundation.dart';

String? customerPasswordError(String value) {
  if (value.length < 12 ||
      value.length > 256 ||
      utf8.encode(value).length > 72) {
    return 'Use at least 12 characters and no more than 72 UTF-8 bytes.';
  }
  if (value.trim().isEmpty ||
      value.runes.toSet().length < 5 ||
      RegExp(
        r'^(password|admin|welcome|bostaurus|letmein|qwerty|123456)',
        caseSensitive: false,
      ).hasMatch(value)) {
    return 'Choose a stronger password that is not a common default.';
  }
  return null;
}

class EmailCodeDelivery {
  const EmailCodeDelivery({
    required this.email,
    this.emailSent,
    this.expiresInSeconds = 600,
    this.resendAfterSeconds = 60,
  });
  final String email;
  final bool? emailSent;
  final int expiresInSeconds;
  final int resendAfterSeconds;
  factory EmailCodeDelivery.fromJson(Object? value, String email) {
    final data = asObject(value);
    return EmailCodeDelivery(
      email: stringValue(data['email']).isEmpty
          ? email
          : stringValue(data['email']),
      emailSent: data['verificationEmailSent'] as bool?,
      expiresInSeconds: data['otpExpiresInSeconds'] is num
          ? (data['otpExpiresInSeconds'] as num).toInt()
          : 600,
      resendAfterSeconds: data['resendAfterSeconds'] is num
          ? (data['resendAfterSeconds'] as num).toInt()
          : 60,
    );
  }
}

class Customer {
  const Customer({
    required this.id,
    this.loginId,
    this.phone,
    this.fullName,
    this.email,
    this.photoUrl,
  });

  final String id;
  final String? loginId;
  final String? phone;
  final String? fullName;
  final String? email;
  final String? photoUrl;

  factory Customer.fromJson(Object? value) {
    final data = asObject(value);
    return Customer(
      id: stringValue(data['id']),
      loginId: optionalString(data['loginId']),
      phone: optionalString(data['phone']),
      fullName:
          optionalString(data['fullName']) ?? optionalString(data['name']),
      email: optionalString(data['email']),
      photoUrl: optionalString(data['photoUrl']),
    );
  }
}

class StaffUser {
  const StaffUser({
    required this.id,
    required this.name,
    required this.roles,
    required this.permissions,
    required this.zones,
    this.email,
    this.phone,
    this.globalZoneAccess = false,
  });

  final String id;
  final String name;
  final String? email;
  final String? phone;
  final List<String> roles;
  final List<String> permissions;
  final List<StaffZone> zones;
  final bool globalZoneAccess;

  factory StaffUser.fromJson(Object? value) {
    final data = asObject(value);
    return StaffUser(
      id: stringValue(data['id']),
      name: stringValue(data['name']),
      email: optionalString(data['email']),
      phone: optionalString(data['phone']),
      roles: asList(
        data['roles'],
      ).map(stringValue).where((value) => value.isNotEmpty).toList(),
      permissions: asList(
        data['permissions'],
      ).map(stringValue).where((value) => value.isNotEmpty).toList(),
      zones: asList(data['zones']).map(StaffZone.fromJson).toList(),
      globalZoneAccess: boolValue(data['globalZoneAccess']),
    );
  }

  bool can(String permission) => permissions.contains(permission);
}

class StaffZone {
  const StaffZone({required this.id, required this.code, required this.name});
  final String id;
  final String code;
  final String name;

  factory StaffZone.fromJson(Object? value) {
    final data = asObject(value);
    return StaffZone(
      id: stringValue(data['id']),
      code: stringValue(data['code']),
      name: stringValue(data['name']),
    );
  }
}

enum AccountKind { customer, staff }

class AuthIdentity {
  const AuthIdentity.customer(this.customer)
    : kind = AccountKind.customer,
      staff = null;
  const AuthIdentity.staff(this.staff)
    : kind = AccountKind.staff,
      customer = null;

  final AccountKind kind;
  final Customer? customer;
  final StaffUser? staff;

  factory AuthIdentity.fromJson(Object? value) {
    final data = asObject(value);
    return stringValue(data['accountType']) == 'STAFF'
        ? AuthIdentity.staff(StaffUser.fromJson(data))
        : AuthIdentity.customer(Customer.fromJson(data));
  }
}

class CustomerRegistration {
  const CustomerRegistration({
    required this.password,
    required this.fullName,
    required this.email,
  });
  final String password;
  final String fullName;
  final String email;

  Map<String, Object?> toJson() => {
    'password': password,
    'fullName': fullName,
    'email': email,
    'verificationMethod': 'EMAIL_OTP',
  };
}

abstract interface class AuthRepository {
  Future<AuthIdentity> login(
    String identifier,
    String password, {
    AccountKind? accountKind,
  });
  Future<EmailCodeDelivery> register(CustomerRegistration registration);
  Future<void> verifyEmail(String token, {String? email});
  Future<EmailCodeDelivery> resendVerification(String email);
  Future<EmailCodeDelivery> requestPasswordReset(String email);
  Future<void> resetPassword(String token, String password, {String? email});
  Future<void> requestOtp(String phone);
  Future<AuthIdentity> verifyOtp(String phone, String code);
  Future<AuthIdentity> currentIdentity();
  Future<void> logout();
  Future<bool> hasSession();
}

class ApiAuthRepository implements AuthRepository {
  ApiAuthRepository(this.api);
  final ApiClient api;

  @override
  Future<bool> hasSession() async => await api.readSession() != null;

  Future<AuthIdentity> _credentialResult(Object? value) async {
    final result = asObject(value);
    final tokens = asObject(result['tokens']);
    final access = stringValue(tokens['accessToken']);
    final refresh = stringValue(tokens['refreshToken']);
    if (access.isEmpty || refresh.isEmpty) {
      throw const ApiException(
        ApiErrorKind.server,
        'The server sent an unexpected response.',
      );
    }
    await api.setSession(TokenSession(access, refresh));
    return AuthIdentity.fromJson(result['principal']);
  }

  @override
  Future<AuthIdentity> login(
    String identifier,
    String password, {
    AccountKind? accountKind,
  }) => api
      .post(
        '/auth/mobile/login',
        body: {
          'identifier': identifier,
          'password': password,
          if (accountKind != null)
            'accountType': accountKind == AccountKind.staff
                ? 'STAFF'
                : 'CUSTOMER',
        },
      )
      .then(_credentialResult);

  @override
  Future<EmailCodeDelivery> register(CustomerRegistration registration) async {
    final result = asObject(
      await api.post('/auth/mobile/register', body: registration.toJson()),
    );
    return EmailCodeDelivery.fromJson(result, registration.email);
  }

  @override
  Future<void> verifyEmail(String token, {String? email}) async {
    await api.post(
      '/auth/mobile/verify-email',
      body: email == null ? {'token': token} : {'email': email, 'otp': token},
    );
  }

  @override
  Future<EmailCodeDelivery> resendVerification(String email) async {
    return EmailCodeDelivery.fromJson(
      await api.post(
        '/auth/mobile/resend-verification',
        body: {'email': email, 'verificationMethod': 'EMAIL_OTP'},
      ),
      email,
    );
  }

  @override
  Future<EmailCodeDelivery> requestPasswordReset(String email) async {
    return EmailCodeDelivery.fromJson(
      await api.post(
        '/auth/mobile/forgot-password',
        body: {'email': email, 'verificationMethod': 'EMAIL_OTP'},
      ),
      email,
    );
  }

  @override
  Future<void> resetPassword(
    String token,
    String password, {
    String? email,
  }) async {
    await api.post(
      '/auth/mobile/reset-password',
      body: email == null
          ? {'token': token, 'password': password}
          : {'email': email, 'otp': token, 'password': password},
    );
    await api.clearSession();
  }

  @override
  Future<void> requestOtp(String phone) async {
    await api.post('/auth/customer/otp/request', body: {'phone': phone});
  }

  @override
  Future<AuthIdentity> verifyOtp(String phone, String code) async {
    late final Map<String, Object?> result;
    try {
      result = asObject(
        await api.post(
          '/auth/customer/otp/verify',
          body: {'phone': phone, 'code': code},
        ),
      );
    } on ApiException catch (error) {
      if (error.kind == ApiErrorKind.unauthorized) {
        throw const ApiException(
          ApiErrorKind.validation,
          'Code invalid, expired, or attempts exhausted. Request a new code if needed.',
          code: 'INVALID_CREDENTIALS',
        );
      }
      rethrow;
    }
    final tokens = asObject(result['tokens']);
    final access = stringValue(tokens['accessToken']);
    final refresh = stringValue(tokens['refreshToken']);
    if (access.isEmpty || refresh.isEmpty) {
      throw const ApiException(
        ApiErrorKind.server,
        'The server sent an unexpected response.',
      );
    }
    await api.setSession(TokenSession(access, refresh));
    return AuthIdentity.customer(Customer.fromJson(result['customer']));
  }

  @override
  Future<AuthIdentity> currentIdentity() async =>
      AuthIdentity.fromJson(await api.get('/auth/mobile/me', auth: true));

  @override
  Future<void> logout() async {
    try {
      await api.post('/auth/mobile/logout', auth: true);
    } finally {
      await api.clearSession();
    }
  }
}

bool isValidPhone(String phone) {
  final compact = phone.trim().replaceAll(RegExp(r'[\s().-]'), '');
  return RegExp(r'^\+[1-9]\d{7,14}$').hasMatch(compact) ||
      RegExp(r'^\d{10}$').hasMatch(compact) ||
      RegExp(r'^0\d{10}$').hasMatch(compact) ||
      RegExp(r'^91\d{10}$').hasMatch(compact);
}

bool isValidIndianSubscriberNumber(String phone) =>
    RegExp(r'^[6-9]\d{9}$').hasMatch(phone.trim());

String indianSubscriberNumberToE164(String phone) {
  final subscriberNumber = phone.trim();
  if (!isValidIndianSubscriberNumber(subscriberNumber)) {
    throw const ApiException(
      ApiErrorKind.validation,
      'Enter a valid 10-digit Indian mobile number.',
    );
  }
  return '+91$subscriberNumber';
}

enum AuthStatus { loading, authenticated, unauthenticated, offline }

class AuthController extends ChangeNotifier {
  AuthController(this.repository);
  final AuthRepository repository;
  AuthStatus status = AuthStatus.loading;
  AuthIdentity? identity;
  String? pendingPhone;
  String? pendingEmail;
  EmailCodeDelivery? emailDelivery;
  DateTime? emailResendAt;
  DateTime? emailCodeExpiresAt;

  void _setEmailDelivery(EmailCodeDelivery delivery) {
    pendingEmail = delivery.email.trim().toLowerCase();
    emailDelivery = delivery;
    emailResendAt = DateTime.now().add(
      Duration(seconds: delivery.resendAfterSeconds),
    );
    emailCodeExpiresAt = DateTime.now().add(
      Duration(seconds: delivery.expiresInSeconds),
    );
  }

  String? errorMessage;
  bool busy = false;
  int _epoch = 0;
  Future<void> Function()? beforeLogout;

  Customer? get customer => identity?.customer;
  StaffUser? get staff => identity?.staff;
  bool get isStaff => identity?.kind == AccountKind.staff;

  Future<void> restore() async {
    final epoch = ++_epoch;
    status = AuthStatus.loading;
    errorMessage = null;
    notifyListeners();
    try {
      if (!await repository.hasSession()) {
        if (epoch == _epoch) {
          status = AuthStatus.unauthenticated;
          notifyListeners();
        }
        return;
      }
      final current = await repository.currentIdentity();
      if (epoch != _epoch) return;
      identity = current;
      status = AuthStatus.authenticated;
    } on ApiException catch (error) {
      if (epoch != _epoch) return;
      if (error.kind == ApiErrorKind.network ||
          error.kind == ApiErrorKind.server) {
        status = AuthStatus.offline;
        errorMessage = error.message;
      } else {
        status = AuthStatus.unauthenticated;
      }
    } catch (_) {
      if (epoch != _epoch) return;
      status = AuthStatus.offline;
      errorMessage = 'Could not restore your session. Please try again.';
    }
    if (epoch == _epoch) notifyListeners();
  }

  Future<void> login(
    String identifier,
    String password, {
    AccountKind? accountKind,
  }) async {
    if (busy) return;
    busy = true;
    notifyListeners();
    try {
      final result = await repository.login(
        identifier.trim(),
        password,
        accountKind: accountKind,
      );
      if (accountKind != null && result.kind != accountKind) {
        await repository.logout();
        throw ApiException(
          ApiErrorKind.validation,
          accountKind == AccountKind.customer
              ? 'This is a staff account. Choose Unified staff to sign in.'
              : 'This is a customer account. Choose Customer to sign in.',
        );
      }
      identity = result;
      status = AuthStatus.authenticated;
    } finally {
      busy = false;
      notifyListeners();
    }
  }

  Future<void> register(CustomerRegistration registration) async {
    busy = true;
    notifyListeners();
    try {
      _setEmailDelivery(await repository.register(registration));
    } finally {
      busy = false;
      notifyListeners();
    }
  }

  Future<void> verifyEmail(String token) async {
    busy = true;
    notifyListeners();
    try {
      await repository.verifyEmail(
        token,
        email: RegExp(r'^[0-9]{6}$').hasMatch(token) ? pendingEmail : null,
      );
    } finally {
      busy = false;
      notifyListeners();
    }
  }

  Future<void> resendVerification() async {
    final email = pendingEmail;
    if (email == null) return;
    busy = true;
    notifyListeners();
    try {
      _setEmailDelivery(await repository.resendVerification(email));
    } finally {
      busy = false;
      notifyListeners();
    }
  }

  Future<void> requestPasswordReset(String email) async {
    busy = true;
    notifyListeners();
    try {
      pendingEmail = email.trim().toLowerCase();
      _setEmailDelivery(await repository.requestPasswordReset(pendingEmail!));
    } finally {
      busy = false;
      notifyListeners();
    }
  }

  Future<void> resetPassword(String token, String password) async {
    busy = true;
    notifyListeners();
    try {
      await repository.resetPassword(
        token,
        password,
        email: RegExp(r'^[0-9]{6}$').hasMatch(token) ? pendingEmail : null,
      );
      await logout();
    } finally {
      busy = false;
      notifyListeners();
    }
  }

  Future<void> requestOtp(String phone) async {
    final normalized = phone.trim();
    if (!isValidPhone(normalized)) {
      throw const ApiException(
        ApiErrorKind.validation,
        'Enter a valid phone number with country code if needed.',
      );
    }
    busy = true;
    notifyListeners();
    try {
      await repository.requestOtp(normalized);
      pendingPhone = normalized;
    } finally {
      busy = false;
      notifyListeners();
    }
  }

  Future<void> verifyOtp(String code) async {
    final phone = pendingPhone;
    if (phone == null) {
      throw const ApiException(
        ApiErrorKind.validation,
        'Request a new code first.',
      );
    }
    busy = true;
    notifyListeners();
    try {
      identity = await repository.verifyOtp(phone, code.trim());
      status = AuthStatus.authenticated;
      pendingPhone = null;
    } finally {
      busy = false;
      notifyListeners();
    }
  }

  Future<void> logout() async {
    ++_epoch;
    try {
      await beforeLogout?.call();
    } catch (_) {
      // Push cleanup must never prevent session revocation.
    }
    try {
      await repository.logout();
    } catch (_) {
      // Local credentials are cleared by the repository even if offline.
    } finally {
      identity = null;
      pendingPhone = null;
      status = AuthStatus.unauthenticated;
      notifyListeners();
    }
  }

  void sessionInvalid() {
    ++_epoch;
    identity = null;
    status = AuthStatus.unauthenticated;
    notifyListeners();
  }

  void updateCustomer(Customer updated) {
    identity = AuthIdentity.customer(updated);
    notifyListeners();
  }
}

import 'package:bostaurus_mobile/core/core.dart';
import 'package:bostaurus_mobile/features/account/account.dart';
import 'package:bostaurus_mobile/features/authentication/auth.dart';
import 'package:bostaurus_mobile/features/catalogue/catalogue.dart';

class MemoryTokenStore implements TokenStore {
  TokenSession? session;
  int clearCount = 0;

  @override
  Future<TokenSession?> read() async => session;

  @override
  Future<void> write(TokenSession session) async {
    this.session = session;
  }

  @override
  Future<void> clear() async {
    session = null;
    clearCount++;
  }
}

class FakeAuthRepository implements AuthRepository {
  bool session = false;
  bool loggedOut = false;
  String? requestedPhone;
  String? verifiedCode;
  Object? currentError;
  String? loginIdentifier;
  String? loginPassword;
  Customer current = const Customer(
    id: 'c1',
    phone: '+919876543210',
    fullName: 'Customer',
  );

  @override
  Future<bool> hasSession() async => session;

  @override
  Future<AuthIdentity> currentIdentity() async {
    if (currentError != null) throw currentError!;
    return AuthIdentity.customer(current);
  }

  @override
  Future<AuthIdentity> login(
    String identifier,
    String password, {
    AccountKind? accountKind,
  }) async {
    loginIdentifier = identifier;
    loginPassword = password;
    session = true;
    return AuthIdentity.customer(current);
  }

  @override
  Future<EmailCodeDelivery> register(CustomerRegistration registration) async {
    current = Customer(
      id: 'c1',
      fullName: registration.fullName,
      email: registration.email,
    );
    return EmailCodeDelivery(email: registration.email, emailSent: true);
  }

  @override
  Future<void> verifyEmail(String token, {String? email}) async {}

  @override
  Future<EmailCodeDelivery> resendVerification(String email) async =>
      EmailCodeDelivery(email: email);

  @override
  Future<EmailCodeDelivery> requestPasswordReset(String email) async =>
      EmailCodeDelivery(email: email);

  @override
  Future<void> resetPassword(
    String token,
    String password, {
    String? email,
  }) async {}

  @override
  Future<void> requestOtp(String phone) async {
    requestedPhone = phone;
  }

  @override
  Future<AuthIdentity> verifyOtp(String phone, String code) async {
    verifiedCode = code;
    session = true;
    return AuthIdentity.customer(current);
  }

  @override
  Future<void> logout() async {
    session = false;
    loggedOut = true;
  }
}

class FakeCatalogueRepository implements CatalogueRepository {
  @override
  Future<List<Category>> categories() async => [];

  @override
  Future<List<LabTest>> tests({
    String? search,
    String? category,
    String? sampleType,
  }) async => [];

  @override
  Future<LabTest> test(String code) async =>
      LabTest(id: code, code: code, name: code);

  @override
  Future<List<LabPackage>> packages() async => [];

  @override
  Future<LabPackage> package(String code) async =>
      LabPackage(id: code, code: code, name: code, tests: []);
}

class FakeAccountRepository implements AccountRepository {
  final Customer customer = const Customer(id: 'c1', phone: '+919876543210');

  @override
  Future<Customer> profile() async => customer;

  @override
  Future<Customer> updateProfile(String fullName, String? email) async =>
      Customer(
        id: 'c1',
        phone: customer.phone,
        fullName: fullName,
        email: email,
      );

  @override
  Future<List<Address>> addresses() async => [];

  @override
  Future<Address> createAddress(AddressInput input) async => Address(
    id: 'a1',
    recipientName: input.recipientName,
    addressLine1: input.addressLine1,
    city: input.city,
    state: input.state,
    postalCode: input.postalCode,
  );

  @override
  Future<Address> updateAddress(String id, AddressInput input) async => Address(
    id: id,
    recipientName: input.recipientName,
    addressLine1: input.addressLine1,
    city: input.city,
    state: input.state,
    postalCode: input.postalCode,
  );

  @override
  Future<void> deleteAddress(String id) async {}

  @override
  Future<Address> setDefaultAddress(String id) async => const Address(
    id: 'a1',
    recipientName: 'A',
    addressLine1: 'Line',
    city: 'City',
    state: 'State',
    postalCode: '123456',
    isDefault: true,
  );

  @override
  Future<Serviceability> serviceability(String postalCode) async =>
      const Serviceability(serviceable: false);
}

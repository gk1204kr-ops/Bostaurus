import 'package:bostaurus_mobile/core/core.dart';
import 'package:bostaurus_mobile/features/authentication/auth.dart';

class Serviceability {
  const Serviceability({
    required this.serviceable,
    this.zoneName,
    this.customerArrangedCourier = false,
    this.bostaurusPickup = false,
  });

  final bool serviceable;
  final String? zoneName;
  final bool customerArrangedCourier;
  final bool bostaurusPickup;

  factory Serviceability.fromJson(Object? value) {
    final data = asObject(value);
    final zone = data['zone'] is Map
        ? asObject(data['zone'])
        : <String, Object?>{};
    final logistics = data['logistics'] is Map
        ? asObject(data['logistics'])
        : <String, Object?>{};
    return Serviceability(
      serviceable: boolValue(data['serviceable']),
      zoneName: optionalString(zone['name']),
      customerArrangedCourier: boolValue(logistics['customerArrangedCourier']),
      bostaurusPickup: boolValue(logistics['bostaurusPickup']),
    );
  }
}

class Address {
  const Address({
    required this.id,
    required this.recipientName,
    required this.addressLine1,
    required this.city,
    required this.state,
    required this.postalCode,
    this.label,
    this.phone,
    this.addressLine2,
    this.country,
    this.landmark,
    this.isDefault = false,
  });

  final String id;
  final String recipientName;
  final String addressLine1;
  final String city;
  final String state;
  final String postalCode;
  final String? label;
  final String? phone;
  final String? addressLine2;
  final String? country;
  final String? landmark;
  final bool isDefault;

  factory Address.fromJson(Object? value) {
    final data = asObject(value);
    return Address(
      id: stringValue(data['id']),
      recipientName: stringValue(data['recipientName']),
      addressLine1: stringValue(data['addressLine1']),
      city: stringValue(data['city']),
      state: stringValue(data['state']),
      postalCode: stringValue(data['postalCode']),
      label: optionalString(data['label']),
      phone: optionalString(data['phone']),
      addressLine2: optionalString(data['addressLine2']),
      country: optionalString(data['country']),
      landmark: optionalString(data['landmark']),
      isDefault: boolValue(data['isDefault']),
    );
  }
}

class AddressInput {
  const AddressInput({
    required this.recipientName,
    required this.addressLine1,
    required this.city,
    required this.state,
    required this.postalCode,
    this.label,
    this.phone,
    this.addressLine2,
    this.country,
    this.landmark,
    this.isDefault = false,
  });

  final String recipientName;
  final String addressLine1;
  final String city;
  final String state;
  final String postalCode;
  final String? label;
  final String? phone;
  final String? addressLine2;
  final String? country;
  final String? landmark;
  final bool isDefault;

  Map<String, Object?> toJson() => {
    'recipientName': recipientName,
    'addressLine1': addressLine1,
    'city': city,
    'state': state,
    'postalCode': postalCode,
    'label': label,
    'phone': phone,
    'addressLine2': addressLine2,
    if (country != null) 'country': country,
    'landmark': landmark,
    'isDefault': isDefault,
  };
}

abstract interface class AccountRepository {
  Future<Customer> profile();
  Future<Customer> updateProfile(String fullName, String? email);
  Future<List<Address>> addresses();
  Future<Address> createAddress(AddressInput input);
  Future<Address> updateAddress(String id, AddressInput input);
  Future<void> deleteAddress(String id);
  Future<Address> setDefaultAddress(String id);
  Future<Serviceability> serviceability(String postalCode);
}

class ApiAccountRepository implements AccountRepository {
  ApiAccountRepository(this.api);
  final ApiClient api;

  @override
  Future<Customer> profile() async =>
      Customer.fromJson(await api.get('/me/profile', auth: true));

  @override
  Future<Customer> updateProfile(String fullName, String? email) async =>
      Customer.fromJson(
        await api.patch(
          '/me/profile',
          auth: true,
          body: {'fullName': fullName, 'email': email},
        ),
      );

  @override
  Future<List<Address>> addresses() async => asList(
    await api.get('/me/addresses', auth: true),
  ).map(Address.fromJson).toList();

  @override
  Future<Address> createAddress(AddressInput input) async => Address.fromJson(
    await api.post('/me/addresses', auth: true, body: input.toJson()),
  );

  @override
  Future<Address> updateAddress(String id, AddressInput input) async =>
      Address.fromJson(
        await api.patch(
          '/me/addresses/${Uri.encodeComponent(id)}',
          auth: true,
          body: input.toJson(),
        ),
      );

  @override
  Future<void> deleteAddress(String id) async {
    await api.delete('/me/addresses/${Uri.encodeComponent(id)}', auth: true);
  }

  @override
  Future<Address> setDefaultAddress(String id) async => Address.fromJson(
    await api.post(
      '/me/addresses/${Uri.encodeComponent(id)}/default',
      auth: true,
    ),
  );

  @override
  Future<Serviceability> serviceability(String postalCode) async =>
      Serviceability.fromJson(
        await api.get('/serviceability', query: {'postalCode': postalCode}),
      );
}

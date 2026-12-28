import 'package:bostaurus_mobile/features/account/account.dart';
import 'package:bostaurus_mobile/features/catalogue/catalogue.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('published catalogue model parses version, parameters and price', () {
    final item = LabTest.fromJson({
      'code': 'SOIL-01',
      'name': 'Soil analysis',
      'category': {'code': 'SOIL', 'name': 'Soil'},
      'currentPrice': {'amount': '250.00', 'currency': 'INR'},
      'versions': [
        {
          'description': 'Published method',
          'sampleType': {'code': 'SOIL', 'name': 'Soil sample'},
          'sampleQuantity': '500',
          'sampleQuantityUnit': 'g',
          'turnaroundHours': 48,
          'parameters': [
            {
              'name': 'pH',
              'unit': null,
              'referenceMin': '6.0',
              'referenceMax': '7.5',
            },
          ],
        },
      ],
    });
    expect(item.name, 'Soil analysis');
    expect(item.category?.name, 'Soil');
    expect(item.price?.display, '₹250.00');
    expect(item.version?.quantity, '500 g');
    expect(item.version?.turnaround, '48 hours');
    expect(item.version?.parameters.single.reference, '6.0–7.5');
  });

  test('package parsing retains included test names', () {
    final package = LabPackage.fromJson({
      'code': 'PKG-1',
      'name': 'Soil package',
      'description': 'A published package',
      'tests': [
        {'code': 'SOIL-01', 'name': 'Soil analysis'},
      ],
    });
    expect(package.tests.single.code, 'SOIL-01');
  });

  test('test search and category filter state update independently', () {
    const initial = TestQuery();
    final searched = initial.copyWith(search: 'soil');
    final filtered = searched.copyWith(category: 'SOIL');
    expect(filtered.search, 'soil');
    expect(filtered.category, 'SOIL');
    expect(filtered.copyWith(clearCategory: true).category, isNull);
  });

  test('serviceability parses both availability modes', () {
    final result = Serviceability.fromJson({
      'serviceable': true,
      'zone': {'code': 'ZONE-1', 'name': 'North'},
      'logistics': {'customerArrangedCourier': true, 'bostaurusPickup': false},
    });
    expect(result.serviceable, isTrue);
    expect(result.zoneName, 'North');
    expect(result.customerArrangedCourier, isTrue);
    expect(result.bostaurusPickup, isFalse);
    expect(
      Serviceability.fromJson({'serviceable': false}).serviceable,
      isFalse,
    );
  });

  test('address input never includes customer ownership identifiers', () {
    const input = AddressInput(
      recipientName: 'Farmer',
      addressLine1: 'Field road',
      city: 'Pune',
      state: 'Maharashtra',
      postalCode: '411001',
    );
    final payload = input.toJson();
    expect(payload.containsKey('customerId'), isFalse);
    expect(payload.containsKey('userId'), isFalse);
    expect(payload.containsKey('country'), isFalse);
    expect(payload['postalCode'], '411001');
  });
}

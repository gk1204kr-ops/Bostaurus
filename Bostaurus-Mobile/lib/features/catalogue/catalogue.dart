import 'package:bostaurus_mobile/core/core.dart';

class Category {
  const Category({required this.code, required this.name, this.description});
  final String code;
  final String name;
  final String? description;

  factory Category.fromJson(Object? value) {
    final data = asObject(value);
    return Category(
      code: stringValue(data['code']),
      name: stringValue(data['name']),
      description: optionalString(data['description']),
    );
  }
}

class Price {
  const Price(this.amount, this.currency);
  final String amount;
  final String currency;

  factory Price.fromJson(Object? value) {
    final data = asObject(value);
    return Price(stringValue(data['amount']), stringValue(data['currency']));
  }

  String get display {
    final symbol = currency == 'INR' ? '₹' : '$currency ';
    return '$symbol$amount';
  }
}

class TestParameter {
  const TestParameter({
    required this.name,
    this.unit,
    this.referenceMin,
    this.referenceMax,
    this.referenceText,
  });
  final String name;
  final String? unit;
  final String? referenceMin;
  final String? referenceMax;
  final String? referenceText;

  factory TestParameter.fromJson(Object? value) {
    final data = asObject(value);
    return TestParameter(
      name: stringValue(data['name']),
      unit: optionalString(data['unit']),
      referenceMin: optionalString(data['referenceMin']),
      referenceMax: optionalString(data['referenceMax']),
      referenceText: optionalString(data['referenceText']),
    );
  }

  String? get reference {
    if (referenceText != null && referenceText!.isNotEmpty) {
      return referenceText;
    }
    if (referenceMin != null && referenceMax != null) {
      return '$referenceMin–$referenceMax';
    }
    return referenceMin == null ? referenceMax : 'From $referenceMin';
  }
}

class TestVersion {
  const TestVersion({
    this.description,
    this.sampleType,
    this.sampleQuantity,
    this.sampleQuantityUnit,
    this.sampleInstructions,
    this.customerInstructions,
    this.turnaroundHours,
    required this.parameters,
  });
  final String? description;
  final String? sampleType;
  final String? sampleQuantity;
  final String? sampleQuantityUnit;
  final String? sampleInstructions;
  final String? customerInstructions;
  final int? turnaroundHours;
  final List<TestParameter> parameters;

  factory TestVersion.fromJson(Object? value) {
    final data = asObject(value);
    final sample = data['sampleType'];
    return TestVersion(
      description: optionalString(data['description']),
      sampleType: sample is Map
          ? optionalString(asObject(sample)['name'])
          : null,
      sampleQuantity: optionalString(data['sampleQuantity']),
      sampleQuantityUnit: optionalString(data['sampleQuantityUnit']),
      sampleInstructions: optionalString(data['sampleInstructions']),
      customerInstructions: optionalString(data['customerInstructions']),
      turnaroundHours: intValue(data['turnaroundHours']),
      parameters: data['parameters'] is List
          ? asList(data['parameters']).map(TestParameter.fromJson).toList()
          : [],
    );
  }

  String? get turnaround =>
      turnaroundHours == null ? null : '$turnaroundHours hours';
  String? get quantity {
    if (sampleQuantity == null) return null;
    return [
      sampleQuantity,
      sampleQuantityUnit,
    ].where((part) => part != null && part.isNotEmpty).join(' ');
  }
}

class LabTest {
  const LabTest({
    required this.id,
    required this.code,
    required this.name,
    this.imageUrl,
    this.category,
    this.price,
    this.version,
  });
  final String id;
  final String code;
  final String name;
  final String? imageUrl;
  final Category? category;
  final Price? price;
  final TestVersion? version;

  factory LabTest.fromJson(Object? value) {
    final data = asObject(value);
    final versions = data['versions'] is List
        ? asList(data['versions'])
        : <Object?>[];
    return LabTest(
      id: stringValue(data['id']),
      code: stringValue(data['code']),
      name: stringValue(data['name']),
      imageUrl: optionalString(data['imageUrl']),
      category: data['category'] is Map
          ? Category.fromJson(data['category'])
          : null,
      price: data['currentPrice'] is Map
          ? Price.fromJson(data['currentPrice'])
          : null,
      version: versions.isEmpty ? null : TestVersion.fromJson(versions.first),
    );
  }
}

class LabPackage {
  const LabPackage({
    required this.id,
    required this.code,
    required this.name,
    this.description,
    this.price,
    required this.tests,
  });
  final String id;
  final String code;
  final String name;
  final String? description;
  final Price? price;
  final List<LabTest> tests;

  factory LabPackage.fromJson(Object? value) {
    final data = asObject(value);
    return LabPackage(
      id: stringValue(data['id']),
      code: stringValue(data['code']),
      name: stringValue(data['name']),
      description: optionalString(data['description']),
      price: data['currentPrice'] is Map
          ? Price.fromJson(data['currentPrice'])
          : null,
      tests: data['tests'] is List
          ? asList(data['tests']).map(LabTest.fromJson).toList()
          : [],
    );
  }
}

abstract interface class CatalogueRepository {
  Future<List<Category>> categories();
  Future<List<LabTest>> tests({
    String? search,
    String? category,
    String? sampleType,
  });
  Future<LabTest> test(String code);
  Future<List<LabPackage>> packages();
  Future<LabPackage> package(String code);
}

class ApiCatalogueRepository implements CatalogueRepository {
  ApiCatalogueRepository(this.api);
  final ApiClient api;

  @override
  Future<List<Category>> categories() async => asList(
    await api.get('/catalogue/categories'),
  ).map(Category.fromJson).toList();

  @override
  Future<List<LabTest>> tests({
    String? search,
    String? category,
    String? sampleType,
  }) async => asList(
    await api.get(
      '/catalogue/tests',
      query: {
        if (search != null && search.isNotEmpty) 'search': search,
        if (category != null && category.isNotEmpty) 'category': category,
        if (sampleType != null && sampleType.isNotEmpty)
          'sampleType': sampleType,
      },
    ),
  ).map(LabTest.fromJson).toList();

  @override
  Future<LabTest> test(String code) async => LabTest.fromJson(
    await api.get('/catalogue/tests/${Uri.encodeComponent(code)}'),
  );

  @override
  Future<List<LabPackage>> packages() async => asList(
    await api.get('/catalogue/packages'),
  ).map(LabPackage.fromJson).toList();

  @override
  Future<LabPackage> package(String code) async => LabPackage.fromJson(
    await api.get('/catalogue/packages/${Uri.encodeComponent(code)}'),
  );
}

class TestQuery {
  const TestQuery({this.search = '', this.category, this.sampleType});
  final String search;
  final String? category;
  final String? sampleType;

  TestQuery copyWith({
    String? search,
    String? category,
    String? sampleType,
    bool clearCategory = false,
    bool clearSampleType = false,
  }) => TestQuery(
    search: search ?? this.search,
    category: clearCategory ? null : category ?? this.category,
    sampleType: clearSampleType ? null : sampleType ?? this.sampleType,
  );

  @override
  bool operator ==(Object other) =>
      other is TestQuery &&
      other.search == search &&
      other.category == category &&
      other.sampleType == sampleType;

  @override
  int get hashCode => Object.hash(search, category, sampleType);
}

import '../../core/core.dart';

class MobileCmsBanner {
  const MobileCmsBanner({
    required this.id,
    required this.title,
    required this.subtitle,
    this.badge,
    required this.imageUrl,
    this.ctaLabel,
    this.ctaHref,
  });

  final String id;
  final String title;
  final String subtitle;
  final String? badge;
  final String imageUrl;
  final String? ctaLabel;
  final String? ctaHref;

  factory MobileCmsBanner.fromJson(Object? raw) {
    final data = asObject(raw);
    return MobileCmsBanner(
      id: stringValue(data['id']),
      title: stringValue(data['title']),
      subtitle: stringValue(data['subtitle']),
      badge: optionalString(data['badge']),
      imageUrl: stringValue(data['imageUrl']),
      ctaLabel: optionalString(data['ctaLabel']),
      ctaHref: optionalString(data['ctaHref']),
    );
  }
}

class MobileCmsSection {
  const MobileCmsSection({
    required this.id,
    required this.kind,
    required this.title,
    this.subtitle,
    this.icon,
  });

  final String id;
  final String kind;
  final String title;
  final String? subtitle;
  final String? icon;

  factory MobileCmsSection.fromJson(Object? raw) {
    final data = asObject(raw);
    return MobileCmsSection(
      id: stringValue(data['id']),
      kind: stringValue(data['kind']),
      title: stringValue(data['title']),
      subtitle: optionalString(data['subtitle']),
      icon: optionalString(data['icon']),
    );
  }
}

class MobileCmsSettings {
  const MobileCmsSettings({
    required this.brandName,
    required this.brandTagline,
    required this.phone,
    required this.email,
    required this.address,
  });

  final String brandName;
  final String brandTagline;
  final String phone;
  final String email;
  final String address;

  factory MobileCmsSettings.fromJson(Object? raw) {
    final data = asObject(raw);
    return MobileCmsSettings(
      brandName: stringValue(data['brandName']).isEmpty
          ? 'BOSTAURUS LAB'
          : stringValue(data['brandName']),
      brandTagline: stringValue(data['brandTagline']).isEmpty
          ? 'Agriculture Testing, Assured Results'
          : stringValue(data['brandTagline']),
      phone: stringValue(data['phone']),
      email: stringValue(data['email']),
      address: stringValue(data['address']),
    );
  }

  static const fallback = MobileCmsSettings(
    brandName: 'BOSTAURUS LAB',
    brandTagline: 'Agriculture Testing, Assured Results',
    phone: '+91 98765 43210',
    email: 'info@bostauruslab.com',
    address: 'Lucknow, Uttar Pradesh',
  );
}

class MobileCmsBundle {
  const MobileCmsBundle({
    required this.settings,
    required this.banners,
    required this.benefits,
  });

  final MobileCmsSettings settings;
  final List<MobileCmsBanner> banners;
  final List<MobileCmsSection> benefits;

  static const fallback = MobileCmsBundle(
    settings: MobileCmsSettings.fallback,
    banners: [
      MobileCmsBanner(
        id: 'default-1',
        title: 'Complete Soil & Feed Diagnostic Panels',
        subtitle: 'Doorstep pickup with verified 24–48h digital reports.',
        badge: 'POPULAR',
        imageUrl: 'asset:hero',
        ctaLabel: 'Explore Tests',
        ctaHref: '/tests',
      ),
      MobileCmsBanner(
        id: 'default-2',
        title: 'Dairy Ration & Mycotoxin Packages',
        subtitle: 'Protect herd health and maximize nutrition accuracy.',
        badge: 'PACKAGE DEAL',
        imageUrl: 'asset:feed',
        ctaLabel: 'View Packages',
        ctaHref: '/packages',
      ),
    ],
    benefits: [
      MobileCmsSection(
        id: 'b1',
        kind: 'BENEFIT',
        title: 'NABL-Aligned QA',
        subtitle: 'Multi-level lab verification',
        icon: 'shield',
      ),
      MobileCmsSection(
        id: 'b2',
        kind: 'BENEFIT',
        title: 'Doorstep Pickup',
        subtitle: 'Scheduled sample logistics',
        icon: 'truck',
      ),
      MobileCmsSection(
        id: 'b3',
        kind: 'BENEFIT',
        title: 'Fast Digital PDF',
        subtitle: 'Track live & download',
        icon: 'clock',
      ),
    ],
  );
}

class CmsRepository {
  CmsRepository(this._api);
  final ApiClient _api;

  Future<MobileCmsBundle> fetchMobileBundle() async {
    try {
      final raw = await _api.get('/public/cms', query: {'surface': 'MOBILE'});
      final data = asObject(raw);
      final settings = data['settings'] is Map
          ? MobileCmsSettings.fromJson(data['settings'])
          : MobileCmsSettings.fallback;
      final banners = data['banners'] is List
          ? asList(data['banners']).map(MobileCmsBanner.fromJson).toList()
          : MobileCmsBundle.fallback.banners;
      final sections = data['sections'] is List
          ? asList(data['sections']).map(MobileCmsSection.fromJson).toList()
          : const <MobileCmsSection>[];
      final benefits = sections.where((s) => s.kind == 'BENEFIT').toList();
      return MobileCmsBundle(
        settings: settings,
        banners: banners.isNotEmpty ? banners : MobileCmsBundle.fallback.banners,
        benefits: benefits.isNotEmpty ? benefits : MobileCmsBundle.fallback.benefits,
      );
    } catch (_) {
      return MobileCmsBundle.fallback;
    }
  }
}

import 'package:bostaurus_mobile/app.dart';
import 'package:bostaurus_mobile/features/authentication/auth.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import 'account.dart';
import 'profile_photo.dart';

class ServiceabilityScreen extends ConsumerStatefulWidget {
  const ServiceabilityScreen({this.initialPin, super.key});
  final String? initialPin;

  @override
  ConsumerState<ServiceabilityScreen> createState() =>
      _ServiceabilityScreenState();
}

class _ServiceabilityScreenState extends ConsumerState<ServiceabilityScreen> {
  final _form = GlobalKey<FormState>();
  final _postalCode = TextEditingController();
  Serviceability? _result;
  bool _loading = false;

  @override
  void initState() {
    super.initState();
    final pin = widget.initialPin?.trim() ?? '';
    if (RegExp(r'^\d{6}$').hasMatch(pin)) {
      _postalCode.text = pin;
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) _check();
      });
    }
  }

  @override
  void dispose() {
    _postalCode.dispose();
    super.dispose();
  }

  Future<void> _check() async {
    if (_form.currentState?.validate() != true) return;
    final code = _postalCode.text.trim();
    setState(() {
      _loading = true;
      _result = null;
    });
    try {
      final result = await ref
          .read(accountRepositoryProvider)
          .serviceability(code);
      if (mounted) setState(() => _result = result);
    } catch (error) {
      if (mounted) showError(context, error);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Serviceability')),
    body: PageFrame(
      child: Form(
        key: _form,
        child: ListView(
          children: [
            Text(
              'Check your postal code',
              style: Theme.of(context).textTheme.headlineSmall,
            ),
            const SizedBox(height: 8),
            const Text(
              'See which sample delivery options are available in your area.',
            ),
            const SizedBox(height: 20),
            TextFormField(
              controller: _postalCode,
              keyboardType: TextInputType.number,
              inputFormatters: [
                FilteringTextInputFormatter.digitsOnly,
                LengthLimitingTextInputFormatter(6),
              ],
              maxLength: 6,
              textInputAction: TextInputAction.search,
              decoration: const InputDecoration(
                labelText: 'Postal code',
                hintText: '6-digit PIN code',
              ),
              validator: (value) =>
                  RegExp(r'^\d{6}$').hasMatch((value ?? '').trim())
                  ? null
                  : 'Enter a six-digit postal code.',
              onFieldSubmitted: (_) => _check(),
            ),
            const SizedBox(height: 16),
            FilledButton(
              onPressed: _loading ? null : _check,
              child: Text(_loading ? 'Checking…' : 'Check availability'),
            ),
          if (_result != null) ...[
            const SizedBox(height: 24),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(20),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      _result!.serviceable
                          ? 'Service available'
                          : 'Service not available',
                      style: Theme.of(context).textTheme.titleLarge,
                    ),
                    if (_result!.serviceable) ...[
                      if (_result!.zoneName != null) Text(_result!.zoneName!),
                      const SizedBox(height: 12),
                      _AvailabilityRow(
                        'Customer-arranged courier',
                        _result!.customerArrangedCourier,
                      ),
                      _AvailabilityRow(
                        'Bostaurus-arranged pickup',
                        _result!.bostaurusPickup,
                      ),
                    ] else
                      const Text(
                        'There are no supported collection options for this postal code.',
                      ),
                  ],
                ),
              ),
            ),
          ],
        ],
        ),
      ),
    ),
  );
}

class _AvailabilityRow extends StatelessWidget {
  const _AvailabilityRow(this.label, this.available);
  final String label;
  final bool available;

  @override
  Widget build(BuildContext context) => ListTile(
    contentPadding: EdgeInsets.zero,
    leading: Icon(
      available ? Icons.check_circle_outline : Icons.remove_circle_outline,
    ),
    title: Text(label),
    subtitle: Text(available ? 'Available' : 'Unavailable'),
  );
}

class ProfileScreen extends ConsumerStatefulWidget {
  const ProfileScreen({super.key});

  @override
  ConsumerState<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends ConsumerState<ProfileScreen> {
  bool _uploading = false;

  @override
  void initState() {
    super.initState();
    Future<void>(() async {
      try {
        final photo = await ref.read(profilePhotoPickerProvider).recover();
        if (photo != null && mounted) await _upload(photo);
      } on MissingPluginException {
        // Gallery recovery is unavailable on platforms without the native picker.
      } catch (error) {
        if (mounted) showError(context, error);
      }
    });
  }

  Future<void> _upload(ProfilePhoto photo) async {
    if (!mounted) return;
    setState(() => _uploading = true);
    try {
      final customer = await ref
          .read(profilePhotoRepositoryProvider)
          .upload(photo);
      if (!mounted) return;
      ref.read(authControllerProvider).updateCustomer(customer);
      ref.invalidate(profileProvider);
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(const SnackBar(content: Text('Profile photo updated.')));
    } finally {
      if (mounted) setState(() => _uploading = false);
    }
  }

  Future<void> _pickPhoto() async {
    if (_uploading) return;
    setState(() => _uploading = true);
    try {
      final photo = await ref.read(profilePhotoPickerProvider).pick();
      if (photo != null && mounted) await _upload(photo);
    } catch (error) {
      if (mounted) showError(context, error);
    } finally {
      if (mounted) setState(() => _uploading = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Profile')),
    body: PageFrame(
      child: AsyncPanel<Customer>(
        value: ref.watch(profileProvider),
        retry: () => ref.invalidate(profileProvider),
        data: (customer) => ListView(
          children: [
            _ProfileHeader(
              customer: customer,
              uploading: _uploading,
              onPhoto: _pickPhoto,
            ),
            const SizedBox(height: 16),
            Row(
              children: [
                Expanded(
                  child: _ProfileShortcut(
                    icon: Icons.calendar_month_rounded,
                    color: BostaurusTheme.blue,
                    title: 'My Bookings',
                    onTap: () => context.go('/bookings'),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: _ProfileShortcut(
                    icon: Icons.assignment_turned_in_rounded,
                    color: BostaurusTheme.emerald,
                    title: 'Reports',
                    onTap: () => context.go('/reports'),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 16),
            Card(
              child: Column(
                children: [
                  const ListTile(
                    title: Text(
                      'Contact details',
                      style: TextStyle(fontWeight: FontWeight.w800),
                    ),
                  ),
                  ListTile(
                    leading: const LivelyIconBadge(
                      icon: Icons.phone_rounded,
                      color: BostaurusTheme.accent,
                      size: 40,
                      iconSize: 20,
                    ),
                    title: const Text('Phone'),
                    subtitle: Text(customer.phone ?? 'Not added'),
                  ),
                  if (customer.email != null)
                    ListTile(
                      leading: const LivelyIconBadge(
                        icon: Icons.mail_rounded,
                        color: BostaurusTheme.blue,
                        size: 40,
                        iconSize: 20,
                      ),
                      title: const Text('Email'),
                      subtitle: Text(customer.email!),
                    ),
                ],
              ),
            ),
            const SizedBox(height: 16),
            Card(
              child: Column(
                children: [
                  ListTile(
                    leading: const LivelyIconBadge(
                      icon: Icons.notifications_rounded,
                      color: BostaurusTheme.warning,
                      size: 38,
                      iconSize: 19,
                    ),
                    title: const Text('Notifications'),
                    trailing: const Icon(Icons.chevron_right_rounded),
                    onTap: () => context.push('/notifications'),
                  ),
                  ListTile(
                    leading: const LivelyIconBadge(
                      icon: Icons.edit_rounded,
                      color: BostaurusTheme.blue,
                      size: 38,
                      iconSize: 19,
                    ),
                    title: const Text('Edit profile'),
                    trailing: const Icon(Icons.chevron_right_rounded),
                    onTap: () => context.push('/profile/edit'),
                  ),
                  ListTile(
                    leading: const LivelyIconBadge(
                      icon: Icons.location_on_rounded,
                      color: BostaurusTheme.emerald,
                      size: 38,
                      iconSize: 19,
                    ),
                    title: const Text('Addresses'),
                    trailing: const Icon(Icons.chevron_right_rounded),
                    onTap: () => context.push('/addresses'),
                  ),
                  ListTile(
                    leading: const LivelyIconBadge(
                      icon: Icons.local_shipping_rounded,
                      color: BostaurusTheme.accent,
                      size: 38,
                      iconSize: 19,
                    ),
                    title: const Text('Serviceability'),
                    trailing: const Icon(Icons.chevron_right_rounded),
                    onTap: () => context.push('/serviceability'),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 20),
            OutlinedButton.icon(
              onPressed: () => ref.read(authControllerProvider).logout(),
              icon: const Icon(Icons.logout),
              label: const Text('Sign out'),
            ),
          ],
        ),
      ),
    ),
  );
}

class _ProfileHeader extends StatelessWidget {
  const _ProfileHeader({
    required this.customer,
    required this.uploading,
    required this.onPhoto,
  });
  final Customer customer;
  final bool uploading;
  final VoidCallback onPhoto;

  @override
  Widget build(BuildContext context) {
    final name = customer.fullName?.trim().isNotEmpty == true
        ? customer.fullName!
        : 'Your profile';
    final initials = name
        .split(RegExp(r'\s+'))
        .take(2)
        .map((word) => word[0])
        .join()
        .toUpperCase();
    return Container(
      padding: const EdgeInsets.all(22),
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          colors: [BostaurusTheme.navy, BostaurusTheme.blue],
        ),
        borderRadius: BorderRadius.circular(22),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              CustomerAvatar(initials: initials, photoUrl: customer.photoUrl),
              const SizedBox(width: 16),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'CUSTOMER ACCOUNT',
                      style: TextStyle(
                        color: Colors.white70,
                        fontSize: 11,
                        letterSpacing: 1.2,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      name,
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 23,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          Text(
            customer.email ??
                customer.phone ??
                customer.loginId ??
                'Welcome to Bostaurus Lab',
            style: const TextStyle(color: Colors.white70),
          ),
          const SizedBox(height: 16),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              FilledButton.tonalIcon(
                onPressed: () => context.push('/profile/edit'),
                icon: const Icon(Icons.edit_outlined, size: 18),
                label: const Text('Edit profile'),
              ),
              FilledButton.tonalIcon(
                onPressed: uploading ? null : onPhoto,
                icon: uploading
                    ? const SizedBox.square(
                        dimension: 18,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : const Icon(Icons.add_a_photo_outlined, size: 18),
                label: Text(uploading ? 'Uploading…' : 'Change photo'),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _ProfileShortcut extends StatelessWidget {
  const _ProfileShortcut({
    required this.icon,
    required this.color,
    required this.title,
    required this.onTap,
  });
  final IconData icon;
  final Color color;
  final String title;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => InteractiveScaleCard(
    padding: const EdgeInsets.all(16),
    onTap: onTap,
    child: Column(
      children: [
        LivelyIconBadge(icon: icon, color: color, size: 44, iconSize: 22),
        const SizedBox(height: 10),
        Text(title, style: const TextStyle(fontWeight: FontWeight.w700)),
      ],
    ),
  );
}

class EditProfileScreen extends ConsumerWidget {
  const EditProfileScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) => Scaffold(
    appBar: AppBar(title: const Text('Edit profile')),
    body: PageFrame(
      child: AsyncPanel<Customer>(
        value: ref.watch(profileProvider),
        retry: () => ref.invalidate(profileProvider),
        data: (customer) => _ProfileEditor(customer: customer),
      ),
    ),
  );
}

class _ProfileEditor extends ConsumerStatefulWidget {
  const _ProfileEditor({required this.customer});
  final Customer customer;

  @override
  ConsumerState<_ProfileEditor> createState() => _ProfileEditorState();
}

class _ProfileEditorState extends ConsumerState<_ProfileEditor> {
  final _form = GlobalKey<FormState>();
  late final TextEditingController _name;
  late final TextEditingController _email;
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    _name = TextEditingController(text: widget.customer.fullName);
    _email = TextEditingController(text: widget.customer.email);
  }

  @override
  void dispose() {
    _name.dispose();
    _email.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (!_form.currentState!.validate()) return;
    setState(() => _saving = true);
    try {
      final email = _email.text.trim().toLowerCase();
      final updated = await ref
          .read(accountRepositoryProvider)
          .updateProfile(
            _name.text.trim(),
            email.isEmpty ? null : email,
          );
      ref.read(authControllerProvider).updateCustomer(updated);
      ref.invalidate(profileProvider);
      if (mounted) context.pop();
    } catch (error) {
      if (mounted) showError(context, error);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) => Form(
    key: _form,
    child: ListView(
      children: [
        TextFormField(
          controller: _name,
          maxLength: 120,
          decoration: const InputDecoration(labelText: 'Full name'),
          validator: (value) =>
              value == null || value.trim().length < 2
              ? 'Enter your full name (at least 2 characters).'
              : null,
        ),
        const SizedBox(height: 16),
        TextFormField(
          controller: _email,
          maxLength: 254,
          keyboardType: TextInputType.emailAddress,
          decoration: const InputDecoration(labelText: 'Email (optional)'),
          validator: (value) {
            final trimmed = (value ?? '').trim();
            if (trimmed.isEmpty) return null;
            return trimmed.length <= 254 &&
                    RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$').hasMatch(trimmed)
                ? null
                : 'Enter a valid email address.';
          },
        ),
        const SizedBox(height: 20),
        FilledButton(
          onPressed: _saving ? null : _save,
          child: Text(_saving ? 'Saving…' : 'Save profile'),
        ),
      ],
    ),
  );
}

class AddressesScreen extends ConsumerWidget {
  const AddressesScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) => Scaffold(
    appBar: AppBar(
      title: const Text('Addresses'),
      actions: [
        IconButton(
          tooltip: 'Add address',
          onPressed: () => context.push('/addresses/new'),
          icon: const Icon(Icons.add),
        ),
      ],
    ),
    body: PageFrame(
      child: AsyncPanel<List<Address>>(
        value: ref.watch(addressesProvider),
        retry: () => ref.invalidate(addressesProvider),
        data: (items) => items.isEmpty
            ? StateMessage(
                icon: Icons.location_on_outlined,
                title: 'No addresses yet',
                message: 'Save an address for future customer services.',
                action: 'Add address',
                onAction: () => context.push('/addresses/new'),
              )
            : ListView(
                children: items
                    .map((address) => _AddressCard(address: address))
                    .toList(),
              ),
      ),
    ),
  );
}

class _AddressCard extends ConsumerWidget {
  const _AddressCard({required this.address});
  final Address address;

  Future<void> _delete(BuildContext context, WidgetRef ref) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Remove address?'),
        content: const Text('This address will no longer appear in your list.'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext, false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(dialogContext, true),
            child: const Text('Remove'),
          ),
        ],
      ),
    );
    if (confirmed != true) return;
    try {
      await ref.read(accountRepositoryProvider).deleteAddress(address.id);
      ref.invalidate(addressesProvider);
    } catch (error) {
      if (context.mounted) showError(context, error);
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) => Card(
    child: Padding(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  address.label ?? address.recipientName,
                  style: Theme.of(context).textTheme.titleMedium,
                ),
              ),
              if (address.isDefault)
                const BostaurusStatusBadge('DEFAULT', label: 'Default'),
            ],
          ),
          Text(address.recipientName),
          Text(
            [
              address.addressLine1,
              if (address.addressLine2 != null) address.addressLine2!,
              address.city,
              address.state,
              address.postalCode,
              if (address.country != null) address.country!,
            ].where((item) => item.isNotEmpty).join(', '),
          ),
          if (address.phone != null) Text(address.phone!),
          Wrap(
            spacing: 8,
            children: [
              TextButton(
                onPressed: () => context.push(
                  '/addresses/${Uri.encodeComponent(address.id)}/edit',
                ),
                child: const Text('Edit'),
              ),
              if (!address.isDefault)
                TextButton(
                  onPressed: () async {
                    try {
                      await ref
                          .read(accountRepositoryProvider)
                          .setDefaultAddress(address.id);
                      ref.invalidate(addressesProvider);
                    } catch (error) {
                      if (context.mounted) showError(context, error);
                    }
                  },
                  child: const Text('Set default'),
                ),
              TextButton(
                onPressed: () => _delete(context, ref),
                child: const Text('Remove'),
              ),
            ],
          ),
        ],
      ),
    ),
  );
}

class AddressFormScreen extends ConsumerWidget {
  const AddressFormScreen({this.id, super.key});
  final String? id;

  @override
  Widget build(BuildContext context, WidgetRef ref) => Scaffold(
    appBar: AppBar(title: Text(id == null ? 'Add address' : 'Edit address')),
    body: PageFrame(
      child: id == null
          ? const _AddressEditor()
          : AsyncPanel<List<Address>>(
              value: ref.watch(addressesProvider),
              retry: () => ref.invalidate(addressesProvider),
              data: (items) {
                final matches = items
                    .where((address) => address.id == id)
                    .toList();
                return matches.isEmpty
                    ? const StateMessage(
                        icon: Icons.location_off_outlined,
                        title: 'Address unavailable',
                        message: 'This address may have been removed.',
                      )
                    : _AddressEditor(initial: matches.first);
              },
            ),
    ),
  );
}

class _AddressEditor extends ConsumerStatefulWidget {
  const _AddressEditor({this.initial});
  final Address? initial;

  @override
  ConsumerState<_AddressEditor> createState() => _AddressEditorState();
}

class _AddressEditorState extends ConsumerState<_AddressEditor> {
  final _form = GlobalKey<FormState>();
  late final Map<String, TextEditingController> _fields;
  bool _default = false;
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    final address = widget.initial;
    _fields = {
      'label': TextEditingController(text: address?.label),
      'recipientName': TextEditingController(text: address?.recipientName),
      'phone': TextEditingController(text: address?.phone),
      'addressLine1': TextEditingController(text: address?.addressLine1),
      'addressLine2': TextEditingController(text: address?.addressLine2),
      'city': TextEditingController(text: address?.city),
      'state': TextEditingController(text: address?.state),
      'postalCode': TextEditingController(text: address?.postalCode),
      'country': TextEditingController(text: address?.country),
      'landmark': TextEditingController(text: address?.landmark),
    };
    _default = address?.isDefault ?? false;
  }

  @override
  void dispose() {
    for (final controller in _fields.values) {
      controller.dispose();
    }
    super.dispose();
  }

  String _text(String key) => _fields[key]!.text.trim();
  String? _optional(String key) => _text(key).isEmpty ? null : _text(key);

  Future<void> _save() async {
    if (!_form.currentState!.validate()) return;
    setState(() => _saving = true);
    final input = AddressInput(
      label: _optional('label'),
      recipientName: _text('recipientName'),
      phone: _optional('phone'),
      addressLine1: _text('addressLine1'),
      addressLine2: _optional('addressLine2'),
      city: _text('city'),
      state: _text('state'),
      postalCode: _text('postalCode'),
      country: _optional('country')?.toUpperCase(),
      landmark: _optional('landmark'),
      isDefault: _default,
    );
    try {
      if (widget.initial == null) {
        await ref.read(accountRepositoryProvider).createAddress(input);
      } else {
        await ref
            .read(accountRepositoryProvider)
            .updateAddress(widget.initial!.id, input);
      }
      ref.invalidate(addressesProvider);
      if (mounted) context.pop();
    } catch (error) {
      if (mounted) showError(context, error);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Widget _field(
    String key,
    String label, {
    bool required = false,
    TextInputType? keyboardType,
    int? maxLength,
    String? Function(String?)? validator,
  }) => Padding(
    padding: const EdgeInsets.only(bottom: 14),
    child: TextFormField(
      controller: _fields[key],
      keyboardType: keyboardType,
      maxLength: maxLength,
      decoration: InputDecoration(labelText: label),
      validator:
          validator ??
          (required
              ? (value) => value == null || value.trim().length < 2
                    ? 'Enter $label (at least 2 characters).'
                    : null
              : null),
    ),
  );

  String? _validateOptionalPhone(String? value) {
    final trimmed = (value ?? '').trim();
    if (trimmed.isEmpty) return null;
    if (!RegExp(r'^\+?[0-9][0-9\s\-().]{6,23}$').hasMatch(trimmed)) {
      return 'Enter a valid phone number (7–15 digits).';
    }
    final digits = trimmed.replaceAll(RegExp(r'\D'), '');
    return digits.length >= 7 && digits.length <= 15
        ? null
        : 'Enter a valid phone number (7–15 digits).';
  }

  @override
  Widget build(BuildContext context) => Form(
    key: _form,
    child: ListView(
      children: [
        _field('label', 'Label', maxLength: 40),
        _field('recipientName', 'Recipient name', required: true, maxLength: 120),
        _field(
          'phone',
          'Phone',
          keyboardType: TextInputType.phone,
          maxLength: 24,
          validator: _validateOptionalPhone,
        ),
        _field('addressLine1', 'Address line 1', required: true, maxLength: 200),
        _field('addressLine2', 'Address line 2', maxLength: 200),
        _field('landmark', 'Landmark', maxLength: 120),
        _field('city', 'City', required: true, maxLength: 80),
        _field('state', 'State', required: true, maxLength: 80),
        Padding(
          padding: const EdgeInsets.only(bottom: 14),
          child: TextFormField(
            controller: _fields['postalCode'],
            keyboardType: TextInputType.number,
            inputFormatters: [
              FilteringTextInputFormatter.digitsOnly,
              LengthLimitingTextInputFormatter(6),
            ],
            maxLength: 6,
            decoration: const InputDecoration(labelText: 'Postal code'),
            validator: (value) =>
                RegExp(r'^\d{6}$').hasMatch(value?.trim() ?? '')
                ? null
                : 'Enter a six-digit postal code.',
          ),
        ),
        Padding(
          padding: const EdgeInsets.only(bottom: 14),
          child: TextFormField(
            controller: _fields['country'],
            textCapitalization: TextCapitalization.characters,
            inputFormatters: [
              FilteringTextInputFormatter.allow(RegExp(r'[A-Za-z]')),
              LengthLimitingTextInputFormatter(2),
            ],
            maxLength: 2,
            decoration: const InputDecoration(
              labelText: 'Country code (optional)',
              hintText: 'IN',
            ),
            validator: (value) {
              final trimmed = (value ?? '').trim();
              return trimmed.isEmpty || RegExp(r'^[A-Za-z]{2}$').hasMatch(trimmed)
                  ? null
                  : 'Enter a two-letter country code.';
            },
          ),
        ),
        SwitchListTile(
          contentPadding: EdgeInsets.zero,
          title: const Text('Default address'),
          value: _default,
          onChanged: (value) => setState(() => _default = value),
        ),
        const SizedBox(height: 12),
        FilledButton(
          onPressed: _saving ? null : _save,
          child: Text(_saving ? 'Saving…' : 'Save address'),
        ),
      ],
    ),
  );
}
